from __future__ import annotations

import html
import io
import json
import os
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Optional
from urllib.parse import quote

import uvicorn
from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps
from pydantic import BaseModel, Field

from database import (
    BACKEND_DIR,
    FRONTEND_DIST_DIR,
    SAMPLE_IMAGES_DIR,
    get_api_metrics,
    get_db,
    get_db_engine_label,
    get_db_size_bytes,
    init_db,
    normalize_phone_key,
    record_api_metrics,
    row_to_animal,
    row_to_profile,
    store_data_url_image,
    utc_now_iso,
)
from seed_data import DEFAULT_CATEGORIES, DEFAULT_LOCATION, seed_sample_animals

COMMON_OTP = "1234"
# Set True to enforce manual OTP verification; False disables and bypasses OTP everywhere
isOTPAllow = False
ADMIN_PHONE_KEY = "6305784457"
GA_MEASUREMENT_ID = os.environ.get("GA_MEASUREMENT_ID", "").strip()


class CreateAnimalPayload(BaseModel):
    breedName: str = Field(..., min_length=1)
    category: str = Field(default="More")
    price: int = Field(default=0, ge=0)
    isFree: bool = False
    phone: str = Field(..., min_length=4)
    whatsapp: str = ""
    image: str = Field(..., min_length=1)
    lat: float
    lng: float
    areaName: str = ""
    description: str = ""
    quantity: int = Field(default=1, ge=1)
    deliveryOption: str = Field(default="Buyer Should Manage")
    otp: str = Field(default="1234")


class ReportAnimalPayload(BaseModel):
    reason: str = Field(..., min_length=1)


class ResolveAnimalPayload(BaseModel):
    explanation: str = Field(..., min_length=1)


class CreateCategoryPayload(BaseModel):
    label: str = Field(..., min_length=1)
    emoji: str = "🐾"


class LoginPayload(BaseModel):
    phone: str = Field(..., min_length=4)
    otp: str = Field(default="1234")
    lastLocationArea: str = ""
    lastLat: Optional[float] = None
    lastLng: Optional[float] = None


class UpdateProfilePayload(BaseModel):
    phone: str = Field(..., min_length=4)
    name: str = ""
    email: str = ""
    photo: str = ""
    description: str = ""
    lastLocationArea: Optional[str] = None
    lastLat: Optional[float] = None
    lastLng: Optional[float] = None


class UpdateUserLocationPayload(BaseModel):
    phone: str = Field(..., min_length=4)
    areaName: str = ""
    lat: float
    lng: float


class TrackVisitPayload(BaseModel):
    visitorId: str = Field(..., min_length=2)
    phone: str = ""
    pagePath: str = "/"
    areaName: str = ""
    deviceType: str = ""


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with get_db() as conn:
        seed_sample_animals(conn, force_reset=False)
    yield


app = FastAPI(
    title="BuyAnimals Unified API & Web Server",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def track_api_usage(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        try:
            content_len = response.headers.get("content-length")
            resp_bytes = int(content_len) if content_len and content_len.isdigit() else 0
            month_key = datetime.now(timezone.utc).strftime("%Y-%m")
            record_api_metrics(month_key, resp_bytes)
        except Exception:
            pass
    return response


@app.get("/api/health")
def health_check():
    with get_db() as conn:
        animal_count = conn.execute("SELECT COUNT(*) AS cnt FROM animals").fetchone()[
            "cnt"
        ]
        image_count = conn.execute("SELECT COUNT(*) AS cnt FROM images").fetchone()[
            "cnt"
        ]
    return {
        "status": "ok",
        "database": get_db_engine_label().lower(),
        "listings": animal_count,
        "images": image_count,
    }


def _get_merged_categories(conn) -> tuple[list[dict], list[dict]]:
    custom_rows = conn.execute(
        "SELECT id, label, emoji, description FROM custom_categories ORDER BY created_at ASC"
    ).fetchall()
    custom_list = [dict(r) for r in custom_rows]
    base_without_more = [c for c in DEFAULT_CATEGORIES if c["id"] != "More"]
    more_cat = [c for c in DEFAULT_CATEGORIES if c["id"] == "More"]
    merged = [*base_without_more, *custom_list, *more_cat]
    return merged, custom_list


@app.get("/api/config")
def get_app_config():
    with get_db() as conn:
        merged_categories, custom_categories = _get_merged_categories(conn)
    return {
        "defaultLocation": DEFAULT_LOCATION,
        "categories": merged_categories,
        "customCategories": custom_categories,
        "isOTPAllow": isOTPAllow,
        "gaMeasurementId": GA_MEASUREMENT_ID,
    }


@app.get("/api/images/{image_id}")
def get_image(image_id: str):
    with get_db() as conn:
        row = conn.execute(
            "SELECT mime_type, data FROM images WHERE id = ?", (image_id,)
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Image not found")
    return Response(
        content=bytes(row["data"]),
        media_type=row["mime_type"],
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/animals")
def list_animals():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM animals ORDER BY is_user_created DESC, created_at DESC"
        ).fetchall()
    return {"animals": [row_to_animal(row) for row in rows]}


@app.post("/api/animals", status_code=201)
def create_animal(payload: CreateAnimalPayload):
    if isOTPAllow and payload.otp.strip() != COMMON_OTP:
        raise HTTPException(status_code=400, detail="Invalid OTP. Please enter 1234.")

    now_iso = utc_now_iso()
    animal_id = f"animal-{uuid.uuid4().hex[:12]}"
    is_free = bool(payload.isFree) or payload.price <= 0
    price = 0 if is_free else int(payload.price)
    whatsapp = payload.whatsapp.strip() or payload.phone.strip()

    with get_db() as conn:
        image_url = store_data_url_image(conn, payload.image)
        conn.execute(
            """
            INSERT INTO animals (
                id, breed_name, category, price, is_free, phone, whatsapp,
                image_url, lat, lng, area_name, description, quantity, delivery_option,
                created_at, updated_at, is_user_created, is_reported,
                report_reason, reported_at, resolution_note, resolved_at, report_history_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, '', NULL, '', NULL, '[]')
            """,
            (
                animal_id,
                payload.breedName.strip(),
                payload.category.strip() or "More",
                price,
                1 if is_free else 0,
                payload.phone.strip(),
                whatsapp,
                image_url,
                float(payload.lat),
                float(payload.lng),
                payload.areaName.strip(),
                payload.description.strip(),
                max(1, int(payload.quantity)),
                payload.deliveryOption.strip() or "Buyer Should Manage",
                now_iso,
                now_iso,
            ),
        )
        row = conn.execute("SELECT * FROM animals WHERE id = ?", (animal_id,)).fetchone()

    return {"animal": row_to_animal(row)}


def _find_animal_row(conn, animal_id: str):
    row = conn.execute("SELECT * FROM animals WHERE id = ?", (animal_id,)).fetchone()
    if row:
        return row
    if animal_id and not animal_id.startswith(("animal-", "sample-")):
        return conn.execute(
            "SELECT * FROM animals WHERE id = ?", (f"animal-{animal_id}",)
        ).fetchone()
    return None


@app.get("/api/animals/{animal_id}")
def get_animal_by_id(animal_id: str):
    with get_db() as conn:
        row = _find_animal_row(conn, animal_id)
    if not row:
        raise HTTPException(status_code=404, detail="Listing not found.")
    return {"animal": row_to_animal(row)}


@app.put("/api/animals/{animal_id}")
def update_animal(animal_id: str, payload: CreateAnimalPayload):
    if isOTPAllow and payload.otp.strip() != COMMON_OTP:
        raise HTTPException(status_code=400, detail="Invalid OTP. Please enter 1234.")

    now_iso = utc_now_iso()
    is_free = bool(payload.isFree) or payload.price <= 0
    price = 0 if is_free else int(payload.price)
    whatsapp = payload.whatsapp.strip() or payload.phone.strip()

    with get_db() as conn:
        existing = _find_animal_row(conn, animal_id)
        if not existing:
            raise HTTPException(status_code=404, detail="Listing not found.")

        resolved_id = existing["id"]
        old_image_url: str = existing["image_url"] or ""
        image_url = (
            store_data_url_image(conn, payload.image)
            if payload.image.startswith("data:")
            else (payload.image or old_image_url)
        )

        conn.execute(
            """
            UPDATE animals
            SET breed_name = ?,
                category = ?,
                price = ?,
                is_free = ?,
                phone = ?,
                whatsapp = ?,
                image_url = ?,
                lat = ?,
                lng = ?,
                area_name = ?,
                description = ?,
                quantity = ?,
                delivery_option = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                payload.breedName.strip(),
                payload.category.strip() or "More",
                price,
                1 if is_free else 0,
                payload.phone.strip(),
                whatsapp,
                image_url,
                float(payload.lat),
                float(payload.lng),
                payload.areaName.strip(),
                payload.description.strip(),
                max(1, int(payload.quantity)),
                payload.deliveryOption.strip() or "Buyer Should Manage",
                now_iso,
                resolved_id,
            ),
        )

        if (
            old_image_url
            and old_image_url != image_url
            and old_image_url.startswith("/api/images/")
        ):
            old_image_id = old_image_url.rsplit("/", 1)[-1]
            conn.execute(
                "DELETE FROM images WHERE id = ? AND is_sample = 0", (old_image_id,)
            )

        updated_row = conn.execute(
            "SELECT * FROM animals WHERE id = ?", (resolved_id,)
        ).fetchone()

    return {"animal": row_to_animal(updated_row)}


@app.post("/api/animals/{animal_id}/report")
def report_animal(animal_id: str, payload: ReportAnimalPayload):
    clean_reason = payload.reason.strip()
    if not clean_reason:
        raise HTTPException(status_code=400, detail="Report reason is required.")

    now_iso = utc_now_iso()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM animals WHERE id = ?", (animal_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Listing not found.")

        try:
            history = json.loads(row["report_history_json"] or "[]")
        except json.JSONDecodeError:
            history = []

        history.insert(
            0,
            {
                "id": f"rep-{uuid.uuid4().hex[:8]}",
                "reason": clean_reason,
                "reportedAt": now_iso,
                "explanation": "",
                "resolvedAt": None,
            },
        )

        conn.execute(
            """
            UPDATE animals
            SET is_reported = 1,
                report_reason = ?,
                reported_at = ?,
                report_history_json = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (clean_reason, now_iso, json.dumps(history), now_iso, animal_id),
        )
        updated_row = conn.execute(
            "SELECT * FROM animals WHERE id = ?", (animal_id,)
        ).fetchone()

    return {"animal": row_to_animal(updated_row)}


@app.post("/api/animals/{animal_id}/resolve")
def resolve_reported_animal(animal_id: str, payload: ResolveAnimalPayload):
    clean_explanation = payload.explanation.strip()
    if not clean_explanation:
        raise HTTPException(status_code=400, detail="Owner explanation is required.")

    now_iso = utc_now_iso()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM animals WHERE id = ?", (animal_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Listing not found.")

        try:
            history = json.loads(row["report_history_json"] or "[]")
        except json.JSONDecodeError:
            history = []

        if not history and row["report_reason"]:
            history = [
                {
                    "id": "rep-legacy",
                    "reason": row["report_reason"],
                    "reportedAt": row["reported_at"] or row["updated_at"],
                    "explanation": "",
                    "resolvedAt": None,
                }
            ]

        updated_one = False
        for entry in history:
            if not entry.get("resolvedAt"):
                entry["explanation"] = clean_explanation
                entry["resolvedAt"] = now_iso
                updated_one = True
                break
        if not updated_one and history:
            history[0]["explanation"] = clean_explanation
            history[0]["resolvedAt"] = now_iso

        conn.execute(
            """
            UPDATE animals
            SET is_reported = 0,
                resolution_note = ?,
                resolved_at = ?,
                report_history_json = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (clean_explanation, now_iso, json.dumps(history), now_iso, animal_id),
        )
        updated_row = conn.execute(
            "SELECT * FROM animals WHERE id = ?", (animal_id,)
        ).fetchone()

    return {"animal": row_to_animal(updated_row)}


@app.delete("/api/animals/{animal_id}")
def delete_animal(animal_id: str, otp: str = Query(default="1234")):
    if isOTPAllow and otp.strip() != COMMON_OTP:
        raise HTTPException(status_code=400, detail="Invalid OTP. Please enter 1234.")

    with get_db() as conn:
        row = conn.execute("SELECT * FROM animals WHERE id = ?", (animal_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Listing not found.")

        image_url: str = row["image_url"] or ""
        conn.execute("DELETE FROM animals WHERE id = ?", (animal_id,))

        if image_url.startswith("/api/images/"):
            image_id = image_url.rsplit("/", 1)[-1]
            conn.execute(
                "DELETE FROM images WHERE id = ? AND is_sample = 0", (image_id,)
            )

    return {"deleted": True, "id": animal_id}


@app.get("/api/categories")
def list_categories():
    with get_db() as conn:
        merged_categories, custom_categories = _get_merged_categories(conn)
    return {
        "categories": merged_categories,
        "customCategories": custom_categories,
    }


@app.post("/api/categories", status_code=201)
def create_custom_category(payload: CreateCategoryPayload):
    clean_label = payload.label.strip()
    if not clean_label:
        raise HTTPException(status_code=400, detail="Category name is required.")

    with get_db() as conn:
        existing = conn.execute(
            "SELECT id, label, emoji, description FROM custom_categories WHERE LOWER(id) = LOWER(?)",
            (clean_label,),
        ).fetchone()
        if existing:
            return {"category": dict(existing)}

        now_iso = utc_now_iso()
        conn.execute(
            """
            INSERT INTO custom_categories (id, label, emoji, description, created_at)
            VALUES (?, ?, ?, 'Custom category', ?)
            """,
            (clean_label, clean_label, payload.emoji or "🐾", now_iso),
        )
        created = conn.execute(
            "SELECT id, label, emoji, description FROM custom_categories WHERE id = ?",
            (clean_label,),
        ).fetchone()

    return {"category": dict(created)}


@app.post("/api/auth/login")
def login_with_phone(payload: LoginPayload):
    if isOTPAllow and payload.otp.strip() != COMMON_OTP:
        raise HTTPException(status_code=400, detail="Invalid OTP. Please enter 1234.")

    phone_key = normalize_phone_key(payload.phone)
    if len(phone_key) < 7:
        raise HTTPException(status_code=400, detail="Valid phone number is required.")

    now_iso = utc_now_iso()
    has_location = bool(payload.lastLocationArea.strip()) or (
        payload.lastLat is not None and payload.lastLng is not None
    )
    loc_area = payload.lastLocationArea.strip()
    loc_updated = now_iso if has_location else None

    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
        ).fetchone()
        if row:
            if has_location:
                conn.execute(
                    """
                    UPDATE user_profiles
                    SET phone = ?, last_location_area = ?, last_lat = ?, last_lng = ?,
                        location_updated_at = ?, updated_at = ?
                    WHERE phone_key = ?
                    """,
                    (
                        payload.phone.strip(),
                        loc_area,
                        payload.lastLat,
                        payload.lastLng,
                        loc_updated,
                        now_iso,
                        phone_key,
                    ),
                )
            else:
                conn.execute(
                    "UPDATE user_profiles SET phone = ?, updated_at = ? WHERE phone_key = ?",
                    (payload.phone.strip(), now_iso, phone_key),
                )
            row = conn.execute(
                "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
            ).fetchone()
        else:
            conn.execute(
                """
                INSERT INTO user_profiles (
                    phone_key, phone, name, email, photo_url, description,
                    last_location_area, last_lat, last_lng, location_updated_at,
                    logged_in_at, updated_at
                ) VALUES (?, ?, '', '', '', '', ?, ?, ?, ?, ?, ?)
                """,
                (
                    phone_key,
                    payload.phone.strip(),
                    loc_area,
                    payload.lastLat,
                    payload.lastLng,
                    loc_updated,
                    now_iso,
                    now_iso,
                ),
            )
            row = conn.execute(
                "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
            ).fetchone()

    return {"profile": row_to_profile(row)}


@app.put("/api/users/location")
def update_user_location(payload: UpdateUserLocationPayload):
    phone_key = normalize_phone_key(payload.phone)
    if len(phone_key) < 7:
        raise HTTPException(status_code=400, detail="Valid phone number is required.")

    now_iso = utc_now_iso()
    clean_area = payload.areaName.strip()
    with get_db() as conn:
        existing = conn.execute(
            "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
        ).fetchone()
        if existing:
            conn.execute(
                """
                UPDATE user_profiles
                SET last_location_area = ?, last_lat = ?, last_lng = ?,
                    location_updated_at = ?, updated_at = ?
                WHERE phone_key = ?
                """,
                (clean_area, payload.lat, payload.lng, now_iso, now_iso, phone_key),
            )
        else:
            conn.execute(
                """
                INSERT INTO user_profiles (
                    phone_key, phone, name, email, photo_url, description,
                    last_location_area, last_lat, last_lng, location_updated_at,
                    logged_in_at, updated_at
                ) VALUES (?, ?, '', '', '', '', ?, ?, ?, ?, ?, ?)
                """,
                (
                    phone_key,
                    payload.phone.strip(),
                    clean_area,
                    payload.lat,
                    payload.lng,
                    now_iso,
                    now_iso,
                    now_iso,
                ),
            )
        updated = conn.execute(
            "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
        ).fetchone()

    return {"profile": row_to_profile(updated)}


@app.put("/api/users/profile")
def update_user_profile(payload: UpdateProfilePayload):
    phone_key = normalize_phone_key(payload.phone)
    if len(phone_key) < 7:
        raise HTTPException(status_code=400, detail="Valid phone number is required.")

    now_iso = utc_now_iso()
    with get_db() as conn:
        existing = conn.execute(
            "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
        ).fetchone()

        photo_url = payload.photo
        if photo_url.startswith("data:"):
            photo_url = store_data_url_image(conn, photo_url)

        has_loc = payload.lastLocationArea is not None or (
            payload.lastLat is not None and payload.lastLng is not None
        )
        loc_area = (
            payload.lastLocationArea.strip()
            if payload.lastLocationArea is not None
            else (existing["last_location_area"] if existing else "")
        )
        loc_lat = (
            payload.lastLat
            if payload.lastLat is not None
            else (existing["last_lat"] if existing else None)
        )
        loc_lng = (
            payload.lastLng
            if payload.lastLng is not None
            else (existing["last_lng"] if existing else None)
        )
        loc_updated = (
            now_iso
            if has_loc
            else (existing["location_updated_at"] if existing else None)
        )

        if existing:
            conn.execute(
                """
                UPDATE user_profiles
                SET phone = ?, name = ?, email = ?, photo_url = ?, description = ?,
                    last_location_area = ?, last_lat = ?, last_lng = ?,
                    location_updated_at = ?, updated_at = ?
                WHERE phone_key = ?
                """,
                (
                    payload.phone.strip(),
                    payload.name.strip(),
                    payload.email.strip(),
                    photo_url,
                    payload.description.strip(),
                    loc_area,
                    loc_lat,
                    loc_lng,
                    loc_updated,
                    now_iso,
                    phone_key,
                ),
            )
        else:
            conn.execute(
                """
                INSERT INTO user_profiles (
                    phone_key, phone, name, email, photo_url, description,
                    last_location_area, last_lat, last_lng, location_updated_at,
                    logged_in_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    phone_key,
                    payload.phone.strip(),
                    payload.name.strip(),
                    payload.email.strip(),
                    photo_url,
                    payload.description.strip(),
                    loc_area,
                    loc_lat,
                    loc_lng,
                    loc_updated,
                    now_iso,
                    now_iso,
                ),
            )

        updated = conn.execute(
            "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
        ).fetchone()

    return {"profile": row_to_profile(updated)}


@app.get("/api/users/{phone}")
def get_user_profile(phone: str):
    phone_key = normalize_phone_key(phone)
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM user_profiles WHERE phone_key = ?", (phone_key,)
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Profile not found.")
    return {"profile": row_to_profile(row)}


def _parse_iso_utc(value: str) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(
            timezone.utc
        )
    except ValueError:
        return None


def _build_visitor_analytics(visit_rows, users: list[dict]) -> dict:
    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = day_start - timedelta(days=6)
    month_start = day_start.replace(day=1)
    year_start = day_start.replace(month=1, day=1)

    profile_by_phone = {}
    for u in users:
        pk = normalize_phone_key(u.get("phone", ""))
        if pk:
            profile_by_phone[pk] = u

    # Time-series buckets
    day_buckets = [
        (day_start - timedelta(days=offset))
        for offset in range(6, -1, -1)
    ]
    day_bucket_map = {
        dt.strftime("%Y-%m-%d"): {"label": dt.strftime("%b %d"), "visitors": set(), "visits": 0}
        for dt in day_buckets
    }

    week_buckets = [
        (day_start - timedelta(days=offset * 7 + 6), day_start - timedelta(days=offset * 7))
        for offset in range(3, -1, -1)
    ]
    week_bucket_stats = [
        {
            "start": ws,
            "end": we + timedelta(days=1),
            "label": "This Week" if idx == 3 else f"{ws.strftime('%b %d')}",
            "visitors": set(),
            "visits": 0,
        }
        for idx, (ws, we) in enumerate(week_buckets)
    ]

    month_buckets = []
    cur_y, cur_m = now.year, now.month
    for offset in range(5, -1, -1):
        m = cur_m - offset
        y = cur_y
        while m <= 0:
            m += 12
            y -= 1
        month_buckets.append(f"{y:04d}-{m:02d}")
    month_bucket_map = {
        ym: {
            "label": datetime.strptime(ym + "-01", "%Y-%m-%d").strftime("%b %y"),
            "visitors": set(),
            "visits": 0,
        }
        for ym in month_buckets
    }

    year_bucket_map: dict[str, dict] = {}

    all_visitors: set[str] = set()
    day_visitors: set[str] = set()
    week_visitors: set[str] = set()
    month_visitors: set[str] = set()
    year_visitors: set[str] = set()
    day_visits = week_visits = month_visits = year_visits = 0

    per_visitor: dict[str, dict] = {}

    for row in visit_rows:
        vid = row["visitor_id"]
        dt = _parse_iso_utc(row["visited_at"])
        if not vid or not dt:
            continue

        all_visitors.add(vid)
        entry = per_visitor.get(vid)
        if not entry:
            entry = {
                "visitorId": vid,
                "phone": row["phone"] or "",
                "deviceType": row["device_type"] or "Desktop",
                "areaName": row["area_name"] or "",
                "lastPath": row["page_path"] or "/",
                "lastVisitedAt": row["visited_at"],
                "dayCount": 0,
                "weekCount": 0,
                "monthCount": 0,
                "yearCount": 0,
                "totalCount": 0,
            }
            per_visitor[vid] = entry

        entry["totalCount"] += 1
        if row["visited_at"] >= entry["lastVisitedAt"]:
            entry["lastVisitedAt"] = row["visited_at"]
            entry["lastPath"] = row["page_path"] or "/"
            if row["phone"]:
                entry["phone"] = row["phone"]
            if row["area_name"]:
                entry["areaName"] = row["area_name"]
            if row["device_type"]:
                entry["deviceType"] = row["device_type"]
        elif not entry["phone"] and row["phone"]:
            entry["phone"] = row["phone"]

        if dt >= day_start:
            day_visits += 1
            day_visitors.add(vid)
            entry["dayCount"] += 1
        if dt >= week_start:
            week_visits += 1
            week_visitors.add(vid)
            entry["weekCount"] += 1
        if dt >= month_start:
            month_visits += 1
            month_visitors.add(vid)
            entry["monthCount"] += 1
        if dt >= year_start:
            year_visits += 1
            year_visitors.add(vid)
            entry["yearCount"] += 1

        d_key = dt.strftime("%Y-%m-%d")
        if d_key in day_bucket_map:
            day_bucket_map[d_key]["visits"] += 1
            day_bucket_map[d_key]["visitors"].add(vid)

        for wb in week_bucket_stats:
            if wb["start"] <= dt < wb["end"]:
                wb["visits"] += 1
                wb["visitors"].add(vid)
                break

        m_key = dt.strftime("%Y-%m")
        if m_key in month_bucket_map:
            month_bucket_map[m_key]["visits"] += 1
            month_bucket_map[m_key]["visitors"].add(vid)

        y_key = dt.strftime("%Y")
        if y_key not in year_bucket_map:
            year_bucket_map[y_key] = {"label": y_key, "visitors": set(), "visits": 0}
        year_bucket_map[y_key]["visits"] += 1
        year_bucket_map[y_key]["visitors"].add(vid)

    per_user_list = []
    for entry in per_visitor.values():
        pk = normalize_phone_key(entry["phone"])
        prof = profile_by_phone.get(pk) if pk else None
        display_name = (
            prof["name"]
            if prof and prof.get("name")
            else (entry["phone"] or f"Guest #{entry['visitorId'][-6:]}")
        )
        per_user_list.append(
            {
                **entry,
                "displayName": display_name,
            }
        )

    per_user_list.sort(
        key=lambda item: (-item["dayCount"], -item["totalCount"], item["lastVisitedAt"]),
        reverse=False,
    )
    per_user_list.sort(key=lambda item: item["lastVisitedAt"], reverse=True)
    per_user_list.sort(key=lambda item: item["totalCount"], reverse=True)

    return {
        "summary": {
            "totalUniqueVisitors": len(all_visitors),
            "totalVisits": len(visit_rows),
            "day": {"uniqueUsers": len(day_visitors), "totalVisits": day_visits},
            "week": {"uniqueUsers": len(week_visitors), "totalVisits": week_visits},
            "month": {"uniqueUsers": len(month_visitors), "totalVisits": month_visits},
            "year": {"uniqueUsers": len(year_visitors), "totalVisits": year_visits},
        },
        "series": {
            "day": [
                {
                    "label": b["label"],
                    "uniqueUsers": len(b["visitors"]),
                    "visits": b["visits"],
                }
                for b in day_bucket_map.values()
            ],
            "week": [
                {
                    "label": wb["label"],
                    "uniqueUsers": len(wb["visitors"]),
                    "visits": wb["visits"],
                }
                for wb in week_bucket_stats
            ],
            "month": [
                {
                    "label": b["label"],
                    "uniqueUsers": len(b["visitors"]),
                    "visits": b["visits"],
                }
                for b in month_bucket_map.values()
            ],
            "year": [
                {
                    "label": b["label"],
                    "uniqueUsers": len(b["visitors"]),
                    "visits": b["visits"],
                }
                for _, b in sorted(year_bucket_map.items())
            ],
        },
        "perUser": per_user_list[:100],
        "gaMeasurementId": GA_MEASUREMENT_ID,
    }


@app.post("/api/analytics/visit")
def track_site_visit(payload: TrackVisitPayload, request: Request):
    ua = (request.headers.get("user-agent") or "")[:240]
    device = payload.deviceType.strip() or (
        "Mobile" if any(k in ua.lower() for k in ("mobile", "iphone", "android")) else "Desktop"
    )
    now_iso = utc_now_iso()
    visit_id = f"vis-{uuid.uuid4().hex[:14]}"
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO site_visits (
                id, visitor_id, phone, page_path, area_name, device_type, user_agent, visited_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                visit_id,
                payload.visitorId.strip()[:80],
                payload.phone.strip()[:30],
                (payload.pagePath.strip() or "/")[:200],
                payload.areaName.strip()[:120],
                device[:30],
                ua,
                now_iso,
            ),
        )
    return {"recorded": True}


@app.get("/api/admin/dashboard")
def get_admin_dashboard(phone: Optional[str] = Query(default=None)):
    if phone and normalize_phone_key(phone) != ADMIN_PHONE_KEY:
        raise HTTPException(status_code=403, detail="Admin access denied.")

    with get_db() as conn:
        animal_rows = conn.execute(
            "SELECT * FROM animals ORDER BY is_user_created DESC, created_at DESC"
        ).fetchall()
        user_rows = conn.execute(
            "SELECT * FROM user_profiles ORDER BY updated_at DESC"
        ).fetchall()
        category_rows = conn.execute(
            "SELECT id, label, emoji, description, created_at FROM custom_categories ORDER BY created_at DESC"
        ).fetchall()
        img_stats = conn.execute(
            "SELECT COUNT(*) AS cnt, COALESCE(SUM(LENGTH(data)), 0) AS total_bytes, "
            "SUM(CASE WHEN is_sample = 1 THEN 1 ELSE 0 END) AS sample_cnt, "
            "SUM(CASE WHEN is_sample = 0 THEN 1 ELSE 0 END) AS user_cnt "
            "FROM images"
        ).fetchone()
        db_size_bytes = get_db_size_bytes(conn)
        month_key = datetime.now(timezone.utc).strftime("%Y-%m")
        api_metrics = get_api_metrics(conn, month_key)
        visit_rows = conn.execute(
            "SELECT visitor_id, phone, page_path, area_name, device_type, visited_at "
            "FROM site_visits ORDER BY visited_at DESC"
        ).fetchall()

    animals = [row_to_animal(r) for r in animal_rows]
    users = [row_to_profile(r) for r in user_rows]
    custom_categories = [dict(r) for r in category_rows]
    analytics = _build_visitor_analytics(visit_rows, users)

    category_counts: dict[str, int] = {}
    for a in animals:
        cat = a["category"]
        category_counts[cat] = category_counts.get(cat, 0) + 1

    user_listing_counts: dict[str, int] = {}
    for a in animals:
        key = normalize_phone_key(a["phone"])
        if key:
            user_listing_counts[key] = user_listing_counts.get(key, 0) + 1

    enriched_users = []
    for u in users:
        key = normalize_phone_key(u["phone"])
        enriched_users.append(
            {
                **u,
                "listingsCount": user_listing_counts.get(key, 0),
            }
        )

    return {
        "stats": {
            "totalListings": len(animals),
            "activeListings": sum(1 for a in animals if not a["isReported"]),
            "reportedListings": sum(1 for a in animals if a["isReported"]),
            "userPostedListings": sum(1 for a in animals if a["isUserCreated"]),
            "freeListings": sum(1 for a in animals if a["isFree"]),
            "paidListings": sum(1 for a in animals if not a["isFree"]),
            "totalUsers": len(users),
            "totalImages": img_stats["cnt"] or 0,
            "sampleImages": img_stats["sample_cnt"] or 0,
            "uploadedImages": img_stats["user_cnt"] or 0,
            "totalImageBytes": img_stats["total_bytes"] or 0,
            "customCategoriesCount": len(custom_categories),
            "dbFileSizeBytes": db_size_bytes,
            "databaseEngine": get_db_engine_label(),
            "freeTier": {
                "storageUsedBytes": db_size_bytes,
                "storageLimitBytes": 1024 * 1024 * 1024,
                "apiCallsMonth": api_metrics["apiCallsMonth"],
                "apiCallsTotal": api_metrics["apiCallsTotal"],
                "apiBandwidthBytesMonth": api_metrics["apiBandwidthBytesMonth"],
                "bandwidthLimitBytes": 5 * 1024 * 1024 * 1024,
                "monthKey": month_key,
            },
        },
        "categoryBreakdown": [
            {"category": k, "count": v}
            for k, v in sorted(category_counts.items(), key=lambda item: -item[1])
        ],
        "animals": animals,
        "users": enriched_users,
        "customCategories": custom_categories,
        "analytics": analytics,
    }


# Serve built frontend assets + SPA fallback from ONE single server
def _make_og_thumbnail(
    raw_bytes: bytes, max_width: int = 220, max_height: int = 165
) -> bytes:
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", img.size, (250, 247, 242))
            if img.mode == "P":
                img = img.convert("RGBA")
            bg.paste(img, mask=img.split()[-1] if "A" in img.mode else None)
            img = bg
        elif img.mode != "RGB":
            img = img.convert("RGB")
        img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
        w, h = img.size
        if w < 120 or h < 120:
            scale = max(120 / max(1, w), 120 / max(1, h))
            img = img.resize(
                (int(w * scale), int(h * scale)), Image.Resampling.LANCZOS
            )
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=82, optimize=True)
        return buf.getvalue()


def _load_site_logo_bytes() -> bytes:
    candidates = [
        FRONTEND_DIST_DIR / "buyanimals-logo.png",
        BACKEND_DIR.parent / "BuyAnimals" / "public" / "buyanimals-logo.png",
    ]
    for path in candidates:
        if path.is_file():
            return path.read_bytes()
    return b""


def _get_base_url(request: Request) -> str:
    proto = (
        request.headers.get("x-forwarded-proto") or request.url.scheme or "https"
    )
    host = (
        request.headers.get("x-forwarded-host")
        or request.headers.get("host")
        or request.url.netloc
    )
    proto = proto.split(",")[0].strip()
    host = host.split(",")[0].strip()
    return f"{proto}://{host}"


@app.get("/api/og-image/site")
def get_site_og_image():
    raw = _load_site_logo_bytes()
    if not raw:
        raise HTTPException(status_code=404, detail="Site logo not found")
    thumb = _make_og_thumbnail(raw, max_width=180, max_height=180)
    return Response(
        content=thumb,
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/og-image/animal/{animal_id}")
def get_animal_og_image(animal_id: str):
    with get_db() as conn:
        row = conn.execute(
            "SELECT image_url FROM animals WHERE id = ?", (animal_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Listing not found")
        image_url: str = row["image_url"] or ""
        raw_bytes = b""

        if image_url.startswith("/api/images/"):
            image_id = image_url.rsplit("/", 1)[-1]
            img_row = conn.execute(
                "SELECT data FROM images WHERE id = ?", (image_id,)
            ).fetchone()
            if img_row:
                raw_bytes = bytes(img_row["data"])
        elif image_url.startswith("/samples/"):
            filename = image_url.rsplit("/", 1)[-1]
            sample_file = SAMPLE_IMAGES_DIR / filename
            if sample_file.is_file():
                raw_bytes = sample_file.read_bytes()

    if not raw_bytes:
        raw_bytes = _load_site_logo_bytes()
    if not raw_bytes:
        raise HTTPException(status_code=404, detail="Image not found")

    thumb = _make_og_thumbnail(raw_bytes, max_width=220, max_height=165)
    return Response(
        content=thumb,
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=86400"},
    )


def _replace_block(
    html_text: str, start_marker: str, end_marker: str, block: str
) -> str:
    pattern = re.compile(
        f"{re.escape(start_marker)}.*?{re.escape(end_marker)}", re.DOTALL
    )
    if pattern.search(html_text):
        return pattern.sub(lambda _m: block, html_text, count=1)
    return html_text.replace("</head>", f"{block}\n</head>", 1)


def _inject_og_meta(html_text: str, meta_block: str) -> str:
    return _replace_block(
        html_text, "<!-- OG_META_START -->", "<!-- OG_META_END -->", meta_block
    )


def _inject_seo_meta(html_text: str, seo_block: str) -> str:
    ga_snippet = ""
    if GA_MEASUREMENT_ID:
        safe_ga = html.escape(GA_MEASUREMENT_ID, quote=True)
        ga_snippet = (
            f'\n    <script async src="https://www.googletagmanager.com/gtag/js?id={safe_ga}"></script>'
            "\n    <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}"
            f"gtag('js',new Date());gtag('config','{safe_ga}');</script>"
        )
    return _replace_block(
        html_text,
        "<!-- SEO_META_START -->",
        "<!-- SEO_META_END -->",
        seo_block + ga_snippet,
    )


def _safe_json_ld(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False).replace("</", "<\\/")


def _inject_crawler_fallback(html_text: str, fallback_html: str) -> str:
    return html_text.replace(
        '<div id="root"></div>',
        f'<div id="root"><noscript>{fallback_html}</noscript></div>',
        1,
    )


@app.get("/robots.txt")
def get_robots_txt(request: Request):
    base_url = _get_base_url(request)
    content = (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /api/\n"
        "Disallow: /dashboard\n"
        "Disallow: /Profile\n"
        "Disallow: /Edit/\n"
        f"Sitemap: {base_url}/sitemap.xml\n"
    )
    return Response(content=content, media_type="text/plain; charset=utf-8")


@app.get("/sitemap.xml")
def get_sitemap_xml(request: Request):
    base_url = _get_base_url(request)
    today_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    with get_db() as conn:
        merged_categories, _ = _get_merged_categories(conn)
        animal_rows = conn.execute(
            "SELECT id, updated_at, created_at FROM animals WHERE is_reported = 0 ORDER BY is_user_created DESC, created_at DESC"
        ).fetchall()

    urls: list[tuple[str, str, str, str]] = [
        (f"{base_url}/", today_date, "daily", "1.0"),
        (f"{base_url}/PostAnimalListing", today_date, "weekly", "0.8"),
        (f"{base_url}/PrivacyPolicy", today_date, "monthly", "0.3"),
        (f"{base_url}/TermsAndConditions", today_date, "monthly", "0.3"),
    ]

    for cat in merged_categories:
        cat_id = cat.get("id") or ""
        if cat_id and cat_id != "All":
            urls.append(
                (
                    f"{base_url}/?category={quote(cat_id, safe='')}",
                    today_date,
                    "daily",
                    "0.8",
                )
            )

    for row in animal_rows:
        lastmod_raw = row["updated_at"] or row["created_at"] or today_date
        lastmod = str(lastmod_raw)[:10] if len(str(lastmod_raw)) >= 10 else today_date
        urls.append(
            (
                f"{base_url}/Listing/{quote(row['id'], safe='')}",
                lastmod,
                "daily",
                "0.9",
            )
        )

    xml_items = []
    for loc, lastmod, changefreq, priority in urls:
        xml_items.append(
            "  <url>\n"
            f"    <loc>{html.escape(loc)}</loc>\n"
            f"    <lastmod>{html.escape(lastmod)}</lastmod>\n"
            f"    <changefreq>{changefreq}</changefreq>\n"
            f"    <priority>{priority}</priority>\n"
            "  </url>"
        )

    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(xml_items)
        + "\n</urlset>\n"
    )
    return Response(content=xml_body, media_type="application/xml; charset=utf-8")


assets_dir = FRONTEND_DIST_DIR / "assets"
if assets_dir.exists():
    app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")


@app.get("/{full_path:path}")
def serve_frontend(full_path: str, request: Request):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API route not found")

    if FRONTEND_DIST_DIR.exists():
        candidate = (FRONTEND_DIST_DIR / full_path).resolve()
        if (
            full_path
            and candidate.is_file()
            and str(candidate).startswith(str(FRONTEND_DIST_DIR.resolve()))
        ):
            return FileResponse(str(candidate))

        index_file = FRONTEND_DIST_DIR / "index.html"
        if index_file.exists():
            html_text = index_file.read_text(encoding="utf-8")
            base_url = _get_base_url(request)
            lower_path = full_path.strip("/").lower()

            with get_db() as conn:
                merged_categories, _ = _get_merged_categories(conn)
                category_names = [
                    c["label"]
                    for c in merged_categories
                    if c.get("id") and c["id"] != "All"
                ]

                if lower_path.startswith("listing/"):
                    listing_id = full_path.strip("/").split("/", 1)[1]
                    row = _find_animal_row(conn, listing_id)
                    if row:
                        breed_name = row["breed_name"] or "Listing"
                        category_name = row["category"] or "Animals"
                        is_free = bool(row["is_free"]) or int(row["price"] or 0) <= 0
                        price_num = 0 if is_free else int(row["price"] or 0)
                        price_str = "Free" if is_free else f"₹{price_num:,}"
                        area_str = row["area_name"] or ""
                        desc_raw = row["description"] or ""
                        og_desc = f"{price_str} • {area_str}" if area_str else price_str
                        encoded_id = quote(row["id"], safe="")
                        canonical_url = f"{base_url}/Listing/{encoded_id}"

                        meta_block = (
                            f"<title>{html.escape(breed_name)}</title>\n"
                            f'    <meta property="og:type" content="website" />\n'
                            f'    <meta property="og:title" content="{html.escape(breed_name)}" />\n'
                            f'    <meta property="og:description" content="{html.escape(og_desc)}" />\n'
                            f'    <meta property="og:url" content="{canonical_url}" />\n'
                            f'    <meta property="og:image" content="{base_url}/api/og-image/animal/{encoded_id}?v=2" />\n'
                            f'    <meta property="og:image:width" content="220" />\n'
                            f'    <meta property="og:image:height" content="165" />\n'
                            f'    <meta name="twitter:card" content="summary" />'
                        )
                        seo_desc = (
                            f"{breed_name} ({category_name}) - {price_str}"
                            + (f" near {area_str}" if area_str else "")
                            + (f". {desc_raw}" if desc_raw else "")
                        )
                        seo_keywords = ", ".join(
                            dict.fromkeys(
                                [
                                    breed_name,
                                    category_name,
                                    area_str,
                                    "buyanimals",
                                    "buy animals",
                                    "buy",
                                    "animals",
                                ]
                            )
                        )
                        product_ld = {
                            "@context": "https://schema.org",
                            "@type": "Product",
                            "name": breed_name,
                            "category": category_name,
                            "description": seo_desc,
                            "image": f"{base_url}/api/images/{row['image_url'].rsplit('/', 1)[-1]}"
                            if (row["image_url"] or "").startswith("/api/images/")
                            else f"{base_url}{row['image_url']}",
                            "url": canonical_url,
                            "offers": {
                                "@type": "Offer",
                                "priceCurrency": "INR",
                                "price": price_num,
                                "availability": "https://schema.org/InStock",
                                "url": canonical_url,
                            },
                        }
                        seo_block = (
                            f'<link rel="canonical" href="{canonical_url}" />\n'
                            '    <meta name="robots" content="index, follow, max-image-preview:large" />\n'
                            f'    <meta name="description" content="{html.escape(seo_desc)}" />\n'
                            f'    <meta name="keywords" content="{html.escape(seo_keywords)}" />\n'
                            f'    <script type="application/ld+json">{_safe_json_ld(product_ld)}</script>'
                        )
                        fallback = (
                            f"<h1>{html.escape(breed_name)}</h1>"
                            f"<p>{html.escape(seo_desc)}</p>"
                            f'<p><a href="{base_url}/">Browse more on BuyAnimals</a></p>'
                        )
                        page_html = _inject_og_meta(html_text, meta_block)
                        page_html = _inject_seo_meta(page_html, seo_block)
                        page_html = _inject_crawler_fallback(page_html, fallback)
                        return HTMLResponse(content=page_html, status_code=200)

                recent_rows = conn.execute(
                    "SELECT id, breed_name, category, price, is_free, area_name "
                    "FROM animals WHERE is_reported = 0 "
                    "ORDER BY is_user_created DESC, created_at DESC LIMIT 30"
                ).fetchall()

            active_cat = request.query_params.get("category", "").strip()
            canonical_home = (
                f"{base_url}/?category={quote(active_cat, safe='')}"
                if active_cat and active_cat != "All"
                else f"{base_url}/"
            )
            page_title = f"{active_cat} — BuyAnimals" if active_cat and active_cat != "All" else "BuyAnimals"

            site_meta = (
                f"<title>{html.escape(page_title)}</title>\n"
                '    <meta property="og:type" content="website" />\n'
                '    <meta property="og:title" content="BuyAnimals" />\n'
                '    <meta property="og:description" content="Local pets &amp; livestock" />\n'
                f'    <meta property="og:url" content="{canonical_home}" />\n'
                f'    <meta property="og:image" content="{base_url}/api/og-image/site?v=2" />\n'
                '    <meta property="og:image:width" content="180" />\n'
                '    <meta property="og:image:height" content="180" />\n'
                '    <meta name="twitter:card" content="summary" />'
            )

            all_keywords = [
                "buyanimals",
                "buy animals",
                "buy",
                "animals",
                "pets",
                "livestock",
                "adopt animals",
                "free adoption",
                "farm animals",
                *category_names,
            ]
            home_desc = (
                f"Buy, sell, and adopt {active_cat} nearby on BuyAnimals — direct local animal & livestock marketplace."
                if active_cat and active_cat != "All"
                else "BuyAnimals — Buy, sell, and adopt animals, pets, and livestock near you ("
                + ", ".join(category_names[:12])
                + ")."
            )
            site_ld = {
                "@context": "https://schema.org",
                "@graph": [
                    {
                        "@type": "WebSite",
                        "name": "BuyAnimals",
                        "alternateName": ["Buy Animals", "BuyAnimals Marketplace"],
                        "url": f"{base_url}/",
                        "description": home_desc,
                    },
                    {
                        "@type": "Organization",
                        "name": "BuyAnimals",
                        "url": f"{base_url}/",
                        "logo": f"{base_url}/buyanimals-logo.png",
                        "email": "gamyam.app.pvtltd@gmail.com",
                    },
                    {
                        "@type": "ItemList",
                        "name": f"{active_cat} Listings" if active_cat else "Nearby Animal Listings",
                        "numberOfItems": len(recent_rows),
                        "itemListElement": [
                            {
                                "@type": "ListItem",
                                "position": idx + 1,
                                "name": r["breed_name"],
                                "url": f"{base_url}/Listing/{quote(r['id'], safe='')}",
                            }
                            for idx, r in enumerate(recent_rows[:15])
                        ],
                    },
                ],
            }
            seo_robots = (
                "noindex, nofollow"
                if lower_path.startswith(("dashboard", "profile", "edit/"))
                else "index, follow, max-image-preview:large"
            )
            home_seo_block = (
                f'<link rel="canonical" href="{canonical_home}" />\n'
                f'    <meta name="robots" content="{seo_robots}" />\n'
                f'    <meta name="description" content="{html.escape(home_desc)}" />\n'
                f'    <meta name="keywords" content="{html.escape(", ".join(dict.fromkeys(all_keywords)))}" />\n'
                f'    <script type="application/ld+json">{_safe_json_ld(site_ld)}</script>'
            )
            cat_links = "".join(
                f'<li><a href="/?category={quote(c, safe="")}">{html.escape(c)}</a></li>'
                for c in category_names
            )
            listing_links = "".join(
                f'<li><a href="/Listing/{quote(r["id"], safe="")}">{html.escape(r["breed_name"])} ({html.escape(r["category"])})</a></li>'
                for r in recent_rows
            )
            home_fallback = (
                f"<h1>BuyAnimals — Buy, Sell &amp; Adopt Animals Near You</h1>"
                f"<p>{html.escape(home_desc)}</p>"
                f"<ul>{cat_links}</ul>"
                f"<ul>{listing_links}</ul>"
            )

            page_html = _inject_og_meta(html_text, site_meta)
            page_html = _inject_seo_meta(page_html, home_seo_block)
            page_html = _inject_crawler_fallback(page_html, home_fallback)
            return HTMLResponse(content=page_html, status_code=200)

    return HTMLResponse(
        content=(
            "<h2>BuyAnimals Backend is running</h2>"
            "<p>Build the React frontend first: <code>cd BuyAnimals && npm run build</code></p>"
        ),
        status_code=200,
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    is_dev = os.environ.get("RENDER", "").lower() != "true"
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=is_dev)
