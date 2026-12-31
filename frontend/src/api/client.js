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

import {
  extractValidationText,
  getErrorKind,
  getUserErrorMessage,
} from '../utils/userMessages.js';

const OPERATOR_API_KEY_STORAGE_KEY = 'derma_fed_operator_api_key';
// Strictly in-memory session verification status (never persisted across page reloads).
let operatorApiKeyVerifiedState = 'unverified'; // 'unverified' | 'verified' | 'invalid'
const authStateListeners = new Set();
const userAuthStateListeners = new Set();
let userAccessToken = '';
let userSessionUser = null;
let userSessionExpiresAt = 0;
let userSessionTimer = null;
let lastSessionClearReason = null;

export function getLastSessionClearReason() {
  return lastSessionClearReason;
}

function notifyUserAuthStateListeners() {
  const session = getUserSession();
  userAuthStateListeners.forEach((listener) => {
    try { listener(session); } catch { /* Ignore subscriber errors. */ }
  });
}

export function getUserSession() {
  if (!userAccessToken || Date.now() >= userSessionExpiresAt) {
    if (userAccessToken) clearUserSession('expired');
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
    const err = new Error('The authentication server returned an invalid session.');
    err.errorKind = 'server_unavailable';
    err.userMessage = getUserErrorMessage(err, { action: 'login' });
    throw err;
  }
  if (userSessionTimer) clearTimeout(userSessionTimer);
  lastSessionClearReason = null;
  userAccessToken = String(token);
  userSessionUser = user;
  userSessionExpiresAt = Date.now() + seconds * 1000;
  userSessionTimer = setTimeout(
    () => clearUserSession('expired'),
    Math.min(seconds * 1000, 2147483000)
  );
  notifyUserAuthStateListeners();
}

export function clearUserSession(reason = 'manual') {
  if (userSessionTimer) clearTimeout(userSessionTimer);
  userSessionTimer = null;
  lastSessionClearReason = reason || 'manual';
  userAccessToken = '';
  userSessionUser = null;
  userSessionExpiresAt = 0;
  notifyUserAuthStateListeners();
}

function updateUserSessionProfile(nextUser) {
  if (!nextUser || !userAccessToken || Date.now() >= userSessionExpiresAt) return;
  if (userSessionUser?.id && nextUser.id && Number(userSessionUser.id) !== Number(nextUser.id)) return;
  userSessionUser = { ...userSessionUser, ...nextUser };
  notifyUserAuthStateListeners();
}

async function submitUserAuth(endpoint, credentials) {
  let url = '';
  const authAction = endpoint === 'signup' ? 'signup' : 'login';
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
      throw buildHttpError(res, payload, 'Account authentication', { action: authAction });
    }
    const data = await res.json();
    setUserSession(data.access_token, data.expires_in, data.user);
    return data.user;
  } catch (err) {
    throw formatApiError(err, url, 'Account Authentication', { action: authAction });
  }
}

export function signupUser(email, password) {
  return submitUserAuth('signup', { email, password });
}

export function loginUser(email, password) {
  return submitUserAuth('login', { email, password });
}

async function fetchJwtAccountJson(path, options = {}, actionName = 'Account Request') {
  const actionContext = {
    action: path === '/change-password' ? 'change_password' : 'account',
  };
  const token = getUserAccessToken();
  if (!token) {
    clearUserSession('expired');
    const err = new Error(`Authentication Required (${actionName}, HTTP 401): Please sign in again.`);
    err.status = 401;
    err.errorKind = getErrorKind(err, actionContext);
    err.userMessage = getUserErrorMessage(err, actionContext);
    throw err;
  }

  let url = '';
  try {
    url = `${requireApiBaseUrl(actionName)}/auth${path}`;
    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetchWithTimeout(
      url,
      {
        ...options,
        headers,
      },
      20000,
      { attachApiKey: false, retryOnce: false }
    );
    if (res.status === 401) {
      const payload = await extractErrorPayload(res, `${actionName} failed`);
      const isWrongCurrentPassword =
        path === '/change-password' && /current password is incorrect/i.test(payload.detailText || '');
      if (!isWrongCurrentPassword) {
        clearUserSession('expired');
      }
      throw buildHttpError(res, payload, actionName, actionContext);
    }
    if (!res.ok) {
      const payload = await extractErrorPayload(res, `${actionName} failed`);
      throw buildHttpError(res, payload, actionName, actionContext);
    }
    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, actionName, actionContext);
  }
}

export async function fetchUserProfile() {
  const data = await fetchJwtAccountJson('/me', { method: 'GET' }, 'Load Profile');
  if (data?.user) {
    updateUserSessionProfile(data.user);
  }
  return data?.user || null;
}

export async function updateUserProfile(profile) {
  const data = await fetchJwtAccountJson(
    '/profile',
    {
      method: 'POST',
      body: JSON.stringify(profile || {}),
    },
    'Update Profile'
  );
  if (data?.user) {
    updateUserSessionProfile(data.user);
  }
  return data?.user || null;
}

export async function changeUserPassword(currentPassword, newPassword) {
  return await fetchJwtAccountJson(
    '/change-password',
    {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    },
    'Change Password'
  );
}

export async function logoutUser() {
  const token = getUserAccessToken();
  if (!token) {
    clearUserSession();
    return { revoked: true, localCleared: true };
  }

  let url = '';
  try {
    url = `${requireApiBaseUrl('Sign Out')}/auth/logout`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      15000,
      { attachApiKey: false, retryOnce: false }
    );
    clearUserSession('manual');
    if (res.ok || res.status === 401) {
      return { revoked: true, localCleared: true };
    }
    return {
      revoked: false,
      localCleared: true,
      warning: 'You have been signed out on this device, though server-side session revocation could not be confirmed.',
    };
  } catch (err) {
    clearUserSession('manual');
    formatApiError(err, url, 'Sign Out');
    return {
      revoked: false,
      localCleared: true,
      warning: 'You have been signed out on this device, though server-side session revocation could not be confirmed.',
    };
  }
}

export async function fetchSecurityEvents({ limit = 20, offset = 0 } = {}) {
  const qs = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return await fetchJwtAccountJson(
    `/security-events?${qs.toString()}`,
    { method: 'GET' },
    'Security History'
  );
}

export async function fetchUserHistory({ limit = 20, offset = 0 } = {}) {
  const qs = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return await fetchJwtAccountJson(
    `/history?${qs.toString()}`,
    { method: 'GET' },
    'Analysis History'
  );
}

export async function deleteUserHistoryItem(analysisId) {
  return await fetchJwtAccountJson(
    `/history/${encodeURIComponent(String(analysisId))}`,
    { method: 'DELETE' },
    'Delete Analysis Record'
  );
}

export async function clearUserHistory() {
  return await fetchJwtAccountJson('/history', { method: 'DELETE' }, 'Clear Analysis History');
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
    err.errorKind = 'server_unavailable';
    err.userMessage = getUserErrorMessage(err, { action: actionName });
    throw err;
  }
  return baseUrl;
}

/**
 * Diagnostic Error Formatter:
 * Preserves technical Error.message diagnostics while attaching plain-language
 * userMessage and normalized errorKind fields for UI rendering.
 */
function formatApiError(err, url, actionName = 'Operation', context = {}) {
  const mergedContext = { action: actionName, ...context };
  if (err?.isBackendUnavailable) {
    err.errorKind = err.errorKind || 'server_unavailable';
    err.userMessage = err.userMessage || getUserErrorMessage(err, mergedContext);
    return err;
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';

  // Request timeout
  if (err?.name === 'AbortError') {
    const timeoutErr = new Error(
      `Request Timeout (${actionName}): The DERMA-FED AI backend at ${url} did not respond in time (this can occur during hosted cold-start wake-up, temporary HTTPS tunnel latency, or heavy CPU inference load).`
    );
    timeoutErr.name = 'AbortError';
    timeoutErr.isTimeout = true;
    timeoutErr.errorKind = 'timeout';
    timeoutErr.userMessage = getUserErrorMessage(timeoutErr, mergedContext);
    if (typeof console !== 'undefined' && console.debug) {
      console.debug('[DERMA-FED] Request timeout:', { action: actionName });
    }
    return timeoutErr;
  }

  // Network connection failure or CORS preflight rejection
  if (
    err instanceof TypeError &&
    (err.message === 'Failed to fetch' ||
      err.message.includes('fetch') ||
      err.message.includes('NetworkError') ||
      err.message.includes('Network request failed'))
  ) {
    const diagnosticMessage = isLocalDevelopmentHost()
      ? (
          `Backend Unreachable at ${url}\n` +
          `Request from origin ${origin} could not establish a connection.\n` +
          `Troubleshooting:\n` +
          `1. Verify FastAPI backend is running on port 8000 (uvicorn backend.main:app --host 0.0.0.0 --port 8000)\n` +
          `2. If accessing via Windows Mobile Hotspot (192.168.137.1), ensure backend is bound to 0.0.0.0 (not 127.0.0.1)\n` +
          `3. Verify Windows Firewall allows incoming connections on port 8000\n` +
          `4. Check browser console network tab for CORS preflight (OPTIONS) status`
        )
      : (
          `Backend Unreachable at ${url}\n` +
          `Request from origin ${origin} could not reach the remote DERMA-FED AI API bridge. ` +
          `Please verify that the backend service is online, awake from idle spin-down, and permits ${origin} in CORS_EXTRA_ORIGINS.`
        );
    const networkErr = new Error(diagnosticMessage);
    networkErr.isNetworkError = true;
    networkErr.errorKind = 'network';
    networkErr.userMessage = getUserErrorMessage(networkErr, mergedContext);
    if (typeof console !== 'undefined' && console.debug) {
      console.debug('[DERMA-FED] Network unreachable:', { action: actionName });
    }
    return networkErr;
  }

  const baseErr = err instanceof Error ? err : new Error(String(err));
  baseErr.errorKind = baseErr.errorKind || getErrorKind(baseErr, mergedContext);
  baseErr.userMessage = baseErr.userMessage || getUserErrorMessage(baseErr, mergedContext);
  return baseErr;
}

/**
 * Helper to extract structured or plain-text error details safely from JSON or text responses.
 */
async function extractErrorPayload(res, defaultMsg) {
  try {
    const errJson = await res.json();
    if (errJson && Array.isArray(errJson.detail)) {
      return {
        detailText: extractValidationText(errJson.detail, defaultMsg || 'Invalid request details.'),
        errorCode: 'VALIDATION_ERROR',
        domainValidation: null,
        validationErrors: errJson.detail,
      };
    }
    if (errJson && typeof errJson.detail === 'object' && errJson.detail !== null) {
      return {
        detailText: errJson.detail.message || errJson.detail.banner_title || defaultMsg,
        errorCode: errJson.detail.error_code || null,
        domainValidation: errJson.detail.domain_validation || null,
        validationErrors: Array.isArray(errJson.detail.errors) ? errJson.detail.errors : null,
      };
    }
    if (errJson && errJson.detail) {
      return {
        detailText: String(errJson.detail),
        errorCode: null,
        domainValidation: null,
        validationErrors: null,
      };
    }
  } catch {
    const errText = await res.text().catch(() => '');
    if (errText) {
      return { detailText: errText, errorCode: null, domainValidation: null, validationErrors: null };
    }
  }
  return {
    detailText: defaultMsg || `HTTP ${res.status}: ${res.statusText}`,
    errorCode: null,
    domainValidation: null,
    validationErrors: null,
  };
}

function buildHttpError(res, payload, prefix, context = {}) {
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
  err.validationErrors = payload.validationErrors || null;
  err.isDomainRejection =
    res.status === 422 &&
    (payload.errorCode === 'NON_DERMOSCOPIC_INPUT_REJECTED' ||
      payload.errorCode === 'DERMOSCOPIC_SUITABILITY_UNVERIFIED' ||
      payload.errorCode === 'CLINICAL_BORDERLINE_REJECTED' ||
      Boolean(payload.domainValidation));
  err.detailText = payload.detailText;
  const mergedContext = { action: prefix, ...context };
  err.errorKind = getErrorKind(err, mergedContext);
  err.userMessage = getUserErrorMessage(err, mergedContext);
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
          clearUserSession('expired');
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
    const err = new Error('Please choose a dermoscopic skin lesion image before running analysis.');
    err.errorKind = 'validation';
    err.userMessage = err.message;
    throw err;
  }

  let url = '';
  const formData = new FormData();
  formData.append('file', file);
  const usedOperatorKey = !getUserAccessToken() && hasOperatorApiKey();
  const errorContext = { action: usedOperatorKey ? 'operator_key' : 'analyze' };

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
      throw buildHttpError(res, payload, 'Backend inference exception', errorContext);
    }

    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Lesion Analysis', errorContext);
  }
}

export async function explainImage(file, predClassIdx = null) {
  if (!file) {
    const err = new Error('Please upload a dermoscopic skin lesion image before generating visual explanations.');
    err.errorKind = 'validation';
    err.userMessage = err.message;
    throw err;
  }

  let url = '';
  const formData = new FormData();
  formData.append('file', file);
  if (predClassIdx !== null && predClassIdx !== undefined) {
    formData.append('pred_class_idx', String(predClassIdx));
  }
  const usedOperatorKey = !getUserAccessToken() && hasOperatorApiKey();
  const errorContext = { action: usedOperatorKey ? 'operator_key' : 'explain' };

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
      throw buildHttpError(res, payload, 'Grad-CAM generation failed', errorContext);
    }

    return await res.json();
  } catch (err) {
    throw formatApiError(err, url, 'Grad-CAM Explainability', errorContext);
  }
}

export async function downloadReportPdf(file, meta = {}) {
  if (!file) {
    const err = new Error('Please analyze a dermoscopic skin lesion image before downloading a report.');
    err.errorKind = 'validation';
    err.userMessage = err.message;
    throw err;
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

  const usedOperatorKey = !getUserAccessToken() && hasOperatorApiKey();
  const errorContext = { action: usedOperatorKey ? 'operator_key' : 'report' };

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
      throw buildHttpError(res, payload, 'PDF Generation Failed', errorContext);
    }

    return await res.blob();
  } catch (err) {
    throw formatApiError(err, url, 'PDF Report Generation', errorContext);
  }
}
