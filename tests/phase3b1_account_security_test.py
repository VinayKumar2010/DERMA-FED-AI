"""Isolated account security, token-version, migration, and isolation tests (Phase 3B.1)."""

from __future__ import annotations

import os
import secrets
import sqlite3
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from backend.api import auth as auth_mod
from backend.main import app


class Phase3B1AccountSecurityTest(unittest.TestCase):
    """Covers idempotent schema migration, token versioning, logout, change-password, and strict user isolation."""

    def setUp(self):
        self._orig_env = {
            k: os.environ.get(k)
            for k in (
                "DERMA_ENV",
                "DERMA_AUTH_MODE",
                "DERMA_API_KEY",
                "DERMA_AUTH_DB_PATH",
                "DERMA_JWT_SECRET_PATH",
                "DERMA_DUMMY_HASH_PATH",
            )
        }
        self._tmpdir = tempfile.TemporaryDirectory(prefix="derma_phase3b1_")
        tmp = Path(self._tmpdir.name)
        self.db_path = tmp / "isolated_auth.db"
        self.secret_path = tmp / "jwt_secret"
        self.dummy_hash_path = tmp / "dummy_hash"
        self.secret_path.write_text(secrets.token_hex(32), encoding="utf-8")
        self.dummy_hash_path.write_text(
            PasswordHasher().hash("dummy-timing-guard-password"),
            encoding="utf-8",
        )

        os.environ["DERMA_ENV"] = "development"
        os.environ["DERMA_AUTH_MODE"] = "hybrid"
        os.environ["DERMA_API_KEY"] = "test-operator-key-3b1"
        os.environ["DERMA_AUTH_DB_PATH"] = str(self.db_path)
        os.environ["DERMA_JWT_SECRET_PATH"] = str(self.secret_path)
        os.environ["DERMA_DUMMY_HASH_PATH"] = str(self.dummy_hash_path)

        auth_mod.init_auth_db(self.db_path)
        with auth_mod._lock:
            auth_mod._windows.clear()

        self.client = TestClient(app)

    def tearDown(self):
        with auth_mod._lock:
            auth_mod._windows.clear()
        for k, val in self._orig_env.items():
            if val is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = val
        self._tmpdir.cleanup()

    def _signup(self, email: str, password: str = "StrongPass123!"):
        return self.client.post(
            "/api/auth/signup",
            json={"email": email, "password": password},
            headers={"User-Agent": "TestSuite/1.0\r\nInjected"},
        )

    def _login(self, email: str, password: str):
        return self.client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
            headers={"User-Agent": "LoginClient/2.0"},
        )

    def test_migration_is_idempotent_and_preserves_legacy_users(self):
        legacy_db = Path(self._tmpdir.name) / "legacy_pre3b1.db"
        legacy_hash = PasswordHasher().hash("LegacyPass123!")
        conn = sqlite3.connect(legacy_db)
        conn.execute(
            """
            CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        conn.execute(
            "INSERT INTO users (email, password_hash, created_at, is_active) VALUES (?, ?, ?, 1)",
            ("legacy@example.edu", legacy_hash, "2026-12-30T10:00:00+00:00"),
        )
        conn.commit()
        conn.close()

        os.environ["DERMA_AUTH_DB_PATH"] = str(legacy_db)
        auth_mod.init_auth_db(legacy_db)
        auth_mod.init_auth_db(legacy_db)

        conn = sqlite3.connect(legacy_db)
        conn.row_factory = sqlite3.Row
        try:
            cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
            for expected in ("display_name", "institution", "clinical_role", "token_version", "updated_at"):
                self.assertIn(expected, cols)

            row = conn.execute("SELECT * FROM users WHERE email = ?", ("legacy@example.edu",)).fetchone()
            self.assertIsNotNone(row)
            self.assertEqual(row["password_hash"], legacy_hash)
            self.assertEqual(row["token_version"], 1)

            indexes = {
                row["name"]
                for row in conn.execute("PRAGMA index_list(security_events)").fetchall()
            }
            self.assertIn("idx_security_events_user_created", indexes)
        finally:
            conn.close()

        login_resp = self._login("legacy@example.edu", "LegacyPass123!")
        self.assertEqual(login_resp.status_code, 200)
        claims = jwt.decode(
            login_resp.json()["access_token"],
            self.secret_path.read_text(encoding="utf-8").strip(),
            algorithms=["HS256"],
            issuer="derma-fed-ai",
        )
        self.assertEqual(claims["ver"], 1)
        self.assertEqual(claims["exp"] - claims["iat"], 3600)

    def test_operator_api_key_alone_rejected_and_password_hash_never_returned(self):
        r = self._signup("usera@example.edu", "StrongPassA123!")
        self.assertEqual(r.status_code, 201)
        payload = r.json()
        self.assertNotIn("password_hash", r.text)
        self.assertNotIn("StrongPassA123!", r.text)
        token_a = payload["access_token"]

        api_key_only_headers = {"X-DERMA-API-KEY": "test-operator-key-3b1"}
        self.assertEqual(self.client.get("/api/auth/me", headers=api_key_only_headers).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/logout", headers=api_key_only_headers).status_code, 401)
        self.assertEqual(
            self.client.post(
                "/api/auth/change-password",
                headers=api_key_only_headers,
                json={"current_password": "StrongPassA123!", "new_password": "NewStrongPassA99!"},
            ).status_code,
            401,
        )

        me_resp = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a}"})
        self.assertEqual(me_resp.status_code, 200)
        me_user = me_resp.json()["user"]
        self.assertEqual(me_user["id"], payload["user"]["id"])
        self.assertEqual(me_user["email"], "usera@example.edu")
        for key in ("display_name", "institution", "clinical_role", "created_at", "updated_at"):
            self.assertIn(key, me_user)
        self.assertNotIn("password_hash", me_resp.text)

    def test_logout_invalidates_only_acting_user_tokens(self):
        res_a = self._signup("alice@example.edu", "AlicePass123!")
        res_b = self._signup("bob@example.edu", "BobPass12345!")
        self.assertEqual(res_a.status_code, 201)
        self.assertEqual(res_b.status_code, 201)

        token_a1 = res_a.json()["access_token"]
        token_a2 = self._login("alice@example.edu", "AlicePass123!").json()["access_token"]
        token_b = res_b.json()["access_token"]

        # Tampered / missing token-version claim is rejected fail-closed
        secret = self.secret_path.read_text(encoding="utf-8").strip()
        now = datetime.now(timezone.utc)
        no_ver_jwt = jwt.encode(
            {
                "sub": str(res_a.json()["user"]["id"]),
                "email": "alice@example.edu",
                "iat": now,
                "exp": now + timedelta(minutes=60),
                "iss": "derma-fed-ai",
            },
            secret,
            algorithm="HS256",
        )
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {no_ver_jwt}"}).status_code,
            401,
        )

        logout_resp = self.client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token_a1}"})
        self.assertEqual(logout_resp.status_code, 200)

        # All previously issued tokens for Alice are now invalidated; Bob stays unaffected
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a1}"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a2}"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_b}"}).status_code,
            200,
        )

        # Re-login issues token with incremented version
        relogin = self._login("alice@example.edu", "AlicePass123!")
        self.assertEqual(relogin.status_code, 200)
        new_claims = jwt.decode(relogin.json()["access_token"], secret, algorithms=["HS256"], issuer="derma-fed-ai")
        self.assertEqual(new_claims["ver"], 2)

    def test_change_password_isolation_validation_and_token_invalidation(self):
        res_a = self._signup("carol@example.edu", "CarolInit123!")
        res_b = self._signup("dave@example.edu", "DaveInit1234!")
        token_a = res_a.json()["access_token"]
        token_b = res_b.json()["access_token"]

        # Wrong current password rejected without mutating hash or token_version
        bad_pw = self.client.post(
            "/api/auth/change-password",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"current_password": "WrongPassword!", "new_password": "CarolNewPass999!"},
        )
        self.assertEqual(bad_pw.status_code, 401)
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code,
            200,
        )
        self.assertEqual(self._login("carol@example.edu", "CarolInit123!").status_code, 200)

        # Too-short new password rejected (10-128 policy)
        short_pw = self.client.post(
            "/api/auth/change-password",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"current_password": "CarolInit123!", "new_password": "short"},
        )
        self.assertEqual(short_pw.status_code, 422)

        # Carol cannot modify Dave's account (only Carol's authenticated user ID is ever targeted)
        ok_pw = self.client.post(
            "/api/auth/change-password",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"current_password": "CarolInit123!", "new_password": "CarolUpdated123!"},
        )
        self.assertEqual(ok_pw.status_code, 200)
        self.assertTrue(ok_pw.json()["reauth_required"])
        self.assertNotIn("access_token", ok_pw.json())
        self.assertNotIn("CarolUpdated123!", ok_pw.text)
        self.assertNotIn("password_hash", ok_pw.text)

        # Old token for Carol invalidated; Dave's token and password untouched
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code,
            401,
        )
        self.assertEqual(self._login("carol@example.edu", "CarolInit123!").status_code, 401)
        self.assertEqual(self._login("carol@example.edu", "CarolUpdated123!").status_code, 200)
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_b}"}).status_code,
            200,
        )
        self.assertEqual(self._login("dave@example.edu", "DaveInit1234!").status_code, 200)

    def test_security_event_logging_sanitization_and_no_existence_leak(self):
        self.assertEqual(self._signup("eve@example.edu", "EveSecret123!").status_code, 201)
        self.assertEqual(self._login("eve@example.edu", "WrongEvePass!").status_code, 401)
        self.assertEqual(self._login("nonexistent@example.edu", "WrongAnyPass!").status_code, 401)

        tok = self._login("eve@example.edu", "EveSecret123!").json()["access_token"]
        self.assertEqual(
            self.client.post(
                "/api/auth/change-password",
                headers={"Authorization": f"Bearer {tok}"},
                json={"current_password": "EveSecret123!", "new_password": "EveBetter123!"},
            ).status_code,
            200,
        )
        tok2 = self._login("eve@example.edu", "EveBetter123!").json()["access_token"]
        self.assertEqual(
            self.client.post("/api/auth/logout", headers={"Authorization": f"Bearer {tok2}"}).status_code,
            200,
        )

        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            events = conn.execute("SELECT * FROM security_events ORDER BY id ASC").fetchall()
            types = [e["event_type"] for e in events]
            self.assertEqual(
                types,
                ["signup", "login_failed", "login_failed", "login_success", "password_change", "login_success", "logout"],
            )

            # Both failed logins (existing email vs nonexistent email) have identical user_id=NULL & no secrets
            failed = [e for e in events if e["event_type"] == "login_failed"]
            self.assertEqual(len(failed), 2)
            for row in failed:
                self.assertIsNone(row["user_id"])
                self.assertEqual(row["success"], 0)

            # Newline injection in User-Agent was sanitized cleanly
            signup_ev = events[0]
            self.assertNotIn("\r", signup_ev["user_agent"])
            self.assertNotIn("\n", signup_ev["user_agent"])
            self.assertEqual(signup_ev["user_agent"], "TestSuite/1.0 Injected")
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main()
