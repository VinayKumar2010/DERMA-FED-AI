/**
 * Client-side history cache helper.
 *
 * Security & privacy guard:
 * - User analysis history is stored and queried strictly per authenticated user on the backend (`GET /api/auth/history`).
 * - Legacy unscoped browser history (`derma_fed_analysis_history_v1`) is purged to prevent cross-account leakage
 *   on shared workstations.
 */

const LEGACY_UNSCOPED_HISTORY_KEY = 'derma_fed_analysis_history_v1';

export function purgeLegacyUnscopedHistory() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(LEGACY_UNSCOPED_HISTORY_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}

export function clearSessionAnalysisCache() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem('derma_fed_analysis_data');
    }
  } catch {
    // Ignore storage access errors cleanly.
  }
}
