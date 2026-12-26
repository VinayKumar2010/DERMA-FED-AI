"""
Phase 3 Regression & Integration Test Suite for Feature-Flagged OOD Domain Gate.

Covers:
  1. Disabled mode (default DERMA_OOD_GATE_ENABLED=false) == exact legacy B5 parity.
  2. Shadow mode: logs domain/zone/confidence/anomaly/latency, leaves B5 predictions,
     distances, rankings, Grad-CAM, and PDF unchanged; zero raw images/embeddings in logs.
  3. Advisory mode across real test specimens:
     - Valid dermoscopic images (un-vignetted & vignetted BCN20000 / HIBA CC-BY specimens)
     - Clinical borderline images (isic_clinical)
     - Ordinary photographs (FairFace, COCO)
     - Screenshots & UI graphics (workspace UI asset)
     - Chest X-ray, retinal fundus, breast ultrasound (MedMNIST+)
  4. Strict mode deferral check (does NOT return HTTP 422 in Phase 3).
  5. Missing checkpoint / invalid config / invalid mode -> explicit `unavailable`, never silent bypass.
  6. Malformed/corrupted/empty upload security validation preserved.
  7. Pre/post artifact SHA-256 verification (B5 Round 11 + frozen P0/P1 untouched).
"""

import os
import sys
import io
import time
import zlib
import re
import socket
import subprocess
import urllib.request
import json
import hashlib
import logging
import unittest
import pandas as pd
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if WORKSPACE_ROOT not in sys.path:
    sys.path.insert(0, WORKSPACE_ROOT)

from backend.main import app
from utils.ood_gate import reset_ood_gate_cache

MANIFEST_TEST = os.path.join(
    WORKSPACE_ROOT, "experiments", "phase_b_ood_gate", "phase2a_data", "manifests", "phase2a_test.csv"
)


def _sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _pick_test_specimen(source_name: str, prefer_vignette: bool = False, row_offset: int = 0) -> str:
    df = pd.read_csv(MANIFEST_TEST, dtype=str).fillna("")
    sub = df[df["source"] == source_name]
    if prefer_vignette:
        for _, r in sub.iterrows():
            p = r["image_path"]
            if os.path.exists(p):
                with Image.open(p) as im:
                    g = np.asarray(im.convert("RGB").resize((64, 64)), dtype=np.float32).mean(axis=2) / 255.0
                corners = np.concatenate([g[:12, :12].ravel(), g[:12, -12:].ravel(), g[-12:, :12].ravel(), g[-12:, -12:].ravel()])
                if float((corners < 0.08).mean()) >= 0.60:
                    return p
    return sub["image_path"].iloc[row_offset]


def _file_bytes(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    chunks = []
    # Deterministic PDF stream slicing using exact /Length headers (avoids regex collisions inside binary image streams)
    for m in re.finditer(rb"/Length\s+(\d+)\b[^>]*>>\s*stream\r?\n", pdf_bytes):
        length = int(m.group(1))
        start = m.end()
        if start + length <= len(pdf_bytes):
            raw_stream = pdf_bytes[start : start + length]
            try:
                dec = zlib.decompress(raw_stream)
                if b"BT" in dec and b"ET" in dec:
                    chunks.append(dec.decode("latin-1", errors="ignore"))
            except Exception:
                pass
    if not chunks:
        for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", pdf_bytes, re.DOTALL):
            try:
                dec = zlib.decompress(match.group(1))
                if b"BT" in dec and b"ET" in dec:
                    chunks.append(dec.decode("latin-1", errors="ignore"))
            except Exception:
                pass
    joined = "\n".join(chunks)
    bt_blocks = re.findall(r"\bBT\b(.*?)\bET\b", joined, re.DOTALL)
    src = "\n".join(bt_blocks) if bt_blocks else joined
    raw = " ".join(re.findall(r"\((.*?)\)\s*Tj", src))
    return raw.replace("\\(", "(").replace("\\)", ")").replace("\\\\", "\\")


class TestPhase3OODGateIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.pre_hashes = {
            "b5_model": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/model_b5_round11.pt")),
            "b5_proto": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/prototypes_b5_round11.pt")),
            "ood_ckpt": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt")),
            "ood_p0": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_config.json")),
            "ood_p1": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase2b1_policy_config.json")),
        }

    def setUp(self):
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()

    def tearDown(self):
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()

    def test_01_default_strict_and_explicit_disabled_parity(self):
        # Default runtime: OOD gate enabled in strict P1.1_skin_sum mode
        r_h = self.client.get("/api/health")
        self.assertEqual(r_h.status_code, 200)
        h = r_h.json()
        self.assertEqual(h["status"], "online")
        self.assertTrue(h["ood_ready"])
        self.assertTrue(h["ood_gate"]["gate_enabled"])
        self.assertTrue(h["ood_gate"]["gate_active"])
        self.assertEqual(h["ood_gate"]["mode"], "strict")
        self.assertEqual(h["ood_gate"]["status"], "ready")
        self.assertEqual(h["ood_gate"]["policy"], "P1.1_skin_sum")
        self.assertTrue(h["ood_gate"]["strict_blocking_active"])

        # Explicit disabled opt-out preserves legacy B5 parity
        os.environ["DERMA_OOD_GATE_ENABLED"] = "false"
        reset_ood_gate_cache()
        h_dis = self.client.get("/api/health").json()
        self.assertFalse(h_dis["ood_gate"]["gate_enabled"])
        self.assertFalse(h_dis["ood_gate"]["gate_active"])
        self.assertEqual(h_dis["ood_gate"]["status"], "disabled")

        derm_path = _pick_test_specimen("isic_hiba")
        img_bytes = _file_bytes(derm_path)
        r_a = self.client.post("/api/analyze", files={"file": ("hiba.jpg", img_bytes, "image/jpeg")})
        self.assertEqual(r_a.status_code, 200)
        da = r_a.json()
        self.assertEqual(da["domain_validation"]["status"], "disabled")
        self.assertFalse(da["domain_validation"]["gate_enabled"])
        self.assertFalse(da["domain_validation"]["display_warning"])
        self.assertNotIn("calibrated_confidence", da)

    def test_02_shadow_mode_logs_telemetry_without_altering_b5_gradcam_or_pdf(self):
        derm_path = _pick_test_specimen("isic_2020_train")
        img_bytes = _file_bytes(derm_path)

        # Explicit disabled baseline
        os.environ["DERMA_OOD_GATE_ENABLED"] = "false"
        reset_ood_gate_cache()
        r_dis = self.client.post("/api/analyze", files={"file": ("isic20.jpg", img_bytes, "image/jpeg")}).json()
        r_exp_dis = self.client.post("/api/explain", files={"file": ("isic20.jpg", img_bytes, "image/jpeg")}, data={"pred_class_idx": str(r_dis["pred_class_idx"])}).json()
        r_pdf_dis = self.client.post("/api/report", files={"file": ("isic20.jpg", img_bytes, "image/jpeg")}, data={"timestamp": "2026-12-24 22:45:00", "report_id": "P3-TEST-1"}).content

        # Enable shadow mode
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "shadow"
        reset_ood_gate_cache()

        log_records = []
        class _Cap(logging.Handler):
            def emit(self, rec):
                log_records.append(self.format(rec))
        cap = _Cap()
        ood_logger = logging.getLogger("derma_fed.ood_gate")
        ood_logger.addHandler(cap)
        try:
            r_shd = self.client.post("/api/analyze", files={"file": ("isic20.jpg", img_bytes, "image/jpeg")}).json()
            r_exp_shd = self.client.post("/api/explain", files={"file": ("isic20.jpg", img_bytes, "image/jpeg")}, data={"pred_class_idx": str(r_shd["pred_class_idx"])}).json()
            r_pdf_shd = self.client.post("/api/report", files={"file": ("isic20.jpg", img_bytes, "image/jpeg")}, data={"timestamp": "2026-12-24 22:45:00", "report_id": "P3-TEST-1"}).content
        finally:
            ood_logger.removeHandler(cap)

        # Verify shadow logging & zero raw image/vector leakage
        gate_logs = [m for m in log_records if "[OOD-GATE]" in m]
        self.assertTrue(gate_logs, "Expected [OOD-GATE] log entry in shadow mode")
        self.assertIn("mode=shadow", gate_logs[-1])
        self.assertNotIn("isic20.jpg", gate_logs[-1])
        self.assertNotIn("data:image", gate_logs[-1])

        dv = r_shd["domain_validation"]
        self.assertTrue(dv["gate_enabled"])
        self.assertTrue(dv["gate_active"])
        self.assertEqual(dv["status"], "shadow_logged")
        self.assertFalse(dv["display_warning"])
        self.assertIsNotNone(dv["zone"])
        self.assertIn("anomaly_score", dv)
        self.assertNotIn("embedding", dv)
        self.assertNotIn("f384", dv)

        # Exact B5, Grad-CAM, PDF parity vs disabled
        self.assertEqual(r_shd["pred_code"], r_dis["pred_code"])
        self.assertEqual([r["code"] for r in r_shd["rankings"]], [r["code"] for r in r_dis["rankings"]])
        for da, db in zip(r_shd["distances"], r_dis["distances"]):
            self.assertAlmostEqual(da, db, places=6)
        self.assertEqual(r_exp_shd["overlay_b64"], r_exp_dis["overlay_b64"])
        self.assertEqual(r_exp_shd["heatmap_b64"], r_exp_dis["heatmap_b64"])
        self.assertEqual(len(re.findall(rb"/Type\s*/Page\b(?!s)", r_pdf_shd)), 2)
        self.assertEqual(len(re.findall(rb"/Type\s*/Page\b(?!s)", r_pdf_dis)), 2)
        txt_shd = _extract_pdf_text(r_pdf_shd)
        txt_dis = _extract_pdf_text(r_pdf_dis)
        self.assertIn("SHADOW MODE TELEMETRY", txt_shd)
        self.assertIn("DISABLED (DEFAULT)", txt_dis)
        self.assertIn(r_dis["pred_code"], txt_shd)
        self.assertIn(f"{r_dis['pred_dist']:.6f}", txt_shd)

    def test_03_advisory_mode_all_modalities_and_vignette(self):
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "advisory"
        reset_ood_gate_cache()

        # A. Valid non-vignetted & vignetted dermoscopy -> Zone 3 accepted_dermoscopic
        for label, src, vig in [
            ("valid_derm", "isic_hiba", False),
            ("vignetted_bcn", "isic_bcn20000", True),
        ]:
            p = _pick_test_specimen(src, prefer_vignette=vig)
            res = self.client.post("/api/analyze", files={"file": (f"{label}.jpg", _file_bytes(p), "image/jpeg")})
            self.assertEqual(res.status_code, 200)
            dv = res.json()["domain_validation"]
            self.assertEqual(dv["zone"], 3, f"{label} expected Zone 3, got {dv}")
            self.assertEqual(dv["status"], "accepted_dermoscopic")
            self.assertFalse(dv["display_warning"])
            self.assertFalse(dv["is_medical_diagnosis"])

        # Verify shipped authentic CC-BY dermoscopic demo specimens (demo_sample_1.jpg, demo_sample_2.jpg) -> Zone 3
        for demo_name in ("demo_sample_1.jpg", "demo_sample_2.jpg"):
            demo_p = os.path.join(WORKSPACE_ROOT, "frontend", "public", demo_name)
            res_d = self.client.post("/api/analyze", files={"file": (demo_name, _file_bytes(demo_p), "image/jpeg")})
            self.assertEqual(res_d.status_code, 200)
            dv_d = res_d.json()["domain_validation"]
            self.assertEqual(dv_d["zone"], 3, f"{demo_name} expected Zone 3, got {dv_d}")
            self.assertEqual(dv_d["status"], "accepted_dermoscopic")
            self.assertFalse(dv_d["display_warning"])

        # B. Clinical borderline -> Zone 2 clinical_borderline
        clin_p = _pick_test_specimen("isic_clinical")
        res_c = self.client.post("/api/analyze", files={"file": ("clin.jpg", _file_bytes(clin_p), "image/jpeg")})
        self.assertEqual(res_c.status_code, 200)
        dv_c = res_c.json()["domain_validation"]
        self.assertEqual(dv_c["zone"], 2, f"Clinical borderline expected Zone 2, got {dv_c}")
        self.assertEqual(dv_c["status"], "clinical_borderline")
        self.assertTrue(dv_c["display_warning"])

        # C. Ordinary photos (FairFace, COCO), UI graphic, Chest X-Ray, Retinal Fundus, Breast Ultrasound -> Zone 1 warning
        for label, src, offset in [
            ("ordinary_face", "fairface_1.25_val", 0),
            ("natural_scene", "coco_val2017", 1),
            ("ui_asset", "workspace_ui_assets", 0),
            ("chest_xray", "pneumoniamnist_224", 0),
            ("retinal_fundus", "retinamnist_224", 0),
            ("breast_ultrasound", "breastmnist_224", 0),
        ]:
            p = _pick_test_specimen(src, row_offset=offset)
            ext = os.path.splitext(p)[1].lower()
            mime = "image/png" if ext == ".png" else ("image/webp" if ext == ".webp" else "image/jpeg")
            res_o = self.client.post("/api/analyze", files={"file": (f"{label}{ext}", _file_bytes(p), mime)})
            self.assertEqual(res_o.status_code, 200, f"Advisory mode must never HTTP 422 block valid images ({label})")
            dv_o = res_o.json()["domain_validation"]
            self.assertEqual(dv_o["zone"], 1, f"{label} expected Zone 1 warning, got {dv_o}")
            self.assertEqual(dv_o["status"], "non_dermoscopic_warning")
            self.assertTrue(dv_o["display_warning"])

    def test_04_strict_mode_blocks_zone1_and_missing_artifacts_fail_closed_503(self):
        # Default strict mode rejects Zone 1 face uploads with HTTP 422 before inference
        reset_ood_gate_cache()
        face_p = _pick_test_specimen("fairface_1.25_val")
        res_s = self.client.post("/api/analyze", files={"file": ("face.jpg", _file_bytes(face_p), "image/jpeg")})
        self.assertEqual(res_s.status_code, 422)
        body = res_s.json()
        self.assertEqual(body["detail"]["error_code"], "NON_DERMOSCOPIC_INPUT_REJECTED")
        dv_s = body["detail"]["domain_validation"]
        self.assertTrue(dv_s["strict_blocking_active"])
        self.assertEqual(dv_s["zone"], 1)
        self.assertEqual(dv_s["status"], "non_dermoscopic_rejected")
        self.assertNotIn("pred_code", body)

        # Missing OOD checkpoint in strict mode -> degraded health + HTTP 503 fail closed (never bypass)
        os.environ["DERMA_OOD_CHECKPOINT_PATH"] = os.path.join(WORKSPACE_ROOT, "does_not_exist_ood.pt")
        reset_ood_gate_cache()
        r_h_strict = self.client.get("/api/health").json()
        self.assertEqual(r_h_strict["status"], "degraded_ood_unavailable")
        self.assertFalse(r_h_strict["ood_ready"])
        self.assertEqual(r_h_strict["ood_gate"]["status"], "unavailable")

        derm_p = _pick_test_specimen("isic_hiba")
        r_a_503 = self.client.post("/api/analyze", files={"file": ("d.jpg", _file_bytes(derm_p), "image/jpeg")})
        self.assertEqual(r_a_503.status_code, 503)

        # In explicit non-blocking advisory mode, missing OOD checkpoint reports explicit unavailable warning
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "advisory"
        reset_ood_gate_cache()

        r_h = self.client.get("/api/health").json()
        self.assertTrue(r_h["ood_gate"]["gate_enabled"])
        self.assertFalse(r_h["ood_gate"]["gate_active"])
        self.assertEqual(r_h["ood_gate"]["status"], "unavailable")

        r_a = self.client.post("/api/analyze", files={"file": ("d.jpg", _file_bytes(derm_p), "image/jpeg")}).json()
        self.assertEqual(r_a["domain_validation"]["status"], "unavailable")
        self.assertFalse(r_a["domain_validation"]["gate_active"])
        self.assertTrue(r_a["domain_validation"]["display_warning"])

        # Unsupported mode -> unavailable (503 if strict? bogus mode -> advisory fallback is unavailable 200)
        os.environ.pop("DERMA_OOD_CHECKPOINT_PATH", None)
        os.environ["DERMA_OOD_MODE"] = "bogus_mode"
        reset_ood_gate_cache()
        r_bad = self.client.post("/api/analyze", files={"file": ("d.jpg", _file_bytes(derm_p), "image/jpeg")}).json()
        self.assertEqual(r_bad["domain_validation"]["status"], "unavailable")
        self.assertFalse(r_bad["domain_validation"]["gate_active"])

    def test_05_corrupted_and_malformed_uploads_and_checkpoint_hashes_unchanged(self):
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "advisory"
        reset_ood_gate_cache()

        r_empty = self.client.post("/api/analyze", files={"file": ("empty.jpg", b"", "image/jpeg")})
        self.assertEqual(r_empty.status_code, 400)

        r_corrupt = self.client.post("/api/analyze", files={"file": ("bad.jpg", b"\xff\xd8\xffcorrupted_bytes", "image/jpeg")})
        self.assertEqual(r_corrupt.status_code, 400)

        r_text = self.client.post("/api/analyze", files={"file": ("fake.png", b"hello", "text/plain")})
        self.assertEqual(r_text.status_code, 415)

        post_hashes = {
            "b5_model": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/model_b5_round11.pt")),
            "b5_proto": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/prototypes_b5_round11.pt")),
            "ood_ckpt": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt")),
            "ood_p0": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_config.json")),
            "ood_p1": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase2b1_policy_config.json")),
        }
        self.assertEqual(self.pre_hashes, post_hashes)

    def test_06_backend_restart_and_config_persistence(self):
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]

        def _spawn_and_check_health(env_overrides):
            env = os.environ.copy()
            for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
                env.pop(k, None)
            env.update(env_overrides)
            proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", str(port)],
                cwd=WORKSPACE_ROOT,
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            try:
                url = f"http://127.0.0.1:{port}/api/health"
                for _ in range(40):
                    try:
                        with urllib.request.urlopen(url, timeout=2) as resp:
                            return json.loads(resp.read().decode("utf-8"))
                    except Exception:
                        time.sleep(0.35)
                self.fail("Uvicorn restart check failed to become healthy")
            finally:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()

        # Pass 1: fresh uvicorn started with DERMA_OOD_GATE_ENABLED=true, DERMA_OOD_MODE=advisory
        h1 = _spawn_and_check_health({"DERMA_OOD_GATE_ENABLED": "true", "DERMA_OOD_MODE": "advisory"})
        self.assertTrue(h1["ood_gate"]["gate_enabled"])
        self.assertTrue(h1["ood_gate"]["gate_active"])
        self.assertEqual(h1["ood_gate"]["mode"], "advisory")
        self.assertEqual(h1["ood_gate"]["status"], "ready")

        # Pass 2: restarted fresh uvicorn with default env (strict enabled + P1.1_skin_sum)
        h2 = _spawn_and_check_health({})
        self.assertTrue(h2["ood_gate"]["gate_enabled"])
        self.assertTrue(h2["ood_gate"]["gate_active"])
        self.assertEqual(h2["ood_gate"]["mode"], "strict")
        self.assertEqual(h2["ood_gate"]["policy"], "P1.1_skin_sum")
        self.assertTrue(h2["ood_gate"]["strict_blocking_active"])

    def test_07_pdf_report_reflects_domain_validation_states(self):
        derm_p = _pick_test_specimen("isic_hiba")
        clin_p = _pick_test_specimen("isic_clinical")
        face_p = _pick_test_specimen("fairface_1.25_val")

        def _pdf_text_for(path: str, fname: str, env_vars: dict) -> str:
            for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
                os.environ.pop(k, None)
            os.environ.update(env_vars)
            reset_ood_gate_cache()
            res = self.client.post(
                "/api/report",
                files={"file": (fname, _file_bytes(path), "image/jpeg")},
                data={"include_gradcam": "false"},
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(len(re.findall(rb"/Type\s*/Page\b(?!s)", res.content)), 2)
            return _extract_pdf_text(res.content)

        txt_dis = _pdf_text_for(derm_p, "derm.jpg", {"DERMA_OOD_GATE_ENABLED": "false"})
        self.assertIn("DISABLED (DEFAULT)", txt_dis)

        txt_shd = _pdf_text_for(derm_p, "derm.jpg", {"DERMA_OOD_GATE_ENABLED": "true", "DERMA_OOD_MODE": "shadow"})
        self.assertIn("SHADOW MODE TELEMETRY", txt_shd)

        txt_z3 = _pdf_text_for(derm_p, "derm.jpg", {})
        self.assertIn("DERMOSCOPIC ACCEPTED (ZONE 3)", txt_z3)

        txt_z2 = _pdf_text_for(clin_p, "clin.jpg", {})
        self.assertIn("BORDERLINE ADVISORY (ZONE 2)", txt_z2)

        txt_z1 = _pdf_text_for(face_p, "face.jpg", {"DERMA_OOD_GATE_ENABLED": "true", "DERMA_OOD_MODE": "advisory"})
        self.assertIn("NON-DERMOSCOPIC WARNING (ZONE 1)", txt_z1)

        # In strict default mode, Zone 1 /api/report must return HTTP 422 (no PDF generated)
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()
        r_pdf_blk = self.client.post(
            "/api/report",
            files={"file": ("face.jpg", _file_bytes(face_p), "image/jpeg")},
            data={"include_gradcam": "false"},
        )
        self.assertEqual(r_pdf_blk.status_code, 422)
        self.assertFalse(r_pdf_blk.content.startswith(b"%PDF"))

        txt_unav = _pdf_text_for(
            derm_p,
            "derm.jpg",
            {
                "DERMA_OOD_GATE_ENABLED": "true",
                "DERMA_OOD_MODE": "advisory",
                "DERMA_OOD_CHECKPOINT_PATH": os.path.join(WORKSPACE_ROOT, "missing_ood_ckpt.pt"),
            },
        )
        self.assertIn("GATE UNAVAILABLE", txt_unav)


if __name__ == "__main__":
    unittest.main(verbosity=2)
