"""
Phase 14.7 Verification Suite: Image Ingestion Hardening, EXIF Orientation,
Minimum Resolution Floor, Strict Zone 2 Blocking, & Advisory Quality Integrity.

STRICT GOVERNANCE: Uses ONLY synthetic test fixtures and permitted public samples
(`frontend/public/demo_sample_{1,2}.jpg`). Never accesses HAM10000 locked test
(N=1494), phase2a_test (N=1668), or Phase 12.8B paired records.
"""

import hashlib
import io
import os
import sys
import unittest
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if WORKSPACE_ROOT not in sys.path:
    sys.path.insert(0, WORKSPACE_ROOT)

from backend.main import app
from utils.ood_gate import reset_ood_gate_cache


def _read_bytes(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()


def _make_jpeg_bytes(w: int, h: int, color=(150, 100, 90), exif_orientation: int | None = None) -> bytes:
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    arr[:, :] = color
    # Add deterministic visual texture so pixel_std >= 0.015 unless flat intentionally requested
    if w >= 32 and h >= 32:
        arr[: h // 3, :, 0] = min(255, color[0] + 60)
        arr[-h // 3 :, :, 2] = min(255, color[2] + 70)
    img = Image.fromarray(arr)
    buf = io.BytesIO()
    if exif_orientation is not None:
        exif = img.getexif()
        exif[0x0112] = exif_orientation  # Orientation tag
        img.save(buf, format="JPEG", quality=92, exif=exif)
    else:
        img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


class TestPhase147ValidationHardening(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def setUp(self):
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()

    def tearDown(self):
        for k in ("DERMA_OOD_GATE_ENABLED", "DERMA_OOD_MODE", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
            os.environ.pop(k, None)
        reset_ood_gate_cache()

    def test_01_exif_orientation_transposed_before_explain(self):
        # Stored sensor pixels are 300x160 landscape, but EXIF tag 6 specifies 90 deg CW -> upright 160x300
        raw_rotated = _make_jpeg_bytes(300, 160, color=(140, 90, 75), exif_orientation=6)
        os.environ["DERMA_OOD_GATE_ENABLED"] = "false"
        reset_ood_gate_cache()
        res = self.client.post("/api/explain", files={"file": ("cam_exif6.jpg", raw_rotated, "image/jpeg")})
        self.assertEqual(res.status_code, 200, res.text)
        orig_uri = res.json()["orig_image_b64"]
        import base64
        decoded = Image.open(io.BytesIO(base64.b64decode(orig_uri.split(",", 1)[1])))
        self.assertEqual(decoded.size, (160, 300))

    def test_02_minimum_resolution_boundary_128px(self):
        # 127x200 and 64x64 must fail with HTTP 422 IMAGE_RESOLUTION_TOO_LOW across all 3 endpoints
        for dims in ((64, 64), (127, 200), (200, 127)):
            tiny_bytes = _make_jpeg_bytes(dims[0], dims[1])
            for endpoint in ("/api/analyze", "/api/explain", "/api/report"):
                r = self.client.post(endpoint, files={"file": ("tiny.jpg", tiny_bytes, "image/jpeg")})
                self.assertEqual(r.status_code, 422, f"{dims} on {endpoint} got {r.status_code}: {r.text}")
                detail = r.json()["detail"]
                self.assertEqual(detail["error_code"], "IMAGE_RESOLUTION_TOO_LOW")
                self.assertTrue(detail["rejected_predictions"])
                self.assertFalse(r.content.startswith(b"%PDF"))

        # Permitted 256x144 demo_sample_1 and 256x192 demo_sample_2 must still pass cleanly in Zone 3
        for fname, exp_code in (("demo_sample_1.jpg", "NV"), ("demo_sample_2.jpg", "MEL")):
            p = os.path.join(WORKSPACE_ROOT, "frontend", "public", fname)
            r_ok = self.client.post("/api/analyze", files={"file": (fname, _read_bytes(p), "image/jpeg")})
            self.assertEqual(r_ok.status_code, 200, r_ok.text)
            js = r_ok.json()
            self.assertEqual(js["pred_code"], exp_code)
            self.assertEqual(js["domain_validation"]["zone"], 3)
            self.assertIn("quality_advisory", js)
            self.assertFalse(js["quality_advisory"]["is_blocking"])

    def test_03_empty_corrupted_and_unsupported_uploads(self):
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("empty.jpg", b"", "image/jpeg")}).status_code, 400)
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("bad.jpg", b"\xff\xd8\xffbadstream", "image/jpeg")}).status_code, 400)
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("bad.png", b"\x89PNG\r\n\x1a\nnotapng", "image/png")}).status_code, 400)
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("doc.pdf", b"%PDF-1.4 fake", "application/pdf")}).status_code, 415)
        self.assertEqual(self.client.post("/api/analyze", files={"file": ("vec.svg", b"<svg/>", "image/svg+xml")}).status_code, 415)

    def test_04_zone1_strict_rejection_preserved(self):
        # Uniform black frame triggers tier1_pixel_or_aspect -> Zone 1 HTTP 422 across all 3 endpoints
        flat = Image.new("RGB", (256, 256), (2, 2, 2))
        buf = io.BytesIO()
        flat.save(buf, format="JPEG")
        flat_bytes = buf.getvalue()

        for endpoint, data in (("/api/analyze", {}), ("/api/explain", {"pred_class_idx": "0"}), ("/api/report", {})):
            r = self.client.post(endpoint, files={"file": ("dark_flat.jpg", flat_bytes, "image/jpeg")}, data=data)
            self.assertEqual(r.status_code, 422)
            j = r.json()["detail"]
            self.assertEqual(j["error_code"], "NON_DERMOSCOPIC_INPUT_REJECTED")
            self.assertEqual(j["domain_validation"]["zone"], 1)
            self.assertTrue(j["rejected_predictions"])
            self.assertNotIn("pred_code", r.json())
            self.assertFalse(r.content.startswith(b"%PDF"))

    def test_05_zone2_strict_fail_closed_across_all_endpoints(self):
        valid_demo = _read_bytes(os.path.join(WORKSPACE_ROOT, "frontend", "public", "demo_sample_1.jpg"))
        fake_zone2_strict = {
            "gate_enabled": True,
            "gate_active": True,
            "mode": "strict",
            "status": "clinical_borderline_rejected",
            "policy": "P1.1_skin_sum",
            "zone": 2,
            "predicted_domain": "CLINICAL_BORDERLINE",
            "decision_reason": "borderline_clinical_argmax",
            "display_warning": True,
            "strict_blocking_active": True,
            "banner_title": "Input Suitability Unverified: Dermoscopic Scan Required (Zone 2)",
            "user_message": "Image suitability cannot be established; next step: use a suitable contact dermoscopic image.",
            "is_medical_diagnosis": False,
        }

        with patch("backend.api.router.evaluate_ood_gate_from_f384", return_value=fake_zone2_strict):
            for endpoint, data in (
                ("/api/analyze", {}),
                ("/api/explain", {}),
                ("/api/explain", {"pred_class_idx": "0"}),  # Client-supplied pred_class_idx cannot bypass Zone 2
                ("/api/report", {"include_gradcam": "true"}),
            ):
                r = self.client.post(endpoint, files={"file": ("phone_macro.jpg", valid_demo, "image/jpeg")}, data=data)
                self.assertEqual(r.status_code, 422, f"Expected HTTP 422 on {endpoint}, got {r.status_code}: {r.text}")
                j = r.json()
                detail = j["detail"]
                self.assertEqual(detail["error_code"], "DERMOSCOPIC_SUITABILITY_UNVERIFIED")
                self.assertTrue(detail["rejected_predictions"])
                self.assertEqual(detail["domain_validation"]["zone"], 2)
                self.assertEqual(detail["domain_validation"]["status"], "clinical_borderline_rejected")
                self.assertNotIn("pred_code", j)
                self.assertNotIn("pred_dist", j)
                self.assertNotIn("heatmap_b64", j)
                self.assertNotIn("overlay_b64", j)
                self.assertFalse(r.content.startswith(b"%PDF"))

        # Explicit non-strict advisory mode must preserve non-blocking Zone 2 behavior
        os.environ["DERMA_OOD_MODE"] = "advisory"
        reset_ood_gate_cache()
        fake_zone2_advisory = {
            **fake_zone2_strict,
            "mode": "advisory",
            "status": "clinical_borderline",
            "strict_blocking_active": False,
        }
        with patch("backend.api.router.evaluate_ood_gate_from_f384", return_value=fake_zone2_advisory):
            r_adv = self.client.post("/api/analyze", files={"file": ("phone_macro.jpg", valid_demo, "image/jpeg")})
            self.assertEqual(r_adv.status_code, 200)
            self.assertEqual(r_adv.json()["domain_validation"]["zone"], 2)
            self.assertEqual(r_adv.json()["domain_validation"]["status"], "clinical_borderline")

    def test_06_dark_tone_and_glare_not_auto_rejected_by_luminance(self):
        # Verify synthetic darker luminance image clears advisory quality check (not auto-rejected)
        dark_skin = _make_jpeg_bytes(256, 256, color=(42, 30, 24))
        os.environ["DERMA_OOD_GATE_ENABLED"] = "false"
        reset_ood_gate_cache()
        r = self.client.post("/api/analyze", files={"file": ("dark_tone.jpg", dark_skin, "image/jpeg")})
        self.assertEqual(r.status_code, 200)
        qa = r.json()["quality_advisory"]
        self.assertFalse(qa["is_blocking"])
        self.assertTrue(any("Low luminance" in a for a in qa["advisories"]))


    def test_07_ood_gate_zone2_strict_and_advisory_status_output(self):
        import torch
        from utils.ood_gate import evaluate_ood_gate_from_f384, _load_gate_artifacts, get_ood_runtime_config

        cfg = get_ood_runtime_config()
        state = _load_gate_artifacts(cfg["ckpt_path"], cfg["policy_path"])
        img = Image.new("RGB", (256, 256), (120, 90, 80))
        img_arr = np.asarray(img, dtype=np.uint8).copy()
        img_arr[:60, :, :] = 190
        img = Image.fromarray(img_arr)
        f384 = torch.zeros((1, 384), dtype=torch.float32)

        # Force logits corresponding to Zone 2 (p_clin dominant: index 1 high, index 0 & 2 near-zero) and low anomaly
        class _FakeZone2Head:
            def __call__(self, x):
                return torch.tensor([[0.0, 10.0, 0.0]], dtype=torch.float32)

        with patch.dict(state, {"head": _FakeZone2Head()}), patch("utils.ood_gate._score_384d_anomaly_single", return_value=0.5):
            os.environ["DERMA_OOD_MODE"] = "strict"
            dv_strict = evaluate_ood_gate_from_f384(img, f384)
            self.assertEqual(dv_strict["zone"], 2)
            self.assertEqual(dv_strict["status"], "clinical_borderline_rejected")
            self.assertTrue(dv_strict["strict_blocking_active"])

            os.environ["DERMA_OOD_MODE"] = "advisory"
            dv_adv = evaluate_ood_gate_from_f384(img, f384)
            self.assertEqual(dv_adv["zone"], 2)
            self.assertEqual(dv_adv["status"], "clinical_borderline")
            self.assertFalse(dv_adv["strict_blocking_active"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
