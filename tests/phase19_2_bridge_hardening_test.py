import io
import logging
import os
import pathlib
import shutil
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from app import model_loader
from backend.api import router as api_router
from backend.main import app
from utils import ood_gate
from utils.ood_gate import reset_ood_gate_cache


def _make_valid_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(180, 120, 110)).save(buf, format="PNG")
    return buf.getvalue()


class Phase192BridgeHardeningTest(unittest.TestCase):
    def setUp(self):
        self._orig_env = os.environ.copy()
        self._tmpdir = tempfile.mkdtemp(prefix="phase19_2_test_")
        self._reset_rate_limiters()
        self._reset_engine_caches()

    def tearDown(self):
        self._reset_rate_limiters()
        self._reset_engine_caches()
        os.environ.clear()
        os.environ.update(self._orig_env)
        shutil.rmtree(self._tmpdir, ignore_errors=True)

    @staticmethod
    def _reset_engine_caches():
        api_router._MODEL = None
        api_router._OOD_MODEL = None
        api_router._PROTOTYPES = None
        api_router._ACTIVE_ENGINE_MODE = None
        api_router._ENGINE_METADATA = {}
        api_router._ENGINE_STATUS = {
            "model_loaded": False,
            "prototypes_loaded": False,
            "model_msg": "",
            "proto_msg": "",
            "engine_mode": "b5_baseline",
            "error": None,
        }
        model_loader.load_final_model.clear()
        model_loader.load_federated_prototypes.clear()
        model_loader.clear_a1_dual_engine_cache()
        reset_ood_gate_cache()

    @staticmethod
    def _reset_rate_limiters():
        with api_router._AUTH_FAIL_LOCK:
            api_router._AUTH_FAIL_WINDOWS.clear()
        with api_router._RATE_LIMIT_LOCK:
            api_router._PUBLIC_RATE_WINDOWS.clear()

    def test_production_without_api_key_fails_closed_503(self):
        os.environ["DERMA_ENV"] = "production"
        os.environ["DERMA_AUTH_MODE"] = "api_key"
        os.environ.pop("DERMA_API_KEY", None)

        client = TestClient(app)
        resp = client.post(
            "/api/analyze",
            files={"file": ("lesion.png", _make_valid_png_bytes(), "image/png")},
        )
        self.assertEqual(resp.status_code, 503)
        self.assertIn("production mode", resp.text.lower())

        health = client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        payload = health.json()
        self.assertEqual(payload["auth_mode"], "api_key")
        self.assertTrue(payload["auth_required"])

    def test_unsupported_auth_mode_fails_closed_503(self):
        os.environ["DERMA_AUTH_MODE"] = "none"
        os.environ["DERMA_API_KEY"] = "secret-value-123"

        client = TestClient(app)
        resp = client.post(
            "/api/analyze",
            headers={"X-DERMA-API-KEY": "secret-value-123"},
            files={"file": ("lesion.png", _make_valid_png_bytes(), "image/png")},
        )
        self.assertEqual(resp.status_code, 503)
        self.assertNotIn("secret-value-123", resp.text)

    def test_api_key_enforcement_public_vs_protected_and_no_secret_leak(self):
        secret = "derma-phase19-super-secret-token"
        wrong_secret = "wrong-token-attempt"
        os.environ["DERMA_ENV"] = "production"
        os.environ["DERMA_AUTH_MODE"] = "api_key"
        os.environ["DERMA_API_KEY"] = secret

        captured_logs = io.StringIO()
        handler = logging.StreamHandler(captured_logs)
        router_logger = logging.getLogger("derma_fed")
        router_logger.addHandler(handler)
        try:
            client = TestClient(app)

            # Public GET routes stay reachable without API key
            for pub_route in ("/api/health", "/api/federated-status", "/api/evaluation-summary"):
                pub_resp = client.get(pub_route)
                self.assertEqual(pub_resp.status_code, 200, f"{pub_route} returned {pub_resp.status_code}")
                self.assertNotIn(secret, pub_resp.text)

            health_json = client.get("/api/health").json()
            self.assertEqual(health_json["auth_mode"], "api_key")
            self.assertTrue(health_json["auth_required"])

            png = _make_valid_png_bytes()
            for protected_route in ("/api/analyze", "/api/explain", "/api/report"):
                missing_resp = client.post(
                    protected_route,
                    files={"file": ("lesion.png", png, "image/png")},
                )
                self.assertEqual(missing_resp.status_code, 401)
                self.assertNotIn(secret, missing_resp.text)

                wrong_resp = client.post(
                    protected_route,
                    headers={"X-DERMA-API-KEY": wrong_secret},
                    files={"file": ("lesion.png", png, "image/png")},
                )
                self.assertEqual(wrong_resp.status_code, 401)
                self.assertNotIn(secret, wrong_resp.text)
                self.assertNotIn(wrong_secret, wrong_resp.text)

            # Valid key passes auth dependency and proceeds cleanly to image/engine validation
            # (503 in source-only clean_export where ML weights are excluded)
            for k in ("DERMA_B5_MODEL_PATH", "DERMA_B5_PROTO_PATH", "DERMA_OOD_CHECKPOINT_PATH", "DERMA_OOD_POLICY_PATH"):
                os.environ.pop(k, None)
            self._reset_engine_caches()
            valid_resp = client.post(
                "/api/analyze",
                headers={"X-DERMA-API-KEY": secret},
                files={"file": ("lesion.png", png, "image/png")},
            )
            self.assertEqual(valid_resp.status_code, 503)
            self.assertNotIn(secret, valid_resp.text)
        finally:
            router_logger.removeHandler(handler)

        log_output = captured_logs.getvalue()
        self.assertNotIn(secret, log_output)
        self.assertNotIn(wrong_secret, log_output)

    def test_auth_failure_throttling_returns_429(self):
        os.environ["DERMA_ENV"] = "production"
        os.environ["DERMA_AUTH_MODE"] = "api_key"
        os.environ["DERMA_API_KEY"] = "expected-key-throttle"
        os.environ["DERMA_AUTH_MAX_FAILS_PER_MIN"] = "3"

        client = TestClient(app)
        png = _make_valid_png_bytes()
        for attempt in range(3):
            resp = client.post(
                "/api/analyze",
                headers={"X-DERMA-API-KEY": f"bad-{attempt}"},
                files={"file": ("lesion.png", png, "image/png")},
            )
            self.assertEqual(resp.status_code, 401)

        throttled = client.post(
            "/api/analyze",
            headers={"X-DERMA-API-KEY": "expected-key-throttle"},
            files={"file": ("lesion.png", png, "image/png")},
        )
        self.assertEqual(throttled.status_code, 429)

    def test_model_and_prototype_sha256_mismatch_fails_closed(self):
        bad_model_path = os.path.join(self._tmpdir, "tampered_model.pt")
        bad_proto_path = os.path.join(self._tmpdir, "tampered_proto.pt")
        with open(bad_model_path, "wb") as f:
            f.write(b"not-the-real-b5-checkpoint")
        with open(bad_proto_path, "wb") as f:
            f.write(b"not-the-real-b5-prototypes")

        os.environ["DERMA_STRICT_ARTIFACT_HASH"] = "true"
        os.environ["DERMA_B5_MODEL_PATH"] = bad_model_path
        os.environ["DERMA_B5_PROTO_PATH"] = bad_proto_path

        model, model_msg = model_loader.load_final_model()
        self.assertIsNone(model)
        self.assertIn("SHA-256 integrity mismatch", model_msg)

        proto, proto_msg = model_loader.load_federated_prototypes()
        self.assertIsNone(proto)
        self.assertIn("SHA-256 integrity mismatch", proto_msg)

        # Ensure /api/analyze remains fail-closed (503) rather than falling back to legacy weights
        os.environ["DERMA_ENV"] = "development"
        os.environ.pop("DERMA_API_KEY", None)
        client = TestClient(app)
        resp = client.post(
            "/api/analyze",
            files={"file": ("lesion.png", _make_valid_png_bytes(), "image/png")},
        )
        self.assertEqual(resp.status_code, 503)

    def test_frontend_client_session_storage_headers_and_error_formatting(self):
        repo_root = pathlib.Path(__file__).resolve().parents[1]
        client_js_uri = (repo_root / "frontend" / "src" / "api" / "client.js").as_uri()

        node_script = f"""
import assert from 'node:assert/strict';

const sessionStore = new Map();
let localStorageTouched = false;

globalThis.window = {{
  location: {{ protocol: 'http:', hostname: '127.0.0.1' }},
  sessionStorage: {{
    getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
    setItem: (k, v) => {{ sessionStore.set(k, String(v)); }},
    removeItem: (k) => {{ sessionStore.delete(k); }},
  }},
  localStorage: {{
    getItem: () => {{ localStorageTouched = true; return null; }},
    setItem: () => {{ localStorageTouched = true; }},
    removeItem: () => {{ localStorageTouched = true; }},
  }},
}};

const recordedCalls = [];
let nextResponse = {{ ok: true, status: 200, jsonData: {{ status: 'healthy' }}, blobData: new Blob(['%PDF-1.4']) }};

globalThis.fetch = async (url, options = {{}}) => {{
  const hdrs = {{}};
  if (options.headers && typeof options.headers.forEach === 'function') {{
    options.headers.forEach((v, k) => {{ hdrs[k.toLowerCase()] = v; }});
  }}
  recordedCalls.push({{ url, method: options.method, headers: hdrs }});
  if (nextResponse.throwError) {{
    throw nextResponse.throwError;
  }}
  return {{
    ok: nextResponse.ok,
    status: nextResponse.status,
    json: async () => nextResponse.jsonData,
    blob: async () => nextResponse.blobData,
  }};
}};

const client = await import({client_js_uri!r});

// 1. sessionStorage-only API key persistence & initial 'none' -> 'unverified' state
assert.equal(client.hasOperatorApiKey(), false);
assert.equal(client.getOperatorApiKeyAuthState(), 'none');
assert.equal(client.setOperatorApiKey('  op-secret-abc  '), true);
assert.equal(client.hasOperatorApiKey(), true);
assert.equal(client.getOperatorApiKey(), 'op-secret-abc');
assert.equal(client.getOperatorApiKeyAuthState(), 'unverified');
assert.equal(localStorageTouched, false);

// 2. Public GET routes never send X-DERMA-API-KEY and keep auth state 'unverified'
await client.checkHealth();
await client.getFederatedStatus();
await client.getEvaluationSummary();
for (const call of recordedCalls) {{
  assert.equal('x-derma-api-key' in call.headers, false, `Unexpected API key header on ${{call.url}}`);
}}
assert.equal(client.getOperatorApiKeyAuthState(), 'unverified');

// 3. Protected POST routes attach X-DERMA-API-KEY and transition to 'verified' on 2xx
const dummyFile = new File(['abc'], 'lesion.png', {{ type: 'image/png' }});
await client.analyzeImage(dummyFile);
assert.equal(client.getOperatorApiKeyAuthState(), 'verified');
await client.explainImage(dummyFile, 1);
await client.downloadReportPdf(dummyFile);
assert.equal(recordedCalls[3].headers['x-derma-api-key'], 'op-secret-abc');
assert.equal(recordedCalls[4].headers['x-derma-api-key'], 'op-secret-abc');
assert.equal(recordedCalls[5].headers['x-derma-api-key'], 'op-secret-abc');

// 4. Protected 401 marks key 'invalid'; 403/429/503/timeout preserve prior status without claiming verified
nextResponse = {{ ok: false, status: 401, jsonData: {{ detail: 'bad key' }} }};
await assert.rejects(
  () => client.analyzeImage(dummyFile),
  (err) => err.status === 401 && err.message.includes('Invalid or Missing API Key')
);
assert.equal(client.getOperatorApiKeyAuthState(), 'invalid');

assert.equal(client.setOperatorApiKey('fresh-unverified-key'), true);
assert.equal(client.getOperatorApiKeyAuthState(), 'unverified');

const preservedCases = [
  [403, 'Access Forbidden'],
  [429, 'Authentication Throttled'],
  [503, 'Backend Service Unavailable'],
];
for (const [status, expectedText] of preservedCases) {{
  nextResponse = {{ ok: false, status, jsonData: {{ detail: 'server detail' }} }};
  await assert.rejects(
    () => client.analyzeImage(dummyFile),
    (err) => err.status === status && err.message.includes(expectedText)
  );
  assert.equal(client.getOperatorApiKeyAuthState(), 'unverified');
}}

const abortErr = new Error('aborted');
abortErr.name = 'AbortError';
nextResponse = {{ throwError: abortErr }};
await assert.rejects(
  () => client.analyzeImage(dummyFile),
  (err) => err.message.includes('Request Timeout')
);
assert.equal(client.getOperatorApiKeyAuthState(), 'unverified');

// 5. Simulated page reload resets verified state to 'unverified' even when sessionStorage holds key
nextResponse = {{ ok: true, status: 200, jsonData: {{ status: 'ok' }}, blobData: new Blob(['%PDF-1.4']) }};
await client.analyzeImage(dummyFile);
assert.equal(client.getOperatorApiKeyAuthState(), 'verified');
const reloadedClient = await import({client_js_uri!r} + '?reload=1');
assert.equal(reloadedClient.hasOperatorApiKey(), true);
assert.equal(reloadedClient.getOperatorApiKeyAuthState(), 'unverified');

// 6. Clearing key clears sessionStorage, restores 'none', and omits header on subsequent calls
reloadedClient.clearOperatorApiKey();
client.clearOperatorApiKey();
assert.equal(client.hasOperatorApiKey(), false);
assert.equal(client.getOperatorApiKeyAuthState(), 'none');
await client.analyzeImage(dummyFile);
assert.equal('x-derma-api-key' in recordedCalls[recordedCalls.length - 1].headers, false);
assert.equal(localStorageTouched, false);

// 7. Offline / unreachable error formatting
nextResponse = {{ throwError: new TypeError('Failed to fetch') }};
await assert.rejects(
  () => client.checkHealth(),
  (err) => err.message.includes('Backend Unreachable')
);
console.log('FRONTEND_CLIENT_OK');
"""
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", node_script],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            proc.returncode,
            0,
            f"Node client.js verification failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
        )
        self.assertIn("FRONTEND_CLIENT_OK", proc.stdout)

    @staticmethod
    def _mock_request(peer_host=None, xff=None):
        headers = {}
        if xff is not None:
            headers["x-forwarded-for"] = xff
        client = SimpleNamespace(host=peer_host) if peer_host is not None else None
        return SimpleNamespace(headers=headers, client=client, url=SimpleNamespace(path="/api/analyze"))

    def test_trusted_proxy_ip_extraction_and_throttle_hardening(self):
        # 1. Spoofed X-Forwarded-For with no trusted proxy configured
        os.environ.pop("DERMA_TRUSTED_PROXY_CIDRS", None)
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("198.51.100.10", "1.2.3.4")),
            "198.51.100.10",
        )

        # 2. Untrusted proxy sending forged X-Forwarded-For
        os.environ["DERMA_TRUSTED_PROXY_CIDRS"] = "10.0.0.0/8"
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("198.51.100.77", "203.0.113.5")),
            "198.51.100.77",
        )

        # 3 & 4. Trusted proxy with valid client IP & spoofed leftmost forwarded entry
        os.environ["DERMA_TRUSTED_PROXY_CIDRS"] = "10.0.0.0/8, fc00::/7"
        self.assertEqual(
            api_router._extract_client_ip(
                self._mock_request("10.0.0.2", "198.51.100.99, 203.0.113.5, 10.0.0.9")
            ),
            "203.0.113.5",
        )

        # 5, 6, 7. IPv4, IPv6, and IPv4-mapped IPv6 canonical normalization
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("10.0.0.2", "203.0.113.5:54321")),
            "203.0.113.5",
        )
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("10.0.0.2", "[2001:0db8:0000:0000::0001]:443")),
            "2001:db8::1",
        )
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("10.0.0.2", "::ffff:203.0.113.9")),
            "203.0.113.9",
        )

        # 8. Malformed forwarded chain stops safely without returning attacker string
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("10.0.0.2", "evil-spoof-string, 10.0.0.9")),
            "10.0.0.9",
        )
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request("10.0.0.2", "evil-only")),
            "10.0.0.2",
        )

        # 9. Invalid or wildcard trusted CIDR configuration fails safely to zero trusted proxies
        for bad_cfg in ("0.0.0.0/0", "::/0", "::ffff:0:0/96", "*", "not-a-cidr"):
            os.environ["DERMA_TRUSTED_PROXY_CIDRS"] = bad_cfg
            self.assertEqual(
                api_router._extract_client_ip(self._mock_request("10.0.0.2", "203.0.113.5")),
                "10.0.0.2",
                f"Wildcard/invalid config '{bad_cfg}' must fail safely to immediate peer",
            )

        # 11. Missing peer address falls back cleanly and ignores X-Forwarded-For
        os.environ["DERMA_TRUSTED_PROXY_CIDRS"] = "10.0.0.0/8"
        self.assertEqual(
            api_router._extract_client_ip(self._mock_request(None, "203.0.113.5")),
            "unknown",
        )

        # 10 & 12. Spoofed changing X-Forwarded-For cannot bypass TestClient/peer 429 throttle
        os.environ.pop("DERMA_TRUSTED_PROXY_CIDRS", None)
        os.environ["DERMA_ENV"] = "production"
        os.environ["DERMA_AUTH_MODE"] = "api_key"
        os.environ["DERMA_API_KEY"] = "proxy-throttle-secret"
        os.environ["DERMA_AUTH_MAX_FAILS_PER_MIN"] = "2"
        self._reset_rate_limiters()
        client = TestClient(app)
        png = _make_valid_png_bytes()
        for idx in range(2):
            r = client.post(
                "/api/analyze",
                headers={
                    "X-DERMA-API-KEY": "bad-key",
                    "X-Forwarded-For": f"198.51.100.{idx + 1}",
                },
                files={"file": ("lesion.png", png, "image/png")},
            )
            self.assertEqual(r.status_code, 401)
        blocked = client.post(
            "/api/analyze",
            headers={
                "X-DERMA-API-KEY": "proxy-throttle-secret",
                "X-Forwarded-For": "203.0.113.99",
            },
            files={"file": ("lesion.png", png, "image/png")},
        )
        self.assertEqual(blocked.status_code, 429)

    def test_ood_canonical_hash_enforcement_and_pre_parse_guards(self):
        repo_root = pathlib.Path(__file__).resolve().parents[1]
        canonical_p11_policy = repo_root / "experiments" / "phase_b_ood_gate" / "phase2b_artifacts" / "ood_phase95_p11_policy_config.json"
        legacy_p1_policy = repo_root / "experiments" / "phase_b_ood_gate" / "phase2b_artifacts" / "ood_phase2b1_policy_config.json"

        renamed_bad_ckpt = os.path.join(self._tmpdir, "renamed_custom_ood.pt")
        renamed_bad_policy = os.path.join(self._tmpdir, "renamed_custom_policy.json")
        with open(renamed_bad_ckpt, "wb") as f:
            f.write(b"fake-ood-checkpoint-bytes")
        with open(renamed_bad_policy, "wb") as f:
            f.write(b'{"selected_rule": "P1.1_skin_sum"}')

        # 15 & 20. Renamed OOD checkpoint with wrong bytes fails BEFORE torch.load
        with patch("torch.load") as mock_torch_load:
            state = ood_gate._load_gate_artifacts(renamed_bad_ckpt, str(canonical_p11_policy))
            self.assertFalse(state["loaded"])
            self.assertIn("hash mismatch", state["error"].lower())
            mock_torch_load.assert_not_called()

        # 16 & 21. Renamed OOD policy with wrong bytes fails BEFORE json.load and torch.load
        with patch("json.load") as mock_json_load, patch("torch.load") as mock_torch_load:
            state = ood_gate._load_gate_artifacts(renamed_bad_ckpt, renamed_bad_policy)
            self.assertFalse(state["loaded"])
            self.assertIn("hash mismatch", state["error"].lower())
            mock_json_load.assert_not_called()
            mock_torch_load.assert_not_called()

        # 17. Legacy P1_skin_sum policy is rejected as production P1.1 policy
        with patch("torch.load") as mock_torch_load:
            state = ood_gate._load_gate_artifacts(renamed_bad_ckpt, str(legacy_p1_policy))
            self.assertFalse(state["loaded"])
            self.assertIn("hash mismatch", state["error"].lower())
            mock_torch_load.assert_not_called()

        # 18 & 19. Missing OOD checkpoint or policy fails closed with HTTP 503 in strict mode
        os.environ["DERMA_ENV"] = "development"
        os.environ.pop("DERMA_API_KEY", None)
        os.environ["DERMA_OOD_GATE_ENABLED"] = "true"
        os.environ["DERMA_OOD_MODE"] = "strict"
        os.environ["DERMA_OOD_CHECKPOINT_PATH"] = os.path.join(self._tmpdir, "missing_ood.pt")
        os.environ["DERMA_OOD_POLICY_PATH"] = str(canonical_p11_policy)
        reset_ood_gate_cache()
        self.assertFalse(ood_gate.get_ood_gate_status()["ood_ready"])

        os.environ["DERMA_OOD_CHECKPOINT_PATH"] = renamed_bad_ckpt
        os.environ["DERMA_OOD_POLICY_PATH"] = os.path.join(self._tmpdir, "missing_policy.json")
        reset_ood_gate_cache()
        self.assertFalse(ood_gate.get_ood_gate_status()["ood_ready"])

        # 13 & 14. Authorized canonical runtime artifacts (when configured via approved env paths)
        env_ckpt = self._orig_env.get("DERMA_OOD_CHECKPOINT_PATH", "").strip()
        env_policy = self._orig_env.get("DERMA_OOD_POLICY_PATH", "").strip()
        if not (env_ckpt and env_policy and os.path.exists(env_ckpt) and os.path.exists(env_policy)):
            self.skipTest("BLOCKED: authorized OOD runtime artifacts unavailable in standalone source-only clean_export run.")

        # Verify canonical hashes pass even when validated directly through get_ood_gate_status
        os.environ["DERMA_OOD_CHECKPOINT_PATH"] = env_ckpt
        os.environ["DERMA_OOD_POLICY_PATH"] = env_policy
        reset_ood_gate_cache()
        ok_state = ood_gate._load_gate_artifacts(env_ckpt, env_policy)
        self.assertTrue(ok_state["loaded"], ok_state.get("error"))
        self.assertEqual(ok_state["ckpt_sha256"], ood_gate.CANONICAL_OOD_CHECKPOINT_SHA256)
        self.assertEqual(ok_state["policy_sha256"], ood_gate.CANONICAL_OOD_P11_POLICY_SHA256)

    def test_production_strict_integrity_cannot_be_disabled(self):
        bad_model = os.path.join(self._tmpdir, "bad_model_prod.pt")
        bad_proto = os.path.join(self._tmpdir, "bad_proto_prod.pt")
        with open(bad_model, "wb") as f:
            f.write(b"tampered-model-bytes")
        with open(bad_proto, "wb") as f:
            f.write(b"tampered-proto-bytes")

        # 22 & 24. DERMA_ENV=production ignores DERMA_STRICT_ARTIFACT_HASH=false and fails closed
        os.environ["DERMA_ENV"] = "production"
        os.environ["DERMA_AUTH_MODE"] = "api_key"
        os.environ["DERMA_API_KEY"] = "prod-strict-secret"
        os.environ["DERMA_STRICT_ARTIFACT_HASH"] = "false"
        os.environ["DERMA_B5_MODEL_PATH"] = bad_model
        os.environ["DERMA_B5_PROTO_PATH"] = bad_proto
        self._reset_engine_caches()

        self.assertTrue(model_loader._is_strict_artifact_hash_enabled())
        m, m_msg = model_loader.load_final_model()
        p, p_msg = model_loader.load_federated_prototypes()
        self.assertIsNone(m)
        self.assertIn("SHA-256 integrity mismatch", m_msg)
        self.assertIsNone(p)
        self.assertIn("SHA-256 integrity mismatch", p_msg)

        client = TestClient(app)
        resp = client.post(
            "/api/analyze",
            headers={"X-DERMA-API-KEY": "prod-strict-secret"},
            files={"file": ("lesion.png", _make_valid_png_bytes(), "image/png")},
        )
        self.assertEqual(resp.status_code, 503)

        # 23 & 24. DERMA_ENV=production with DERMA_USE_PHASE47_ROLLBACK=true fails closed
        os.environ["DERMA_USE_PHASE47_ROLLBACK"] = "true"
        self._reset_engine_caches()
        m2, m2_msg = model_loader.load_final_model()
        p2, p2_msg = model_loader.load_federated_prototypes()
        self.assertIsNone(m2)
        self.assertIn("forbidden in production", m2_msg.lower())
        self.assertIsNone(p2)
        self.assertIn("forbidden in production", p2_msg.lower())

        resp2 = client.post(
            "/api/analyze",
            headers={"X-DERMA-API-KEY": "prod-strict-secret"},
            files={"file": ("lesion.png", _make_valid_png_bytes(), "image/png")},
        )
        self.assertEqual(resp2.status_code, 503)


if __name__ == "__main__":
    unittest.main()
