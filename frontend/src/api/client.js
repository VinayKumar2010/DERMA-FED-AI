/**
 * API Client connecting React Frontend to FastAPI Backend Bridge
 * Centralized API configuration supporting:
 * 1. Optional VITE_API_BASE_URL environment variable override (recommended for hosted static sites)
 * 2. Laptop localhost (http://127.0.0.1:5173 -> http://127.0.0.1:8000 or http://localhost:5173 -> http://localhost:8000)
 * 3. Android over Windows Mobile Hotspot (http://192.168.137.1:5173 -> http://192.168.137.1:8000)
 * 4. Local Wi-Fi LAN (http://192.168.x.x:5173 -> http://192.168.x.x:8000)
 *
 * Security Note: Never store private backend secrets (such as DERMA_API_KEY) in VITE_* variables,
 * as Vite inlines all VITE_* values into the public browser JavaScript bundle.
 */

export function isLocalDevelopmentHost(hostname = typeof window !== 'undefined' ? window.location?.hostname : '') {
  if (!hostname) return true;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return true;
  if (/^(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(hostname)) {
    return true;
  }
  return false;
}

export function getApiBaseUrl() {
  // Priority 1: Explicit environment variable override (used for deployed Render Static Sites)
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) {
    const cleaned = String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/+$/, '');
    if (cleaned) return cleaned;
  }

  // Priority 2: On local workstation / LAN development hosts, match active hostname on port 8000
  if (typeof window !== 'undefined' && window.location && isLocalDevelopmentHost(window.location.hostname)) {
    const protocol = window.location.protocol || 'http:';
    const hostname = window.location.hostname || '127.0.0.1';
    return `${protocol}//${hostname}:8000/api`;
  }

  // Priority 3: On public static hosts without VITE_API_BASE_URL, return null rather than calling :8000
  return null;
}

export function isBackendConfigured() {
  return Boolean(getApiBaseUrl());
}

const OPERATOR_API_KEY_STORAGE_KEY = 'derma_fed_operator_api_key';
// Strictly in-memory session verification status (never persisted across page reloads).
let operatorApiKeyVerifiedState = 'unverified'; // 'unverified' | 'verified' | 'invalid'
const authStateListeners = new Set();
const userAuthStateListeners = new Set();
let userAccessToken = '';
let userSessionUser = null;
let userSessionExpiresAt = 0;
let userSessionTimer = null;

function notifyUserAuthStateListeners() {
  const session = getUserSession();
  userAuthStateListeners.forEach((listener) => {
    try { listener(session); } catch { /* Ignore subscriber errors. */ }
  });
}

export function getUserSession() {
  if (!userAccessToken || Date.now() >= userSessionExpiresAt) {
    if (userAccessToken) clearUserSession();
    return null;
  }
  return { user: userSessionUser, expiresAt: userSessionExpiresAt };
}

export function getUserAccessToken() {
  return getUserSession() ? userAccessToken : '';
}

export function subscribeUserAuthState(listener) {
  if (typeof listener !== 'function') return () => {};
  userAuthStateListeners.add(listener);
  return () => userAuthStateListeners.delete(listener);
}

function setUserSession(token, expiresIn, user) {
  const seconds = Number(expiresIn);
  if (!token || !Number.isFinite(seconds) || seconds <= 0 || !user) {
    throw new Error('The authentication server returned an invalid session.');
  }
  if (userSessionTimer) clearTimeout(userSessionTimer);
  userAccessToken = String(token);
  userSessionUser = user;
  userSessionExpiresAt = Date.now() + seconds * 1000;
  userSessionTimer = setTimeout(clearUserSession, Math.min(seconds * 1000, 2147483000));
  notifyUserAuthStateListeners();
}

export function clearUserSession() {
  if (userSessionTimer) clearTimeout(userSessionTimer);
  userSessionTimer = null;
  userAccessToken = '';
  userSessionUser = null;
  userSessionExpiresAt = 0;
  notifyUserAuthStateListeners();
}

async function submitUserAuth(endpoint, credentials) {
  let url = '';
  try {
    url = `${requireApiBaseUrl('Account Authentication')}/auth/${endpoint}`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      },
      20000,
      { attachApiKey: false, retryOnce: false }
    );
    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'Account authentication failed');
      throw buildHttpError(res, payload, 'Account authentication failed');
    }
    const data = await res.json();
    setUserSession(data.access_token, data.expires_in, data.user);
    return data.user;
  } catch (err) {
    throw formatApiError(err, url, 'Account Authentication');
  }
}

export function signupUser(email, password) {
  return submitUserAuth('signup', { email, password });
}

export function loginUser(email, password) {
  return submitUserAuth('login', { email, password });
}


function notifyAuthStateListeners() {
  const nextState = getOperatorApiKeyAuthState();
  authStateListeners.forEach((listener) => {
    try {
      listener(nextState);
    } catch {
      // Ignore UI subscriber callback exceptions.
    }
  });
}

function getSessionStorageSafe() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getOperatorApiKey() {
  const storage = getSessionStorageSafe();
  if (!storage) return '';
  try {
    return String(storage.getItem(OPERATOR_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function getOperatorApiKeyAuthState() {
  if (!getOperatorApiKey()) {
    return 'none';
  }
  return operatorApiKeyVerifiedState;
}

export function subscribeOperatorAuthState(listener) {
  if (typeof listener !== 'function') return () => {};
  authStateListeners.add(listener);
  return () => authStateListeners.delete(listener);
}

export function setOperatorApiKey(apiKey) {
  const storage = getSessionStorageSafe();
  if (!storage) return false;
  const cleaned = String(apiKey || '').trim();
  try {
    if (!cleaned) {
      storage.removeItem(OPERATOR_API_KEY_STORAGE_KEY);
      operatorApiKeyVerifiedState = 'unverified';
      notifyAuthStateListeners();
      return false;
    }
    storage.setItem(OPERATOR_API_KEY_STORAGE_KEY, cleaned);
    // Any newly entered or replaced key must start unverified until a protected request succeeds.
    operatorApiKeyVerifiedState = 'unverified';
    notifyAuthStateListeners();
    return true;
  } catch {
    return false;
  }
}

export function clearOperatorApiKey() {
  const storage = getSessionStorageSafe();
  operatorApiKeyVerifiedState = 'unverified';
  if (storage) {
    try {
      storage.removeItem(OPERATOR_API_KEY_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors in restricted browsing contexts.
    }
  }
  notifyAuthStateListeners();
}

export function hasOperatorApiKey() {
  return Boolean(getOperatorApiKey());
}

function requireApiBaseUrl(actionName = 'Operation') {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    const err = new Error(
      `Live Backend Not Connected (${actionName}): This frontend-only static deployment is operating without a connected FastAPI ML server (VITE_API_BASE_URL is not configured). Live inference, Grad-CAM explainability, live federated telemetry, and PDF generation require a connected DERMA-FED AI backend.`
    );
    err.status = 503;
    err.isBackendUnavailable = true;
    throw err;
  }
  return baseUrl;
}

/**
 * Diagnostic Error Formatter:
 * Replaces generic "Failed to fetch" with environment-appropriate troubleshooting steps.
 */
function formatApiError(err, url, actionName = 'Operation') {
  if (err?.isBackendUnavailable) {
    return err;
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';

  // Request timeout
  if (err.name === 'AbortError') {
    return new Error(
      `Request Timeout (${actionName}): The DERMA-FED AI backend at ${url} did not respond in time (this can occur during hosted cold-start wake-up, temporary HTTPS tunnel latency, or heavy CPU inference load).`
    );
  }

  // Network connection failure or CORS preflight rejection
  if (
    err instanceof TypeError &&
    (err.message === 'Failed to fetch' ||
      err.message.includes('fetch') ||
      err.message.includes('NetworkError') ||
      err.message.includes('Network request failed'))
  ) {
    if (isLocalDevelopmentHost()) {
      return new Error(
        `Backend Unreachable at ${url}\n` +
        `Request from origin ${origin} could not establish a connection.\n` +
        `Troubleshooting:\n` +
        `1. Verify FastAPI backend is running on port 8000 (uvicorn backend.main:app --host 0.0.0.0 --port 8000)\n` +
        `2. If accessing via Windows Mobile Hotspot (192.168.137.1), ensure backend is bound to 0.0.0.0 (not 127.0.0.1)\n` +
        `3. Verify Windows Firewall allows incoming connections on port 8000\n` +
        `4. Check browser console network tab for CORS preflight (OPTIONS) status`
      );
    }

    return new Error(
      `Backend Unreachable at ${url}\n` +
      `Request from origin ${origin} could not reach the remote DERMA-FED AI API bridge. ` +
      `Please verify that the backend service is online, awake from idle spin-down, and permits ${origin} in CORS_EXTRA_ORIGINS.`
    );
  }

  return err instanceof Error ? err : new Error(String(err));
}

/**
 * Helper to extract structured or plain-text error details safely from JSON or text responses.
 */
async function extractErrorPayload(res, defaultMsg) {
  try {
    const errJson = await res.json();
    if (errJson && typeof errJson.detail === 'object' && errJson.detail !== null) {
      return {
        detailText: errJson.detail.message || errJson.detail.banner_title || defaultMsg,
        errorCode: errJson.detail.error_code || null,
        domainValidation: errJson.detail.domain_validation || null,
      };
    }
    if (errJson && errJson.detail) {
      return {
        detailText: String(errJson.detail),
        errorCode: null,
        domainValidation: null,
      };
    }
  } catch {
    const errText = await res.text().catch(() => '');
    if (errText) {
      return { detailText: errText, errorCode: null, domainValidation: null };
    }
  }
  return {
    detailText: defaultMsg || `HTTP ${res.status}: ${res.statusText}`,
    errorCode: null,
    domainValidation: null,
  };
}

function buildHttpError(res, payload, prefix) {
  let message = `${prefix} (HTTP ${res.status}): ${payload.detailText}`;
  if (res.status === 401) {
    message = prefix === 'Account authentication'
      ? `Sign-in failed (HTTP 401): ${payload.detailText}`
      : `Authentication Required (${prefix}, HTTP 401): ${payload.detailText}. Please sign in again or verify the operator API key in Settings.`;
  } else if (res.status === 403) {
    message = `Access Forbidden (${prefix}, HTTP 403): ${payload.detailText}. Origin or access policy rejected this request.`;
  } else if (res.status === 429) {
    message = `Too Many Requests (${prefix}, HTTP 429): ${payload.detailText}. Please wait before trying again.`;
  } else if (res.status === 503) {
    message = prefix === 'Account authentication'
      ? `Account Service Unavailable (HTTP 503): ${payload.detailText}. Please try again later.`
      : `Backend Service Unavailable (${prefix}, HTTP 503): ${payload.detailText}. Verify ML artifacts and DERMA_API_KEY configuration on the server.`;
  }

  const err = new Error(message);
  err.status = res.status;
  err.code = payload.errorCode;
  err.domainValidation = payload.domainValidation;
  err.isDomainRejection =
    res.status === 422 &&
    (payload.errorCode === 'NON_DERMOSCOPIC_INPUT_REJECTED' ||
      payload.errorCode === 'DERMOSCOPIC_SUITABILITY_UNVERIFIED');
  err.detailText = payload.detailText;
  return err;
}

function isTransientWakeupError(err) {
  if (!err) return false;
  return err.name === 'AbortError' || err instanceof TypeError;
}

function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Enhanced fetch wrapper with configurable timeout, optional operator session key
 * on protected endpoints only, and bounded single-retry GET wake-up support.
 */
async function fetchWithTimeout(
  url,
  options = {},
  timeoutMs = 30000,
  { attachApiKey = false, retryOnce = false } = {}
) {
  const maxAttempts = retryOnce ? 2 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers = new Headers(options.headers || {});
    let attachedOperatorKey = '';
    let attachedUserToken = '';
    if (attachApiKey) {
      attachedUserToken = getUserAccessToken();
      if (attachedUserToken) {
        headers.set('Authorization', `Bearer ${attachedUserToken}`);
      } else {
        attachedOperatorKey = getOperatorApiKey();
        if (attachedOperatorKey) {
          headers.set('X-DERMA-API-KEY', attachedOperatorKey);
        }
      }
    }

    try {
      const res = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });
      if (attachApiKey) {
        if (res.ok && attachedOperatorKey) {
          operatorApiKeyVerifiedState = 'verified';
          notifyAuthStateListeners();
        } else if (res.status === 401 && attachedOperatorKey) {
          operatorApiKeyVerifiedState = 'invalid';
          notifyAuthStateListeners();
        }
        if (res.status === 401 && attachedUserToken) {
          clearUserSession();
        }
      }
      return res;
    } catch (err) {
      if (attempt < maxAttempts && isTransientWakeupError(err)) {
        await delayMs(1000);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function checkHealth() {
  let url = '';
  try {
    url = `${requireApiBaseUrl('Health Check')}/health`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 20000, {
      attachApiKey: false,
      retryOnce: true,
    });
    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'Health check failed');
      throw buildHttpError(res, payload, 'Health check failed');
    }
    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Health Check');
  }
}

export async function getFederatedStatus() {
  let url = '';
  try {
    url = `${requireApiBaseUrl('Federated Status')}/federated-status`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 20000, {
      attachApiKey: false,
      retryOnce: true,
    });
    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'Federated status query failed');
      throw buildHttpError(res, payload, 'Federated status query failed');
    }
    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Federated Status');
  }
}

export async function getEvaluationSummary() {
  let url = '';
  try {
    url = `${requireApiBaseUrl('Model Evaluation Summary')}/evaluation-summary`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 20000, {
      attachApiKey: false,
      retryOnce: true,
    });
    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'Evaluation summary query failed');
      throw buildHttpError(res, payload, 'Evaluation summary query failed');
    }
    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Model Evaluation Summary');
  }
}

export async function analyzeImage(file) {
  if (!file) {
    throw new Error('Invalid Image: No skin lesion specimen provided for inference analysis.');
  }

  let url = '';
  const formData = new FormData();
  formData.append('file', file);

  try {
    url = `${requireApiBaseUrl('Lesion Analysis')}/analyze`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        body: formData,
      },
      60000,
      { attachApiKey: true, retryOnce: false }
    );

    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'Inference analysis failed');
      throw buildHttpError(res, payload, 'Backend inference exception');
    }

    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Lesion Analysis');
  }
}

export async function explainImage(file, predClassIdx = null) {
  if (!file) {
    throw new Error('Invalid Image: No specimen file provided for Grad-CAM explainability.');
  }

  let url = '';
  const formData = new FormData();
  formData.append('file', file);
  if (predClassIdx !== null && predClassIdx !== undefined) {
    formData.append('pred_class_idx', String(predClassIdx));
  }

  try {
    url = `${requireApiBaseUrl('Grad-CAM Explainability')}/explain`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        body: formData,
      },
      65000,
      { attachApiKey: true, retryOnce: false }
    );

    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'Grad-CAM generation failed');
      throw buildHttpError(res, payload, 'Grad-CAM generation failed');
    }

    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Grad-CAM Explainability');
  }
}

export async function downloadReportPdf(file, meta = {}) {
  if (!file) {
    throw new Error('Invalid Image: No specimen file provided for PDF dossier generation.');
  }

  let url = '';
  const formData = new FormData();
  formData.append('file', file);
  if (meta?.timestamp) {
    formData.append('timestamp', String(meta.timestamp));
  }
  if (meta?.reportId) {
    formData.append('report_id', String(meta.reportId));
  }
  if (meta?.includeGradcam !== undefined) {
    formData.append('include_gradcam', String(Boolean(meta.includeGradcam)));
  }

  try {
    url = `${requireApiBaseUrl('PDF Report Generation')}/report`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        body: formData,
      },
      70000,
      { attachApiKey: true, retryOnce: false }
    );

    if (!res.ok) {
      const payload = await extractErrorPayload(res, 'PDF Generation Failed');
      throw buildHttpError(res, payload, 'PDF Generation Failed');
    }

    return await res.blob();
  } catch (err) {
    throw formatApiError(err, url, 'PDF Report Generation');
  }
}
