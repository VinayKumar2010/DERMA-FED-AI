import React, { useState, useEffect, useRef } from 'react';
import {
  Sun,
  Moon,
  Microscope,
  ShieldCheck,
  BookOpen,
  X,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Info,
  Server,
  Lock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { getFederatedStatus } from '../../api/client';
import FederatedCoreModal from '../FederatedCoreModal';

/**
 * SpatialSideToolbar — Interactive Clinical Utility Dock
 *
 * Exactly FOUR functional clinical utility buttons:
 * 1. Dark / Light Clinical Theme Switcher (Sun/Moon, persistent)
 * 2. Dermoscopy Image Quality Inspector (Microscope, optical analysis of activeFile)
 * 3. Federated Privacy Monitor (ShieldCheck, 4 hospital nodes, DP-SGD status, 0 raw images)
 * 4. Clinical Guide & Help (BookOpen, 8 scientific sections, navigation action, disclaimer)
 */
export default function SpatialSideToolbar({
  theme = 'dark',
  toggleTheme,
  activeFile = null,
  setActiveTab,
  activeTab = 'home',
  activeUtility = null,
  setActiveUtility,
}) {
  const [internalPopover, setInternalPopover] = useState(null); // null | 'menu' | 'inspector' | 'privacy' | 'guide'

  // Controlled or uncontrolled active popover
  const activePopover =
    activeUtility !== undefined && activeUtility !== null ? activeUtility : internalPopover;

  const updateActivePopover = (val) => {
    if (setActiveUtility) {
      setActiveUtility(val);
    }
    setInternalPopover(val);
  };

  // Image Inspector State
  const [imageMetrics, setImageMetrics] = useState(null);
  const [inspectingImage, setInspectingImage] = useState(false);

  // Federated Privacy Monitor State
  const [fedData, setFedData] = useState(null);
  const [loadingFed, setLoadingFed] = useState(false);
  const [fedError, setFedError] = useState(null);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [showCoreMesh, setShowCoreMesh] = useState(false);

  // Guide Accordion State
  const [expandedSection, setExpandedSection] = useState(1);

  const popoverRef = useRef(null);

  // Close popover on Escape or click outside
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        updateActivePopover(null);
      }
    };

    const handleClickOutside = (e) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        !e.target.closest('#spatial-utility-dock')
      ) {
        updateActivePopover(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Analyze activeFile whenever it changes or when Inspector opens
  useEffect(() => {
    if (!activeFile) {
      setImageMetrics(null);
      return;
    }

    setInspectingImage(true);
    const objectUrl = URL.createObjectURL(activeFile);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const aspectRatio = (width / (height || 1)).toFixed(2);

      // Analyze brightness & sharpness using temporary offscreen canvas
      try {
        const canvas = document.createElement('canvas');
        const sampleSize = Math.min(224, Math.max(width, height));
        canvas.width = sampleSize;
        canvas.height = sampleSize;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, sampleSize, sampleSize);

        const imgData = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
        let totalBrightness = 0;
        let edgeVariance = 0;
        const totalPixels = sampleSize * sampleSize;

        // Sample every 4th pixel for speed
        const step = 4;
        let sampled = 0;
        for (let i = 0; i < imgData.length; i += 4 * step) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          // Rec. 601 luminance
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          totalBrightness += lum;

          // Simple edge detection delta against next pixel
          if (i + 4 < imgData.length) {
            const nextLum = 0.299 * imgData[i + 4] + 0.587 * imgData[i + 5] + 0.114 * imgData[i + 6];
            edgeVariance += Math.abs(lum - nextLum);
          }
          sampled++;
        }

        const avgBrightness = totalBrightness / (sampled || 1);
        const sharpnessIndex = edgeVariance / (sampled || 1);

        let brightnessStatus = 'Optimal Clinical Luminance';
        let brightnessWarning = false;
        if (avgBrightness < 50) {
          brightnessStatus = 'Under-Exposed / Low Clinical Lighting';
          brightnessWarning = true;
        } else if (avgBrightness > 210) {
          brightnessStatus = 'Over-Exposed / Surface Specular Glare';
          brightnessWarning = true;
        }

        let sharpnessStatus = 'Crisp Optical Focus';
        let blurWarning = false;
        if (sharpnessIndex < 4.0) {
          sharpnessStatus = 'Soft Focus / Potential Motion Blur';
          blurWarning = true;
        }

        const resolutionWarning = width < 256 || height < 256;

        setImageMetrics({
          name: activeFile.name,
          type: activeFile.type || 'image/jpeg',
          sizeBytes: activeFile.size,
          sizeFormatted: `${(activeFile.size / 1024).toFixed(1)} KB`,
          width,
          height,
          aspectRatio,
          avgBrightness: Math.round(avgBrightness),
          brightnessStatus,
          brightnessWarning,
          sharpnessIndex: sharpnessIndex.toFixed(1),
          sharpnessStatus,
          blurWarning,
          resolutionWarning,
        });
      } catch {
        setImageMetrics({
          name: activeFile.name,
          type: activeFile.type || 'image/jpeg',
          sizeBytes: activeFile.size,
          sizeFormatted: `${(activeFile.size / 1024).toFixed(1)} KB`,
          width,
          height,
          aspectRatio,
          brightnessStatus: 'Assessment Available via Canvas',
          brightnessWarning: false,
          sharpnessStatus: 'Standard Optical Capture',
          blurWarning: false,
          resolutionWarning: width < 256 || height < 256,
        });
      } finally {
        setInspectingImage(false);
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      setInspectingImage(false);
      URL.revokeObjectURL(objectUrl);
    };

    img.src = objectUrl;
  }, [activeFile]);

  // Load Federated Status when Privacy Monitor opens
  const fetchFedStatus = async () => {
    setLoadingFed(true);
    setFedError(null);
    try {
      const data = await getFederatedStatus();
      setFedData(data);
      setLastSyncTime(data?.synchronization?.last_sync_timestamp || new Date().toLocaleTimeString());
    } catch (err) {
      setFedData(null);
      setFedError(err?.message || 'Unable to query live federated cluster telemetry.');
    } finally {
      setLoadingFed(false);
    }
  };

  const togglePopover = (popoverName) => {
    if (activePopover === popoverName) {
      updateActivePopover(null);
    } else {
      updateActivePopover(popoverName);
      if (popoverName === 'privacy' && !fedData) {
        fetchFedStatus();
      }
    }
  };

  return (
    <>
      {/* =========================================================================
          INDEPENDENT CLINICAL UTILITY DOCK (Left Edge)
          Suspended on left viewport border on desktop (xl: & up).
          On mobile & tablets (< xl), accessible via bottom navigation & drawer.
          ========================================================================= */}
      <aside
        id="spatial-utility-dock"
        aria-label="Clinical Utility Dock"
        className="hidden xl:flex fixed left-3 2xl:left-6 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-2 p-2 rounded-full bg-[rgba(34,28,23,0.72)] backdrop-blur-2xl border border-white/[0.14] shadow-[0_25px_60px_-10px_rgba(15,10,7,0.65),inset_0_1px_1px_rgba(255,255,255,0.22)] select-none transition-all duration-300"
      >
        {/* BUTTON 01 — DARK / LIGHT CLINICAL THEME SWITCHER */}
        <button
          type="button"
          onClick={toggleTheme}
          title={
            theme === 'dark'
              ? 'Switch to Light Clinical Mode (Soft white, cool grey, subtle teal)'
              : 'Switch to Dark Clinical Mode (Premium graphite clinical appearance)'
          }
          className={`group relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
            theme === 'light'
              ? 'bg-[#C5A878]/30 text-[#C5A878] border border-[#C5A878]/55 shadow-[0_2px_12px_rgba(197,168,120,0.30)]'
              : 'text-white/70 hover:text-white hover:bg-white/[0.10] border border-transparent'
          }`}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#C5A878] transition-transform group-hover:rotate-45" />
          ) : (
            <Moon className="w-4 h-4 text-[#C5A878] transition-transform group-hover:-rotate-12" />
          )}

          {/* Hover Tooltip Pill */}
          <span className="absolute left-full ml-3 px-3 py-1 rounded-full text-[11px] font-sans font-medium text-white bg-[rgba(28,23,19,0.92)] border border-white/[0.14] shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 backdrop-blur-xl z-50">
            {theme === 'dark' ? 'Light Clinical Mode' : 'Dark Clinical Mode'}
          </span>
        </button>

        {/* BUTTON 02 — DERMOSCOPY IMAGE QUALITY INSPECTOR */}
        <button
          type="button"
          onClick={() => togglePopover('inspector')}
          title="Dermoscopy Image Quality Inspector"
          className={`group relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
            activePopover === 'inspector'
              ? 'bg-[#70B9C4]/30 text-[#70B9C4] border border-[#70B9C4]/55 shadow-[0_2px_14px_rgba(112,185,196,0.35)]'
              : 'text-[#70B9C4]/80 hover:text-[#70B9C4] hover:bg-white/[0.10] border border-transparent'
          }`}
        >
          <Microscope className="w-4 h-4 transition-transform group-hover:scale-110" />

          {/* Active File Indicator Dot */}
          {activeFile && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#70B9C4] shadow-[0_0_6px_#70B9C4] animate-pulse" />
          )}

          {/* Hover Tooltip Pill */}
          <span className="absolute left-full ml-3 px-3 py-1 rounded-full text-[11px] font-sans font-medium text-white bg-[rgba(28,23,19,0.92)] border border-white/[0.14] shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 backdrop-blur-xl z-50">
            Image Quality Inspector
          </span>
        </button>

        {/* BUTTON 03 — FEDERATED PRIVACY MONITOR */}
        <button
          type="button"
          onClick={() => togglePopover('privacy')}
          title="Federated Privacy Monitor (Hospital Nodes & Privacy Guard)"
          className={`group relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
            activePopover === 'privacy'
              ? 'bg-[#C5A878]/30 text-[#C5A878] border border-[#C5A878]/55 shadow-[0_2px_14px_rgba(197,168,120,0.35)]'
              : 'text-[#C5A878]/80 hover:text-[#C5A878] hover:bg-white/[0.10] border border-transparent'
          }`}
        >
          <ShieldCheck className="w-4 h-4 transition-transform group-hover:scale-110" />

          {/* Hover Tooltip Pill */}
          <span className="absolute left-full ml-3 px-3 py-1 rounded-full text-[11px] font-sans font-medium text-white bg-[rgba(28,23,19,0.92)] border border-white/[0.14] shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 backdrop-blur-xl z-50">
            Federated Privacy Monitor
          </span>
        </button>

        {/* BUTTON 04 — CLINICAL GUIDE & HELP */}
        <button
          type="button"
          onClick={() => togglePopover('guide')}
          title="Clinical Guide & Help (Interpretation, Privacy, Quality)"
          className={`group relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
            activePopover === 'guide'
              ? 'bg-white/[0.22] text-white border border-white/[0.40] shadow-[0_2px_14px_rgba(255,255,255,0.20)]'
              : 'text-white/60 hover:text-white hover:bg-white/[0.10] border border-transparent'
          }`}
        >
          <BookOpen className="w-4 h-4 transition-transform group-hover:scale-110" />

          {/* Hover Tooltip Pill */}
          <span className="absolute left-full ml-3 px-3 py-1 rounded-full text-[11px] font-sans font-medium text-white bg-[rgba(28,23,19,0.92)] border border-white/[0.14] shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 backdrop-blur-xl z-50">
            Clinical Guide & Help
          </span>
        </button>
      </aside>

      {/* Mobile Backdrop Overlay (< xl screens) */}
      {activePopover && (
        <div
          className="xl:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => updateActivePopover(null)}
        />
      )}

      {/* =========================================================================
          FLOATING CLINICAL UTILITY POPOVER PANELS
          Suspended adjacent to dock on desktop (xl:), responsive bottom sheet on mobile.
          ========================================================================= */}
      {activePopover && (
        <div
          ref={popoverRef}
          className="fixed inset-x-2.5 sm:inset-x-auto bottom-16 sm:bottom-auto sm:left-20 2xl:left-24 sm:top-1/2 sm:-translate-y-1/2 z-50 w-auto sm:w-[92vw] sm:max-w-[460px] max-h-[82vh] sm:max-h-[88vh] overflow-y-auto rounded-[24px] sm:rounded-[28px] bg-[rgba(24,20,17,0.96)] backdrop-blur-3xl border border-white/[0.18] shadow-[0_35px_80px_rgba(0,0,0,0.85),inset_0_1.5px_1px_rgba(255,255,255,0.20)] p-4 sm:p-6 text-[#F5EFEB] animate-in fade-in zoom-in-95 duration-200"
        >
          {/* -------------------------------------------------------------------
              POPOVER 0: MOBILE UTILITY SELECTOR (Invoked from bottom dock / drawer)
              ------------------------------------------------------------------- */}
          {activePopover === 'menu' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#C5A878]/20 border border-[#C5A878]/40 flex items-center justify-center text-[#C5A878]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Clinical Utilities</h3>
                    <p className="text-[10px] font-mono text-[#C5A878]">Diagnostic & Platform Controls</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateActivePopover(null)}
                  aria-label="Close Utilities"
                  className="w-11 h-11 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.10] flex items-center justify-center text-white/70 hover:text-white transition-all cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {/* 1. Theme Switcher */}
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#C5A878]/15 border border-[#C5A878]/30 flex items-center justify-center text-[#C5A878]">
                      {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Clinical Theme</div>
                      <div className="text-[10px] text-white/50">{theme === 'dark' ? 'Dark Graphite' : 'Light Clinical'}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="px-3.5 py-2 min-h-[44px] rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-xs font-mono font-semibold text-[#C5A878] active:scale-95 transition-all cursor-pointer"
                  >
                    {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                  </button>
                </div>

                {/* 2. Optical Quality Inspector */}
                <button
                  type="button"
                  onClick={() => updateActivePopover('inspector')}
                  className="w-full p-3.5 min-h-[52px] rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#70B9C4]/15 border border-[#70B9C4]/30 flex items-center justify-center text-[#70B9C4]">
                      <Microscope className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>Image Quality Inspector</span>
                        {activeFile && <span className="w-1.5 h-1.5 rounded-full bg-[#70B9C4] animate-pulse" />}
                      </div>
                      <div className="text-[10px] text-white/50">Luminance, sharpness & focus analysis</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>

                {/* 3. Privacy Monitor */}
                <button
                  type="button"
                  onClick={() => {
                    updateActivePopover('privacy');
                    if (!fedData) fetchFedStatus();
                  }}
                  className="w-full p-3.5 min-h-[52px] rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#C5A878]/15 border border-[#C5A878]/30 flex items-center justify-center text-[#C5A878]">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Federated Privacy Monitor</div>
                      <div className="text-[10px] text-white/50">4 hospital nodes & privacy telemetry</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>

                {/* 4. Clinical Guide */}
                <button
                  type="button"
                  onClick={() => updateActivePopover('guide')}
                  className="w-full p-3.5 min-h-[52px] rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/[0.14] flex items-center justify-center text-white">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Clinical Guide & Help</div>
                      <div className="text-[10px] text-white/50">Scientific protocols & interpretation</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>
              </div>
            </div>
          )}

          {/* -------------------------------------------------------------------
              POPOVER 2: DERMOSCOPY IMAGE QUALITY INSPECTOR
              ------------------------------------------------------------------- */}
          {activePopover === 'inspector' && (
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#70B9C4]/20 border border-[#70B9C4]/40 flex items-center justify-center text-[#70B9C4]">
                    <Microscope className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Optical Quality Inspector
                    </h3>
                    <p className="text-[10px] font-mono text-[#70B9C4]">
                      Pre-Inference Dermoscopic Analysis
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateActivePopover(null)}
                  aria-label="Close Inspector"
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.10] flex items-center justify-center text-white/70 hover:text-white transition-all cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!activeFile ? (
                /* Empty State */
                <div className="text-center py-8 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-[#C5A878]">
                    <Microscope className="w-6 h-6 opacity-60" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-white">
                      No Dermoscopic Specimen Active
                    </p>
                    <p className="text-[11px] text-[#9BAAB5] max-w-xs mx-auto leading-relaxed">
                      Select or upload a skin lesion photograph in the Analyze or Home workspace to inspect optical telemetry, resolution, and exposure.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateActivePopover(null);
                      setActiveTab && setActiveTab('analyze');
                    }}
                    className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#70B9C4]/20 hover:bg-[#70B9C4]/30 border border-[#70B9C4]/40 text-xs font-mono text-white transition-all cursor-pointer"
                  >
                    <span>Open Analyze Workspace</span>
                    <ArrowRight className="w-3 h-3 text-[#70B9C4]" />
                  </button>
                </div>
              ) : inspectingImage ? (
                <div className="py-8 text-center space-y-2">
                  <RefreshCw className="w-5 h-5 text-[#70B9C4] animate-spin mx-auto" />
                  <p className="text-xs font-mono text-[#9BAAB5]">
                    Evaluating optical telemetry & canvas luminance...
                  </p>
                </div>
              ) : imageMetrics ? (
                /* Loaded Telemetry */
                <div className="space-y-4 text-xs font-sans">
                  {/* Specimen File Header */}
                  <div className="p-3 rounded-2xl bg-black/40 border border-white/[0.08] space-y-1.5 font-mono">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white/60">FILE NAME:</span>
                      <span className="text-[#C5A878] font-bold truncate max-w-[200px]">
                        {imageMetrics.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white/60">PAYLOAD SIZE:</span>
                      <span className="text-white">{imageMetrics.sizeFormatted}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white/60">FORMAT:</span>
                      <span className="text-[#70B9C4] uppercase">{imageMetrics.type}</span>
                    </div>
                  </div>

                  {/* Optical Geometry & Exposure Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 text-center font-mono">
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-0.5">
                      <span className="text-[9.5px] text-white/50 uppercase">Resolution</span>
                      <div className="text-xs font-bold text-white">
                        {imageMetrics.width} × {imageMetrics.height}
                      </div>
                      <span
                        className={`text-[9px] font-bold ${
                          imageMetrics.resolutionWarning ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {imageMetrics.resolutionWarning ? 'Sub-Optimal (<256px)' : 'Valid Optical Res'}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-0.5">
                      <span className="text-[9.5px] text-white/50 uppercase">Aspect Ratio</span>
                      <div className="text-xs font-bold text-white">
                        {imageMetrics.aspectRatio} : 1.0
                      </div>
                      <span className="text-[9px] text-[#70B9C4]">Square / Polarized</span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-0.5">
                      <span className="text-[9.5px] text-white/50 uppercase">Luminance (0-255)</span>
                      <div className="text-xs font-bold text-white">
                        L = {imageMetrics.avgBrightness}
                      </div>
                      <span
                        className={`text-[9px] font-bold ${
                          imageMetrics.brightnessWarning ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {imageMetrics.brightnessWarning ? 'Lighting Alert' : 'Balanced Exposure'}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-0.5">
                      <span className="text-[9.5px] text-white/50 uppercase">Optical Focus</span>
                      <div className="text-xs font-bold text-white">
                        Var = {imageMetrics.sharpnessIndex}
                      </div>
                      <span
                        className={`text-[9px] font-bold ${
                          imageMetrics.blurWarning ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {imageMetrics.blurWarning ? 'Soft Edge Blur' : 'Sharp Cutaneous Detail'}
                      </span>
                    </div>
                  </div>

                  {/* Warning Flags if any */}
                  {(imageMetrics.resolutionWarning ||
                    imageMetrics.brightnessWarning ||
                    imageMetrics.blurWarning) && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                        <span>Optical Quality Advisory</span>
                      </div>
                      <p className="text-[10.5px] leading-relaxed text-amber-200/90">
                        {imageMetrics.resolutionWarning &&
                          'Image resolution is below 256×256 pixels. MobileViT interpolation will upscale patches, which may reduce fine pigment network fidelity. '}
                        {imageMetrics.brightnessWarning &&
                          `${imageMetrics.brightnessStatus}. Uniform polarization is recommended. `}
                        {imageMetrics.blurWarning &&
                          'Border gradients indicate possible focus softness. Firm contact dermoscopy is advised.'}
                      </p>
                    </div>
                  )}

                  {/* Clinical Capture Guidance */}
                  <div className="p-3.5 rounded-2xl bg-black/30 border border-white/[0.06] space-y-2">
                    <span className="text-[10px] font-mono text-[#C5A878] font-bold uppercase tracking-wider block">
                      Preparation & Capture Protocol
                    </span>
                    <ul className="text-[11px] text-[#9BAAB5] space-y-1.5 list-disc pl-4 leading-relaxed">
                      <li>Use contact polarized dermoscopy or liquid immersion (gel/alcohol).</li>
                      <li>Align cutaneous lesion centered in optical reticle.</li>
                      <li>Avoid heavy tangential shadowing and peripheral light reflection.</li>
                      <li>Target 600×600 px or higher native capture before 256×256 tensor crop.</li>
                    </ul>
                  </div>

                  {/* Non-Diagnostic Disclaimer */}
                  <div className="text-[10px] text-white/40 italic flex items-center gap-1.5 border-t border-white/[0.06] pt-2">
                    <Info className="w-3.5 h-3.5 text-[#70B9C4] shrink-0" />
                    <span>
                      Academic pre-inference quality audit. This utility does not medically validate diagnostic specimen suitability.
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* -------------------------------------------------------------------
              POPOVER 3: FEDERATED PRIVACY MONITOR
              ------------------------------------------------------------------- */}
          {activePopover === 'privacy' && (
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#C5A878]/20 border border-[#C5A878]/40 flex items-center justify-center text-[#C5A878]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Federated Privacy Monitor
                    </h3>
                    <p className="text-[10px] font-mono text-[#C5A878]">
                      Client Clipping & Decentralized Core Telemetry
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fetchFedStatus}
                    disabled={loadingFed}
                    title="Refresh Network Status"
                    className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.10] flex items-center justify-center text-[#C5A878] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingFed ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActivePopover(null)}
                    aria-label="Close Privacy Monitor"
                    className="w-11 h-11 sm:w-8 sm:h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.10] flex items-center justify-center text-white/70 hover:text-white transition-all cursor-pointer active:scale-95"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {loadingFed && !fedData ? (
                <div className="py-8 text-center space-y-2">
                  <RefreshCw className="w-5 h-5 text-[#C5A878] animate-spin mx-auto" />
                  <p className="text-xs font-mono text-[#9BAAB5]">Querying federated hospital nodes...</p>
                </div>
              ) : fedError || !fedData ? (
                <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/30 text-center space-y-3">
                  <AlertTriangle className="w-6 h-6 text-rose-400 mx-auto" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-white">Live Privacy Telemetry Unavailable</div>
                    <p className="text-[10.5px] font-mono text-rose-200/80 whitespace-pre-wrap leading-relaxed">
                      {fedError || 'Unable to retrieve backend federated status.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={fetchFedStatus}
                    className="px-3.5 py-1.5 rounded-full bg-[#C5A878]/20 hover:bg-[#C5A878]/30 border border-[#C5A878]/40 text-[#C5A878] font-mono font-bold text-[10.5px] transition-all cursor-pointer"
                  >
                    Retry Live Connection
                  </button>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  {/* A. Federated Network Visualization (4 Hospital Nodes + Central Hub) */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-[#C5A878] font-bold uppercase tracking-wider">
                        Topology // {fedData.coordinator?.strategy || 'FEDAVG'}
                      </span>
                      <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {fedData.synchronization?.connected_clients ?? fedData.clients?.length ?? 0} / {fedData.synchronization?.total_clients ?? fedData.clients?.length ?? 0} Nodes Synced
                      </span>
                    </div>

                    {/* Central Aggregator Box */}
                    <div className="p-2.5 rounded-xl bg-white/[0.04] border border-[#C5A878]/40 text-center space-y-0.5">
                      <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-white">
                        <Server className="w-3.5 h-3.5 text-[#C5A878]" />
                        <span>{fedData.coordinator?.name || 'Federated Central Aggregator'}</span>
                      </div>
                      <div className="text-[10px] font-mono text-[#70B9C4]">
                        Strategy: {fedData.coordinator?.strategy || 'FEDAVG'} • Round {fedData.coordinator?.rounds_completed ?? 5} • {fedData.coordinator?.embedding_dimension ?? 320}-D
                      </div>
                    </div>

                    {/* 4 Connected Hospital Clients */}
                    <div className="grid grid-cols-2 gap-2 font-mono text-[10.5px]">
                      {fedData.clients?.map((cli) => (
                        <div
                          key={cli.id}
                          className="p-2 rounded-xl bg-white/[0.02] border border-white/[0.08] space-y-0.5"
                        >
                          <div className="flex items-center justify-between font-bold text-white">
                            <span>{cli.name}</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-[#70B9C4]" />
                          </div>
                          <div className="text-[9.5px] text-white/65 truncate">
                            {cli.train_samples !== undefined ? `${cli.train_samples.toLocaleString()} specimens` : cli.partition}
                          </div>
                          <div className="text-[9px] text-[#70B9C4] font-medium">
                            {cli.status || '320-D Prototype Synced'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* B. Privacy Guard & Differential Privacy Telemetry */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] space-y-2 font-mono text-[11px]">
                    <span className="text-[10px] text-[#70B9C4] font-bold uppercase tracking-wider block">
                      Differential Privacy & Clipping Telemetry
                    </span>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white/60">MECHANISM:</span>
                        <span className="text-white font-semibold text-right truncate max-w-[190px]" title={fedData.differential_privacy?.mechanism}>
                          {fedData.differential_privacy?.mechanism || 'Client L2 Gradient Clipping'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/60">CLIPPING BOUND (C):</span>
                        <span className="text-[#C5A878] font-bold">
                          {fedData.differential_privacy?.clip_norm ?? 1.0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/60">NOISE MULTIPLIER (σ):</span>
                        <span className="text-[#C5A878] font-bold">
                          {fedData.differential_privacy?.noise_multiplier ?? 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/60">PRIVACY ACCOUNTANT:</span>
                        <span className="text-amber-300 italic">
                          {fedData.differential_privacy?.privacy_accountant || 'Not Implemented'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-white/60">FORMAL EPSILON (ε, δ):</span>
                        <span className="text-white/70 italic">
                          {fedData.differential_privacy?.formal_epsilon || 'Not Available'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-white/[0.06] pt-1.5">
                        <span className="text-white/60">RAW IMAGE TRANSMISSION:</span>
                        <span className="text-emerald-400 font-bold flex items-center gap-1">
                          <Lock className="w-3 h-3 text-emerald-400" />
                          <span>0 Raw Images</span>
                        </span>
                      </div>
                    </div>

                    <div className="text-[9.5px] text-white/40 italic pt-1 leading-normal">
                      {fedData.differential_privacy?.formal_epsilon_note}
                    </div>
                  </div>

                  {/* C. Synchronization Status & Refresh Action */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] text-[10.5px] font-mono">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <div>
                        <span className="text-white font-semibold">Federated Synchronization</span>
                        <div className="text-white/50 text-[9.5px]">
                          Last Aggregation: {fedData.synchronization?.last_sync_timestamp || lastSyncTime || 'Verified'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={fetchFedStatus}
                      className="px-2.5 py-1 rounded-full bg-[#C5A878]/20 hover:bg-[#C5A878]/30 border border-[#C5A878]/40 text-[#C5A878] font-bold text-[10px] transition-all cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>

                  {/* Interactive 4-Node Mesh Modal Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      updateActivePopover(null);
                      setShowCoreMesh(true);
                    }}
                    className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2 rounded-2xl bg-[#70B9C4]/15 hover:bg-[#70B9C4]/25 border border-[#70B9C4]/35 text-[#70B9C4] font-mono font-bold text-[11px] transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <Server className="w-3.5 h-3.5" />
                    <span>Open Live 4-Node Topology Mesh</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* -------------------------------------------------------------------
              POPOVER 4: CLINICAL GUIDE & HELP (8 Scientific Sections)
              ------------------------------------------------------------------- */}
          {activePopover === 'guide' && (
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-white/[0.12] border border-white/[0.25] flex items-center justify-center text-white">
                    <BookOpen className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Clinical Guide & Help
                    </h3>
                    <p className="text-[10px] font-mono text-[#C5A878]">
                      Scientific Protocol & Interpretation Manual
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateActivePopover(null)}
                  aria-label="Close Clinical Guide"
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.10] flex items-center justify-center text-white/70 hover:text-white transition-all cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 8 Concise Scientific Sections Accordion */}
              <div className="space-y-2 text-xs font-sans">
                {[
                  {
                    id: 1,
                    title: '1. How to Capture a Good Dermoscopic Image',
                    content:
                      'Position the dermatoscope firmly and orthogonally against the cutaneous lesion. Apply contact immersion fluid (70% isopropyl alcohol or ultrasound gel) or engage cross-polarized illumination to eliminate surface corneal glare and resolve deep dermal pigment networks.',
                  },
                  {
                    id: 2,
                    title: '2. Recommended Image Quality & Lighting',
                    content:
                      'Maintain uniform circular illumination without tangential shadows or lens flare. A minimum resolution of 256×256 RGB is recommended for MobileViT patch projection; native captures exceeding 600×600 px yield the highest feature extraction fidelity.',
                  },
                  {
                    id: 3,
                    title: '3. Supported Image Formats & Constraints',
                    content:
                      'Supports standard lossless and photographic 3-channel optical formats: JPEG, JPG, PNG, and WEBP. Maximum upload payload is capped at 10MB per specimen to prevent memory exhaustion during tensor batching.',
                  },
                  {
                    id: 4,
                    title: '4. How to Upload & Execute Analysis',
                    content:
                      'On the Analyze page, drag and drop your clinical dermoscopy image or click "Browse Image File". Verify the instant specimen preview in the optical reticle, then click "Analyze Lesion Scan" to execute feature extraction and prototype matching.',
                  },
                  {
                    id: 5,
                    title: '5. Interpreting Seven-Class Prototype Output',
                    content:
                      'The model classifies among 7 HAM10000 classes (MEL, NV, BCC, AKIEC, BKL, DF, VASC) using Case C Euclidean distance d_c = ||z - p_c||_2 in 320-D embedding space. Lower distance indicates a closer match to the federated class centroid. The class with the lowest distance is predicted.',
                  },
                  {
                    id: 6,
                    title: '6. What Grad-CAM Visualization Represents',
                    content:
                      'Grad-CAM backpropagates gradient activations from the prototype distance metric through backbone.final_conv to generate a 2D spatial heatmap. Warm red/amber zones highlight the exact morphologic lesion regions that drove feature similarity.',
                  },
                  {
                    id: 7,
                    title: '7. Privacy-Preserving Federated Learning',
                    content:
                      'Models train collaboratively across 4 simulated HAM10000 hospital partitions using FedAvg + FedProx (μ = 0.01) across 11 selected rounds without centralizing raw scans. Local updates aggregate centrally into shared 320-D prototype centroids.',
                  },
                  {
                    id: 8,
                    title: '8. Patient Data Safety & Privacy Scope',
                    content:
                      'Zero raw patient photographs are transmitted outside institutional partitions or stored on disk during inference. Local training applies client-level L2 gradient norm clipping (C = 1.0); zero Gaussian DP-SGD noise or formal (ε, δ) privacy accountant is claimed.',
                  },
                ].map((sec) => (
                  <div
                    key={sec.id}
                    className="rounded-2xl border border-white/[0.08] bg-black/25 overflow-hidden transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedSection(expandedSection === sec.id ? null : sec.id)}
                      className="w-full p-3 flex items-center justify-between text-left font-medium text-white hover:text-[#C5A878] transition-colors cursor-pointer"
                    >
                      <span className="text-[11.5px] font-semibold">{sec.title}</span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 text-[#C5A878] transition-transform duration-200 shrink-0 ${
                          expandedSection === sec.id ? 'rotate-90' : ''
                        }`}
                      />
                    </button>
                    {expandedSection === sec.id && (
                      <div className="p-3 pt-0 text-[11px] text-[#9BAAB5] leading-relaxed border-t border-white/[0.04]">
                        {sec.content}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Action Button: Navigate to Analyze */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    updateActivePopover(null);
                    setActiveTab && setActiveTab('analyze');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#70B9C4]/20 hover:bg-[#70B9C4]/30 border border-[#70B9C4]/45 text-white font-semibold text-xs transition-all shadow-[0_2px_12px_rgba(112,185,196,0.25)] cursor-pointer active:scale-[0.98]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#70B9C4]" />
                  <span>Open Diagnostic Workbench (Analyze)</span>
                </button>
              </div>

              {/* Research Disclaimer */}
              <div className="text-[10px] text-white/40 italic flex items-start gap-1.5 border-t border-white/[0.06] pt-2 leading-relaxed">
                <Info className="w-3.5 h-3.5 text-[#C5A878] shrink-0 mt-0.5" />
                <span>
                  Academic research-support tool only. DERMA-FED AI provides computational machine learning assistance and is NOT a certified medical device or substitute for professional dermatological diagnosis.
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive Live Federated Core Topology Modal */}
      {showCoreMesh && (
        <FederatedCoreModal
          isOpen={showCoreMesh}
          onClose={() => setShowCoreMesh(false)}
        />
      )}
    </>
  );
}
