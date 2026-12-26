/**
 * API Client connecting React Frontend to FastAPI Backend Bridge
 * Centralized API configuration supporting:
 * 1. Laptop localhost (http://127.0.0.1:5173 -> http://127.0.0.1:8000 or http://localhost:5173 -> http://localhost:8000)
 * 2. Android over Windows Mobile Hotspot (http://192.168.137.1:5173 -> http://192.168.137.1:8000)
 * 3. Local Wi-Fi LAN (http://192.168.x.x:5173 -> http://192.168.x.x:8000)
 * 4. Optional VITE_API_BASE_URL environment variable override
 */

export function getApiBaseUrl() {
  // Priority 1: Environment variable if explicitly configured
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }

  // Priority 2: In browser context, dynamically match the active hostname on backend port 8000
  if (typeof window !== 'undefined' && window.location) {
    const protocol = window.location.protocol || 'http:';
    const hostname = window.location.hostname || '127.0.0.1';
    return `${protocol}//${hostname}:8000/api`;
  }

  // Fallback
  return 'http://127.0.0.1:8000/api';
}

/**
 * Diagnostic Error Formatter:
 * Replaces generic "Failed to fetch" with actionable troubleshooting steps.
 */
function formatApiError(err, url, actionName = 'Operation') {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';

  // Request timeout
  if (err.name === 'AbortError') {
    return new Error(
      `Inference Timeout (30s): The MobileViT backend at ${url} took too long to complete the diagnostic pass. Please check backend server load.`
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
 * Enhanced fetch wrapper with configurable timeout and optional API key injection
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(options.headers || {});
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_DERMA_API_KEY) {
    headers.set('X-DERMA-API-KEY', import.meta.env.VITE_DERMA_API_KEY);
  }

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
  const url = `${getApiBaseUrl()}/health`;
  try {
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
  const url = `${getApiBaseUrl()}/federated-status`;
  try {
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
  const url = `${getApiBaseUrl()}/evaluation-summary`;
  try {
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

  const url = `${getApiBaseUrl()}/analyze`;
  const formData = new FormData();
  formData.append('file', file);

  try {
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

  const url = `${getApiBaseUrl()}/explain`;
  const formData = new FormData();
  formData.append('file', file);
  if (predClassIdx !== null && predClassIdx !== undefined) {
    formData.append('pred_class_idx', String(predClassIdx));
  }

  try {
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

  const url = `${getApiBaseUrl()}/report`;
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
