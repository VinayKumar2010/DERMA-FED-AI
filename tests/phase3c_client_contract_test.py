"""Phase 3C Frontend API Client & Account Session Isolation Contract Tests."""

from __future__ import annotations

import json
import subprocess
import unittest
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent


class Phase3CClientContractTest(unittest.TestCase):
    """Validates RAM-only JWT, JWT-only account headers, logout revocation fallback, and unscoped cache purge."""

    def test_account_client_contracts_and_isolation_guards(self):
        client_uri = (WORKSPACE_ROOT / "frontend" / "src" / "api" / "client.js").as_uri()
        history_uri = (WORKSPACE_ROOT / "frontend" / "src" / "utils" / "historyStore.js").as_uri()

        node_script = f"""
import assert from 'node:assert/strict';

const localData = new Map([['derma_fed_analysis_history_v1', '[{{fake:1}}]']]);
const sessionData = new Map([['derma_fed_analysis_data', '{{old:1}}']]);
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

const recorded = [];
let nextHandler = async () => ({{ ok: true, status: 200, json: async () => ({{}}) }});
globalThis.fetch = async (url, init = {{}}) => {{
  const headers = {{}};
  if (init.headers && typeof init.headers.forEach === 'function') {{
    init.headers.forEach((v, k) => {{ headers[k.toLowerCase()] = v; }});
  }} else if (init.headers) {{
    for (const [k, v] of Object.entries(init.headers)) headers[k.toLowerCase()] = v;
  }}
  recorded.push({{ url: String(url), method: init.method || 'GET', headers, body: init.body || null }});
  return nextHandler(String(url), init);
}};

const client = await import({json.dumps(client_uri)});
const historyStore = await import({json.dumps(history_uri)});

// 1. Purge unscoped legacy browser history & clear session cache cleanly
historyStore.purgeLegacyUnscopedHistory();
historyStore.clearSessionAnalysisCache();
assert.equal(localData.has('derma_fed_analysis_history_v1'), false);
assert.equal(sessionData.has('derma_fed_analysis_data'), false);

// 2. Store operator API key separately; sign in as user A via JWT
client.setOperatorApiKey('op-secret-should-not-leak');
nextHandler = async () => ({{
  ok: true,
  status: 200,
  json: async () => ({{
    access_token: 'jwt-user-a-token',
    token_type: 'bearer',
    expires_in: 3600,
    user: {{ id: 10, email: 'usera@example.edu' }},
  }}),
}});
const userA = await client.loginUser('usera@example.edu', 'StrongPass123!');
assert.equal(userA.email, 'usera@example.edu');
assert.equal(client.getUserAccessToken(), 'jwt-user-a-token');

// Ensure user JWT is never written to localStorage or sessionStorage
assert.equal([...localData.values()].some((v) => v.includes('jwt-user-a-token')), false);
assert.equal([...sessionData.values()].some((v) => v.includes('jwt-user-a-token')), false);

// 3. Account endpoints send Authorization Bearer JWT and NEVER attach X-DERMA-API-KEY
nextHandler = async (url) => {{
  if (url.endsWith('/auth/me')) {{
    return {{ ok: true, status: 200, json: async () => ({{ user: {{ id: 10, email: 'usera@example.edu', display_name: 'Dr. A' }} }}) }};
  }}
  if (url.endsWith('/auth/history?limit=12&offset=0')) {{
    return {{ ok: true, status: 200, json: async () => ({{ items: [], pagination: {{ limit: 12, offset: 0, total: 0, has_more: false }} }}) }};
  }}
  return {{ ok: true, status: 200, json: async () => ({{ status: 'ok' }}) }};
}};
const prof = await client.fetchUserProfile();
assert.equal(prof.display_name, 'Dr. A');
assert.equal(client.getUserSession().user.display_name, 'Dr. A');
await client.fetchUserHistory({{ limit: 12, offset: 0 }});

const meReq = recorded.find((r) => r.url.endsWith('/auth/me'));
const histReq = recorded.find((r) => r.url.includes('/auth/history'));
assert.equal(meReq.headers['authorization'], 'Bearer jwt-user-a-token');
assert.equal('x-derma-api-key' in meReq.headers, false);
assert.equal(histReq.headers['authorization'], 'Bearer jwt-user-a-token');
assert.equal('x-derma-api-key' in histReq.headers, false);

// 4. Wrong current password HTTP 401 keeps JWT session alive; expired token 401 on /me clears session
nextHandler = async () => ({{
  ok: false,
  status: 401,
  json: async () => ({{ detail: 'Current password is incorrect.' }}),
}});
await assert.rejects(() => client.changeUserPassword('wrong', 'NewStrongPass999!'));
assert.ok(client.getUserSession() !== null);

nextHandler = async () => ({{
  ok: false,
  status: 401,
  json: async () => ({{ detail: 'Invalid or expired access token.' }}),
}});
await assert.rejects(() => client.fetchSecurityEvents());
assert.equal(client.getUserSession(), null);

// 5. Failed server logout clears local session as safe fallback and reports revoked=false + warning
nextHandler = async () => ({{
  ok: true,
  status: 200,
  json: async () => ({{
    access_token: 'jwt-user-b-token',
    token_type: 'bearer',
    expires_in: 3600,
    user: {{ id: 11, email: 'userb@example.edu' }},
  }}),
}});
await client.loginUser('userb@example.edu', 'StrongPass123!');

nextHandler = async () => {{ throw new TypeError('Failed to fetch'); }};
const logoutFail = await client.logoutUser();
assert.equal(logoutFail.revoked, false);
assert.equal(logoutFail.localCleared, true);
assert.match(logoutFail.warning, /revocation could not be confirmed/i);
assert.equal(client.getUserSession(), null);

console.log('PHASE3C_CLIENT_OK');
"""
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", node_script],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}")
        self.assertIn("PHASE3C_CLIENT_OK", proc.stdout)


if __name__ == "__main__":
    unittest.main()
