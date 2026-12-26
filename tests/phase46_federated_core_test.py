"""
Phase 46 Verification Script (Synchronized for Spatial Workstation):
Federated Core Telemetry, 4-Client Simulated Partitions, Honest DP/Clipping Disclosure,
and Zero ML Mutation.
"""

import sys
import unittest
from fastapi.testclient import TestClient

# Add project root to path
sys.path.insert(0, ".")

from backend.main import app


class TestPhase46FederatedCore(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_01_api_health_integrity(self):
        """Verify API health endpoint remains online with 0 trainable parameters."""
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "online")
        self.assertTrue(data["model_frozen"])
        self.assertEqual(data["trainable_params"], 0)
        print("  [OK] Health endpoint online. Backbone 100% frozen with 0 trainable parameters.")

    def test_02_federated_telemetry_and_ui_entry_points(self):
        """Verify live /api/federated-status telemetry and UI entry points in Home, WelcomeGate, and Research."""
        res = self.client.get("/api/federated-status")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "online")
        self.assertTrue(data["is_simulation"])
        self.assertEqual(len(data["clients"]), 4)
        total_samples = sum(c["train_samples"] for c in data["clients"])
        self.assertEqual(total_samples, 6981)
        dp = data["differential_privacy"]
        self.assertFalse(dp["dp_sgd_active"])
        self.assertEqual(dp["clip_norm"], 1.0)
        self.assertEqual(dp["noise_multiplier"], 0.0)
        self.assertFalse(dp["formal_dp_guaranteed"])
        self.assertEqual(dp["formal_epsilon"], "Not Available")
        self.assertIn("0 Raw Patient Images Transmitted", dp["raw_images_transmitted"])

        with open("frontend/src/pages/Home.jsx", "r", encoding="utf-8") as f:
            home_content = f.read()
        self.assertIn("Privacy-Preserving Federated Learning", home_content)
        self.assertIn("4 simulated nodes without exposing raw scans", home_content)
        self.assertIn("targetTab: 'research'", home_content)

        with open("frontend/src/pages/Research.jsx", "r", encoding="utf-8") as f:
            research_content = f.read()
        self.assertIn("Federated Network", research_content)
        self.assertIn("4 Simulated Clients & Prototypes", research_content)

        with open("frontend/src/components/WelcomeGate.jsx", "r", encoding="utf-8") as f:
            welcome_content = f.read()
        self.assertIn("FederatedCoreModal", welcome_content)
        print("  [OK] Live /api/federated-status telemetry and UI entry points verified.")

    def test_03_federated_core_modal_integrity(self):
        """Verify FederatedCoreModal.jsx integrates live telemetry, 4 SIM clients, pulse control, honest DP scope, and error boundary."""
        with open("frontend/src/components/FederatedCoreModal.jsx", "r", encoding="utf-8") as f:
            content = f.read()

        # Check 4 Simulated Nodes & Live API Binding
        for node_tag in ("SIM A", "SIM B", "SIM C", "SIM D"):
            self.assertIn(node_tag, content)
        self.assertIn("getFederatedStatus", content)
        self.assertIn("LIVE FEDERATED TELEMETRY", content)
        self.assertIn("Federated Clinical Core", content)

        # Check Controls, Fail-Closed Error Handling & Honest Privacy Scope
        self.assertIn("Simulate Federated Pulse", content)
        self.assertIn("Raw Image Isolation", content)
        self.assertIn("0 Raw Images Sent", content)
        self.assertIn("Formal Privacy Bounds", content)
        self.assertIn("Not Available", content)
        self.assertIn("Gradient Clipping", content)
        self.assertIn("Live Federated Telemetry Unavailable", content)
        self.assertIn("FederatedCoreErrorBoundary", content)
        print("  [OK] FederatedCoreModal.jsx contains 4 SIM nodes, live telemetry binding, pulse trigger, honest privacy scope, and error boundary.")

    def test_04_floating_research_concepts(self):
        """Verify floating research concept nodes match current architectural and privacy disclosures."""
        with open("frontend/src/components/FederatedCoreModal.jsx", "r", encoding="utf-8") as f:
            content = f.read()
        concepts = [
            "FEDERATED PROTOTYPES",
            "PRIVACY ISOLATION",
            "NON-IID ROBUSTNESS",
            "CLIPPING & PRIVACY SCOPE",
            "XAI ATTRIBUTION",
            "HAM10000 BENCHMARK",
        ]
        for c in concepts:
            self.assertIn(c, content)
        self.assertIn("L2 gradient clipping (C=1.0)", content)
        self.assertIn("not claimed", content)
        print("  [OK] Verified all 6 synchronized research concept pills and privacy scope text.")


if __name__ == "__main__":
    print("\n" + "=" * 75)
    print("PHASE 46 VERIFICATION: FEDERATED CORE SPATIAL WORKSTATION SUITE")
    print("=" * 75)
    unittest.main()
