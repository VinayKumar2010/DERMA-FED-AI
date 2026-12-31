"""Isolated profile and security-events API tests (Phase 3B.2)."""

from __future__ import annotations

import os
import secrets
import sqlite3
import tempfile
import unittest
from pathlib import Path

from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from backend.api import auth as auth_mod
from backend.main import app


class Phase3B2ProfileAndSecurityHistoryTest(unittest.TestCase):
    """Covers /api/auth/me, /api/auth/profile, and /api/auth/security-events with strict user isolation."""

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
        self._tmpdir = tempfile.TemporaryDirectory(prefix="derma_phase3b2_")
        tmp = Path(self._tmpdir.name)
        self.db_path = tmp / "isolated_profile.db"
        self.secret_path = tmp / "jwt_secret"
        self.dummy_hash_path = tmp / "dummy_hash"
        self.secret_path.write_text(secrets.token_hex(32), encoding="utf-8")
        self.dummy_hash_path.write_text(
            PasswordHasher().hash("dummy-timing-guard-password"),
            encoding="utf-8",
        )

        os.environ["DERMA_ENV"] = "development"
        os.environ["DERMA_AUTH_MODE"] = "hybrid"
        os.environ["DERMA_API_KEY"] = "test-operator-key-3b2"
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
            headers={"User-Agent": "ProfileTestClient/1.0"},
        )

    def _login(self, email: str, password: str):
        return self.client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
            headers={"User-Agent": "ProfileLoginClient/2.0"},
        )

    def test_profile_retrieval_and_update_consistent_schema(self):
        s = self._signup("researcher.a@example.edu", "AlphaPass123!")
        self.assertEqual(s.status_code, 201)
        user_id = s.json()["user"]["id"]
        token = s.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        me_before = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me_before.status_code, 200)
        u_before = me_before.json()["user"]
        self.assertEqual(u_before["id"], user_id)
        self.assertEqual(u_before["email"], "researcher.a@example.edu")
        self.assertIsNone(u_before["display_name"])
        self.assertIsNone(u_before["institution"])
        self.assertIsNone(u_before["clinical_role"])
        self.assertTrue(u_before["created_at"])
        self.assertTrue(u_before["updated_at"])
        self.assertNotIn("password_hash", me_before.text)

        upd = self.client.post(
            "/api/auth/profile",
            headers=headers,
            json={
                "display_name": "  Dr. A. Rivera  ",
                "institution": "  University Dermatology Lab ",
                "clinical_role": " Clinical Researcher ",
            },
        )
        self.assertEqual(upd.status_code, 200)
        upd_body = upd.json()
        self.assertEqual(upd_body["status"], "profile_updated")
        u_after = upd_body["user"]
        self.assertEqual(set(u_after.keys()), set(u_before.keys()))
        self.assertEqual(u_after["id"], user_id)
        self.assertEqual(u_after["email"], "researcher.a@example.edu")
        self.assertEqual(u_after["display_name"], "Dr. A. Rivera")
        self.assertEqual(u_after["institution"], "University Dermatology Lab")
        self.assertEqual(u_after["clinical_role"], "Clinical Researcher")
        self.assertNotIn("password_hash", upd.text)

        # Partial update preserves untouched profile fields and allows explicit empty clear
        partial = self.client.post(
            "/api/auth/profile",
            headers=headers,
            json={"clinical_role": ""},
        )
        self.assertEqual(partial.status_code, 200)
        u_partial = partial.json()["user"]
        self.assertEqual(u_partial["display_name"], "Dr. A. Rivera")
        self.assertEqual(u_partial["institution"], "University Dermatology Lab")
        self.assertIsNone(u_partial["clinical_role"])

        me_after = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me_after.status_code, 200)
        self.assertEqual(me_after.json()["user"], u_partial)

    def test_invalid_profile_values_and_immutable_fields_rejected(self):
        s = self._signup("validator@example.edu", "ValidPass123!")
        token = s.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        bad_payloads = [
            {},
            {"display_name": "   "},
            {"institution": "\t\n  "},
            {"display_name": "Line1\nLine2"},
            {"display_name": "X" * 81},
            {"institution": "I" * 121},
            {"clinical_role": "R" * 81},
            {"display_name": 12345},
            {"clinical_role": True},
            {"email": "tampered@example.edu", "display_name": "Legit"},
            {"password": "NewInjectedPass123!"},
            {"password_hash": "fake_hash"},
            {"user_id": 999, "display_name": "Forged ID"},
            {"id": 999, "display_name": "Forged ID"},
            {"token_version": 99, "display_name": "Forged Version"},
        ]
        for body in bad_payloads:
            resp = self.client.post("/api/auth/profile", headers=headers, json=body)
            self.assertEqual(resp.status_code, 422, f"Expected 422 for payload {body}, got {resp.status_code}")

        # Verify email and password remain unchanged
        self.assertEqual(self._login("validator@example.edu", "ValidPass123!").status_code, 200)
        self.assertEqual(self._login("tampered@example.edu", "ValidPass123!").status_code, 401)

    def test_cross_user_profile_and_security_events_isolation(self):
        res_a = self._signup("alice@example.edu", "AlicePass123!")
        res_b = self._signup("bob@example.edu", "BobPass12345!")
        tok_a = res_a.json()["access_token"]
        tok_b = res_b.json()["access_token"]
        id_a = res_a.json()["user"]["id"]
        id_b = res_b.json()["user"]["id"]

        # Failed login attempts (existing email vs unknown email) generate NULL user_id rows
        self.assertEqual(self._login("alice@example.edu", "WrongAlicePass!").status_code, 401)
        self.assertEqual(self._login("nobody@example.edu", "WrongAnyPass123!").status_code, 401)

        # Update Alice's profile only
        self.assertEqual(
            self.client.post(
                "/api/auth/profile",
                headers={"Authorization": f"Bearer {tok_a}"},
                json={"display_name": "Alice Only"},
            ).status_code,
            200,
        )

        # Verify Bob cannot read Alice's profile or overwrite Alice's profile via forged user_id
        forged_update = self.client.post(
            "/api/auth/profile",
            headers={"Authorization": f"Bearer {tok_b}"},
            json={"user_id": id_a, "display_name": "Pwned Alice"},
        )
        self.assertEqual(forged_update.status_code, 422)

        bob_me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok_b}"})
        self.assertEqual(bob_me.status_code, 200)
        self.assertEqual(bob_me.json()["user"]["id"], id_b)
        self.assertEqual(bob_me.json()["user"]["email"], "bob@example.edu")
        self.assertIsNone(bob_me.json()["user"]["display_name"])

        alice_me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok_a}"})
        self.assertEqual(alice_me.json()["user"]["display_name"], "Alice Only")

        # Bob adds login event; Alice adds password_change + login events
        tok_b2 = self._login("bob@example.edu", "BobPass12345!").json()["access_token"]
        self.assertEqual(
            self.client.post(
                "/api/auth/change-password",
                headers={"Authorization": f"Bearer {tok_a}"},
                json={"current_password": "AlicePass123!", "new_password": "AliceSecond123!"},
            ).status_code,
            200,
        )
        tok_a2 = self._login("alice@example.edu", "AliceSecond123!").json()["access_token"]

        # Alice sees only Alice's 3 events (signup, password_change, login_success), newest-first, never Bob or NULL failures
        alice_ev = self.client.get("/api/auth/security-events", headers={"Authorization": f"Bearer {tok_a2}"})
        self.assertEqual(alice_ev.status_code, 200)
        a_body = alice_ev.json()
        self.assertEqual(a_body["pagination"]["total"], 3)
        self.assertEqual([e["event_type"] for e in a_body["events"]], ["login_success", "password_change", "signup"])
        for ev in a_body["events"]:
            self.assertNotIn("login_failed", ev["event_type"])
            self.assertNotIn("user_id", ev)
            self.assertIn("timestamp", ev)
            self.assertIn("ip_address", ev)
            self.assertIn("user_agent", ev)
            self.assertIn("success", ev)

        # Bob sees only Bob's 2 events (signup, login_success), newest-first
        bob_ev = self.client.get("/api/auth/security-events", headers={"Authorization": f"Bearer {tok_b2}"})
        self.assertEqual(bob_ev.status_code, 200)
        b_body = bob_ev.json()
        self.assertEqual(b_body["pagination"]["total"], 2)
        self.assertEqual([e["event_type"] for e in b_body["events"]], ["login_success", "signup"])

        # Secrets and DB path never appear in responses
        for txt in (alice_ev.text, bob_ev.text, alice_me.text):
            self.assertNotIn("password_hash", txt)
            self.assertNotIn(str(self.db_path), txt)
            self.assertNotIn("test-operator-key-3b2", txt)

    def test_security_events_pagination_limits_and_jwt_only_enforcement(self):
        api_key_only = {"X-DERMA-API-KEY": "test-operator-key-3b2"}
        self.assertEqual(self.client.get("/api/auth/me", headers=api_key_only).status_code, 401)
        self.assertEqual(
            self.client.post("/api/auth/profile", headers=api_key_only, json={"display_name": "Test"}).status_code,
            401,
        )
        self.assertEqual(self.client.get("/api/auth/security-events", headers=api_key_only).status_code, 401)

        s = self._signup("pager@example.edu", "PagerPass123!")
        tok = s.json()["access_token"]
        for _ in range(3):
            tok = self._login("pager@example.edu", "PagerPass123!").json()["access_token"]

        headers = {"Authorization": f"Bearer {tok}"}
        # Bounds validation
        self.assertEqual(self.client.get("/api/auth/security-events?limit=0", headers=headers).status_code, 422)
        self.assertEqual(self.client.get("/api/auth/security-events?limit=51", headers=headers).status_code, 422)
        self.assertEqual(self.client.get("/api/auth/security-events?offset=-1", headers=headers).status_code, 422)

        page1 = self.client.get("/api/auth/security-events?limit=2&offset=0", headers=headers)
        page2 = self.client.get("/api/auth/security-events?limit=2&offset=2", headers=headers)
        self.assertEqual(page1.status_code, 200)
        self.assertEqual(page2.status_code, 200)

        d1 = page1.json()
        d2 = page2.json()
        self.assertEqual(d1["pagination"], {"limit": 2, "offset": 0, "total": 4, "has_more": True})
        self.assertEqual(d2["pagination"], {"limit": 2, "offset": 2, "total": 4, "has_more": False})
        ids1 = [e["id"] for e in d1["events"]]
        ids2 = [e["id"] for e in d2["events"]]
        self.assertEqual(ids1 + ids2, sorted(ids1 + ids2, reverse=True))
        self.assertEqual([e["event_type"] for e in d1["events"] + d2["events"]], [
            "login_success", "login_success", "login_success", "signup"
        ])


if __name__ == "__main__":
    unittest.main()
