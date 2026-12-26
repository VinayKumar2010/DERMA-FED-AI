"""
Phase 9 Missing-Artifact Fail-Closed Safety & Normal Inference Parity Tests.

Verifies without touching or modifying any on-disk .pt/.json checkpoint artifacts:
1. Missing model checkpoint -> /api/health degraded, /api/analyze, /api/explain, /api/report return HTTP 503.
2. Missing prototype artifact -> /api/health degraded, all three inference endpoints return HTTP 503.
3. Corrupt/unreadable checkpoint and all-zero prototype fallback -> HTTP 503 fail-closed (no fake diagnosis/Grad-CAM/PDF).
4. Missing OOD artifact -> ood_gate / domain_validation report explicit 'unavailable' without fake scores.
5. Non-inference metadata endpoints (/api/evaluation-summary, /api/federated-status) remain HTTP 200.
6. Normal inference with genuine B5 Round 11 + prototype artifacts works across NV & MEL demo scans
   (/api/analyze, /api/explain, /api/report return HTTP 200 with full cross-endpoint parity).
"""

import os
import re
import sys
import unittest
from unittest.mock import patch

import torch
from fastapi.testclient import TestClient

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if WORKSPACE_ROOT not in sys.path:
    sys.path.insert(0, WORKSPACE_ROOT)

import app.model_loader as model_loader
import backend.api.router as api_router
from backend.main import app
from utils.ood_gate import reset_ood_gate_cache


_ORIG_EXISTS = os.path.exists


def _reset_all_engine_caches():
    api_router._MODEL = None
    api_router._PROTOTYPES = None
    api_router._ENGINE_STATUS = {
        "model_loaded": False,
        "prototypes_loaded": False,
        "model_msg": "",
        "proto_msg": "",
    }
    model_loader.load_final_model.clear()
    model_loader.load_federated_prototypes.clear()
    reset_ood_gate_cache()


def _read_demo_bytes(filename: str) -> bytes:
    path = os.path.join(WORKSPACE_ROOT, "frontend", "public", filename)
    with open(path, "rb") as f:
        return f.read()


class TestPhase9MissingArtifactSafetyAndParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.nv_bytes = _read_demo_bytes("demo_sample_1.jpg")
        cls.mel_bytes = _read_demo_bytes("demo_sample_2.jpg")

    def setUp(self):
        self._saved_env = {
            k: os.environ.get(k)
            for k in (
                "DERMA_OOD_GATE_ENABLED",
                "DERMA_OOD_MODE",
                "DERMA_OOD_CHECKPOINT_PATH",
                "DERMA_OOD_POLICY_PATH",
                "DERMA_USE_PHASE47_ROLLBACK",
            )
        }
        _reset_all_engine_caches()

    def tearDown(self):
        for k, v in self._saved_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        _reset_all_engine_caches()

    def _assert_all_inference_endpoints_503(self):
        for endpoint, extra_data in (
            ("/api/analyze", {}),
            ("/api/explain", {}),
            ("/api/report", {"include_gradcam": "true"}),
        ):
            res = self.client.post(
                endpoint,
                files={"file": ("demo_sample_1.jpg", self.nv_bytes, "image/jpeg")},
                data=extra_data,
            )
            self.assertEqual(
                res.status_code,
                503,
                f"Expected HTTP 503 on {endpoint} when artifacts unavailable, got {res.status_code}: {res.text}",
            )
            body = res.json()
            self.assertIn("detail", body)
            self.assertNotIn("pred_code", body)
            self.assertNotIn("heatmap_b64", body)
            self.assertFalse(res.content.startswith(b"%PDF"), f"{endpoint} returned PDF bytes on failure")

    def test_01_missing_model_checkpoint_fails_closed_503(self):
        def fake_exists(path):
            norm = str(path).replace("\\", "/")
            if norm.endswith(".pt") and "proto" not in os.path.basename(norm):
                return False
            return _ORIG_EXISTS(path)

        with patch("app.model_loader.os.path.exists", side_effect=fake_exists):
            _reset_all_engine_caches()
            h = self.client.get("/api/health")
            self.assertEqual(h.status_code, 200)
            hj = h.json()
            self.assertEqual(hj["status"], "degraded_missing_artifacts")
            self.assertFalse(hj["model_ready"])
            self.assertFalse(hj["model_loaded"])
            self.assertTrue(hj["prototypes_loaded"])

            self._assert_all_inference_endpoints_503()

    def test_02_missing_prototype_artifact_fails_closed_503(self):
        def fake_exists(path):
            norm = str(path).replace("\\", "/")
            if norm.endswith(".pt") and ("proto" in os.path.basename(norm)):
                return False
            return _ORIG_EXISTS(path)

        with patch("app.model_loader.os.path.exists", side_effect=fake_exists):
            _reset_all_engine_caches()
            h = self.client.get("/api/health")
            self.assertEqual(h.status_code, 200)
            hj = h.json()
            self.assertEqual(hj["status"], "degraded_missing_artifacts")
            self.assertFalse(hj["model_ready"])
            self.assertTrue(hj["model_loaded"])
            self.assertFalse(hj["prototypes_loaded"])

            self._assert_all_inference_endpoints_503()

    def test_03_corrupt_checkpoint_and_zero_prototypes_fail_closed_503(self):
        # 3a: Corrupted/unreadable checkpoint raises during torch.load
        orig_torch_load = model_loader.torch.load

        def corrupt_torch_load(path, *args, **kwargs):
            norm = str(path).replace("\\", "/")
            if norm.endswith(".pt"):
                raise RuntimeError("Simulated corrupt/unreadable checkpoint stream")
            return orig_torch_load(path, *args, **kwargs)

        with patch("app.model_loader.torch.load", side_effect=corrupt_torch_load):
            _reset_all_engine_caches()
            h = self.client.get("/api/health")
            self.assertEqual(h.status_code, 200)
            hj = h.json()
            self.assertEqual(hj["status"], "degraded_missing_artifacts")
            self.assertFalse(hj["model_ready"])
            self.assertFalse(hj["model_loaded"])
            self.assertFalse(hj["prototypes_loaded"])

            self._assert_all_inference_endpoints_503()

        # 3b: Zero-tensor prototype guard even if status text erroneously claims success
        zero_proto = torch.zeros((7, 320), dtype=torch.float32)
        with patch("backend.api.router.load_federated_prototypes", return_value=(zero_proto, "Successfully loaded dummy")):
            _reset_all_engine_caches()
            h2 = self.client.get("/api/health")
            self.assertEqual(h2.status_code, 200)
            hj2 = h2.json()
            self.assertEqual(hj2["status"], "degraded_missing_artifacts")
            self.assertFalse(hj2["model_ready"])
            self.assertFalse(hj2["prototypes_loaded"])

            self._assert_all_inference_endpoints_503()

    def test_04_missing_ood_artifact_returns_explicit_unavailable(self):
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "advisory"
        os.environ["DERMA_OOD_CHECKPOINT_PATH"] = os.path.join(WORKSPACE_ROOT, "nonexistent_phase9_ood.pt")
        _reset_all_engine_caches()

        h = self.client.get("/api/health")
        self.assertEqual(h.status_code, 200)
        hj = h.json()
        self.assertTrue(hj["model_ready"])
        self.assertEqual(hj["status"], "online")
        self.assertEqual(hj["ood_gate"]["status"], "unavailable")
        self.assertFalse(hj["ood_gate"]["gate_active"])

        r_a = self.client.post(
            "/api/analyze",
            files={"file": ("demo_sample_1.jpg", self.nv_bytes, "image/jpeg")},
        )
        self.assertEqual(r_a.status_code, 200)
        dv = r_a.json()["domain_validation"]
        self.assertEqual(dv["status"], "unavailable")
        self.assertFalse(dv["gate_active"])
        self.assertTrue(dv["display_warning"])
        self.assertNotIn("p_derm", dv)

    def test_05_non_inference_metadata_endpoints_stay_200_when_weights_missing(self):
        def fake_exists_no_pt(path):
            if str(path).lower().endswith(".pt"):
                return False
            return _ORIG_EXISTS(path)

        with patch("app.model_loader.os.path.exists", side_effect=fake_exists_no_pt):
            _reset_all_engine_caches()
            h = self.client.get("/api/health").json()
            self.assertEqual(h["status"], "degraded_missing_artifacts")
            self.assertFalse(h["model_ready"])

            r_eval = self.client.get("/api/evaluation-summary")
            self.assertEqual(r_eval.status_code, 200)
            ej = r_eval.json()
            self.assertTrue(ej["available"])
            self.assertAlmostEqual(ej["active_test_metrics"]["accuracy"], 0.658, places=3)

            r_fed = self.client.get("/api/federated-status")
            self.assertEqual(r_fed.status_code, 200)
            fj = r_fed.json()
            self.assertEqual(len(fj["clients"]), 4)
            self.assertFalse(fj["differential_privacy"]["dp_sgd_active"])

    def test_06_normal_inference_and_cross_endpoint_parity(self):
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "advisory"
        _reset_all_engine_caches()

        h = self.client.get("/api/health")
        self.assertEqual(h.status_code, 200)
        hj = h.json()
        self.assertEqual(hj["status"], "online")
        self.assertTrue(hj["model_ready"])
        self.assertEqual(hj["head_variant"], "b5_cosine")
        self.assertEqual(hj["prototypes_shape"], [7, 320])
        self.assertEqual(hj["ood_gate"]["status"], "ready")

        for filename, img_bytes, expected_code in (
            ("demo_sample_1.jpg", self.nv_bytes, "NV"),
            ("demo_sample_2.jpg", self.mel_bytes, "MEL"),
        ):
            r_a = self.client.post("/api/analyze", files={"file": (filename, img_bytes, "image/jpeg")})
            self.assertEqual(r_a.status_code, 200, f"Unexpected status on /api/analyze for {filename}")
            aj = r_a.json()
            self.assertEqual(aj["pred_code"], expected_code)
            self.assertEqual(aj["domain_validation"]["zone"], 3)
            self.assertEqual(aj["domain_validation"]["status"], "accepted_dermoscopic")

            r_e = self.client.post("/api/explain", files={"file": (filename, img_bytes, "image/jpeg")})
            self.assertEqual(r_e.status_code, 200, f"Unexpected status on /api/explain for {filename}")
            ej = r_e.json()
            self.assertEqual(ej["pred_code"], aj["pred_code"])
            self.assertEqual(ej["pred_dist"], aj["pred_dist"])
            self.assertEqual(ej["distances"], aj["distances"])
            self.assertEqual(ej["rankings"], aj["rankings"])
            self.assertTrue(ej["heatmap_b64"].startswith("data:image/png;base64,"))
            self.assertTrue(ej["overlay_b64"].startswith("data:image/png;base64,"))

            r_p = self.client.post(
                "/api/report",
                files={"file": (filename, img_bytes, "image/jpeg")},
                data={"timestamp": aj["timestamp"], "report_id": aj["report_id"], "include_gradcam": "true"},
            )
            self.assertEqual(r_p.status_code, 200, f"Unexpected status on /api/report for {filename}")
            self.assertTrue(r_p.content.startswith(b"%PDF"))
            self.assertGreater(len(r_p.content), 10000)
            pages = len(re.findall(rb"/Type\s*/Page\b(?!s)", r_p.content))
            self.assertEqual(pages, 2)


if __name__ == "__main__":
    unittest.main()
