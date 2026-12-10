from __future__ import annotations

import html
import io
import json
import os
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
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

    animals = [row_to_animal(r) for r in animal_rows]
    users = [row_to_profile(r) for r in user_rows]
    custom_categories = [dict(r) for r in category_rows]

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


def _inject_og_meta(html_text: str, meta_block: str) -> str:
    pattern = re.compile(
        r"<!-- OG_META_START -->.*?<!-- OG_META_END -->", re.DOTALL
    )
    if pattern.search(html_text):
        return pattern.sub(lambda _m: meta_block, html_text, count=1)
    return html_text.replace("</head>", f"{meta_block}\n</head>", 1)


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

            if lower_path.startswith("listing/"):
                listing_id = full_path.strip("/").split("/", 1)[1]
                with get_db() as conn:
                    row = conn.execute(
                        "SELECT id, breed_name, price, is_free, area_name FROM animals WHERE id = ?",
                        (listing_id,),
                    ).fetchone()
                if row:
                    breed_name = html.escape(row["breed_name"] or "Listing")
                    is_free = bool(row["is_free"]) or int(row["price"] or 0) <= 0
                    price_str = (
                        "Free" if is_free else f"₹{int(row['price'] or 0):,}"
                    )
                    area_str = html.escape(row["area_name"] or "")
                    desc = f"{price_str} • {area_str}" if area_str else price_str
                    encoded_id = quote(row["id"], safe="")
                    meta_block = (
                        f"<title>{breed_name}</title>\n"
                        f'    <meta property="og:type" content="website" />\n'
                        f'    <meta property="og:title" content="{breed_name}" />\n'
                        f'    <meta property="og:description" content="{html.escape(desc)}" />\n'
                        f'    <meta property="og:url" content="{base_url}/Listing/{encoded_id}" />\n'
                        f'    <meta property="og:image" content="{base_url}/api/og-image/animal/{encoded_id}?v=2" />\n'
                        f'    <meta property="og:image:width" content="220" />\n'
                        f'    <meta property="og:image:height" content="165" />\n'
                        f'    <meta name="twitter:card" content="summary" />'
                    )
                    return HTMLResponse(
                        content=_inject_og_meta(html_text, meta_block),
                        status_code=200,
                    )

            site_meta = (
                "<title>BuyAnimals</title>\n"
                '    <meta property="og:type" content="website" />\n'
                '    <meta property="og:title" content="BuyAnimals" />\n'
                '    <meta property="og:description" content="Local pets &amp; livestock" />\n'
                f'    <meta property="og:url" content="{base_url}/" />\n'
                f'    <meta property="og:image" content="{base_url}/api/og-image/site?v=2" />\n'
                '    <meta property="og:image:width" content="180" />\n'
                '    <meta property="og:image:height" content="180" />\n'
                '    <meta name="twitter:card" content="summary" />'
            )
            return HTMLResponse(
                content=_inject_og_meta(html_text, site_meta),
                status_code=200,
            )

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
