"""
Comprehensive Regression & Cross-Page Prediction Consistency Test Suite for DERMA-FED AI.

Verifies:
1. Canonical HAM10000 index-to-class mapping across backend constants, inference, explain, and PDF.
2. Recorded reference metrics & single canonical computation core (`Relative Prototype Proximity`,
   `Separation Margin`, and 7-class ascending rankings).
3. Cross-endpoint parity (/api/analyze == /api/explain == /api/report) on real 600x450 HAM10000
   images plus landscape/portrait non-square images.
4. Grad-CAM & specimen un-mirrored alignment (no reflection-padding border artifacts; matching aspect ratio).
5. PDF stream inspection: exact 2 pages, no '++', no '[:21]' label truncation, synchronized
   requisition ID & timestamp, accurate 'backbone.final_conv (MobileViT-XS)' target layer, honest privacy.
6. Upload validation / negative security checks & zero parameter mutation.
"""

import base64
import io
import os
import re
import sys
import unittest
import zlib

import numpy as np
import torch
from fastapi.testclient import TestClient
from PIL import Image

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if WORKSPACE_ROOT not in sys.path:
    sys.path.insert(0, WORKSPACE_ROOT)

from app.model_loader import load_final_model
from backend.main import app
from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES
from utils.ood_gate import reset_ood_gate_cache
from utils.explainability import compute_canonical_prototype_metrics, GRADCAM_TARGET_LAYER_NAME


def _b64_to_pil(b64_uri: str) -> Image.Image:
    assert b64_uri.startswith("data:image/png;base64,"), "Expected PNG data URI"
    raw = base64.b64decode(b64_uri.split(",", 1)[1])
    return Image.open(io.BytesIO(raw)).convert("RGB")


def _extract_pdf_text_and_pages(pdf_bytes: bytes) -> tuple[int, str]:
    """Decompresses FlateDecode PDF streams in pure Python to inspect rendered text & page count."""
    page_count = len(re.findall(rb"/Type\s*/Page\b(?!s)", pdf_bytes))
    chunks = []
    # Deterministic PDF stream slicing using /Length headers (avoids regex collisions inside binary image streams)
    for m in re.finditer(rb"/Length\s+(\d+)\b[^>]*>>\s*stream\r?\n", pdf_bytes):
        length = int(m.group(1))
        start = m.end()
        if start + length <= len(pdf_bytes):
            stream_data = pdf_bytes[start : start + length]
            try:
                decompressed = zlib.decompress(stream_data)
                if b"BT" in decompressed and b"ET" in decompressed:
                    chunks.append(decompressed.decode("latin-1", errors="ignore"))
            except Exception:
                pass
    if not chunks:
        for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", pdf_bytes, re.DOTALL):
            stream_data = match.group(1)
            try:
                decompressed = zlib.decompress(stream_data)
                # Only append PDF page content streams containing text operators (skip raster pixel XObjects)
                if b"BT" in decompressed and b"ET" in decompressed:
                    chunks.append(decompressed.decode("latin-1", errors="ignore"))
            except Exception:
                pass

    joined = "\n".join(chunks)
    # Extract literal PDF text operators strictly within BT..ET text objects (never raw image streams)
    bt_blocks = re.findall(r"\bBT\b(.*?)\bET\b", joined, re.DOTALL)
    text_source = "\n".join(bt_blocks) if bt_blocks else joined
    literals = re.findall(r"\((?:\\.|[^\\()])*\)", text_source)
    extracted = " ".join(
        s[1:-1].replace(r"\(", "(").replace(r"\)", ")").replace(r"\\", "\\") for s in literals
    )
    return page_count, extracted


def _find_sample_ham10000_image() -> str | None:
    """Finds an authentic 600x450 HAM10000 image in data/raw if present."""
    candidates = [
        os.path.join(WORKSPACE_ROOT, "data", "raw", "HAM10000", "HAM10000_images_part_2", "ISIC_0030366.jpg"),
        os.path.join(WORKSPACE_ROOT, "data", "raw", "HAM10000", "HAM10000_images_part_1", "ISIC_0024951.jpg"),
        os.path.join(WORKSPACE_ROOT, "frontend", "public", "demo_sample_1.jpg"),
    ]
    for path in candidates:
        if os.path.exists(path):
            return path
    return None


class TestPredictionConsistencyAndPdf(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.real_img_path = _find_sample_ham10000_image()

    def test_01_canonical_class_order_and_recorded_session_metrics(self):
        self.assertEqual(CLASS_NAMES, ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"])

        # Recorded reference distances in canonical index order (0=MEL..6=VASC)
        recorded_dists = np.array(
            [0.996224, 1.033827, 1.329786, 1.441819, 1.196574, 1.564112, 1.639960],
            dtype=np.float64,
        )
        m = compute_canonical_prototype_metrics(recorded_dists)

        self.assertEqual(m["pred_class_idx"], 0)
        self.assertEqual(m["pred_code"], "MEL")
        self.assertEqual(m["pred_full"], "Melanoma")
        self.assertAlmostEqual(m["pred_dist"], 0.996224, places=6)
        self.assertAlmostEqual(m["separation_margin"], 1.033827 - 0.996224, places=6)
        self.assertAlmostEqual(m["relative_proximity"], 39.25317, places=3)

        expected_order = ["MEL", "NV", "BKL", "BCC", "AKIEC", "DF", "VASC"]
        self.assertEqual([r["code"] for r in m["rankings"]], expected_order)
        self.assertEqual([r["rank"] for r in m["rankings"]], [1, 2, 3, 4, 5, 6, 7])

        # Verify AKIEC vs VASC mapping never shifts alphabetically
        akiec_dists = np.array([1.5, 1.4, 1.3, 0.42, 1.2, 1.6, 1.7])
        m_akiec = compute_canonical_prototype_metrics(akiec_dists)
        self.assertEqual(m_akiec["pred_class_idx"], 3)
        self.assertEqual(m_akiec["pred_code"], "AKIEC")

        with self.assertRaises(ValueError):
            compute_canonical_prototype_metrics([0.1, 0.2, 0.3])

    def test_02_cross_endpoint_parity_and_unmirrored_gradcam(self):
        # Test rectangular 600x450 image (either authentic HAM10000 or distinct asymmetric target)
        if self.real_img_path:
            with open(self.real_img_path, "rb") as f:
                img_bytes = f.read()
            src_pil = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            fname = os.path.basename(self.real_img_path)
        else:
            arr = np.zeros((450, 600, 3), dtype=np.uint8)
            arr[120:320, 180:420] = [180, 75, 65]
            # Distinct top/bottom bands so any reflection-mirroring artifact becomes measurable
            arr[:40, :] = [15, 220, 40]
            arr[-40:, :] = [20, 40, 230]
            buf = io.BytesIO()
            src_pil = Image.fromarray(arr)
            src_pil.save(buf, format="JPEG", quality=95)
            img_bytes = buf.getvalue()
            fname = "rect_lesion.jpg"

        r_analyze = self.client.post(
            "/api/analyze", files={"file": (fname, img_bytes, "image/jpeg")}
        )
        self.assertEqual(r_analyze.status_code, 200, r_analyze.text)
        a_data = r_analyze.json()

        r_explain = self.client.post(
            "/api/explain",
            files={"file": (fname, img_bytes, "image/jpeg")},
            data={"pred_class_idx": str(a_data["pred_class_idx"])},
        )
        self.assertEqual(r_explain.status_code, 200, r_explain.text)
        e_data = r_explain.json()

        # No uncalibrated softmax percentages emitted
        self.assertNotIn("calibrated_confidence", a_data)
        self.assertNotIn("calibrated_probability", a_data["rankings"][0])

        # Exact metric parity between /api/analyze and /api/explain
        self.assertEqual(a_data["pred_class_idx"], e_data["pred_class_idx"])
        self.assertEqual(a_data["pred_code"], e_data["pred_code"])
        self.assertEqual(a_data["pred_full"], e_data["pred_full"])
        self.assertAlmostEqual(a_data["pred_dist"], e_data["pred_dist"], places=6)
        self.assertAlmostEqual(a_data["relative_proximity"], e_data["relative_proximity"], places=4)
        self.assertAlmostEqual(a_data["separation_margin"], e_data["separation_margin"], places=6)
        self.assertEqual(a_data["target_layer"], GRADCAM_TARGET_LAYER_NAME)
        self.assertEqual(e_data["target_layer"], GRADCAM_TARGET_LAYER_NAME)
        self.assertEqual(
            [r["code"] for r in a_data["rankings"]],
            [r["code"] for r in e_data["rankings"]],
        )
        for d_a, d_e in zip(a_data["distances"], e_data["distances"]):
            self.assertAlmostEqual(d_a, d_e, places=6)

        # Verify un-mirrored Grad-CAM output shapes match original non-square aspect ratio
        orig_out = _b64_to_pil(e_data["orig_image_b64"])
        heat_out = _b64_to_pil(e_data["heatmap_b64"])
        over_out = _b64_to_pil(e_data["overlay_b64"])

        self.assertEqual(orig_out.size, heat_out.size)
        self.assertEqual(orig_out.size, over_out.size)
        src_w, src_h = src_pil.size
        out_w, out_h = orig_out.size
        self.assertAlmostEqual(out_w / float(out_h), src_w / float(src_h), places=2)

        # Confirm zero mirrored top/bottom reflection borders by comparing orig_out to clean resized src_pil
        expected_clean = np.asarray(src_pil.resize((out_w, out_h), Image.Resampling.BILINEAR), dtype=np.float32)
        actual_orig = np.asarray(orig_out, dtype=np.float32)
        mean_abs_diff = float(np.mean(np.abs(actual_orig - expected_clean)))
        self.assertLess(mean_abs_diff, 1.5, "Grad-CAM orig_image diverged from clean unpadded image!")

        # PDF synchronized report check
        r_pdf = self.client.post(
            "/api/report",
            files={"file": (fname, img_bytes, "image/jpeg")},
            data={"timestamp": a_data["timestamp"], "report_id": a_data["report_id"]},
        )
        self.assertEqual(r_pdf.status_code, 200, r_pdf.text)
        self.assertEqual(r_pdf.headers["content-type"], "application/pdf")
        pdf_bytes = r_pdf.content
        self.assertTrue(pdf_bytes.startswith(b"%PDF-1."))

        page_count, pdf_text = _extract_pdf_text_and_pages(pdf_bytes)
        self.assertEqual(page_count, 2, f"Expected 2 pages, got {page_count}")
        self.assertIn(a_data["report_id"], pdf_text)
        self.assertIn(a_data["timestamp"], pdf_text)
        self.assertIn(f"{a_data['relative_proximity']:.1f}%", pdf_text)
        self.assertIn(f"+{a_data['separation_margin']:.6f}", pdf_text)
        self.assertIn("backbone.final_conv (MobileViT-XS)", pdf_text)
        self.assertIn("RELATIVE PROXIMITY:", pdf_text)
        self.assertIn("L2 Bound C = 1.0", pdf_text)
        self.assertIn("Formal Eps: N/A", pdf_text)
        self.assertNotIn("++", pdf_text)
        self.assertNotIn("conv_1x1", pdf_text)
        self.assertNotIn("Relative Similarity", pdf_text)
        # Ensure full untruncated lesion labels exist cleanly in the table
        for full_name in FULL_CLASS_NAMES.values():
            # Multi-line wrap splits on words, so verify key identifying substring without [:21] slicing
            if full_name == "Actinic Keratosis / Intraepithelial Carcinoma":
                self.assertIn("Intraepithelial Carcinoma", pdf_text)
            elif full_name == "Benign Keratosis-like Lesions":
                self.assertIn("Benign Keratosis-like Lesions", pdf_text)
            else:
                self.assertIn(full_name, pdf_text)

    def test_03_synthetic_portrait_aspect_preservation(self):
        # Asymmetric tall portrait image (300x500) to guarantee left/right padding unpads properly
        arr = np.full((500, 300, 3), 120, dtype=np.uint8)
        arr[150:350, 70:230] = [190, 80, 90]
        arr[:, :30] = [255, 0, 0]
        arr[:, -30:] = [0, 0, 255]
        src_pil = Image.fromarray(arr)
        buf = io.BytesIO()
        src_pil.save(buf, format="PNG")
        png_bytes = buf.getvalue()

        # Synthetic non-dermoscopic aspect-preservation fixture temporarily disables OOD domain gate
        prev_enabled = os.environ.get("DERMA_OOD_GATE_ENABLED")
        try:
            os.environ["DERMA_OOD_GATE_ENABLED"] = "false"
            reset_ood_gate_cache()
            r_explain = self.client.post(
                "/api/explain", files={"file": ("portrait.png", png_bytes, "image/png")}
            )
            self.assertEqual(r_explain.status_code, 200)
        finally:
            if prev_enabled is None:
                os.environ.pop("DERMA_OOD_GATE_ENABLED", None)
            else:
                os.environ["DERMA_OOD_GATE_ENABLED"] = prev_enabled
            reset_ood_gate_cache()
        e_data = r_explain.json()
        orig_out = _b64_to_pil(e_data["orig_image_b64"])
        heat_out = _b64_to_pil(e_data["heatmap_b64"])
        over_out = _b64_to_pil(e_data["overlay_b64"])
        self.assertEqual(orig_out.size, (300, 500))
        self.assertEqual(heat_out.size, (300, 500))
        self.assertEqual(over_out.size, (300, 500))
        # Left strip should remain red (not blue), right strip should remain blue
        out_arr = np.asarray(orig_out)
        self.assertGreater(float(out_arr[:, 10, 0].mean()), 220.0)
        self.assertGreater(float(out_arr[:, -10, 2].mean()), 220.0)

    def test_04_negative_and_security_inputs(self):
        r_empty = self.client.post("/api/analyze", files={"file": ("empty.png", b"", "image/png")})
        self.assertEqual(r_empty.status_code, 400)

        r_bad_type = self.client.post(
            "/api/analyze", files={"file": ("bad.txt", b"not an image payload", "text/plain")}
        )
        self.assertEqual(r_bad_type.status_code, 415)

        img = Image.new("RGB", (64, 64), (100, 120, 140))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        r_oob = self.client.post(
            "/api/explain",
            files={"file": ("tiny.png", buf.getvalue(), "image/png")},
            data={"pred_class_idx": "9"},
        )
        self.assertEqual(r_oob.status_code, 400)

        # Security headers check on /api/health
        r_hdr = self.client.get("/api/health")
        self.assertEqual(r_hdr.status_code, 200)
        self.assertEqual(r_hdr.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(r_hdr.headers.get("x-frame-options"), "DENY")
        self.assertEqual(r_hdr.headers.get("referrer-policy"), "strict-origin-when-cross-origin")
        self.assertEqual(r_hdr.headers.get("cache-control"), "no-store")

        # Production public GET vs fail-closed protected POST auth check (Phase 16.3-16.5)
        prev_env = os.environ.get("DERMA_ENV")
        prev_key = os.environ.get("DERMA_API_KEY")
        try:
            valid_buf = io.BytesIO()
            Image.new("RGB", (224, 224), (110, 100, 90)).save(valid_buf, format="PNG")
            valid_png = valid_buf.getvalue()

            def _assert_public_health_honest():
                r_pub = self.client.get("/api/health")
                self.assertEqual(r_pub.status_code, 200)
                h_data = r_pub.json()
                self.assertIn("model_ready", h_data)
                self.assertIn("ood_ready", h_data)
                if not h_data["model_ready"]:
                    self.assertEqual(h_data["status"], "degraded_missing_artifacts")
                else:
                    self.assertIn(h_data["status"], ("online", "degraded_ood_unavailable"))

            os.environ["DERMA_ENV"] = "production"
            os.environ.pop("DERMA_API_KEY", None)
            _assert_public_health_honest()

            # Protected POST compute endpoints must fail closed with 503 when DERMA_API_KEY is unset
            for ep in ("/api/analyze", "/api/explain", "/api/report"):
                r_unconfigured = self.client.post(
                    ep, files={"file": ("valid.png", valid_png, "image/png")}
                )
                self.assertEqual(r_unconfigured.status_code, 503, f"Expected 503 on {ep}")

            os.environ["DERMA_API_KEY"] = "phase5-test-secret"
            _assert_public_health_honest()

            # Protected POST routes reject missing or wrong X-DERMA-API-KEY with 401
            for ep in ("/api/analyze", "/api/explain", "/api/report"):
                r_no_hdr = self.client.post(
                    ep, files={"file": ("valid.png", valid_png, "image/png")}
                )
                self.assertEqual(r_no_hdr.status_code, 401, f"Expected 401 without header on {ep}")

                r_bad_hdr = self.client.post(
                    ep,
                    headers={"X-DERMA-API-KEY": "wrong-secret"},
                    files={"file": ("valid.png", valid_png, "image/png")},
                )
                self.assertEqual(r_bad_hdr.status_code, 401, f"Expected 401 with bad header on {ep}")

            # Authenticated POST honors Phase 16.5 input validation before model loading (415 -> invalid media)
            r_auth_bad = self.client.post(
                "/api/analyze",
                headers={"X-DERMA-API-KEY": "phase5-test-secret"},
                files={"file": ("bad.txt", b"not an image payload", "text/plain")},
            )
            self.assertEqual(r_auth_bad.status_code, 415)

            # Authenticated valid image passes auth (!= 401) and fails closed 503 when .pt artifacts are absent
            if not self.client.get("/api/health").json().get("model_ready"):
                r_auth_missing = self.client.post(
                    "/api/analyze",
                    headers={"X-DERMA-API-KEY": "phase5-test-secret"},
                    files={"file": ("valid.png", valid_png, "image/png")},
                )
                self.assertEqual(r_auth_missing.status_code, 503)
        finally:
            if prev_env is None:
                os.environ.pop("DERMA_ENV", None)
            else:
                os.environ["DERMA_ENV"] = prev_env
            if prev_key is None:
                os.environ.pop("DERMA_API_KEY", None)
            else:
                os.environ["DERMA_API_KEY"] = prev_key

    def test_05_zero_parameter_mutation(self):
        model, _ = load_final_model()
        trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
        self.assertEqual(trainable_params, 0)

    def test_06_workstation_endpoints_and_pdf_gradcam_pref(self):
        # 1. Evaluation summary endpoint uses saved B5 Round 11 held-out test artifacts (not stale Phase 47)
        r_eval = self.client.get("/api/evaluation-summary")
        self.assertEqual(r_eval.status_code, 200)
        e_data = r_eval.json()
        self.assertTrue(e_data.get("available"))
        self.assertFalse(e_data.get("is_rollback"))
        self.assertEqual(e_data.get("active_checkpoint_id"), "exp_b5_l2_cosine_la_reg_12r_r11")
        active = e_data["active_test_metrics"]
        self.assertAlmostEqual(active["overall_accuracy"], 0.658, places=3)
        self.assertAlmostEqual(active["balanced_accuracy"], 0.4518, places=4)
        self.assertAlmostEqual(active["macro_f1"], 0.3794, places=4)
        self.assertAlmostEqual(active["weighted_f1"], 0.6849, places=4)
        self.assertEqual(active["best_round"], 11)
        self.assertEqual(active["total_rounds"], 12)
        self.assertEqual(e_data["historical_phase47_test_metrics"]["overall_accuracy"], 0.429)
        self.assertNotAlmostEqual(active["overall_accuracy"], 0.429, places=2)
        self.assertEqual(len(e_data["report"]["confusion_matrix"]), 7)
        self.assertEqual(len(e_data.get("round_history", [])), 12)
        self.assertEqual(e_data["dataset_summary"]["total_images"], 10015)

        # 2. Federated status explicitly declares simulation, FedProx (11 rounds), no false DP-SGD, sums to 6,981 scans
        r_fed = self.client.get("/api/federated-status")
        self.assertEqual(r_fed.status_code, 200)
        f_data = r_fed.json()
        self.assertTrue(f_data.get("is_simulation"))
        self.assertEqual(f_data["coordinator"]["rounds_completed"], 11)
        self.assertIn("FEDPROX", f_data["coordinator"]["strategy"])
        dp = f_data.get("differential_privacy", {})
        self.assertFalse(dp.get("dp_sgd_active"))
        self.assertFalse(dp.get("dp_noise_active_in_b5"))
        self.assertFalse(dp.get("formal_dp_guaranteed"))
        clients = f_data.get("clients", [])
        self.assertEqual(len(clients), 4)
        self.assertTrue(all(c.get("simulated") is True for c in clients))
        self.assertEqual(sum(c["train_samples"] for c in clients), 6981)

        # 3. PDF export honors include_gradcam=false preference and includes honest domain/FedProx metadata
        sample_path = _find_sample_ham10000_image() or os.path.join(WORKSPACE_ROOT, "frontend", "public", "demo_sample_1.jpg")
        with open(sample_path, "rb") as f_img:
            img_bytes = f_img.read()
        r_pdf = self.client.post(
            "/api/report",
            files={"file": (os.path.basename(sample_path), img_bytes, "image/jpeg")},
            data={"include_gradcam": "false"},
        )
        self.assertEqual(r_pdf.status_code, 200)
        self.assertEqual(r_pdf.headers.get("content-type"), "application/pdf")
        page_count, pdf_text = _extract_pdf_text_and_pages(r_pdf.content)
        self.assertEqual(page_count, 2)
        self.assertIn("Omitted per Report Pref", pdf_text)
        self.assertIn("DOMAIN VALIDATION STATUS: DERMOSCOPIC ACCEPTED (ZONE 3)", pdf_text)
        self.assertIn("FedAvg + FedProx", pdf_text)
        self.assertIn("Fitzpatrick IV-VI", pdf_text)


if __name__ == "__main__":
    unittest.main(verbosity=2)

