"""User signup, short-lived JWT authentication, token versioning, and security audit logging for DERMA-FED AI."""

from __future__ import annotations

import json
import os
import re
from contextlib import contextmanager
import sqlite3
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from fastapi import APIRouter, Depends, HTTPException, Path as FastAPIPath, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StrictStr, field_validator

router = APIRouter()
_DEFAULT_DB_PATH = str(Path.home() / "AppData" / "Local" / "DERMA-FED-AI" / "app.db")
_DEFAULT_SECRET_PATH = str(Path.home() / "AppData" / "Local" / "DERMA-FED-AI" / "derma_jwt_secret")
_DEFAULT_DUMMY_HASH_PATH = str(Path.home() / "AppData" / "Local" / "DERMA-FED-AI" / "derma_dummy_hash")
_DB_PATH = Path(os.environ.get("DERMA_AUTH_DB_PATH", _DEFAULT_DB_PATH))
_SECRET_PATH = Path(os.environ.get("DERMA_JWT_SECRET_PATH", _DEFAULT_SECRET_PATH))
_DUMMY_HASH_PATH = Path(os.environ.get("DERMA_DUMMY_HASH_PATH", _DEFAULT_DUMMY_HASH_PATH))

_ALGORITHM = "HS256"
_TOKEN_ISSUER = "derma-fed-ai"
_TOKEN_MINUTES = 60
_hasher = PasswordHasher()
_lock = threading.Lock()
_schema_lock = threading.Lock()
_windows: dict[str, deque[float]] = defaultdict(deque)
_email_pattern = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$")

_USERS_EXTRA_COLUMNS: tuple[tuple[str, str], ...] = (
    ("display_name", "TEXT"),
    ("institution", "TEXT"),
    ("clinical_role", "TEXT"),
    ("token_version", "INTEGER NOT NULL DEFAULT 1"),
    ("updated_at", "TEXT"),
)


class AuthInput(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=10, max_length=128)


class ChangePasswordInput(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=10, max_length=128)


class ProfileUpdateInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: StrictStr | None = None
    institution: StrictStr | None = None
    clinical_role: StrictStr | None = None

    @field_validator("display_name", "institution", "clinical_role")
    @classmethod
    def _validate_profile_text(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        if re.search(r"[\x00-\x1f\x7f]", value):
            raise ValueError(f"{info.field_name} contains invalid control characters.")
        if len(value) > 0 and not value.strip():
            raise ValueError(f"{info.field_name} cannot contain only whitespace.")
        cleaned = value.strip()
        if not cleaned:
            return None
        max_len = 120 if info.field_name == "institution" else 80
        if len(cleaned) > max_len:
            raise ValueError(f"{info.field_name} must be at most {max_len} characters.")
        return cleaned


def _serialize_user_profile(row: sqlite3.Row) -> dict:
    return {
        "id": int(row["id"]),
        "email": row["email"],
        "display_name": row["display_name"],
        "institution": row["institution"],
        "clinical_role": row["clinical_role"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _resolve_db_path() -> Path:
    env_val = os.environ.get("DERMA_AUTH_DB_PATH", "").strip()
    return Path(env_val) if env_val else _DB_PATH


def _resolve_secret_path() -> Path:
    env_val = os.environ.get("DERMA_JWT_SECRET_PATH", "").strip()
    return Path(env_val) if env_val else _SECRET_PATH


def _resolve_dummy_hash_path() -> Path:
    env_val = os.environ.get("DERMA_DUMMY_HASH_PATH", "").strip()
    return Path(env_val) if env_val else _DUMMY_HASH_PATH


def _client_ip(request: Request) -> str:
    # Reuse the router's trusted-proxy-aware IP resolver.
    from backend.api.router import _extract_client_ip

    raw = str(_extract_client_ip(request) or "unknown").strip()
    cleaned = re.sub(r"[^0-9a-fA-F:.\-]", "", raw)[:64]
    return cleaned or "unknown"


def _user_agent(request: Request) -> str:
    raw = str(request.headers.get("user-agent", "") or "")
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", " ", raw).strip()[:200]
    return cleaned or "unknown"


def _limit(key: str, maximum: int, seconds: int) -> None:
    now = time.monotonic()
    with _lock:
        window = _windows[key]
        while window and window[0] <= now - seconds:
            window.popleft()
        if len(window) >= maximum:
            raise HTTPException(429, "Too many attempts. Please try again later.")
        window.append(now)


def ensure_auth_schema(connection: sqlite3.Connection) -> None:
    """Safely and idempotently upgrades users table columns and creates security_events index/table."""
    with _schema_lock:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                display_name TEXT,
                institution TEXT,
                clinical_role TEXT,
                token_version INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT
            )
            """
        )
        existing_cols = {
            row["name"] if isinstance(row, sqlite3.Row) else row[1]
            for row in connection.execute("PRAGMA table_info(users)").fetchall()
        }
        for col_name, col_def in _USERS_EXTRA_COLUMNS:
            if col_name not in existing_cols:
                connection.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}")

        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS security_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                event_type TEXT NOT NULL,
                ip_address TEXT NOT NULL,
                user_agent TEXT NOT NULL,
                success INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
            )
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_security_events_user_created
            ON security_events (user_id, created_at DESC)
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS user_analyses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                report_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                pred_code TEXT NOT NULL,
                pred_full TEXT NOT NULL,
                pred_dist REAL NOT NULL,
                summary_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_user_analyses_user_created
            ON user_analyses (user_id, created_at DESC)
            """
        )
        connection.commit()


def init_auth_db(db_path: Path | str | None = None) -> Path:
    """Explicitly initializes an isolated or local SQLite auth database with the latest schema."""
    target = Path(db_path) if db_path is not None else _resolve_db_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(target, timeout=5)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA busy_timeout=5000")
    connection.execute("PRAGMA foreign_keys=ON")
    try:
        ensure_auth_schema(connection)
    finally:
        connection.close()
    return target


@contextmanager
def _db():
    db_path = _resolve_db_path()
    if not db_path.is_file():
        raise HTTPException(503, "Authentication database unavailable.")
    connection = sqlite3.connect(db_path, timeout=5)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA busy_timeout=5000")
    connection.execute("PRAGMA foreign_keys=ON")
    try:
        ensure_auth_schema(connection)
        yield connection
    finally:
        connection.close()


def _record_security_event(
    connection: sqlite3.Connection,
    *,
    user_id: int | None,
    event_type: str,
    ip_address: str,
    user_agent: str,
    success: bool,
    created_at: str | None = None,
) -> None:
    ts = created_at or datetime.now(timezone.utc).isoformat()
    connection.execute(
        """
        INSERT INTO security_events (user_id, event_type, ip_address, user_agent, success, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (user_id, event_type, ip_address, user_agent, 1 if success else 0, ts),
    )


def _secret() -> str:
    try:
        value = _resolve_secret_path().read_text(encoding="utf-8").strip()
    except OSError:
        value = ""
    if len(value) < 40:
        raise HTTPException(503, "Authentication service unavailable.")
    return value


def _issue_token(user_id: int, email: str, token_version: int = 1) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "ver": int(token_version),
        "iat": now,
        "exp": now + timedelta(minutes=_TOKEN_MINUTES),
        "iss": _TOKEN_ISSUER,
    }
    return jwt.encode(payload, _secret(), algorithm=_ALGORITHM)


def verify_user_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            _secret(),
            algorithms=[_ALGORITHM],
            issuer=_TOKEN_ISSUER,
            options={"require": ["sub", "iat", "exp", "iss", "ver"]},
        )
        token_ver = payload.get("ver")
        if not isinstance(token_ver, int) or isinstance(token_ver, bool) or token_ver < 1:
            raise ValueError("Invalid token version")

        user_id = int(payload["sub"])
        with _db() as db:
            user = db.execute(
                "SELECT id, email, is_active, token_version FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        if not user or not user["is_active"]:
            raise ValueError("Inactive user")
        db_ver = int(user["token_version"] if user["token_version"] is not None else 1)
        if db_ver != token_ver:
            raise ValueError("Token invalidated")
        return {"id": user["id"], "email": user["email"], "token_version": db_ver}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "Invalid or expired access token.")


def get_current_jwt_user(request: Request) -> dict:
    """Enforces Bearer JWT-only authentication on user-account management endpoints."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise HTTPException(401, "Bearer access token required.")
    token = header[7:].strip()
    if not token:
        raise HTTPException(401, "Bearer access token required.")
    return verify_user_token(token)


@router.post("/signup", status_code=201)
def signup(data: AuthInput, request: Request):
    ip = _client_ip(request)
    ua = _user_agent(request)
    _limit(f"signup:{ip}", 3, 3600)

    email = data.email.strip().lower()
    if not _email_pattern.fullmatch(email):
        raise HTTPException(422, "Please provide a valid email address.")
    if len(data.password) < 10:
        raise HTTPException(422, "Password must contain at least 10 characters.")

    password_hash = _hasher.hash(data.password)
    created_at = datetime.now(timezone.utc).isoformat()

    try:
        with _db() as db:
            cursor = db.execute(
                """
                INSERT INTO users (email, password_hash, created_at, token_version, updated_at)
                VALUES (?, ?, ?, 1, ?)
                """,
                (email, password_hash, created_at, created_at),
            )
            user_id = cursor.lastrowid
            _record_security_event(
                db,
                user_id=user_id,
                event_type="signup",
                ip_address=ip,
                user_agent=ua,
                success=True,
                created_at=created_at,
            )
            db.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(409, "An account with this email already exists.")
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    return {
        "access_token": _issue_token(user_id, email, token_version=1),
        "token_type": "bearer",
        "expires_in": _TOKEN_MINUTES * 60,
        "user": {"id": user_id, "email": email},
    }


@router.post("/login")
def login(data: AuthInput, request: Request):
    ip = _client_ip(request)
    ua = _user_agent(request)
    key = f"login:{ip}"
    _limit(key, 20, 900)

    email = data.email.strip().lower()
    try:
        with _db() as db:
            user = db.execute(
                "SELECT id, email, password_hash, is_active, token_version FROM users WHERE email = ?",
                (email,),
            ).fetchone()
    except sqlite3.Error:
        raise HTTPException(503, "Authentication service temporarily unavailable.")

    valid = False
    try:
        if user and user["is_active"]:
            valid = _hasher.verify(user["password_hash"], data.password)
        else:
            dummy_hash = _resolve_dummy_hash_path().read_text(encoding="utf-8").strip()
            _hasher.verify(dummy_hash, data.password)
    except (VerifyMismatchError, VerificationError, ValueError, OSError):
        valid = False

    if not valid:
        try:
            with _db() as db:
                # Never associate unauthenticated failures with user_id so DB logs cannot leak email existence.
                _record_security_event(
                    db,
                    user_id=None,
                    event_type="login_failed",
                    ip_address=ip,
                    user_agent=ua,
                    success=False,
                )
                db.commit()
        except (HTTPException, sqlite3.Error):
            pass
        _limit(f"login-fail:{ip}", 5, 900)
        raise HTTPException(401, "Invalid email or password.")

    with _lock:
        _windows.pop(f"login-fail:{ip}", None)

    token_version = int(user["token_version"] if user["token_version"] is not None else 1)
    try:
        with _db() as db:
            _record_security_event(
                db,
                user_id=user["id"],
                event_type="login_success",
                ip_address=ip,
                user_agent=ua,
                success=True,
            )
            db.commit()
    except sqlite3.Error:
        raise HTTPException(503, "Authentication service temporarily unavailable.")

    return {
        "access_token": _issue_token(user["id"], user["email"], token_version=token_version),
        "token_type": "bearer",
        "expires_in": _TOKEN_MINUTES * 60,
        "user": {"id": user["id"], "email": user["email"]},
    }


@router.post("/logout")
def logout(request: Request, user: dict = Depends(get_current_jwt_user)):
    ip = _client_ip(request)
    ua = _user_agent(request)
    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        with _db() as db:
            cursor = db.execute(
                """
                UPDATE users
                SET token_version = token_version + 1, updated_at = ?
                WHERE id = ? AND token_version = ? AND is_active = 1
                """,
                (now_iso, user["id"], user["token_version"]),
            )
            if cursor.rowcount != 1:
                raise HTTPException(401, "Invalid or expired access token.")
            _record_security_event(
                db,
                user_id=user["id"],
                event_type="logout",
                ip_address=ip,
                user_agent=ua,
                success=True,
                created_at=now_iso,
            )
            db.commit()
    except HTTPException:
        raise
    except sqlite3.Error:
        raise HTTPException(503, "Authentication service temporarily unavailable.")

    return {"status": "logged_out", "message": "Session terminated."}


@router.post("/change-password")
def change_password(
    data: ChangePasswordInput,
    request: Request,
    user: dict = Depends(get_current_jwt_user),
):
    ip = _client_ip(request)
    ua = _user_agent(request)
    _limit(f"pw-change:{user['id']}:{ip}", 10, 900)

    if len(data.new_password) < 10 or len(data.new_password) > 128:
        raise HTTPException(422, "Password must contain between 10 and 128 characters.")

    try:
        with _db() as db:
            row = db.execute(
                "SELECT id, password_hash, is_active, token_version FROM users WHERE id = ?",
                (user["id"],),
            ).fetchone()
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    if not row or not row["is_active"]:
        raise HTTPException(401, "Invalid or expired access token.")

    try:
        valid_current = _hasher.verify(row["password_hash"], data.current_password)
    except (VerifyMismatchError, VerificationError, ValueError):
        valid_current = False

    if not valid_current:
        raise HTTPException(401, "Current password is incorrect.")

    new_hash = _hasher.hash(data.new_password)
    now_iso = datetime.now(timezone.utc).isoformat()
    expected_ver = int(row["token_version"] if row["token_version"] is not None else 1)

    try:
        with _db() as db:
            cursor = db.execute(
                """
                UPDATE users
                SET password_hash = ?, token_version = token_version + 1, updated_at = ?
                WHERE id = ? AND token_version = ? AND is_active = 1
                """,
                (new_hash, now_iso, user["id"], expected_ver),
            )
            if cursor.rowcount != 1:
                raise HTTPException(401, "Invalid or expired access token.")
            _record_security_event(
                db,
                user_id=user["id"],
                event_type="password_change",
                ip_address=ip,
                user_agent=ua,
                success=True,
                created_at=now_iso,
            )
            db.commit()
    except HTTPException:
        raise
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    return {
        "status": "password_changed",
        "reauth_required": True,
        "message": "Password updated. Please sign in again.",
    }


@router.get("/me")
def me(user: dict = Depends(get_current_jwt_user)):
    try:
        with _db() as db:
            row = db.execute(
                """
                SELECT id, email, display_name, institution, clinical_role, created_at, updated_at
                FROM users
                WHERE id = ? AND is_active = 1
                """,
                (user["id"],),
            ).fetchone()
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    if not row:
        raise HTTPException(401, "Invalid or expired access token.")

    return {"user": _serialize_user_profile(row)}


@router.post("/profile")
def update_profile(
    data: ProfileUpdateInput,
    request: Request,
    user: dict = Depends(get_current_jwt_user),
):
    ip = _client_ip(request)
    _limit(f"profile-update:{user['id']}:{ip}", 30, 300)

    if not data.model_fields_set:
        raise HTTPException(422, "Provide at least one profile field to update.")

    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        with _db() as db:
            existing = db.execute(
                """
                SELECT id, email, display_name, institution, clinical_role, created_at, updated_at
                FROM users
                WHERE id = ? AND is_active = 1
                """,
                (user["id"],),
            ).fetchone()
            if not existing:
                raise HTTPException(401, "Invalid or expired access token.")

            next_display = (
                data.display_name
                if "display_name" in data.model_fields_set
                else existing["display_name"]
            )
            next_institution = (
                data.institution
                if "institution" in data.model_fields_set
                else existing["institution"]
            )
            next_role = (
                data.clinical_role
                if "clinical_role" in data.model_fields_set
                else existing["clinical_role"]
            )

            cursor = db.execute(
                """
                UPDATE users
                SET display_name = ?, institution = ?, clinical_role = ?, updated_at = ?
                WHERE id = ? AND is_active = 1
                """,
                (next_display, next_institution, next_role, now_iso, user["id"]),
            )
            if cursor.rowcount != 1:
                raise HTTPException(401, "Invalid or expired access token.")
            db.commit()

            updated = db.execute(
                """
                SELECT id, email, display_name, institution, clinical_role, created_at, updated_at
                FROM users
                WHERE id = ? AND is_active = 1
                """,
                (user["id"],),
            ).fetchone()
    except HTTPException:
        raise
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    return {"status": "profile_updated", "user": _serialize_user_profile(updated)}


@router.get("/security-events")
def list_security_events(
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10000),
    user: dict = Depends(get_current_jwt_user),
):
    try:
        with _db() as db:
            total_row = db.execute(
                """
                SELECT COUNT(*) AS total
                FROM security_events
                WHERE user_id = ? AND user_id IS NOT NULL
                """,
                (user["id"],),
            ).fetchone()
            total = int(total_row["total"] if total_row else 0)

            rows = db.execute(
                """
                SELECT id, event_type, ip_address, user_agent, success, created_at
                FROM security_events
                WHERE user_id = ? AND user_id IS NOT NULL
                ORDER BY created_at DESC, id DESC
                LIMIT ? OFFSET ?
                """,
                (user["id"], limit, offset),
            ).fetchall()
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    events = [
        {
            "id": int(row["id"]),
            "event_type": row["event_type"],
            "success": bool(row["success"]),
            "timestamp": row["created_at"],
            "ip_address": row["ip_address"],
            "user_agent": row["user_agent"],
        }
        for row in rows
    ]
    return {
        "events": events,
        "pagination": {
            "limit": limit,
            "offset": offset,
            "total": total,
            "has_more": (offset + len(events)) < total,
        },
    }


_FORBIDDEN_SUMMARY_KEYS = frozenset(
    {
        "image_b64",
        "image",
        "raw_bytes",
        "password",
        "password_hash",
        "access_token",
        "token",
        "api_key",
        "secret",
    }
)


def _sanitize_filename_text(filename: str | None) -> str:
    base = os.path.basename(str(filename or "specimen.jpg"))
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", "", base).strip()[:160]
    return cleaned or "specimen.jpg"


def _build_analysis_summary_dict(payload: dict) -> dict:
    """Extracts compact metadata-only summary fields without storing any image bytes or secrets."""
    summary = {}
    for key in (
        "pred_class_idx",
        "relative_proximity",
        "separation_margin",
        "distances",
        "sorted_idxs",
        "rankings",
        "target_layer",
        "domain_validation",
        "quality_advisory",
        "timings",
        "timestamp",
        "engine_mode",
        "is_dual_model",
        "ood_backbone_id",
        "active_classifier_id",
        "model_metadata",
    ):
        if key in payload and payload[key] is not None:
            summary[key] = payload[key]
    return summary


def _safe_parse_summary_json(raw: object) -> dict:
    if not isinstance(raw, str) or not raw.strip():
        return {}
    try:
        parsed = json.loads(raw)
    except (TypeError, ValueError, json.JSONDecodeError):
        return {}
    if not isinstance(parsed, dict):
        return {}
    return {k: v for k, v in parsed.items() if str(k).lower() not in _FORBIDDEN_SUMMARY_KEYS}


def record_user_analysis(user_id: int, payload: dict) -> int:
    """Persists metadata-only inference record strictly scoped to the authenticated JWT user ID."""
    uid = int(user_id)
    report_id = re.sub(r"[\x00-\x1f\x7f]+", "", str(payload.get("report_id") or "")).strip()[:64]
    filename = _sanitize_filename_text(payload.get("filename"))
    pred_code = re.sub(r"[\x00-\x1f\x7f]+", "", str(payload.get("pred_code") or "")).strip()[:16]
    pred_full = re.sub(r"[\x00-\x1f\x7f]+", "", str(payload.get("pred_full") or "")).strip()[:120]
    pred_dist = float(payload.get("pred_dist") or 0.0)
    summary_str = json.dumps(_build_analysis_summary_dict(payload), separators=(",", ":"))
    created_at = datetime.now(timezone.utc).isoformat()

    with _db() as db:
        cursor = db.execute(
            """
            INSERT INTO user_analyses (
                user_id, report_id, filename, pred_code, pred_full, pred_dist, summary_json, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (uid, report_id, filename, pred_code, pred_full, pred_dist, summary_str, created_at),
        )
        db.commit()
        return int(cursor.lastrowid)


@router.get("/history")
def list_user_history(
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10000),
    user: dict = Depends(get_current_jwt_user),
):
    try:
        with _db() as db:
            total_row = db.execute(
                "SELECT COUNT(*) AS total FROM user_analyses WHERE user_id = ?",
                (user["id"],),
            ).fetchone()
            total = int(total_row["total"] if total_row else 0)

            rows = db.execute(
                """
                SELECT id, report_id, filename, pred_code, pred_full, pred_dist, summary_json, created_at
                FROM user_analyses
                WHERE user_id = ?
                ORDER BY created_at DESC, id DESC
                LIMIT ? OFFSET ?
                """,
                (user["id"], limit, offset),
            ).fetchall()
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    items = [
        {
            "id": int(row["id"]),
            "report_id": row["report_id"],
            "filename": row["filename"],
            "pred_code": row["pred_code"],
            "pred_full": row["pred_full"],
            "pred_dist": float(row["pred_dist"]),
            "summary": _safe_parse_summary_json(row["summary_json"]),
            "created_at": row["created_at"],
        }
        for row in rows
    ]
    return {
        "items": items,
        "pagination": {
            "limit": limit,
            "offset": offset,
            "total": total,
            "has_more": (offset + len(items)) < total,
        },
    }


@router.delete("/history/{analysis_id}")
def delete_user_history_item(
    analysis_id: int = FastAPIPath(..., ge=1),
    user: dict = Depends(get_current_jwt_user),
):
    try:
        with _db() as db:
            cursor = db.execute(
                "DELETE FROM user_analyses WHERE id = ? AND user_id = ?",
                (analysis_id, user["id"]),
            )
            db.commit()
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    if cursor.rowcount == 0:
        raise HTTPException(404, "Analysis record not found.")

    return {"status": "deleted", "deleted_id": analysis_id}


@router.delete("/history")
def clear_user_history(user: dict = Depends(get_current_jwt_user)):
    try:
        with _db() as db:
            cursor = db.execute(
                "DELETE FROM user_analyses WHERE user_id = ?",
                (user["id"],),
            )
            db.commit()
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    return {"status": "cleared", "deleted_count": int(cursor.rowcount)}
