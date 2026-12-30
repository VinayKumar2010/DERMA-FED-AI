"""User signup and short-lived JWT authentication for DERMA-FED AI."""

from __future__ import annotations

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
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter()
_DB_PATH = Path(os.environ.get("DERMA_AUTH_DB_PATH", str(Path.home() / "AppData" / "Local" / "DERMA-FED-AI" / "app.db")))
_SECRET_PATH = Path(os.environ.get("DERMA_JWT_SECRET_PATH", str(Path.home() / "AppData" / "Local" / "DERMA-FED-AI" / "derma_jwt_secret")))
_DUMMY_HASH_PATH = Path(os.environ.get("DERMA_DUMMY_HASH_PATH", str(Path.home() / "AppData" / "Local" / "DERMA-FED-AI" / "derma_dummy_hash")))
_ALGORITHM = "HS256"
_TOKEN_MINUTES = 60
_hasher = PasswordHasher()
_lock = threading.Lock()
_windows: dict[str, deque[float]] = defaultdict(deque)
_email_pattern = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$")


class AuthInput(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=10, max_length=128)


def _client_ip(request: Request) -> str:
    # Reuse the router's trusted-proxy-aware IP resolver.
    from backend.api.router import _extract_client_ip
    return _extract_client_ip(request)


def _limit(key: str, maximum: int, seconds: int) -> None:
    now = time.monotonic()
    with _lock:
        window = _windows[key]
        while window and window[0] <= now - seconds:
            window.popleft()
        if len(window) >= maximum:
            raise HTTPException(429, "Too many attempts. Please try again later.")
        window.append(now)


@contextmanager
def _db():
    if not _DB_PATH.is_file():
        raise HTTPException(503, "Authentication database unavailable.")
    connection = sqlite3.connect(_DB_PATH, timeout=5)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA busy_timeout=5000")
    try:
        yield connection
    finally:
        connection.close()


def _secret() -> str:
    try:
        value = _SECRET_PATH.read_text(encoding="utf-8").strip()
    except OSError:
        value = ""
    if len(value) < 40:
        raise HTTPException(503, "Authentication service unavailable.")
    return value


def _issue_token(user_id: int, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "iat": now,
        "exp": now + timedelta(minutes=_TOKEN_MINUTES),
        "iss": "derma-fed-ai",
    }
    return jwt.encode(payload, _secret(), algorithm=_ALGORITHM)


def verify_user_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            _secret(),
            algorithms=[_ALGORITHM],
            issuer="derma-fed-ai",
            options={"require": ["sub", "iat", "exp", "iss"]},
        )
        user_id = int(payload["sub"])
        with _db() as db:
            user = db.execute(
                "SELECT id, email, is_active FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        if not user or not user["is_active"]:
            raise ValueError("Inactive user")
        return {"id": user["id"], "email": user["email"]}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "Invalid or expired access token.")


@router.post("/signup", status_code=201)
def signup(data: AuthInput, request: Request):
    ip = _client_ip(request)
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
                "INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)",
                (email, password_hash, created_at),
            )
            user_id = cursor.lastrowid
            db.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(409, "An account with this email already exists.")
    except sqlite3.Error:
        raise HTTPException(503, "Account service temporarily unavailable.")

    return {
        "access_token": _issue_token(user_id, email),
        "token_type": "bearer",
        "expires_in": _TOKEN_MINUTES * 60,
        "user": {"id": user_id, "email": email},
    }


@router.post("/login")
def login(data: AuthInput, request: Request):
    ip = _client_ip(request)
    key = f"login:{ip}"
    _limit(key, 20, 900)

    email = data.email.strip().lower()
    try:
        with _db() as db:
            user = db.execute(
                "SELECT id, email, password_hash, is_active FROM users WHERE email = ?",
                (email,),
            ).fetchone()
    except sqlite3.Error:
        raise HTTPException(503, "Authentication service temporarily unavailable.")

    valid = False
    try:
        if user and user["is_active"]:
            valid = _hasher.verify(user["password_hash"], data.password)
        else:
            dummy_hash = _DUMMY_HASH_PATH.read_text(encoding="utf-8").strip()
            _hasher.verify(dummy_hash, data.password)
    except (VerifyMismatchError, VerificationError, ValueError, OSError):
        valid = False

    if not valid:
        _limit(f"login-fail:{ip}", 5, 900)
        raise HTTPException(401, "Invalid email or password.")

    with _lock:
        _windows.pop(f"login-fail:{ip}", None)

    return {
        "access_token": _issue_token(user["id"], user["email"]),
        "token_type": "bearer",
        "expires_in": _TOKEN_MINUTES * 60,
        "user": {"id": user["id"], "email": user["email"]},
    }


@router.get("/me")
def me(request: Request):
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise HTTPException(401, "Bearer access token required.")
    return {"user": verify_user_token(header[7:].strip())}
