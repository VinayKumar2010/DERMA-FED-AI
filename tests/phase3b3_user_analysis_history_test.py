"""Isolated user-isolated analysis history tests (Phase 3B.3)."""

from __future__ import annotations

import json
import os
import secrets
import sqlite3
import tempfile
import unittest
from pathlib import Path

from argon2 import PasswordHasher
from fastapi.testclient import TestClient

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent

from backend.api import auth as auth_mod
from backend.api import router as api_router
from backend.main import app


class Phase3B3UserAnalysisHistoryTest(unittest.TestCase):
    """Covers user_analyses schema, authenticated metadata capture, and strict JWT-only history APIs."""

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
        self._tmpdir = tempfile.TemporaryDirectory(prefix="derma_phase3b3_")
        tmp = Path(self._tmpdir.name)
        self.db_path = tmp / "isolated_history.db"
        self.secret_path = tmp / "jwt_secret"
        self.dummy_hash_path = tmp / "dummy_hash"
        self.secret_path.write_text(secrets.token_hex(32), encoding="utf-8")
        self.dummy_hash_path.write_text(
            PasswordHasher().hash("dummy-timing-guard-password"),
            encoding="utf-8",
        )

        os.environ["DERMA_ENV"] = "development"
        os.environ["DERMA_AUTH_MODE"] = "hybrid"
        os.environ["DERMA_API_KEY"] = "test-operator-key-3b3"
        os.environ["DERMA_AUTH_DB_PATH"] = str(self.db_path)
        os.environ["DERMA_JWT_SECRET_PATH"] = str(self.secret_path)
        os.environ["DERMA_DUMMY_HASH_PATH"] = str(self.dummy_hash_path)

        auth_mod.init_auth_db(self.db_path)
        self._clear_rate_limiters()
        self.client = TestClient(app)

    def tearDown(self):
        self._clear_rate_limiters()
        for k, val in self._orig_env.items():
            if val is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = val
        self._tmpdir.cleanup()

    @staticmethod
    def _clear_rate_limiters():
        with auth_mod._lock:
            auth_mod._windows.clear()
        with api_router._USER_RATE_LOCK:
            api_router._USER_RATE_WINDOWS.clear()
        with api_router._AUTH_FAIL_LOCK:
            api_router._AUTH_FAIL_WINDOWS.clear()

    def _signup(self, email: str, password: str = "StrongPass123!"):
        return self.client.post(
            "/api/auth/signup",
            json={"email": email, "password": password},
            headers={"User-Agent": "HistoryTestClient/1.0"},
        )

    @staticmethod
    def _demo_bytes(name: str = "demo_sample_1.jpg") -> bytes:
        sample = WORKSPACE_ROOT / "frontend" / "public" / name
        if not sample.is_file():
            raise unittest.SkipTest(f"Demo sample missing: {sample}")
        return sample.read_bytes()

    def test_migration_is_idempotent_and_preserves_existing_data(self):
        pre3b3_db = Path(self._tmpdir.name) / "pre3b3.db"
        pw_hash = PasswordHasher().hash("ExistingPass123!")
        conn = sqlite3.connect(pre3b3_db)
        conn.execute(
            """
            CREATE TABLE users (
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
        conn.execute(
            "INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)",
            ("keepme@example.edu", pw_hash, "2026-12-31T00:00:00+00:00"),
        )
        conn.commit()
        conn.close()

        auth_mod.init_auth_db(pre3b3_db)
        auth_mod.init_auth_db(pre3b3_db)

        conn = sqlite3.connect(pre3b3_db)
        conn.row_factory = sqlite3.Row
        try:
            user = conn.execute("SELECT email, password_hash FROM users WHERE email = ?", ("keepme@example.edu",)).fetchone()
            self.assertIsNotNone(user)
            self.assertEqual(user["password_hash"], pw_hash)

            cols = {row["name"] for row in conn.execute("PRAGMA table_info(user_analyses)").fetchall()}
            self.assertEqual(
                cols,
                {"id", "user_id", "report_id", "filename", "pred_code", "pred_full", "pred_dist", "summary_json", "created_at"},
            )
            indexes = {row["name"] for row in conn.execute("PRAGMA index_list(user_analyses)").fetchall()}
            self.assertIn("idx_user_analyses_user_created", indexes)
        finally:
            conn.close()

    def test_authenticated_analyze_saves_metadata_without_images_and_skips_failures_and_apikey(self):
        demo1 = self._demo_bytes("demo_sample_1.jpg")
        demo2 = self._demo_bytes("demo_sample_2.jpg")

        res_a = self._signup("alice@example.edu", "AlicePass123!")
        res_b = self._signup("bob@example.edu", "BobPass12345!")
        tok_a = res_a.json()["access_token"]
        tok_b = res_b.json()["access_token"]
        id_a = res_a.json()["user"]["id"]
        id_b = res_b.json()["user"]["id"]

        # 1. API-key-only inference must NOT create user history
        ak_resp = self.client.post(
            "/api/analyze",
            headers={"X-DERMA-API-KEY": "test-operator-key-3b3"},
            files={"file": ("apikey_scan.jpg", demo1, "image/jpeg")},
        )
        self.assertEqual(ak_resp.status_code, 200)

        # 2. Failed upload (corrupt JPEG) with valid JWT must NOT create history
        bad_resp = self.client.post(
            "/api/analyze",
            headers={"Authorization": f"Bearer {tok_a}"},
            files={"file": ("bad_scan.jpg", b"\xff\xd8\xffcorrupt_stream", "image/jpeg")},
        )
        self.assertEqual(bad_resp.status_code, 400)

        # 3. Valid JWT analysis saves metadata under authenticated user (never client-supplied user_id)
        ok_a = self.client.post(
            "/api/analyze",
            headers={"Authorization": f"Bearer {tok_a}"},
            data={"user_id": str(id_b)},  # Forged user_id must be ignored
            files={"file": ("../nested/lesion_a.jpg", demo1, "image/jpeg")},
        )
        self.assertEqual(ok_a.status_code, 200)
        ok_json = ok_a.json()
        self.assertEqual(ok_json["status"], "success")
        self.assertIn("image_b64", ok_json)
        self.assertIn("pred_code", ok_json)

        # Bob runs demo_sample_2 cleanly
        ok_b = self.client.post(
            "/api/analyze",
            headers={"Authorization": f"Bearer {tok_b}"},
            files={"file": ("lesion_b.jpg", demo2, "image/jpeg")},
        )
        self.assertEqual(ok_b.status_code, 200)

        # Verify SQLite contents directly: strictly 2 rows (1 for Alice, 1 for Bob), zero image bytes
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            rows = conn.execute("SELECT * FROM user_analyses ORDER BY id ASC").fetchall()
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0]["user_id"], id_a)
            self.assertEqual(rows[0]["filename"], "lesion_a.jpg")
            self.assertEqual(rows[0]["report_id"], ok_json["report_id"])
            self.assertEqual(rows[0]["pred_code"], ok_json["pred_code"])
            self.assertNotIn("image_b64", rows[0]["summary_json"])
            self.assertNotIn("data:image", rows[0]["summary_json"])
            self.assertEqual(rows[1]["user_id"], id_b)
        finally:
            conn.close()

        # Verify GET /api/auth/history enforces isolation & omits images/secrets
        hist_a = self.client.get("/api/auth/history", headers={"Authorization": f"Bearer {tok_a}"})
        hist_b = self.client.get("/api/auth/history", headers={"Authorization": f"Bearer {tok_b}"})
        self.assertEqual(hist_a.status_code, 200)
        self.assertEqual(hist_b.status_code, 200)
        self.assertEqual(hist_a.json()["pagination"]["total"], 1)
        self.assertEqual(hist_b.json()["pagination"]["total"], 1)
        self.assertEqual(hist_a.json()["items"][0]["filename"], "lesion_a.jpg")
        self.assertEqual(hist_b.json()["items"][0]["filename"], "lesion_b.jpg")
        for txt in (hist_a.text, hist_b.text):
            self.assertNotIn("image_b64", txt)
            self.assertNotIn("data:image", txt)
            self.assertNotIn("password_hash", txt)
            self.assertNotIn(tok_a, txt)
            self.assertNotIn(tok_b, txt)
            self.assertNotIn(str(self.db_path), txt)

    def test_pagination_isolation_delete_and_malformed_summary_safety(self):
        tok_a = self._signup("p_alice@example.edu", "AlicePass123!").json()["access_token"]
        tok_b = self._signup("p_bob@example.edu", "BobPass12345!").json()["access_token"]
        id_a = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok_a}"}).json()["user"]["id"]
        id_b = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok_b}"}).json()["user"]["id"]

        # Operator API key alone is rejected on all history endpoints
        ak_headers = {"X-DERMA-API-KEY": "test-operator-key-3b3"}
        self.assertEqual(self.client.get("/api/auth/history", headers=ak_headers).status_code, 401)
        self.assertEqual(self.client.delete("/api/auth/history/1", headers=ak_headers).status_code, 401)
        self.assertEqual(self.client.delete("/api/auth/history", headers=ak_headers).status_code, 401)

        # Insert 3 records for Alice (one with malformed JSON, one with injected image_b64 key) and 2 for Bob
        conn = sqlite3.connect(self.db_path)
        try:
            conn.executemany(
                """
                INSERT INTO user_analyses (
                    user_id, report_id, filename, pred_code, pred_full, pred_dist, summary_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (id_a, "REP-1", "scan1.jpg", "NV", "Melanocytic Nevus", 1.11, "{broken-json", "2026-12-31T01:00:00+00:00"),
                    (id_a, "REP-2", "scan2.jpg", "MEL", "Melanoma", 1.22, json.dumps(["not-a-dict"]), "2026-12-31T02:00:00+00:00"),
                    (id_a, "REP-3", "scan3.jpg", "BCC", "Basal Cell Carcinoma", 1.33, json.dumps({"separation_margin": 0.42, "image_b64": "FORBIDDEN"}), "2026-12-31T03:00:00+00:00"),
                    (id_b, "REP-B1", "bob1.jpg", "BKL", "Benign Keratosis", 1.44, json.dumps({"separation_margin": 0.15}), "2026-12-31T04:00:00+00:00"),
                    (id_b, "REP-B2", "bob2.jpg", "DF", "Dermatofibroma", 1.55, json.dumps({"separation_margin": 0.25}), "2026-12-31T05:00:00+00:00"),
                ],
            )
            conn.commit()
        finally:
            conn.close()

        headers_a = {"Authorization": f"Bearer {tok_a}"}
        headers_b = {"Authorization": f"Bearer {tok_b}"}

        # Pagination validation
        self.assertEqual(self.client.get("/api/auth/history?limit=0", headers=headers_a).status_code, 422)
        self.assertEqual(self.client.get("/api/auth/history?limit=51", headers=headers_a).status_code, 422)
        self.assertEqual(self.client.get("/api/auth/history?offset=-1", headers=headers_a).status_code, 422)

        # Page 1 & 2 newest-first for Alice; malformed JSON & non-dict & forbidden keys handled safely
        p1 = self.client.get("/api/auth/history?limit=2&offset=0", headers=headers_a)
        p2 = self.client.get("/api/auth/history?limit=2&offset=2", headers=headers_a)
        self.assertEqual(p1.status_code, 200)
        self.assertEqual(p2.status_code, 200)
        self.assertEqual(p1.json()["pagination"], {"limit": 2, "offset": 0, "total": 3, "has_more": True})
        self.assertEqual(p2.json()["pagination"], {"limit": 2, "offset": 2, "total": 3, "has_more": False})

        all_a = p1.json()["items"] + p2.json()["items"]
        self.assertEqual([i["report_id"] for i in all_a], ["REP-3", "REP-2", "REP-1"])
        self.assertEqual(all_a[0]["summary"], {"separation_margin": 0.42})
        self.assertNotIn("image_b64", all_a[0]["summary"])
        self.assertEqual(all_a[1]["summary"], {})
        self.assertEqual(all_a[2]["summary"], {})

        # Alice cannot delete Bob's record or a missing ID -> 404
        bob_items = self.client.get("/api/auth/history", headers=headers_b).json()["items"]
        bob_first_id = bob_items[0]["id"]
        self.assertEqual(self.client.delete(f"/api/auth/history/{bob_first_id}", headers=headers_a).status_code, 404)
        self.assertEqual(self.client.delete("/api/auth/history/999999", headers=headers_a).status_code, 404)

        # Bob still has both records intact
        self.assertEqual(self.client.get("/api/auth/history", headers=headers_b).json()["pagination"]["total"], 2)

        # Alice deletes one own record -> 200, then clears remaining own records -> Bob stays intact
        alice_target_id = all_a[0]["id"]
        del_one = self.client.delete(f"/api/auth/history/{alice_target_id}", headers=headers_a)
        self.assertEqual(del_one.status_code, 200)
        self.assertEqual(del_one.json()["deleted_id"], alice_target_id)
        self.assertEqual(self.client.delete(f"/api/auth/history/{alice_target_id}", headers=headers_a).status_code, 404)

        clear_a = self.client.delete("/api/auth/history", headers=headers_a)
        self.assertEqual(clear_a.status_code, 200)
        self.assertEqual(clear_a.json()["deleted_count"], 2)
        self.assertEqual(self.client.get("/api/auth/history", headers=headers_a).json()["pagination"]["total"], 0)
        self.assertEqual(self.client.get("/api/auth/history", headers=headers_b).json()["pagination"]["total"], 2)


if __name__ == "__main__":
    unittest.main()
