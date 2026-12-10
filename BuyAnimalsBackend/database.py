from __future__ import annotations

import base64
import json
import mimetypes
import os
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Generator

BACKEND_DIR = Path(__file__).resolve().parent
DB_PATH = BACKEND_DIR / "buyanimals.db"
FRONTEND_DIST_DIR = BACKEND_DIR.parent / "BuyAnimals" / "dist"
SAMPLE_IMAGES_DIR = BACKEND_DIR / "sample_images"


def _resolve_database_url() -> str:
    raw = os.environ.get("DATABASE_URL", "").strip()
    if raw.startswith("postgres://"):
        return "postgresql://" + raw[len("postgres://") :]
    return raw


DATABASE_URL = _resolve_database_url()
IS_POSTGRES = bool(DATABASE_URL)

if IS_POSTGRES:
    import psycopg
    from psycopg.rows import dict_row


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _adapt_sql_placeholders(sql: str) -> str:
    """Translate SQLite '?' placeholders to PostgreSQL '%s' and escape literal '%'."""
    if not IS_POSTGRES:
        return sql
    parts = re.split(r"('(?:[^']|'')*')", sql)
    for idx in range(len(parts)):
        # Escape any literal '%' (e.g. inside LIKE 'sample-%') for psycopg parameter parsing
        parts[idx] = parts[idx].replace("%", "%%")
        if idx % 2 == 0:
            parts[idx] = parts[idx].replace("?", "%s")
    return "".join(parts)


class DbConnection:
    """Thin uniform wrapper around sqlite3.Connection and psycopg.Connection."""

    def __init__(self, raw_conn: Any, is_postgres: bool) -> None:
        self._conn = raw_conn
        self.is_postgres = is_postgres

    def execute(self, sql: str, params: tuple[Any, ...] | list[Any] | None = None):
        if self.is_postgres:
            if not params:
                return self._conn.execute(sql)
            return self._conn.execute(_adapt_sql_placeholders(sql), params)
        return self._conn.execute(sql, () if params is None else params)

    def commit(self) -> None:
        self._conn.commit()

    def rollback(self) -> None:
        self._conn.rollback()

    def close(self) -> None:
        self._conn.close()


@contextmanager
def get_db() -> Generator[DbConnection, None, None]:
    if IS_POSTGRES:
        raw_conn = psycopg.connect(DATABASE_URL, row_factory=dict_row)
    else:
        raw_conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        raw_conn.row_factory = sqlite3.Row

    conn = DbConnection(raw_conn, IS_POSTGRES)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def to_db_binary(raw_bytes: bytes) -> Any:
    return bytes(raw_bytes) if IS_POSTGRES else sqlite3.Binary(raw_bytes)


def get_db_engine_label() -> str:
    return "PostgreSQL" if IS_POSTGRES else "SQLite"


def get_db_size_bytes(conn: DbConnection) -> int:
    if IS_POSTGRES:
        row = conn.execute(
            "SELECT pg_database_size(current_database()) AS size_bytes"
        ).fetchone()
        return int(row["size_bytes"] or 0) if row else 0
    return DB_PATH.stat().st_size if DB_PATH.exists() else 0


def init_db() -> None:
    binary_col = "BYTEA" if IS_POSTGRES else "BLOB"
    float_col = "DOUBLE PRECISION" if IS_POSTGRES else "REAL"

    ddl_statements = [
        f"""
        CREATE TABLE IF NOT EXISTS images (
            id TEXT PRIMARY KEY,
            mime_type TEXT NOT NULL,
            data {binary_col} NOT NULL,
            is_sample INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )
        """,
        f"""
        CREATE TABLE IF NOT EXISTS animals (
            id TEXT PRIMARY KEY,
            breed_name TEXT NOT NULL,
            category TEXT NOT NULL,
            price INTEGER NOT NULL DEFAULT 0,
            is_free INTEGER NOT NULL DEFAULT 0,
            phone TEXT NOT NULL,
            whatsapp TEXT NOT NULL,
            image_url TEXT NOT NULL,
            lat {float_col} NOT NULL,
            lng {float_col} NOT NULL,
            area_name TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            quantity INTEGER NOT NULL DEFAULT 1,
            delivery_option TEXT NOT NULL DEFAULT 'Buyer Should Manage',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            is_user_created INTEGER NOT NULL DEFAULT 0,
            is_reported INTEGER NOT NULL DEFAULT 0,
            report_reason TEXT NOT NULL DEFAULT '',
            reported_at TEXT,
            resolution_note TEXT NOT NULL DEFAULT '',
            resolved_at TEXT,
            report_history_json TEXT NOT NULL DEFAULT '[]'
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS custom_categories (
            id TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            emoji TEXT NOT NULL DEFAULT '🐾',
            description TEXT NOT NULL DEFAULT 'Custom category',
            created_at TEXT NOT NULL
        )
        """,
        f"""
        CREATE TABLE IF NOT EXISTS user_profiles (
            phone_key TEXT PRIMARY KEY,
            phone TEXT NOT NULL,
            name TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            photo_url TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            last_location_area TEXT NOT NULL DEFAULT '',
            last_lat {float_col},
            last_lng {float_col},
            location_updated_at TEXT,
            logged_in_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS app_metrics (
            metric_key TEXT PRIMARY KEY,
            metric_value BIGINT NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS site_visits (
            id TEXT PRIMARY KEY,
            visitor_id TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT '',
            page_path TEXT NOT NULL DEFAULT '/',
            area_name TEXT NOT NULL DEFAULT '',
            device_type TEXT NOT NULL DEFAULT 'Desktop',
            user_agent TEXT NOT NULL DEFAULT '',
            visited_at TEXT NOT NULL
        )
        """,
    ]

    with get_db() as conn:
        if not IS_POSTGRES:
            conn.execute("PRAGMA journal_mode=WAL")

        for stmt in ddl_statements:
            conn.execute(stmt)

        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_site_visits_visited_at ON site_visits (visited_at DESC)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_site_visits_visitor_id ON site_visits (visitor_id)"
        )

        # Safely migrate existing user_profiles table if created before location tracking
        if IS_POSTGRES:
            cols_rows = conn.execute(
                """
                SELECT column_name AS name
                FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'user_profiles'
                """
            ).fetchall()
            existing_cols = {r["name"] for r in cols_rows}
        else:
            cols_rows = conn.execute("PRAGMA table_info(user_profiles)").fetchall()
            existing_cols = {r["name"] for r in cols_rows}

        migrations = [
            ("last_location_area", "TEXT NOT NULL DEFAULT ''"),
            ("last_lat", float_col),
            ("last_lng", float_col),
            ("location_updated_at", "TEXT"),
        ]
        for col_name, col_def in migrations:
            if col_name not in existing_cols:
                conn.execute(
                    f"ALTER TABLE user_profiles ADD COLUMN {col_name} {col_def}"
                )

        # Safely migrate existing animals table for quantity and delivery_option
        if IS_POSTGRES:
            animal_cols_rows = conn.execute(
                """
                SELECT column_name AS name
                FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'animals'
                """
            ).fetchall()
            existing_animal_cols = {r["name"] for r in animal_cols_rows}
        else:
            animal_cols_rows = conn.execute("PRAGMA table_info(animals)").fetchall()
            existing_animal_cols = {r["name"] for r in animal_cols_rows}

        animal_migrations = [
            ("quantity", "INTEGER NOT NULL DEFAULT 1"),
            ("delivery_option", "TEXT NOT NULL DEFAULT 'Buyer Should Manage'"),
        ]
        for col_name, col_def in animal_migrations:
            if col_name not in existing_animal_cols:
                conn.execute(
                    f"ALTER TABLE animals ADD COLUMN {col_name} {col_def}"
                )


def normalize_phone_key(phone: str) -> str:
    digits = "".join(ch for ch in str(phone or "") if ch.isdigit())
    return digits[-10:] if len(digits) >= 10 else digits


def record_api_metrics(month_key: str, response_bytes: int) -> None:
    """Increment total API calls, monthly API calls, and monthly outbound bytes."""
    now_iso = utc_now_iso()
    entries = [
        ("api_calls_total", 1),
        (f"api_calls_{month_key}", 1),
        (f"api_bytes_{month_key}", max(0, int(response_bytes))),
    ]
    with get_db() as conn:
        for metric_key, delta in entries:
            conn.execute(
                """
                INSERT INTO app_metrics (metric_key, metric_value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(metric_key) DO UPDATE SET
                    metric_value = app_metrics.metric_value + excluded.metric_value,
                    updated_at = excluded.updated_at
                """,
                (metric_key, delta, now_iso),
            )


def get_api_metrics(conn: DbConnection, month_key: str) -> dict[str, int]:
    keys = (
        "api_calls_total",
        f"api_calls_{month_key}",
        f"api_bytes_{month_key}",
    )
    rows = conn.execute(
        "SELECT metric_key, metric_value FROM app_metrics WHERE metric_key IN (?, ?, ?)",
        keys,
    ).fetchall()
    values = {r["metric_key"]: int(r["metric_value"] or 0) for r in rows}
    return {
        "apiCallsTotal": values.get("api_calls_total", 0),
        "apiCallsMonth": values.get(f"api_calls_{month_key}", 0),
        "apiBandwidthBytesMonth": values.get(f"api_bytes_{month_key}", 0),
    }


def store_data_url_image(conn: DbConnection, image_input: str) -> str:
    """Persist a base64 data URL image in the database and return its /api/images/{id} URL."""
    if not image_input:
        return ""
    if image_input.startswith("/api/images/") or image_input.startswith("/samples/"):
        return image_input

    if image_input.startswith("data:"):
        header, _, encoded = image_input.partition(",")
        mime_type = "image/jpeg"
        if ";" in header:
            mime_candidate = header[5:].split(";")[0].strip()
            if mime_candidate.startswith("image/"):
                mime_type = mime_candidate
        raw_bytes = base64.b64decode(encoded)
    else:
        mime_type = "image/jpeg"
        raw_bytes = base64.b64decode(image_input)

    ext = mimetypes.guess_extension(mime_type) or ".jpg"
    if ext == ".jpe":
        ext = ".jpg"
    image_id = f"img-{uuid.uuid4().hex[:16]}{ext}"

    conn.execute(
        """
        INSERT INTO images (id, mime_type, data, is_sample, created_at)
        VALUES (?, ?, ?, 0, ?)
        """,
        (image_id, mime_type, to_db_binary(raw_bytes), utc_now_iso()),
    )
    return f"/api/images/{image_id}"


def row_to_animal(row: Any) -> dict[str, Any]:
    try:
        report_history = json.loads(row["report_history_json"] or "[]")
    except json.JSONDecodeError:
        report_history = []

    return {
        "id": row["id"],
        "breedName": row["breed_name"],
        "category": row["category"],
        "price": row["price"],
        "isFree": bool(row["is_free"]),
        "phone": row["phone"],
        "whatsapp": row["whatsapp"],
        "image": row["image_url"],
        "lat": row["lat"],
        "lng": row["lng"],
        "areaName": row["area_name"],
        "description": row["description"],
        "quantity": int(row["quantity"] or 1) if "quantity" in row.keys() else 1,
        "deliveryOption": (
            row["delivery_option"] or "Buyer Should Manage"
            if "delivery_option" in row.keys()
            else "Buyer Should Manage"
        ),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "isUserCreated": bool(row["is_user_created"]),
        "isReported": bool(row["is_reported"]),
        "reportReason": row["report_reason"],
        "reportedAt": row["reported_at"],
        "resolutionNote": row["resolution_note"],
        "resolvedAt": row["resolved_at"],
        "reportHistory": report_history,
    }


def row_to_profile(row: Any) -> dict[str, Any]:
    return {
        "phone": row["phone"],
        "name": row["name"],
        "email": row["email"],
        "photo": row["photo_url"],
        "description": row["description"],
        "lastLocationArea": row["last_location_area"] or "",
        "lastLat": row["last_lat"],
        "lastLng": row["last_lng"],
        "locationUpdatedAt": row["location_updated_at"],
        "loggedInAt": row["logged_in_at"],
        "updatedAt": row["updated_at"],
    }
