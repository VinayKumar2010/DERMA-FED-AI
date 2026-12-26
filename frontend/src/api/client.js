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
      `Request Timeout (${actionName}): The DERMA-FED AI backend at ${url} did not respond in time (this can occur during hosted cold-start wake-up or heavy inference load).`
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
  const err = new Error(`${prefix} (HTTP ${res.status}): ${payload.detailText}`);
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

/**
 * Enhanced fetch wrapper with configurable timeout (never sends embedded secrets)
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(options.headers || {});

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth() {
  let url = '';
  try {
    url = `${requireApiBaseUrl('Health Check')}/health`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 8000);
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
    const res = await fetchWithTimeout(url, { method: 'GET' }, 10000);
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
    const res = await fetchWithTimeout(url, { method: 'GET' }, 10000);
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
      35000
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
      40000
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
      45000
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
