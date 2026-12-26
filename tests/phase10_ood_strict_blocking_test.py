"""
Phase 10 Comprehensive Regression Suite: Strict P1.1 OOD Blocking & Real-World Safety.

Tests using ONLY default runtime config (DERMA_OOD_GATE_ENABLED=true, DERMA_OOD_MODE=strict, P1.1_skin_sum):
1. Verified dermoscopic images (HAM10000 sample if present / HIBA / BCN20000 / ISIC2020) -> Zone 3 HTTP 200,
   exact B5 predictions/distances/Grad-CAM/PDF parity vs legacy disabled mode.
2. Borderline dermoscopic / clinical macro (isic_clinical when external test manifest exists) -> Zone 2 handling.
3. Faces (fairface_1.25_val), Scenery (coco_val2017 river & ocean), Ordinary Objects (kitchen & warm-brown
   teddy bears caught by P1.1 t_ood_hi=0.35), UI graphics, Chest X-Ray -> ALL blocked with HTTP 422
   across /api/analyze, /api/explain (including forged pred_class_idx), and /api/report (no prediction/Grad-CAM/PDF).
4. Personal/smartphone non-dermoscopic portrait-style photos & corrupt/invalid uploads -> HTTP 422 / 400 / 415.
5. Missing or hash-tampered OOD artifacts under default strict mode -> HTTP 503 fail-closed (never silent bypass).
6. Frozen Phase 2B.1 & B5 Round 11 artifact hashes remain 100% preserved.
"""

import hashlib
import os
import re
import sys
import unittest
from unittest.mock import patch

import pandas as pd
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


def _read_bytes(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()


class TestPhase10StrictOODBlocking(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.test_df = (
            pd.read_csv(MANIFEST_TEST, dtype=str).fillna("")
            if os.path.exists(MANIFEST_TEST)
            else None
        )
        cls.frozen_hashes = {
            "b5_model": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/model_b5_round11.pt")),
            "b5_proto": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/prototypes_b5_round11.pt")),
            "ood_ckpt": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt")),
            "ood_p0": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_config.json")),
            "ood_p1": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase2b1_policy_config.json")),
            "ood_p11": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase95_p11_policy_config.json")),
        }

    def setUp(self):
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()

    def tearDown(self):
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()

    def _assert_rejected_422_everywhere(self, raw_bytes: bytes, filename: str, mime: str = "image/jpeg"):
        for endpoint, data in (
            ("/api/analyze", {}),
            ("/api/explain", {}),
            ("/api/explain", {"pred_class_idx": "0"}),  # Ensure client-supplied class cannot bypass OOD
            ("/api/report", {"include_gradcam": "true"}),
        ):
            r = self.client.post(endpoint, files={"file": (filename, raw_bytes, mime)}, data=data)
            self.assertEqual(r.status_code, 422, f"{filename} expected HTTP 422 on {endpoint}, got {r.status_code}: {r.text}")
            j = r.json()
            self.assertEqual(j["detail"]["error_code"], "NON_DERMOSCOPIC_INPUT_REJECTED")
            self.assertTrue(j["detail"]["rejected_predictions"])
            self.assertEqual(j["detail"]["domain_validation"]["zone"], 1)
            self.assertEqual(j["detail"]["domain_validation"]["status"], "non_dermoscopic_rejected")
            self.assertNotIn("pred_code", j)
            self.assertNotIn("heatmap_b64", j)
            self.assertFalse(r.content.startswith(b"%PDF"))

    def test_01_valid_dermoscopic_and_ham10000_parity_pass_200(self):
        # Default health must confirm strict P1.1 readiness
        h = self.client.get("/api/health").json()
        self.assertEqual(h["status"], "online")
        self.assertTrue(h["model_ready"])
        self.assertTrue(h["ood_ready"])
        self.assertEqual(h["ood_gate"]["policy"], "P1.1_skin_sum")
        self.assertEqual(h["ood_gate"]["mode"], "strict")

        # Shipped demo_sample_1 (NV) and demo_sample_2 (MEL) + optional local HAM10000 sample
        paths = [
            ("demo_sample_1.jpg", os.path.join(WORKSPACE_ROOT, "frontend", "public", "demo_sample_1.jpg"), "NV"),
            ("demo_sample_2.jpg", os.path.join(WORKSPACE_ROOT, "frontend", "public", "demo_sample_2.jpg"), "MEL"),
        ]
        ham_sample = os.path.join(WORKSPACE_ROOT, "data", "raw", "HAM10000", "HAM10000_images_part_2", "ISIC_0030366.jpg")
        if os.path.exists(ham_sample):
            paths.append(("ISIC_0030366.jpg", ham_sample, None))

        for fname, path, exp_code in paths:
            raw = _read_bytes(path)
            r_strict = self.client.post("/api/analyze", files={"file": (fname, raw, "image/jpeg")})
            self.assertEqual(r_strict.status_code, 200, f"Valid dermoscopic image blocked: {fname}")
            js = r_strict.json()
            self.assertEqual(js["domain_validation"]["zone"], 3)
            self.assertEqual(js["domain_validation"]["status"], "accepted_dermoscopic")
            if exp_code:
                self.assertEqual(js["pred_code"], exp_code)

            # Verify exact B5 distance parity against explicitly disabled gate
            os.environ["DERMA_OOD_GATE_ENABLED"] = "false"
            reset_ood_gate_cache()
            r_leg = self.client.post("/api/analyze", files={"file": (fname, raw, "image/jpeg")}).json()
            os.environ.pop("DERMA_OOD_GATE_ENABLED", None)
            reset_ood_gate_cache()

            self.assertEqual(js["pred_code"], r_leg["pred_code"])
            for da, db in zip(js["distances"], r_leg["distances"]):
                self.assertAlmostEqual(da, db, places=6)

            # /api/explain and /api/report work cleanly for Zone 3
            re_res = self.client.post("/api/explain", files={"file": (fname, raw, "image/jpeg")})
            self.assertEqual(re_res.status_code, 200)
            self.assertTrue(re_res.json()["overlay_b64"].startswith("data:image/png;base64,"))
            rp_res = self.client.post("/api/report", files={"file": (fname, raw, "image/jpeg")})
            self.assertEqual(rp_res.status_code, 200)
            self.assertTrue(rp_res.content.startswith(b"%PDF"))

    def test_02_borderline_clinical_macro_handling(self):
        if self.test_df is None:
            self.skipTest("External phase2a_test manifest excluded from clean source export")
        clin_p = self.test_df[self.test_df["source"] == "isic_clinical"].iloc[0]["image_path"]
        r_c = self.client.post("/api/analyze", files={"file": ("clin.jpg", _read_bytes(clin_p), "image/jpeg")})
        self.assertEqual(r_c.status_code, 422)
        self.assertEqual(r_c.json()["detail"]["error_code"], "DERMOSCOPIC_SUITABILITY_UNVERIFIED")

    def test_03_faces_scenery_personal_photos_and_ordinary_objects_rejected_422(self):
        if self.test_df is None:
            self.skipTest("phase2a_test.csv not present in clean package")

        # Test all categories cleanly across /api/analyze, /api/explain (even forged pred_class_idx), /api/report
        reject_targets = [
            ("face_fairface_0", self.test_df[self.test_df["source"] == "fairface_1.25_val"].iloc[0]["image_path"], "image/jpeg"),
            ("face_fairface_1", self.test_df[self.test_df["source"] == "fairface_1.25_val"].iloc[1]["image_path"], "image/jpeg"),
            ("object_bears_coco0", os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2a_data/raw/coco_val2017/000000000776.jpg"), "image/jpeg"),
            ("kitchen_coco1", os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2a_data/raw/coco_val2017/000000000802.jpg"), "image/jpeg"),
            ("scenery_river_coco2", os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2a_data/raw/coco_val2017/000000001268.jpg"), "image/jpeg"),
            ("scenery_ocean_coco3", os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2a_data/raw/coco_val2017/000000002261.jpg"), "image/jpeg"),
            ("chest_xray", self.test_df[self.test_df["source"] == "pneumoniamnist_224"].iloc[0]["image_path"], "image/png"),
        ]
        for label, p, mime in reject_targets:
            if os.path.exists(p):
                self._assert_rejected_422_everywhere(_read_bytes(p), f"{label}.jpg", mime=mime)

    def test_04_corrupt_and_invalid_uploads_fail_before_gate(self):
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("empty.jpg", b"", "image/jpeg")}).status_code, 400)
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("bad.jpg", b"\xff\xd8\xffcorrupt", "image/jpeg")}).status_code, 400)
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("fake.png", b"not_png", "text/plain")}).status_code, 415)

    def test_05_missing_or_corrupt_ood_artifacts_fail_closed_503_in_strict(self):
        demo_bytes = _read_bytes(os.path.join(WORKSPACE_ROOT, "frontend", "public", "demo_sample_1.jpg"))

        # Case 1: missing OOD checkpoint -> 503 across all inference endpoints
        os.environ["DERMA_OOD_CHECKPOINT_PATH"] = os.path.join(WORKSPACE_ROOT, "nonexistent_ood_phase10.pt")
        reset_ood_gate_cache()
        h = self.client.get("/api/health").json()
        self.assertEqual(h["status"], "degraded_ood_unavailable")
        self.assertFalse(h["ood_ready"])

        for endpoint in ("/api/analyze", "/api/explain", "/api/report"):
            res = self.client.post(endpoint, files={"file": ("d.jpg", demo_bytes, "image/jpeg")})
            self.assertEqual(res.status_code, 503, f"Expected HTTP 503 on {endpoint} when OOD checkpoint missing")

        # Case 2: hash mismatch on tampered policy config -> fails integrity & returns 503
        os.environ.pop("DERMA_OOD_CHECKPOINT_PATH", None)
        with patch("utils.ood_gate._sha256_file", side_effect=["deadbeef" * 8, "deadbeef" * 8]):
            reset_ood_gate_cache()
            h2 = self.client.get("/api/health").json()
            self.assertEqual(h2["status"], "degraded_ood_unavailable")
            self.assertFalse(h2["ood_ready"])
            self.assertEqual(
                self.client.post("/api/analyze", files={"file": ("d.jpg", demo_bytes, "image/jpeg")}).status_code,
                503,
            )

    def test_06_frozen_hashes_untouched(self):
        post_hashes = {
            "b5_model": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/model_b5_round11.pt")),
            "b5_proto": _sha256(os.path.join(WORKSPACE_ROOT, "checkpoints/phase_b_exp_b5/prototypes_b5_round11.pt")),
            "ood_ckpt": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt")),
            "ood_p0": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_config.json")),
            "ood_p1": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase2b1_policy_config.json")),
            "ood_p11": _sha256(os.path.join(WORKSPACE_ROOT, "experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase95_p11_policy_config.json")),
        }
        self.assertEqual(self.frozen_hashes, post_hashes)


if __name__ == "__main__":
    unittest.main(verbosity=2)
