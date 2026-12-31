/**
 * Centralized User-Friendly Messaging & Error Normalization Layer
 *
 * Translates technical network failures, timeouts, FastAPI/Pydantic validation payloads,
 * HTTP status codes, and OOD domain checks into plain, actionable guidance for end users
 * while preserving developer diagnostics strictly on Error properties / console logs.
 */

export const ERROR_KINDS = Object.freeze({
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  SESSION_EXPIRED: 'session_expired',
  INVALID_CREDENTIALS: 'invalid_credentials',
  WRONG_CURRENT_PASSWORD: 'wrong_current_password',
  OPERATOR_KEY_INVALID: 'operator_key_invalid',
  RATE_LIMITED: 'rate_limited',
  FILE_TOO_LARGE: 'file_too_large',
  UNSUPPORTED_FORMAT: 'unsupported_format',
  CORRUPTED_IMAGE: 'corrupted_image',
  LOW_RESOLUTION: 'low_resolution',
  OOD_ZONE1: 'ood_zone1',
  OOD_ZONE2: 'ood_zone2',
  VALIDATION: 'validation',
  SERVER_UNAVAILABLE: 'server_unavailable',
  UNEXPECTED: 'unexpected',
});

const FIELD_LABELS = {
  email: 'Email address',
  password: 'Password',
  current_password: 'Current password',
  new_password: 'New password',
  display_name: 'Display Name',
  institution: 'Institution',
  clinical_role: 'Clinical Role',
  limit: 'Page size',
  offset: 'Page offset',
};

function sanitizeTechnicalText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.trim();
  // Reject strings that expose internal URLs, commands, stack traces, paths, or raw status boilerplate.
  if (
    /https?:\/\/|uvicorn|CORS_EXTRA_ORIGINS|VITE_API_BASE_URL|DERMA_API_KEY|Traceback|File "|sqlite3\.|\/[a-z0-9_.-]+\/[a-z0-9_.-]+|[A-Za-z]:\\/i.test(
      text
    )
  ) {
    return '';
  }
  text = text.replace(/\bHTTP\s*\d{3}\b/gi, '').replace(/\(\s*\)/g, '').trim();
  return text;
}

function formatFieldLabel(loc) {
  if (!Array.isArray(loc) || loc.length === 0) return '';
  const leaf = String(loc[loc.length - 1] || '').trim();
  return FIELD_LABELS[leaf] || leaf.replace(/_/g, ' ');
}

function humanizeValidationItem(item) {
  if (!item || typeof item !== 'object') return '';
  const label = formatFieldLabel(item.loc);
  const msg = String(item.msg || '').trim();
  const type = String(item.type || '').trim();

  if (type === 'extra_forbidden' || /extra inputs are not permitted/i.test(msg)) {
    return 'Some fields in this request are not allowed here. Please use only the fields shown on the form.';
  }
  if (/value is not a valid email|email address/i.test(msg) || (label === 'Email address' && type === 'value_error')) {
    return 'Please enter a valid email address.';
  }
  if (/at least (\d+) characters/i.test(msg)) {
    const m = msg.match(/at least (\d+) characters/i);
    return label
      ? `${label} must be at least ${m[1]} characters long.`
      : `Please enter at least ${m[1]} characters.`;
  }
  if (/at most (\d+) characters/i.test(msg)) {
    const m = msg.match(/at most (\d+) characters/i);
    return label
      ? `${label} must be ${m[1]} characters or fewer.`
      : `Please enter ${m[1]} characters or fewer.`;
  }
  if (/cannot contain only whitespace/i.test(msg)) {
    return label
      ? `${label} cannot contain only spaces. Enter text or clear the field.`
      : 'This field cannot contain only spaces.';
  }
  if (/invalid control characters/i.test(msg)) {
    return label ? `${label} contains unsupported characters.` : 'Input contains unsupported characters.';
  }
  if (/valid string/i.test(msg) || type === 'string_type') {
    return label ? `Please enter valid text for ${label}.` : 'Please enter valid text.';
  }
  if (/field required|missing/i.test(msg) || type === 'missing') {
    return label ? `${label} is required.` : 'Please complete all required fields.';
  }
  const cleaned = sanitizeTechnicalText(msg.replace(/^Value error,\s*/i, ''));
  if (!cleaned) return '';
  return label && !cleaned.toLowerCase().includes(label.toLowerCase()) ? `${label}: ${cleaned}` : cleaned;
}

/**
 * Safely converts object, array (FastAPI/Pydantic), or string error `detail` into plain text.
 */
export function extractValidationText(detail, fallback = '') {
  if (Array.isArray(detail)) {
    const parts = detail.map(humanizeValidationItem).filter(Boolean);
    if (parts.length > 0) {
      return parts.join(' ');
    }
    return fallback;
  }
  if (detail && typeof detail === 'object') {
    const candidate = detail.user_message || detail.message || detail.banner_title || '';
    const cleaned = sanitizeTechnicalText(String(candidate || ''));
    return cleaned || fallback;
  }
  if (typeof detail === 'string') {
    const cleaned = sanitizeTechnicalText(detail);
    return cleaned || fallback;
  }
  return fallback;
}

export function getErrorKind(error, context = {}) {
  if (error?.errorKind && Object.values(ERROR_KINDS).includes(error.errorKind)) {
    return error.errorKind;
  }
  if (error?.name === 'AbortError' || /Request Timeout/i.test(String(error?.message || ''))) {
    return ERROR_KINDS.TIMEOUT;
  }
  if (
    error instanceof TypeError ||
    /Failed to fetch|NetworkError|Network request failed|Backend Unreachable/i.test(String(error?.message || ''))
  ) {
    return ERROR_KINDS.NETWORK;
  }
  if (error?.isBackendUnavailable) {
    return ERROR_KINDS.SERVER_UNAVAILABLE;
  }

  const status = Number(error?.status || 0);
  const code = String(error?.code || '').trim().toUpperCase();
  const detailRaw = String(error?.detailText || error?.message || '');
  const dv = error?.domainValidation || {};
  const action = String(context?.action || '').toLowerCase();

  if (status === 413 || /too large|exceeds the 10\s*mb|exceeds 10\s*mb|25-megapixel/i.test(detailRaw)) {
    return ERROR_KINDS.FILE_TOO_LARGE;
  }
  if (
    status === 415 ||
    /unsupported media|unsupported image format|file format|invalid image file signature|format does not match/i.test(
      detailRaw
    )
  ) {
    return ERROR_KINDS.UNSUPPORTED_FORMAT;
  }
  if (
    code === 'IMAGE_RESOLUTION_TOO_LOW' ||
    /below the minimum 128|too small for reliable inspection|higher-resolution/i.test(detailRaw)
  ) {
    return ERROR_KINDS.LOW_RESOLUTION;
  }
  if (
    status === 400 &&
    (/empty|malformed|corrupt|could not be decoded|couldn't read this image/i.test(detailRaw) ||
      action === 'upload' ||
      action === 'analyze')
  ) {
    return ERROR_KINDS.CORRUPTED_IMAGE;
  }
  if (
    code === 'CLINICAL_BORDERLINE_REJECTED' ||
    code === 'DERMOSCOPIC_SUITABILITY_UNVERIFIED' ||
    dv?.zone === 2 ||
    dv?.status === 'clinical_borderline_rejected' ||
    dv?.status === 'suitability_unverified'
  ) {
    return ERROR_KINDS.OOD_ZONE2;
  }
  if (
    code === 'NON_DERMOSCOPIC_INPUT_REJECTED' ||
    dv?.zone === 1 ||
    dv?.status === 'non_dermoscopic_rejected' ||
    error?.isDomainRejection
  ) {
    return ERROR_KINDS.OOD_ZONE1;
  }
  if (status === 429) {
    return ERROR_KINDS.RATE_LIMITED;
  }
  if (status === 401) {
    if (action === 'login') {
      return ERROR_KINDS.INVALID_CREDENTIALS;
    }
    if (action === 'change_password' && /current password is incorrect/i.test(detailRaw)) {
      return ERROR_KINDS.WRONG_CURRENT_PASSWORD;
    }
    if (action === 'operator_key') {
      return ERROR_KINDS.OPERATOR_KEY_INVALID;
    }
    return ERROR_KINDS.SESSION_EXPIRED;
  }
  if (status === 409 || status === 422 || status === 400 || status === 403) {
    return ERROR_KINDS.VALIDATION;
  }
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return ERROR_KINDS.SERVER_UNAVAILABLE;
  }
  return ERROR_KINDS.UNEXPECTED;
}

const STANDARD_MESSAGES = {
  [ERROR_KINDS.NETWORK]: 'Please check your internet connection and try again.',
  [ERROR_KINDS.TIMEOUT]: 'The request took longer than expected. Please check your connection and try again.',
  [ERROR_KINDS.INVALID_CREDENTIALS]: 'Incorrect email or password. Please check your details and try again.',
  [ERROR_KINDS.SESSION_EXPIRED]: 'Your session has expired. Please sign in again to continue.',
  [ERROR_KINDS.WRONG_CURRENT_PASSWORD]: "Your current password doesn't match. Please re-enter it and try again.",
  [ERROR_KINDS.OPERATOR_KEY_INVALID]:
    'The operator access key was rejected. Please check the key and try again.',
  [ERROR_KINDS.OOD_ZONE1]: 'This image is not supported. Please upload a clear skin or dermoscopic image.',
  [ERROR_KINDS.OOD_ZONE2]:
    'We need a clearer, closer dermoscopic skin view. Please upload a suitable skin image and try again.',
  [ERROR_KINDS.LOW_RESOLUTION]:
    'This image is too small for reliable inspection. Please upload a clearer, higher-resolution image.',
  [ERROR_KINDS.UNSUPPORTED_FORMAT]: "This file format isn't supported. Please upload a JPEG, PNG or WEBP image.",
  [ERROR_KINDS.CORRUPTED_IMAGE]: "We couldn't read this image. Please choose another image and try again.",
  [ERROR_KINDS.FILE_TOO_LARGE]: 'This image is too large to upload. Please choose a smaller image and try again.',
  [ERROR_KINDS.RATE_LIMITED]: "You've made several requests in a short time. Please wait a moment and try again.",
  [ERROR_KINDS.SERVER_UNAVAILABLE]: "We're unable to complete your request right now. Please try again in a little while.",
  [ERROR_KINDS.UNEXPECTED]: 'Something went wrong. Please try again. If the problem continues, contact support.',
};

export function getUserErrorMessage(error, context = {}) {
  if (typeof error === 'string') {
    const cleaned = sanitizeTechnicalText(error);
    return cleaned || STANDARD_MESSAGES[ERROR_KINDS.UNEXPECTED];
  }
  const kind = getErrorKind(error, context);

  if (kind === ERROR_KINDS.VALIDATION) {
    const status = Number(error?.status || 0);
    if (status === 401 && context?.action === 'operator_key') {
      return 'The operator access key was rejected. Please check the key and try again.';
    }
    if (status === 403) {
      return 'You do not have permission to perform this action. Please sign in with an authorized account.';
    }
    const detail = extractValidationText(error?.validationErrors || error?.detailText || error?.message);
    if (detail) {
      return detail;
    }
    return 'Please review the entered details and try again.';
  }

  if (error?.userMessage && !context?.action) {
    return error.userMessage;
  }

  return STANDARD_MESSAGES[kind] || STANDARD_MESSAGES[ERROR_KINDS.UNEXPECTED];
}

export function formatDomainRejectionCopy(domainValidation, fallback = '') {
  if (
    domainValidation?.zone === 2 ||
    domainValidation?.status === 'clinical_borderline_rejected' ||
    domainValidation?.status === 'suitability_unverified'
  ) {
    return {
      title: 'Clearer Dermoscopic View Required',
      badge: 'Suitability Unverified',
      message: STANDARD_MESSAGES[ERROR_KINDS.OOD_ZONE2],
    };
  }
  if (domainValidation?.zone === 1 || domainValidation?.status === 'non_dermoscopic_rejected') {
    return {
      title: 'Unsupported Image',
      badge: 'Not Supported',
      message: STANDARD_MESSAGES[ERROR_KINDS.OOD_ZONE1],
    };
  }
  const safeMsg = sanitizeTechnicalText(fallback);
  return {
    title: 'Image Cannot Be Analyzed',
    badge: 'Check Image',
    message: safeMsg || STANDARD_MESSAGES[ERROR_KINDS.OOD_ZONE1],
  };
}
