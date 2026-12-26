/**
 * Persistent Client-Side Application Settings (localStorage backed, zero authentication).
 * Only includes functional settings that directly control UI theme, history capture,
 * Explainability Studio defaults, and exported Clinical PDF options.
 */

const SETTINGS_KEY = 'derma_fed_app_settings_v1';

export const DEFAULT_APP_SETTINGS = {
  autoSaveHistory: true,
  defaultExplainMode: 'interactive', // 'interactive' | 'triad'
  defaultExplainOpacity: 70,         // 0..100
  pdfIncludeGradcam: true,           // passed to POST /api/report
  compactDensity: false,             // adjusts card/table spacing
};

export function loadAppSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_APP_SETTINGS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(nextSettings) {
  const merged = {
    ...DEFAULT_APP_SETTINGS,
    ...(nextSettings && typeof nextSettings === 'object' ? nextSettings : {}),
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota failures gracefully
  }
  return merged;
}

export function resetAppSettings() {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {}
  return { ...DEFAULT_APP_SETTINGS };
}
