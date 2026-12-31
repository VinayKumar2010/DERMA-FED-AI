"""Phase 3D Centralized User-Friendly Error & Validation Messaging Tests."""

from __future__ import annotations

import json
import subprocess
import unittest
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent


class Phase3DUserFriendlyMessagingTest(unittest.TestCase):
    """Verifies userMessages.js, imageValidation.js, and client.js error translation contracts."""

    def test_user_friendly_messaging_and_backward_compatibility(self):
        client_uri = (WORKSPACE_ROOT / "frontend" / "src" / "api" / "client.js").as_uri()
        messages_uri = (WORKSPACE_ROOT / "frontend" / "src" / "utils" / "userMessages.js").as_uri()
        img_val_uri = (WORKSPACE_ROOT / "frontend" / "src" / "utils" / "imageValidation.js").as_uri()

        node_script = f"""
import assert from 'node:assert/strict';

const localData = new Map();
const sessionData = new Map();
const makeStorage = (map) => ({{
  getItem: (k) => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => map.set(String(k), String(v)),
  removeItem: (k) => map.delete(String(k)),
}});

globalThis.window = {{
  location: {{ protocol: 'http:', hostname: '127.0.0.1', origin: 'http://127.0.0.1:5173' }},
  localStorage: makeStorage(localData),
  sessionStorage: makeStorage(sessionData),
}};

globalThis.FormData = class MockFormData {{
  constructor() {{ this.entries = []; }}
  append(k, v) {{ this.entries.push([k, v]); }}
}};

const FORBIDDEN_TECHNICAL = [
  'http 401', 'http 403', 'http 413', 'http 415', 'http 422', 'http 429',
  'http 500', 'http 503', '127.0.0.1', 'uvicorn', 'vite_api_base_url',
  'derma_api_key', 'derma_ood_gate', 'traceback', 'value_error', 'zone 1', 'zone 2',
];

function assertNoTechnicalJargon(text, label) {{
  const lower = String(text || '').toLowerCase();
  for (const token of FORBIDDEN_TECHNICAL) {{
    assert.equal(lower.includes(token), false, `${{label}} leaked "${{token}}": ${{text}}`);
  }}
}}

let fetchMock = async () => ({{ ok: true, status: 200, json: async () => ({{}}) }});
globalThis.fetch = async (url, init = {{}}) => fetchMock(String(url), init);

const client = await import({json.dumps(client_uri)});
const msgs = await import({json.dumps(messages_uri)});
const imgVal = await import({json.dumps(img_val_uri)});

// 1. Network failure preserves Phase 19.2 err.message and sets clean userMessage
fetchMock = async () => {{ throw new TypeError('Failed to fetch'); }};
await assert.rejects(
  () => client.analyzeImage({{ name: 'sample.jpg' }}),
  (err) => {{
    assert.ok(err.message.includes('Backend Unreachable'), 'Phase 19.2 err.message compatibility');
    assert.equal(err.errorKind, msgs.ERROR_KINDS.NETWORK);
    assert.equal(err.userMessage, 'Please check your internet connection and try again.');
    assertNoTechnicalJargon(err.userMessage, 'network');
    return true;
  }}
);

// 2. Request timeout preserves err.message and sets clean userMessage
fetchMock = async () => {{
  const e = new Error('The operation was aborted.');
  e.name = 'AbortError';
  throw e;
}};
await assert.rejects(
  () => client.analyzeImage({{ name: 'sample.jpg' }}),
  (err) => {{
    assert.ok(err.message.includes('Request Timeout'), 'Phase 19.2 timeout compatibility');
    assert.equal(err.errorKind, msgs.ERROR_KINDS.TIMEOUT);
    assert.equal(
      err.userMessage,
      'The request took longer than expected. Please check your connection and try again.'
    );
    assertNoTechnicalJargon(err.userMessage, 'timeout');
    return true;
  }}
);

// 3. Invalid login credentials (401 on /auth/login)
fetchMock = async () => ({{
  ok: false,
  status: 401,
  statusText: 'Unauthorized',
  json: async () => ({{ detail: 'Invalid email or password.' }}),
}});
await assert.rejects(
  () => client.loginUser('user@example.edu', 'WrongPass123!'),
  (err) => {{
    assert.equal(err.errorKind, msgs.ERROR_KINDS.INVALID_CREDENTIALS);
    assert.equal(
      err.userMessage,
      'Incorrect email or password. Please check your details and try again.'
    );
    assertNoTechnicalJargon(err.userMessage, 'invalid_credentials');
    return true;
  }}
);

// 4. FastAPI / Pydantic validation array translation (signup password & email)
fetchMock = async () => ({{
  ok: false,
  status: 422,
  statusText: 'Unprocessable Entity',
  json: async () => ({{
    detail: [
      {{ loc: ['body', 'password'], msg: 'String should have at least 10 characters', type: 'string_too_short' }},
    ],
  }}),
}});
await assert.rejects(
  () => client.signupUser('user@example.edu', 'short'),
  (err) => {{
    assert.equal(err.errorKind, msgs.ERROR_KINDS.VALIDATION);
    assert.ok(err.userMessage.toLowerCase().includes('at least 10 characters'));
    assertNoTechnicalJargon(err.userMessage, 'pydantic_password');
    return true;
  }}
);

const emailValidationText = msgs.extractValidationText([
  {{ loc: ['body', 'email'], msg: 'value is not a valid email address' }},
]);
assert.equal(emailValidationText, 'Please enter a valid email address.');

// 5. Sign in cleanly, then simulate session expiry (401 on /auth/me)
fetchMock = async () => ({{
  ok: true,
  status: 200,
  json: async () => ({{
    access_token: 'jwt-valid-token',
    token_type: 'bearer',
    expires_in: 3600,
    user: {{ id: 7, email: 'clinician@example.edu' }},
  }}),
}});
await client.loginUser('clinician@example.edu', 'StrongPass123!');
assert.ok(client.getUserSession());

// Wrong current password must NOT clear session
fetchMock = async () => ({{
  ok: false,
  status: 401,
  statusText: 'Unauthorized',
  json: async () => ({{ detail: 'Current password is incorrect.' }}),
}});
await assert.rejects(
  () => client.changeUserPassword('BadCurrent1!', 'BrandNewStrong1!'),
  (err) => {{
    assert.equal(err.errorKind, msgs.ERROR_KINDS.WRONG_CURRENT_PASSWORD);
    assert.equal(
      err.userMessage,
      "Your current password doesn't match. Please re-enter it and try again."
    );
    assertNoTechnicalJargon(err.userMessage, 'wrong_current_password');
    return true;
  }}
);
assert.ok(client.getUserSession(), 'Wrong current password keeps session alive');

// Expired token on profile fetch clears session with reason 'expired'
fetchMock = async () => ({{
  ok: false,
  status: 401,
  statusText: 'Unauthorized',
  json: async () => ({{ detail: 'Session expired or revoked.' }}),
}});
await assert.rejects(
  () => client.fetchUserProfile(),
  (err) => {{
    assert.equal(err.errorKind, msgs.ERROR_KINDS.SESSION_EXPIRED);
    assert.equal(
      err.userMessage,
      'Your session has expired. Please sign in again to continue.'
    );
    assertNoTechnicalJargon(err.userMessage, 'session_expired');
    return true;
  }}
);
assert.equal(client.getUserSession(), null);
assert.equal(client.getLastSessionClearReason(), 'expired');

// 6. Client file validation checks (size, MIME, 0-byte) & image resolution
const tooLarge = imgVal.validateClientImageFile({{ name: 'huge.jpg', type: 'image/jpeg', size: 11 * 1024 * 1024 }});
assert.equal(tooLarge.valid, false);
assert.equal(tooLarge.errorKind, msgs.ERROR_KINDS.FILE_TOO_LARGE);
assert.equal(tooLarge.error, 'This image is too large to upload. Please choose a smaller image and try again.');

const badFormat = imgVal.validateClientImageFile({{ name: 'doc.pdf', type: 'application/pdf', size: 5000 }});
assert.equal(badFormat.valid, false);
assert.equal(badFormat.errorKind, msgs.ERROR_KINDS.UNSUPPORTED_FORMAT);
assert.equal(
  badFormat.error,
  "This file format isn't supported. Please upload a JPEG, PNG or WEBP image."
);

const emptyFile = imgVal.validateClientImageFile({{ name: 'empty.png', type: 'image/png', size: 0 }});
assert.equal(emptyFile.valid, false);
assert.equal(emptyFile.errorKind, msgs.ERROR_KINDS.CORRUPTED_IMAGE);

const lowRes = imgVal.inspectLoadedImageQuality({{ naturalWidth: 64, naturalHeight: 64 }});
assert.equal(lowRes.validResolution, false);
assert.equal(lowRes.errorKind, msgs.ERROR_KINDS.LOW_RESOLUTION);

// 7. Backend image errors (413, 415, 400, IMAGE_RESOLUTION_TOO_LOW, 429, 503, 500, 403)
const statusCases = [
  {{
    status: 413,
    body: {{ detail: 'Payload exceeds 10 MB limit.' }},
    kind: msgs.ERROR_KINDS.FILE_TOO_LARGE,
    expected: 'This image is too large to upload. Please choose a smaller image and try again.',
  }},
  {{
    status: 415,
    body: {{ detail: 'Unsupported image content type.' }},
    kind: msgs.ERROR_KINDS.UNSUPPORTED_FORMAT,
    expected: "This file format isn't supported. Please upload a JPEG, PNG or WEBP image.",
  }},
  {{
    status: 400,
    body: {{ detail: 'Uploaded file is not a valid image or could not be decoded.' }},
    kind: msgs.ERROR_KINDS.CORRUPTED_IMAGE,
    expected: "We couldn't read this image. Please choose another image and try again.",
  }},
  {{
    status: 400,
    body: {{ detail: {{ error_code: 'IMAGE_RESOLUTION_TOO_LOW', message: 'Image too small' }} }},
    kind: msgs.ERROR_KINDS.LOW_RESOLUTION,
    expected: 'This image is too small for reliable inspection. Please upload a clearer, higher-resolution image.',
  }},
  {{
    status: 429,
    body: {{ detail: 'Rate limit exceeded.' }},
    kind: msgs.ERROR_KINDS.RATE_LIMITED,
    expected: "You've made several requests in a short time. Please wait a moment and try again.",
  }},
  {{
    status: 503,
    body: {{ detail: 'Artifact unavailable.' }},
    kind: msgs.ERROR_KINDS.SERVER_UNAVAILABLE,
    expected: "We're unable to complete your request right now. Please try again in a little while.",
  }},
  {{
    status: 500,
    body: {{ detail: 'Internal Server Error' }},
    kind: msgs.ERROR_KINDS.SERVER_UNAVAILABLE,
    expected: "We're unable to complete your request right now. Please try again in a little while.",
  }},
];

for (const tc of statusCases) {{
  fetchMock = async () => ({{
    ok: false,
    status: tc.status,
    statusText: 'Error',
    json: async () => tc.body,
  }});
  await assert.rejects(
    () => client.analyzeImage({{ name: 'sample.jpg' }}),
    (err) => {{
      assert.equal(err.errorKind, tc.kind);
      assert.equal(err.userMessage, tc.expected);
      assertNoTechnicalJargon(err.userMessage, `status_${{tc.status}}`);
      return true;
    }}
  );
}}

// 403 forbidden
fetchMock = async () => ({{
  ok: false,
  status: 403,
  statusText: 'Forbidden',
  json: async () => ({{ detail: 'Origin rejected.' }}),
}});
await assert.rejects(
  () => client.analyzeImage({{ name: 'sample.jpg' }}),
  (err) => {{
    assert.equal(err.status, 403);
    assertNoTechnicalJargon(err.userMessage, 'status_403');
    return true;
  }}
);

// 8. OOD Zone 1 & Zone 2 strict gate rejections
fetchMock = async () => ({{
  ok: false,
  status: 422,
  statusText: 'Unprocessable Entity',
  json: async () => ({{
    detail: {{
      error_code: 'NON_DERMOSCOPIC_INPUT_REJECTED',
      message: 'ZONE 1 BLOCKED (HTTP 422) - DERMA_OOD_GATE',
      domain_validation: {{
        status: 'non_dermoscopic_rejected',
        zone: 1,
        banner_title: 'Zone 1 Non-Dermoscopic Input Rejected',
        user_message: 'P1.1_skin_sum rejected image',
      }},
    }},
  }}),
}});
await assert.rejects(
  () => client.analyzeImage({{ name: 'selfie.jpg' }}),
  (err) => {{
    assert.equal(err.isDomainRejection, true);
    assert.equal(err.errorKind, msgs.ERROR_KINDS.OOD_ZONE1);
    assertNoTechnicalJargon(err.userMessage, 'ood_zone1');
    const copy = msgs.formatDomainRejectionCopy(err.domainValidation);
    assert.equal(copy.badge, 'Not Supported');
    assertNoTechnicalJargon(copy.title, 'ood_zone1_title');
    assertNoTechnicalJargon(copy.message, 'ood_zone1_msg');
    return true;
  }}
);

fetchMock = async () => ({{
  ok: false,
  status: 422,
  statusText: 'Unprocessable Entity',
  json: async () => ({{
    detail: {{
      error_code: 'CLINICAL_BORDERLINE_REJECTED',
      domain_validation: {{
        status: 'suitability_unverified',
        zone: 2,
      }},
    }},
  }}),
}});
await assert.rejects(
  () => client.analyzeImage({{ name: 'borderline.jpg' }}),
  (err) => {{
    assert.equal(err.isDomainRejection, true);
    assert.equal(err.errorKind, msgs.ERROR_KINDS.OOD_ZONE2);
    assertNoTechnicalJargon(err.userMessage, 'ood_zone2');
    const copy = msgs.formatDomainRejectionCopy(err.domainValidation);
    assert.equal(copy.badge, 'Suitability Unverified');
    assertNoTechnicalJargon(copy.title, 'ood_zone2_title');
    assertNoTechnicalJargon(copy.message, 'ood_zone2_msg');
    return true;
  }}
);

// 9. Failed logout returns clean warning and manual clear reason
fetchMock = async () => ({{
  ok: true,
  status: 200,
  json: async () => ({{
    access_token: 'jwt-second-token',
    token_type: 'bearer',
    expires_in: 3600,
    user: {{ id: 7, email: 'clinician@example.edu' }},
  }}),
}});
await client.loginUser('clinician@example.edu', 'StrongPass123!');
fetchMock = async () => {{ throw new TypeError('Failed to fetch'); }};
const logoutResult = await client.logoutUser();
assert.equal(logoutResult.revoked, false);
assert.equal(logoutResult.localCleared, true);
assert.equal(client.getLastSessionClearReason(), 'manual');
assert.match(logoutResult.warning, /revocation could not be confirmed/i);
assertNoTechnicalJargon(logoutResult.warning, 'logout_warning');

// 10. Operator API-key 401 across /analyze, /explain, /report preserves operator_key_invalid (even with page action override)
assert.equal(client.getUserSession(), null);
client.setOperatorApiKey('bad-operator-key');
let recordedHeaders = null;
fetchMock = async (_url, init = {{}}) => {{
  recordedHeaders = {{}};
  if (init.headers && typeof init.headers.forEach === 'function') {{
    init.headers.forEach((v, k) => {{ recordedHeaders[k.toLowerCase()] = v; }});
  }}
  return {{
    ok: false,
    status: 401,
    statusText: 'Unauthorized',
    json: async () => ({{ detail: 'Invalid or missing API key.' }}),
  }};
}};

for (const [fnCall, pageAction] of [
  [() => client.analyzeImage({{ name: 'sample.jpg' }}), 'analyze'],
  [() => client.explainImage({{ name: 'sample.jpg' }}), 'explain'],
  [() => client.downloadReportPdf({{ name: 'sample.jpg' }}), 'report'],
]) {{
  await assert.rejects(
    fnCall,
    (err) => {{
      assert.equal(err.status, 401);
      assert.ok(err.message.includes('Authentication Required'));
      assert.equal(err.errorKind, msgs.ERROR_KINDS.OPERATOR_KEY_INVALID);
      assert.equal(
        err.userMessage,
        'The operator access key was rejected. Please check the key and try again.'
      );
      assert.equal(
        msgs.getUserErrorMessage(err, {{ action: pageAction }}),
        'The operator access key was rejected. Please check the key and try again.'
      );
      assert.equal(recordedHeaders['x-derma-api-key'], 'bad-operator-key');
      assertNoTechnicalJargon(err.userMessage, `operator_key_${{pageAction}}`);
      return true;
    }}
  );
}}
client.clearOperatorApiKey();

// 11. Active JWT 401 on /analyze still clears session and reports session_expired
fetchMock = async () => ({{
  ok: true,
  status: 200,
  json: async () => ({{
    access_token: 'jwt-live-token',
    token_type: 'bearer',
    expires_in: 3600,
    user: {{ id: 9, email: 'jwt@example.edu' }},
  }}),
}});
await client.loginUser('jwt@example.edu', 'StrongPass123!');
fetchMock = async () => ({{
  ok: false,
  status: 401,
  statusText: 'Unauthorized',
  json: async () => ({{ detail: 'Session expired.' }}),
}});
await assert.rejects(
  () => client.analyzeImage({{ name: 'sample.jpg' }}),
  (err) => {{
    assert.equal(err.errorKind, msgs.ERROR_KINDS.SESSION_EXPIRED);
    assert.equal(
      msgs.getUserErrorMessage(err, {{ action: 'analyze' }}),
      'Your session has expired. Please sign in again to continue.'
    );
    return true;
  }}
);
assert.equal(client.getUserSession(), null);
assert.equal(client.getLastSessionClearReason(), 'expired');

// 12. Static host unconfigured backend (VITE_API_BASE_URL unset) throws clean server_unavailable userMessage
globalThis.window.location = {{ protocol: 'https:', hostname: 'derma-fed-ai.onrender.com', origin: 'https://derma-fed-ai.onrender.com' }};
await assert.rejects(
  () => client.analyzeImage({{ name: 'sample.jpg' }}),
  (err) => {{
    assert.equal(err.isBackendUnavailable, true);
    assert.equal(err.errorKind, msgs.ERROR_KINDS.SERVER_UNAVAILABLE);
    assert.equal(err.userMessage, "We're unable to complete your request right now. Please try again in a little while.");
    assertNoTechnicalJargon(err.userMessage, 'unconfigured_backend');
    return true;
  }}
);

console.log('PHASE_3D_NODE_MESSAGING_OK');
"""

        proc = subprocess.run(
            ["node", "--input-type=module", "-e", node_script],
            cwd=str(WORKSPACE_ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            proc.returncode,
            0,
            f"Node test failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
        )
        self.assertIn("PHASE_3D_NODE_MESSAGING_OK", proc.stdout)

    def test_no_advisory_zone_jargon_in_frontend_components(self):
        import re

        targets = [
            WORKSPACE_ROOT / "frontend" / "src" / "pages" / "Analyze.jsx",
            WORKSPACE_ROOT / "frontend" / "src" / "pages" / "Explainability.jsx",
            WORKSPACE_ROOT / "frontend" / "src" / "pages" / "Report.jsx",
            WORKSPACE_ROOT / "frontend" / "src" / "components" / "DomainValidationBanner.jsx",
        ]
        analyze_src = targets[0].read_text(encoding="utf-8")
        self.assertIn("Completed with Image Suitability Advisory", analyze_src)
        self.assertNotIn("Completed with Domain Advisory (Zone 2)", analyze_src)

        comment_re = re.compile(r"^\s*(//|/\*|\*)")
        for path in targets:
            lines = path.read_text(encoding="utf-8").splitlines()
            for lineno, line in enumerate(lines, start=1):
                if comment_re.match(line):
                    continue
                self.assertNotRegex(
                    line,
                    re.compile(r"\bZone\s+[12]\b|\bHTTP\s+[0-9]{3}\b"),
                    f"Technical Zone/HTTP label leaked at {path.name}:{lineno}: {line}",
                )


if __name__ == "__main__":
    unittest.main()
