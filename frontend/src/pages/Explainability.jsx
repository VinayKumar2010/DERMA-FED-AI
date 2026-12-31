import React, { useState, useEffect } from 'react';
import {
  Eye,
  Sparkles,
  CheckCircle2,
  FileText,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  Layers,
  Activity,
  Sliders,
  Flame,
  Crosshair,
} from 'lucide-react';
import { explainImage } from '../api/client';
import DomainValidationBanner from '../components/DomainValidationBanner';
import { getUserErrorMessage } from '../utils/userMessages';
import {
  SpatialPanel,
  SpatialButton,
  SpatialToolbar,
  SpatialSegmentedControl,
} from '../components/spatial';

export default function Explainability({
  setActiveTab,
  activeFile,
  analysisData,
  setAnalysisData,
  domainRejection,
  setDomainRejection,
  appSettings,
}) {
  const [loading, setLoading] = useState(false);
  const [explainData, setExplainData] = useState(null);
  const [error, setError] = useState(null);
  const [overlayOpacity, setOverlayOpacity] = useState(appSettings?.defaultExplainOpacity ?? 70);
  const [activeViewMode, setActiveViewMode] = useState(appSettings?.defaultExplainMode ?? 'interactive'); // 'interactive' | 'triad'

  useEffect(() => {
    if (typeof appSettings?.defaultExplainOpacity === 'number') {
      setOverlayOpacity(appSettings.defaultExplainOpacity);
    }
    if (appSettings?.defaultExplainMode) {
      setActiveViewMode(appSettings.defaultExplainMode);
    }
  }, [appSettings?.defaultExplainOpacity, appSettings?.defaultExplainMode]);

  useEffect(() => {
    async function loadExplainability() {
      if (domainRejection) {
        setExplainData(null);
        setLoading(false);
        return;
      }
      if (!activeFile && !analysisData) return;

      setLoading(true);
      setError(null);
      setExplainData(null);

      try {
        if (activeFile) {
          const data = await explainImage(activeFile, analysisData?.pred_class_idx);
          setExplainData(data);
        }
      } catch (err) {
        if (err?.isDomainRejection && setDomainRejection) {
          if (setAnalysisData) setAnalysisData(null);
          setDomainRejection({
            status: err.status || 422,
            message: err.detailText || err.message,
            domainValidation: err.domainValidation,
          });
          setError(null);
        } else {
          setError(getUserErrorMessage(err, { action: 'explain' }));
        }
      } finally {
        setLoading(false);
      }
    }

    loadExplainability();
  }, [activeFile, analysisData, domainRejection]);

  // Canonical HAM10000 index ordering matching backend utils/constants.py (0=MEL .. 6=VASC)
  const CANONICAL_CLASS_NAMES = ['MEL', 'NV', 'BCC', 'AKIEC', 'BKL', 'DF', 'VASC'];
  const classFullNames = {
    MEL: 'Melanoma',
    NV: 'Melanocytic Nevus',
    BCC: 'Basal Cell Carcinoma',
    AKIEC: 'Actinic Keratosis / Intraepithelial Carcinoma',
    BKL: 'Benign Keratosis-like Lesions',
    DF: 'Dermatofibroma',
    VASC: 'Vascular Lesions',
  };

  const getRiskBadge = (code) => {
    switch (code) {
      case 'MEL':
        return { label: 'CRITICAL • MALIGNANT', color: 'text-rose-400 bg-rose-500/15 border-rose-500/30' };
      case 'BCC':
        return { label: 'ELEVATED • MALIGNANT', color: 'text-amber-400 bg-amber-500/15 border-amber-500/30' };
      case 'AKIEC':
        return { label: 'MODERATE • PRE-MALIGNANT', color: 'text-yellow-400 bg-yellow-500/15 border-yellow-500/30' };
      case 'NV':
      case 'BKL':
      case 'DF':
      case 'VASC':
      default:
        return { label: 'STABLE • BENIGN', color: 'text-[#70B9C4] bg-[#70B9C4]/15 border-[#70B9C4]/30' };
    }
  };

  // Canonical rankings anchored to single backend source of truth (ascending distance #1..#7)
  const canonicalRankings = (() => {
    const backendRankings = explainData?.rankings || analysisData?.rankings;
    if (Array.isArray(backendRankings) && backendRankings.length === 7) {
      return [...backendRankings].sort((a, b) => a.rank - b.rank);
    }
    const rawDists = explainData?.distances || analysisData?.distances;
    if (!Array.isArray(rawDists) || rawDists.length < 7) return [];
    return rawDists
      .map((dist, idx) => {
        const code = CANONICAL_CLASS_NAMES[idx] || `CLS_${idx}`;
        return {
          class_idx: idx,
          code,
          full_name: classFullNames[code] || code,
          distance: Number(dist),
        };
      })
      .sort((a, b) => a.distance - b.distance)
      .map((item, pos) => ({ ...item, rank: pos + 1 }));
  })();

  const sortedDistances = canonicalRankings.map((r) => r.distance);
  const rawSeparationMargin =
    explainData?.separation_margin ??
    analysisData?.separation_margin ??
    (sortedDistances.length >= 2 ? sortedDistances[1] - sortedDistances[0] : 0);
  const separationMargin =
    rawSeparationMargin < 0.001 && rawSeparationMargin > 0
      ? rawSeparationMargin.toExponential(3)
      : Number(rawSeparationMargin).toFixed(6);

  const relativeProximity =
    explainData?.relative_proximity ??
    analysisData?.relative_proximity ??
    explainData?.relative_similarity ??
    analysisData?.relative_similarity;

  const targetLayer = explainData?.target_layer || analysisData?.target_layer || 'backbone.final_conv (MobileViT-XS)';

  const viewModeOptions = [
    { id: 'interactive', label: 'Interactive Dual', icon: Crosshair },
    { id: 'triad', label: 'Optical Triad', icon: Layers },
  ];

  return (
    <div className="flex-1 flex flex-col justify-between pt-16 sm:pt-24 lg:pt-28 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] min-w-0 mx-auto space-y-6 sm:space-y-8">
      {/* 1. MASTER FLOATING SPATIAL STUDIO WINDOW */}
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col my-auto">
        
        {/* Integrated Browser-Style Toolbar */}
        <SpatialToolbar
          title="derma-fed.spatial // explainability-studio"
          statusBadge="GRAD-CAM • BACKBONE.FINAL_CONV"
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <Crosshair className="w-3.5 h-3.5 text-[#C5A878]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                EXPLAINABILITY STUDIO
              </span>
            </div>
          }
          rightControls={
            <SpatialSegmentedControl
              value={activeViewMode}
              onChange={setActiveViewMode}
              size="sm"
              options={viewModeOptions}
            />
          }
        />

        {/* 2. Studio Body: Rejected / Empty / Loading / Error / Data Loaded */}
        {domainRejection ? (
          <div data-testid="studio-domain-rejected" className="p-8 sm:p-16 max-w-2xl mx-auto space-y-5 text-center">
            <DomainValidationBanner
              domainValidation={
                domainRejection.domainValidation || {
                  gate_enabled: true,
                  gate_active: true,
                  mode: 'strict',
                  status: 'non_dermoscopic_rejected',
                  zone: 1,
                  banner_title: 'Input Rejected: Non-Dermoscopic Image Detected',
                  user_message: domainRejection.message,
                }
              }
            />
            <div className="p-6 rounded-[24px] border border-rose-500/35 bg-rose-950/20 space-y-3">
              <div className="flex items-center justify-center gap-2 text-rose-300 font-semibold text-[15px]">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
                <span>
                  {domainRejection.domainValidation?.zone === 2
                    ? 'Visual Explanations Unavailable — Image Suitability Unverified'
                    : 'Visual Explanations Unavailable — Not a Contact Dermoscopy Image'}
                </span>
              </div>
              <p className="text-[13px] text-rose-100/80 leading-relaxed">
                Visual explanations cannot be generated because this image could not be verified as a contact dermoscopic skin lesion scan. Upload a clear, close-up contact dermoscopy image on the Diagnostic Workbench to continue.
              </p>
              <div className="pt-2">
                <SpatialButton
                  variant="secondary"
                  size="sm"
                  icon={ArrowLeft}
                  onClick={() => {
                    setActiveTab('analyze');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Return to Diagnostic Workbench
                </SpatialButton>
              </div>
            </div>
          </div>
        ) : !activeFile && !explainData ? (
          <div className="p-12 sm:p-20 text-center space-y-7 max-w-xl mx-auto my-auto">
            <div className="w-20 h-20 rounded-full bg-white/[0.04] border border-white/[0.12] mx-auto flex items-center justify-center text-[#C5A878] shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
              <Eye className="w-9 h-9 text-[#C5A878]" />
            </div>

            <div className="space-y-2.5">
              <span className="text-[11px] font-mono font-medium tracking-widest uppercase text-[#C5A878]/80">
                AWAITING SPECIMEN
              </span>
              <h3 className="text-2xl font-semibold text-white tracking-tight font-display">
                No Dermoscopic Lesion Loaded
              </h3>
              <p className="text-[13.5px] text-white/60 leading-relaxed max-w-md mx-auto">
                Please upload or select a skin lesion image on the Diagnostic Workbench to compute prototype-driven Grad-CAM visual attention heatmaps.
              </p>
            </div>

            <div className="pt-2">
              <SpatialButton
                variant="teal"
                size="lg"
                icon={ArrowRight}
                iconPosition="right"
                onClick={() => {
                  setActiveTab('analyze');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                Go to Diagnostic Workbench
              </SpatialButton>
            </div>
          </div>
        ) : loading ? (
          <div className="p-16 sm:p-24 text-center space-y-6 max-w-lg mx-auto">
            <div className="relative w-20 h-20 mx-auto">
              <div className="absolute inset-0 rounded-full border-2 border-white/[0.10] border-t-[#70B9C4] animate-spin" />
              <div
                className="absolute inset-2 rounded-full border-2 border-white/[0.08] border-b-[#C5A878] animate-spin"
                style={{ animationDirection: 'reverse', animationDuration: '1.2s' }}
              />
              <div className="absolute inset-5 rounded-full bg-[#70B9C4]/15 flex items-center justify-center animate-pulse">
                <Sparkles className="w-5 h-5 text-[#C5A878]" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-[12px] font-mono font-semibold text-[#C5A878] tracking-widest uppercase">
                Evaluating Grad-CAM Backward Gradients...
              </div>
              <p className="text-[13px] text-white/55 leading-relaxed">
                Backpropagating gradients at <code className="text-[#C5A878] font-mono">backbone.final_conv</code> for centroid distance score <code className="text-[#C5A878] font-mono">S_c = -||z - p_c||</code>.
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="p-10 max-w-xl mx-auto space-y-5 text-center">
            <div className="p-7 rounded-[24px] border border-rose-500/30 bg-rose-950/20 space-y-3.5 backdrop-blur-md">
              <div className="flex items-center justify-center gap-2 text-rose-400 font-semibold text-[14px]">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
                <span>Explainability Computation Error</span>
              </div>
              <p className="text-[13px] text-rose-200/80 leading-relaxed">{error}</p>
              <div className="pt-2">
                <SpatialButton
                  variant="secondary"
                  size="sm"
                  icon={ArrowLeft}
                  onClick={() => {
                    setActiveTab('analyze');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Return to Diagnostic Workbench
                </SpatialButton>
              </div>
            </div>
          </div>
        ) : explainData ? (
          /* DATA LOADED: THE COMPLETE SCIENTIFIC IMAGING STUDIO WORKSPACE */
          <div className="p-3.5 sm:p-8 lg:p-10 space-y-6 sm:space-y-8 min-w-0 w-full box-border">
            <DomainValidationBanner domainValidation={explainData.domain_validation || analysisData?.domain_validation} />
            
            {/* Studio Target Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-5 pb-6 border-b border-white/[0.08] min-w-0">
              <div className="space-y-1.5 min-w-0 max-w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] font-mono text-[#C5A878] uppercase tracking-wider font-semibold">
                    TARGET EXPLAINABILITY CLASS
                  </span>
                  <span className={`text-[9.5px] font-mono font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${getRiskBadge(explainData.pred_code).color}`}>
                    {getRiskBadge(explainData.pred_code).label}
                  </span>
                </div>

                <div className="flex items-baseline gap-2.5 sm:gap-3 flex-wrap min-w-0">
                  <span className="text-xl sm:text-3xl font-bold text-white font-display tracking-tight break-words min-w-0">
                    {explainData.pred_full}
                  </span>
                  <span className="text-[14px] sm:text-[15px] font-mono font-bold text-[#C5A878] px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-[#C5A878]/30 shrink-0">
                    ({explainData.pred_code})
                  </span>
                </div>
              </div>

              {/* Quantitative Metric Chips */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-xs min-w-0 max-w-full">
                <div className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl sm:rounded-full bg-white/[0.04] border border-white/[0.08] space-y-0.5 shadow-sm max-w-full">
                  <div className="text-[9.5px] text-[#C5A878] uppercase font-medium">Nearest Distance</div>
                  <div className="text-[13px] sm:text-[14px] font-bold text-white">d = {explainData.pred_dist.toFixed(6)}</div>
                </div>

                {relativeProximity !== undefined && (
                  <div className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl sm:rounded-full bg-white/[0.04] border border-white/[0.08] space-y-0.5 shadow-sm max-w-full">
                    <div className="text-[9.5px] text-[#70B9C4] uppercase font-medium">Relative Proximity</div>
                    <div className="text-[13px] sm:text-[14px] font-bold text-[#70B9C4]">{Number(relativeProximity).toFixed(1)}%</div>
                  </div>
                )}

                <div className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl sm:rounded-full bg-white/[0.04] border border-white/[0.08] space-y-0.5 shadow-sm max-w-full">
                  <div className="text-[9.5px] text-[#C5A878] uppercase font-medium">Separation Margin Δd</div>
                  <div className="text-[13px] sm:text-[14px] font-bold text-[#C5A878]">+{separationMargin}</div>
                </div>

                <div className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl sm:rounded-full bg-white/[0.04] border border-white/[0.08] space-y-0.5 shadow-sm min-w-0 max-w-full">
                  <div className="text-[9.5px] text-white/50 uppercase font-medium">Layer Target</div>
                  <div className="text-[11.5px] sm:text-[13px] font-bold text-white break-words">{targetLayer}</div>
                </div>
              </div>
            </div>

            {/* OPACITY SLIDER CONTROLS BAR */}
            <div className="p-3.5 sm:p-5 rounded-[20px] sm:rounded-[22px] bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/[0.10] flex items-center justify-center text-[#C5A878] shrink-0">
                  <Sliders className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-mono font-semibold text-white/80 uppercase tracking-wider">
                    Heatmap Blend Opacity
                  </div>
                  <div className="text-[10px] text-white/45">MobileViT attention transparency</div>
                </div>
                <span className="ml-1 text-[12px] font-mono font-bold text-[#C5A878] px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-[#C5A878]/30 min-w-[50px] text-center shrink-0">
                  {overlayOpacity}%
                </span>
              </div>

              {/* Slider Input with Custom Spatial Slider (Min 44px touch height) */}
              <div className="w-full lg:flex-1 min-w-0 lg:max-w-md lg:mx-2 min-h-[44px] flex items-center">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={overlayOpacity}
                  onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                  className="w-full slider-spatial cursor-pointer py-2"
                />
              </div>

              {/* Quick Opacity Presets using SpatialSegmentedControl */}
              <div className="self-start lg:self-auto max-w-full">
                <SpatialSegmentedControl
                  value={overlayOpacity}
                  onChange={setOverlayOpacity}
                  size="sm"
                  options={[
                    { id: 0, label: '0%' },
                    { id: 50, label: '50%' },
                    { id: 75, label: '75%' },
                    { id: 100, label: '100%' },
                  ]}
                />
              </div>
            </div>

            {/* VIEW 1: INTERACTIVE DUAL VIEW */}
            {activeViewMode === 'interactive' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-center">
                
                {/* Left: Original Dermoscopic Scan */}
                <div className="space-y-3 sm:space-y-3.5 text-center">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-[11.5px] font-mono px-1 sm:px-2">
                    <span className="text-white/60 uppercase tracking-wider font-semibold">
                      Original Dermoscopic Scan
                    </span>
                    <span className="text-[#C5A878] bg-white/[0.04] px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                      Native Aspect • Unpadded
                    </span>
                  </div>

                  <div className="relative aspect-square max-h-[440px] mx-auto rounded-[24px] overflow-hidden border border-white/[0.10] bg-[#071521] p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] flex items-center justify-center">
                    <img
                      src={explainData.orig_image_b64}
                      alt="Original Dermoscopic Scan"
                      className="w-full h-full object-contain rounded-[18px]"
                    />
                    <div className="absolute top-4 left-4 w-4 h-4 border-t-2 border-l-2 border-[#C5A878]/50 rounded-tl-sm pointer-events-none" />
                    <div className="absolute top-4 right-4 w-4 h-4 border-t-2 border-r-2 border-[#C5A878]/50 rounded-tr-sm pointer-events-none" />
                    <div className="absolute bottom-4 left-4 w-4 h-4 border-b-2 border-l-2 border-[#C5A878]/50 rounded-bl-sm pointer-events-none" />
                    <div className="absolute bottom-4 right-4 w-4 h-4 border-b-2 border-r-2 border-[#C5A878]/50 rounded-br-sm pointer-events-none" />
                  </div>

                  <p className="text-[11.5px] text-white/50">
                    Un-mirrored dermoscopy photograph preserved at native geometry
                  </p>
                </div>

                {/* Right: Interactive Blended Grad-CAM Overlay */}
                <div className="space-y-3 sm:space-y-3.5 text-center">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-[11.5px] font-mono px-1 sm:px-2">
                    <span className="text-[#C5A878] uppercase tracking-wider font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C5A878]" />
                      <span>Grad-CAM Attribution Overlay</span>
                    </span>
                    <span className="text-[#70B9C4] bg-white/[0.04] px-2.5 py-0.5 rounded-full border border-[#70B9C4]/30">
                      backbone.final_conv
                    </span>
                  </div>

                  <div className="relative aspect-square max-h-[440px] mx-auto rounded-[24px] overflow-hidden border border-white/[0.14] bg-[#071521] p-2.5 shadow-[0_25px_60px_rgba(0,0,0,0.7)] flex items-center justify-center">
                    <img
                      src={explainData.orig_image_b64}
                      alt="Base Image"
                      className="w-full h-full object-contain rounded-[18px]"
                    />

                    <div
                      className="absolute inset-2.5 rounded-[18px] overflow-hidden pointer-events-none transition-opacity duration-150"
                      style={{ opacity: overlayOpacity / 100 }}
                    >
                      <img
                        src={explainData.overlay_b64}
                        alt="Grad-CAM Overlay"
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div className="absolute top-4 left-4 w-4 h-4 border-t-2 border-l-2 border-[#C5A878] rounded-tl-sm pointer-events-none" />
                    <div className="absolute top-4 right-4 w-4 h-4 border-t-2 border-r-2 border-[#C5A878] rounded-tr-sm pointer-events-none" />
                    <div className="absolute bottom-4 left-4 w-4 h-4 border-b-2 border-l-2 border-[#C5A878] rounded-bl-sm pointer-events-none" />
                    <div className="absolute bottom-4 right-4 w-4 h-4 border-b-2 border-r-2 border-[#C5A878] rounded-br-sm pointer-events-none" />

                    <div className="absolute bottom-4 right-4 px-3 py-1 rounded-full bg-black/70 border border-white/[0.12] text-[10px] font-mono text-[#C5A878] backdrop-blur-md pointer-events-none">
                      Blend: {overlayOpacity}%
                    </div>
                  </div>

                  <p className="text-[11.5px] text-white/50">
                    Slide opacity to evaluate cellular and pigment network attributions
                  </p>
                </div>

              </div>
            ) : (
              /* VIEW 2: 3-PANEL OPTICAL TRIAD VIEW */
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* 1. Input Lesion */}
                <div className="space-y-3 text-center">
                  <div className="text-[11.5px] font-semibold text-white/60 uppercase tracking-wider font-mono">
                    1. Input Lesion Scan
                  </div>
                  <div className="rounded-[22px] overflow-hidden border border-white/[0.08] bg-[#071521] p-2.5 shadow-lg aspect-square flex items-center justify-center">
                    <img
                      src={explainData.orig_image_b64}
                      alt="Input Lesion"
                      className="w-full h-full object-contain rounded-[16px]"
                    />
                  </div>
                  <p className="text-[11px] text-white/50">Native aspect original scan</p>
                </div>

                {/* 2. Heatmap */}
                <div className="space-y-3 text-center">
                  <div className="text-[11.5px] font-semibold text-[#C5A878] uppercase tracking-wider font-mono">
                    2. Gradient Attention Heatmap
                  </div>
                  <div className="rounded-[22px] overflow-hidden border border-white/[0.10] bg-[#071521] p-2.5 shadow-lg aspect-square flex items-center justify-center">
                    <img
                      src={explainData.heatmap_b64}
                      alt="Gradient Heatmap"
                      className="w-full h-full object-contain rounded-[16px]"
                    />
                  </div>
                  <p className="text-[11px] text-white/50">Aligned spatial gradients at backbone.final_conv</p>
                </div>

                {/* 3. Blended Overlay */}
                <div className="space-y-3 text-center">
                  <div className="text-[11.5px] font-semibold text-white uppercase tracking-wider font-mono flex items-center justify-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C5A878]" />
                    <span>3. Attributed Overlay</span>
                  </div>
                  <div className="rounded-[22px] overflow-hidden border border-white/[0.14] bg-[#071521] p-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.6)] aspect-square flex items-center justify-center">
                    <img
                      src={explainData.overlay_b64}
                      alt="Grad-CAM Overlay"
                      className="w-full h-full object-contain rounded-[16px]"
                    />
                  </div>
                  <p className="text-[11px] text-white/50">High-focus morphological focus</p>
                </div>

              </div>
            )}

            {/* JET COLORMAP SPECTRUM SCALE BAR */}
            <div className="p-3.5 sm:p-5 rounded-[20px] sm:rounded-[22px] bg-white/[0.03] border border-white/[0.08] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px] font-mono">
                <span className="text-[#C5A878] font-semibold flex items-center gap-1.5 uppercase">
                  <Flame className="w-3.5 h-3.5 text-[#C5A878] shrink-0" />
                  <span>Attribution Intensity Spectrum (Jet Colormap)</span>
                </span>
                <span className="text-white/50">Gradient Weight L_Grad-CAM</span>
              </div>

              <div
                className="relative w-full h-3 rounded-full overflow-hidden shadow-inner border border-white/[0.10]"
                style={{
                  background: 'linear-gradient(to right, #000080, #0000FF, #00FFFF, #00FF00, #FFFF00, #FF0000, #800000)',
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-beam-scan opacity-30 pointer-events-none" />
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 text-[10px] font-mono text-white/50 pt-0.5">
                <span>0.0 — Neutral Background Tissue</span>
                <span>0.5 — Peripheral Margin</span>
                <span className="text-[#C5A878] font-bold">1.0 — Salient Pigment Network / Focal Atypia</span>
              </div>
            </div>

            {/* FEATURE PROXIMITY SPECTRUM & CLINICAL GUIDANCE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-w-0">
              
              {/* Left (7 Cols): Proximity Spectrum across 7 HAM10000 classes */}
              <div className="lg:col-span-7 rounded-[24px] bg-white/[0.03] border border-white/[0.08] p-4 sm:p-6 space-y-4 min-w-0 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3 min-w-0">
                  <h3 className="text-[14px] sm:text-[15px] font-semibold text-white flex items-center gap-2 min-w-0">
                    <Activity className="w-4 h-4 text-[#C5A878] shrink-0" />
                    <span className="break-words">Feature Proximity Across 7 HAM10000 Classes</span>
                  </h3>
                  <span className="text-[10px] font-mono text-[#C5A878] bg-white/[0.04] px-2.5 py-0.5 rounded-full border border-white/[0.08] shrink-0">
                    320-D Penultimate
                  </span>
                </div>

                <div className="space-y-2.5">
                  {canonicalRankings.map((item) => {
                    const code = item.code;
                    const fullName = item.full_name || classFullNames[code] || code;
                    const dist = item.distance;
                    const isPred = item.class_idx === explainData.pred_class_idx || item.rank === 1;
                    const maxDist = Math.max(...sortedDistances);
                    const minDist = Math.min(...sortedDistances);
                    const percent = Math.min(100, Math.max(12, (1.0 - ((dist - minDist) / (maxDist - minDist + 1e-8))) * 100));

                    return (
                      <div
                        key={code}
                        className={`p-3 rounded-[16px] border transition-all ${
                          isPred
                            ? 'bg-white/[0.06] border-white/[0.18] shadow-[0_4px_20px_rgba(0,0,0,0.4)]'
                            : 'bg-white/[0.02] border-white/[0.05] hover:border-white/[0.10]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span
                              className={`shrink-0 text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                isPred ? 'bg-[#C5A878] text-black font-extrabold' : 'bg-white/10 text-white/60'
                              }`}
                            >
                              #{item.rank}
                            </span>
                            <span className={`font-mono font-bold shrink-0 ${isPred ? 'text-[#C5A878]' : 'text-white/50'}`}>
                              {code}
                            </span>
                            <span className={`font-sans font-medium truncate ${isPred ? 'text-white font-semibold' : 'text-white/90'}`}>
                              {fullName}
                            </span>
                            {isPred && (
                              <span className="shrink-0 text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-[#70B9C4]/20 text-[#C5A878] border border-[#C5A878]/30 font-bold">
                                ★ Match
                              </span>
                            )}
                          </div>

                          <span className={`font-mono text-[11px] font-bold shrink-0 ${isPred ? 'text-[#C5A878]' : 'text-white'}`}>
                            d = {dist < 0.001 && dist > 0 ? dist.toExponential(3) : dist.toFixed(6)}
                          </span>
                        </div>

                        <div className="mt-2 w-full bg-white/[0.05] rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              isPred ? 'bg-gradient-to-r from-[#70B9C4] to-[#C5A878]' : 'bg-white/20'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right (5 Cols): Clinical Interpretation & Follow-up */}
              <div className="lg:col-span-5 space-y-4 min-w-0 w-full">
                
                <div className="rounded-[24px] bg-white/[0.03] border border-white/[0.08] p-5 sm:p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#C5A878] font-mono font-bold text-[10.5px] uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-[#C5A878]" />
                    <span>Morphological Attribution Rationale</span>
                  </div>
                  <p className="text-[13px] text-white/70 leading-relaxed">
                    {explainData.patient_explanation}
                  </p>
                </div>

                <div className="rounded-[24px] bg-white/[0.03] border border-white/[0.08] p-5 sm:p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#70B9C4] font-mono font-bold text-[10.5px] uppercase tracking-wider">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#70B9C4]" />
                    <span>Recommended Clinical Protocols</span>
                  </div>
                  <ul className="space-y-2 text-[12.5px] text-white/70">
                    {explainData.next_steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-[#C5A878] font-bold mt-0.5">•</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

              </div>

            </div>

            {/* ACTION NAVIGATION BAR */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 pt-4 border-t border-white/[0.08]">
              <SpatialButton
                variant="secondary"
                size="md"
                icon={ArrowLeft}
                className="w-full sm:w-auto justify-center"
                onClick={() => {
                  setActiveTab('analyze');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                Back to Diagnostic Workbench
              </SpatialButton>

              <SpatialButton
                variant="teal"
                size="md"
                icon={FileText}
                iconPosition="right"
                className="w-full sm:w-auto justify-center"
                onClick={() => {
                  setActiveTab('report');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                View Clinical Report & Export PDF
              </SpatialButton>
            </div>

          </div>
        ) : null}

      </SpatialPanel>

    </div>
  );
}
