import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Sun,
  Moon,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Server,
  Sliders,
  FileText,
  History as HistoryIcon,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';
import { checkHealth } from '../api/client';

export default function Settings({
  theme = 'light',
  toggleTheme,
  appSettings,
  onUpdateSettings,
  onResetSettings,
  historyCount = 0,
  onClearHistory,
}) {
  const [healthInfo, setHealthInfo] = useState(null);
  const [healthErr, setHealthErr] = useState(null);
  const [savedBanner, setSavedBanner] = useState(null);

  useEffect(() => {
    checkHealth()
      .then((res) => setHealthInfo(res))
      .catch((err) => setHealthErr(err.message));
  }, []);

  const flashSaved = (msg) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 2200);
  };

  const updateField = (key, val, msg) => {
    onUpdateSettings({ ...appSettings, [key]: val });
    flashSaved(msg || 'Preference saved to browser storage.');
  };

  return (
    <div className="flex-1 flex flex-col justify-between pt-16 sm:pt-24 lg:pt-24 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col">
        <SpatialToolbar
          title="derma-fed.spatial // workstation-settings"
          statusBadge="CLIENT-SIDE PREFERENCES"
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <SettingsIcon className="w-3.5 h-3.5 text-[#C5A878]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                APPLICATION SETTINGS
              </span>
            </div>
          }
          rightControls={
            <button
              type="button"
              onClick={() => {
                onResetSettings();
                flashSaved('Settings restored to defaults.');
              }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[10.5px] font-mono text-[#C5A878] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Defaults</span>
            </button>
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl">
          {savedBanner && (
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-mono text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}

          {/* 1. Appearance & Interface Density */}
          <div className="p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-white/[0.06] pb-3">
              <Sliders className="w-4 h-4 text-[#C5A878]" />
              <span>Appearance &amp; Display Preferences</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">Workstation Glass Theme Mode</div>
                <div className="text-xs text-[#9BAAB5]">Switch between Bright Medical Lab Glass (Light) and Midnight Lab Glass (Dark).</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (toggleTheme) toggleTheme();
                  flashSaved(`Switched to ${theme === 'dark' ? 'Light' : 'Dark'} Lab Glass Mode.`);
                }}
                className="btn-lab-cobalt flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-[#7DD3FC]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#7DD3FC]" />
                )}
                <span>Current: {theme === 'dark' ? 'Dark Laboratory Glass' : 'Light Laboratory Glass'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.06]">
              <div>
                <div className="text-sm font-semibold text-white">Default Grad-CAM Studio View</div>
                <div className="text-xs text-[#9BAAB5]">Controls initial display layout when opening the Explainability Studio.</div>
              </div>
              <div className="flex items-center gap-2">
                {['interactive', 'triad'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateField('defaultExplainMode', mode, `Default Explainability view set to ${mode}.`)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-mono capitalize cursor-pointer border ${
                      appSettings.defaultExplainMode === mode
                        ? 'bg-[#70B9C4]/25 border-[#70B9C4]/50 text-white font-bold'
                        : 'bg-white/[0.04] border-white/[0.10] text-[#9BAAB5]'
                    }`}
                  >
                    {mode === 'interactive' ? 'Interactive Dual' : 'Optical Triad'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pt-3 border-t border-white/[0.06]">
              <div>
                <div className="text-sm font-semibold text-white">Default Heatmap Blend Opacity ({appSettings.defaultExplainOpacity}%)</div>
                <div className="text-xs text-[#9BAAB5]">Initial overlay transparency applied to Grad-CAM attributions.</div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={appSettings.defaultExplainOpacity}
                onChange={(e) => updateField('defaultExplainOpacity', Number(e.target.value))}
                className="w-full sm:w-52 slider-spatial cursor-pointer min-h-[36px]"
                aria-label="Default Grad-CAM overlay opacity"
              />
            </div>
          </div>

          {/* 2. Clinical PDF Report & Local History Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-white/[0.06] pb-3">
                <FileText className="w-4 h-4 text-[#70B9C4]" />
                <span>PDF Report Preferences</span>
              </div>

              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs sm:text-sm font-semibold text-white">Include Grad-CAM Triad in PDF</div>
                  <div className="text-[11px] text-[#9BAAB5] mt-0.5">
                    When disabled, exported PDFs omit Grad-CAM heatmap/overlay panels to produce a compact classification report.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(appSettings.pdfIncludeGradcam)}
                  onChange={(e) => updateField('pdfIncludeGradcam', e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#70B9C4] cursor-pointer"
                />
              </label>
            </div>

            <div className="p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-white/[0.06] pb-3">
                <HistoryIcon className="w-4 h-4 text-[#C5A878]" />
                <span>Local History Management</span>
              </div>

              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs sm:text-sm font-semibold text-white">Auto-Save Completed Analyses</div>
                  <div className="text-[11px] text-[#9BAAB5] mt-0.5">
                    Stores completed scans locally in browser storage ({historyCount} saved).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(appSettings.autoSaveHistory)}
                  onChange={(e) => updateField('autoSaveHistory', e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#C5A878] cursor-pointer"
                />
              </label>

              {historyCount > 0 && (
                <SpatialButton
                  size="sm"
                  variant="secondary"
                  icon={Trash2}
                  onClick={() => {
                    onClearHistory();
                    flashSaved('Local browser history cleared.');
                  }}
                >
                  Clear All {historyCount} Saved Records
                </SpatialButton>
              )}
            </div>
          </div>

          {/* 3. System & ML Engine Metadata */}
          <div className="p-5 rounded-[24px] bg-black/35 border border-white/[0.10] space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-white/[0.06] pb-2.5">
              <Server className="w-4 h-4 text-[#70B9C4]" />
              <span>Application &amp; Inference Engine Info</span>
            </div>

            {healthInfo ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                <div>
                  <div className="text-[9.5px] text-[#9BAAB5] uppercase">Backend Status</div>
                  <div className="text-emerald-400 font-bold uppercase">{healthInfo.status}</div>
                </div>
                <div>
                  <div className="text-[9.5px] text-[#9BAAB5] uppercase">Model ({healthInfo.engine_mode || 'b5_baseline'})</div>
                  <div className="text-white font-semibold truncate">{healthInfo.model}</div>
                </div>
                <div>
                  <div className="text-[9.5px] text-[#9BAAB5] uppercase">Prototypes</div>
                  <div className="text-[#C5A878] font-bold">[{healthInfo.prototypes_shape?.join(', ')}]</div>
                </div>
                <div>
                  <div className="text-[9.5px] text-[#9BAAB5] uppercase">Trainable Params</div>
                  <div className="text-[#70B9C4] font-bold">{healthInfo.trainable_params} (Frozen)</div>
                </div>
              </div>
            ) : (
              <div className="text-xs font-mono text-[#9BAAB5]">
                {healthErr ? `Backend Offline: ${healthErr}` : 'Checking backend ML health status...'}
              </div>
            )}
          </div>
        </div>
      </SpatialPanel>
    </div>
  );
}
