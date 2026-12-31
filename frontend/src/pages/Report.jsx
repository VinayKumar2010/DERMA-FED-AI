import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Camera,
  Sparkles,
  Layers,
  Lock,
  Crosshair,
  Activity,
  Cpu,
} from 'lucide-react';
import { downloadReportPdf, explainImage, isBackendConfigured } from '../api/client';
import DomainValidationBanner from '../components/DomainValidationBanner';
import { getUserErrorMessage } from '../utils/userMessages';
import {
  SpatialPanel,
  SpatialButton,
  SpatialToolbar,
} from '../components/spatial';

export default function Report({
  setActiveTab,
  activeFile,
  analysisData,
  setAnalysisData,
  domainRejection,
  setDomainRejection,
  appSettings,
}) {
  const includeGradcam = appSettings?.pdfIncludeGradcam ?? true;
  const [downloading, setDownloading] = useState(false);
  const [downloadErr, setDownloadErr] = useState(null);
  const [explainData, setExplainData] = useState(null);
  const [loadingExplain, setLoadingExplain] = useState(false);

  // Load actual Grad-CAM explainability visuals when report opens
  useEffect(() => {
    let isMounted = true;
    async function fetchExplainability() {
      if (domainRejection || !activeFile || !analysisData) {
        if (isMounted) {
          setExplainData(null);
          setLoadingExplain(false);
        }
        return;
      }
      setLoadingExplain(true);
      setExplainData(null);
      try {
        const data = await explainImage(activeFile, analysisData.pred_class_idx);
        if (isMounted) setExplainData(data);
      } catch (err) {
        if (err?.isDomainRejection && isMounted) {
          if (setAnalysisData) setAnalysisData(null);
          if (setDomainRejection) {
            setDomainRejection({
              status: err.status || 422,
              message: err.detailText || err.message,
              domainValidation: err.domainValidation,
            });
          }
        } else {
          console.error('Report Grad-CAM load error:', err);
        }
      } finally {
        if (isMounted) setLoadingExplain(false);
      }
    }
    fetchExplainability();
    return () => {
      isMounted = false;
    };
  }, [activeFile, analysisData, domainRejection]);

  // Risk categorization helper consistent with Analyze and Explainability
  const getRiskInfo = (code) => {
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

  // Generate canonical clinical report ID synchronized identically with backend /api/analyze & PDF
  const reportId = analysisData?.report_id
    ? analysisData.report_id
    : analysisData
    ? `DF-${(analysisData.timestamp || '20261102000000').replace(/\D/g, '').slice(0, 14)}-R${analysisData.pred_class_idx ?? '0'}`
    : 'DF-PENDING';

  const handleDownloadPdf = async () => {
    if (!activeFile) return;
    setDownloading(true);
    setDownloadErr(null);

    try {
      const blob = await downloadReportPdf(activeFile, {
        timestamp: analysisData?.timestamp,
        reportId,
        includeGradcam,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'derma_fed_analysis_report.pdf';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      if (err?.isDomainRejection && setDomainRejection) {
        if (setAnalysisData) setAnalysisData(null);
        setDomainRejection({
          status: err.status || 422,
          message: err.detailText || err.message,
          domainValidation: err.domainValidation,
        });
      }
      setDownloadErr(getUserErrorMessage(err, { action: 'report' }));
    } finally {
      setDownloading(false);
    }
  };

  // Canonical separation margin delta between #1 and #2 closest prototypes
  const rawSeparationMargin =
    analysisData?.separation_margin ??
    (analysisData?.rankings && analysisData.rankings.length >= 2
      ? analysisData.rankings[1].distance - analysisData.rankings[0].distance
      : 0);
  const separationMargin =
    rawSeparationMargin < 0.001 && rawSeparationMargin > 0
      ? rawSeparationMargin.toExponential(3)
      : Number(rawSeparationMargin).toFixed(6);

  const relativeProximity = analysisData
    ? analysisData.relative_proximity ?? analysisData.relative_similarity
    : undefined;

  const targetLayerLabel =
    explainData?.target_layer || analysisData?.target_layer || 'backbone.final_conv (MobileViT-XS)';

  const riskInfo = analysisData ? getRiskInfo(analysisData.pred_code) : null;

  return (
    <div className="flex-1 flex flex-col justify-between pt-16 sm:pt-24 lg:pt-28 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] min-w-0 mx-auto space-y-6 sm:space-y-8 box-border">
      {/* =========================================================================
          1. FLOATING SPATIAL HUD HEADER
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5 px-1 w-full max-w-full min-w-0">
        <div className="space-y-2 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.10] text-[10.5px] sm:text-[11px] font-mono text-[#C5A878]">
              <span className="w-2 h-2 rounded-full bg-[#70B9C4] shadow-[0_0_8px_#70B9C4] animate-pulse shrink-0" />
              <span className="tracking-widest uppercase font-semibold">CLINICAL INTELLIGENCE DOSSIER</span>
            </div>
            {analysisData && (
              <span className="text-[10px] sm:text-[11px] font-mono text-white/60 px-2.5 py-0.5 rounded-full bg-white/[0.03] border border-white/[0.08] truncate max-w-[220px]">
                REQUISITION: <strong className="text-white">{reportId}</strong>
              </span>
            )}
            <span className="text-[10px] sm:text-[10.5px] font-mono text-[#70B9C4] px-2.5 py-0.5 rounded-full bg-[#70B9C4]/10 border border-[#70B9C4]/25 hidden sm:inline-flex items-center gap-1.5 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-[#70B9C4]" />
              <span>IN-MEMORY // 0 RAW IMAGE DISK</span>
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-[34px] font-bold text-white tracking-tight font-display break-words">
            Diagnostic Requisition & Verification Dossier
          </h1>
          <p className="text-[12.5px] sm:text-[14px] text-white/60 leading-relaxed max-w-3xl">
            Formal digital pathology dossier integrating 320-D non-parametric prototype distance classification, Grad-CAM attribution heatmaps, and zero-leakage federated audit logs.
          </p>
        </div>

        {/* Quick Action Pill */}
        {!domainRejection && activeFile && analysisData && (
          <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
            <SpatialButton
              variant="teal"
              size="md"
              icon={Download}
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="w-full sm:w-auto shadow-sm"
            >
              {downloading ? 'Compiling PDF...' : 'Export Publication PDF'}
            </SpatialButton>
          </div>
        )}
      </div>

      {/* =========================================================================
          2. REJECTED OR EMPTY STATE — HOLOGRAPHIC REQUISITION TERMINAL
          ========================================================================= */}
      {domainRejection ? (
        <SpatialPanel data-testid="dossier-domain-rejected" variant="elevated" className="text-center p-6 sm:p-12 space-y-6 max-w-3xl mx-auto border-rose-500/40">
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
          <div className="p-5 rounded-2xl bg-rose-950/20 border border-rose-500/30 space-y-2.5">
            <div className="flex items-center justify-center gap-2 text-rose-300 font-semibold text-[15px]">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              <span>Clinical Report Unavailable for This Image</span>
            </div>
            <p className="text-[13px] text-rose-100/80 leading-relaxed max-w-xl mx-auto">
              {domainRejection.domainValidation?.zone === 2
                ? 'A clinical report cannot be generated because this image could not be verified as suitable for contact dermoscopic analysis. Upload a clear contact dermoscopic skin lesion image on the Diagnostic Workbench.'
                : 'A clinical report cannot be generated because this image does not appear to be a close-up contact dermoscopic scan. Upload a contact dermoscopic skin lesion image on the Diagnostic Workbench.'}
            </p>
          </div>
          <div className="pt-1">
            <SpatialButton
              variant="secondary"
              size="md"
              icon={ArrowRight}
              iconPosition="right"
              onClick={() => {
                setActiveTab('analyze');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Open Diagnostic Workbench
            </SpatialButton>
          </div>
        </SpatialPanel>
      ) : !activeFile || !analysisData ? (
        <SpatialPanel variant="elevated" className="text-center p-5 sm:p-14 space-y-6 sm:space-y-8 max-w-3xl mx-auto">
          
          {/* Spatial Window Titlebar */}
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4 text-[11px] font-mono text-white/45">
            <div className="flex items-center">
              <span className="uppercase tracking-widest text-[#C5A878] font-semibold">
                DOSSIER REQUISITION CHAMBER
              </span>
            </div>
            <span className="text-white/40">
              {isBackendConfigured() ? 'API BRIDGE // STANDBY' : 'FRONTEND PREVIEW // BACKEND REQUIRED'}
            </span>
          </div>

          {/* Holographic Document Icon with Concentric Reticles */}
          <div className="relative w-28 h-28 mx-auto flex items-center justify-center my-2">
            <div className="absolute inset-0 rounded-full border border-white/[0.08] animate-ping opacity-20" />
            <div
              className="absolute -inset-2 rounded-full border border-dashed border-[#C5A878]/30 animate-spin"
              style={{ animationDuration: '24s' }}
            />
            <div className="w-20 h-20 rounded-full bg-white/[0.04] border border-white/[0.14] flex items-center justify-center text-[#C5A878] shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
              <FileText className="w-9 h-9 text-[#C5A878]" />
            </div>
          </div>

          <div className="space-y-2.5 z-10 relative">
            <div className="text-[11px] font-mono font-semibold text-[#C5A878] uppercase tracking-widest">
              STATUS: AWAITING DERMOSCOPIC SPECIMEN
            </div>
            <h3 className="text-2xl sm:text-[28px] font-bold text-white tracking-tight font-display">
              No Active Clinical Dossier Compiled
            </h3>
            <p className="text-[14px] text-white/60 leading-relaxed max-w-lg mx-auto">
              A dermatological scan must be ingested and evaluated by the decentralized MobileViT model before a clinical publication dossier can be generated.
            </p>
          </div>

          {/* 3-Step Requisition Pipeline Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left font-mono text-[11px] z-10 relative">
            <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.08] space-y-1.5">
              <div className="text-[#C5A878] font-bold flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#C5A878]" />
                <span>1. SCAN SPECIMEN</span>
              </div>
              <div className="text-white/50 text-[10.5px]">Upload dermoscopic specimen (preprocessed to 256×256 RGB) on workbench.</div>
            </div>

            <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.08] space-y-1.5">
              <div className="text-[#C5A878] font-bold flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#C5A878]" />
                <span>2. PROTOTYPE INFERENCE</span>
              </div>
              <div className="text-white/50 text-[10.5px]">Calculate 320-D Euclidean centroid distance against 7 classes.</div>
            </div>

            <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/[0.08] space-y-1.5">
              <div className="text-[#70B9C4] font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#70B9C4]" />
                <span>3. COMPILE DOSSIER</span>
              </div>
              <div className="text-white/50 text-[10.5px]">Access publication-grade PDF report and Grad-CAM audit trail.</div>
            </div>
          </div>

          <div className="pt-2 z-10 relative">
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
              Open Diagnostic Workbench
            </SpatialButton>
          </div>

        </SpatialPanel>
      ) : (
        /* =========================================================================
            3. POPULATED ACTIVE CLINICAL INTELLIGENCE DOSSIER (SPATIAL MASTER WINDOW)
            ========================================================================= */
        <div className="space-y-6 sm:space-y-8 w-full max-w-full min-w-0">
          
          {/* MASTER FLOATING SPATIAL DOSSIER WINDOW */}
          <SpatialPanel variant="window" padding="none" className="overflow-hidden w-full max-w-full min-w-0">
            
            {/* Window Toolbar Header */}
            <SpatialToolbar
              title={`REQUISITION ${reportId} // HAM10000 FED-AVG PROTO`}
              statusBadge="CLINICAL VERIFICATION DOSSIER"
              leftControls={
                <div className="flex items-center gap-2 text-[11px] font-mono text-white">
                  <FileText className="w-3.5 h-3.5 text-[#7DD3FC]" />
                  <span className="font-bold tracking-wider uppercase hidden sm:inline">
                    DIAGNOSTIC DOSSIER
                  </span>
                </div>
              }
            />

            <div className="p-3.5 sm:p-7 lg:p-10 space-y-6 sm:space-y-8 w-full max-w-full min-w-0">
              <DomainValidationBanner domainValidation={analysisData.domain_validation || explainData?.domain_validation} />
              
              {/* SECTION A: PRIMARY DIAGNOSTIC FINDING HERO POD */}
              <div className="p-4 sm:p-7 lg:p-8 rounded-[20px] sm:rounded-[24px] bg-white/[0.03] border border-white/[0.12] space-y-5 sm:space-y-6 relative overflow-hidden w-full max-w-full min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] pb-3 sm:pb-4">
                  <span className="text-[10.5px] sm:text-[11px] font-mono font-bold text-[#C5A878] uppercase tracking-wider flex items-center gap-2">
                    <Crosshair className="w-3.5 h-3.5 text-[#C5A878] shrink-0" />
                    <span>PRIMARY DIAGNOSTIC INFERENCE RESULT</span>
                  </span>
                  {riskInfo && (
                    <span className={`text-[9.5px] sm:text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${riskInfo.color}`}>
                      {riskInfo.label}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center w-full max-w-full min-w-0">
                  <div className="lg:col-span-7 space-y-2.5 sm:space-y-3 min-w-0">
                    <div className="text-[22px] sm:text-[32px] lg:text-[38px] font-bold text-white font-display tracking-tight leading-tight flex flex-wrap items-baseline gap-2 break-words">
                      <span>{analysisData.pred_full}</span>
                      <span className="text-[16px] sm:text-[20px] font-mono font-bold text-[#C5A878]">
                        ({analysisData.pred_code})
                      </span>
                    </div>

                    <p className="text-[12.5px] sm:text-[13.5px] text-white/60 leading-relaxed max-w-xl">
                      Matched via non-parametric nearest-centroid classification in 320-dimensional MobileViT penultimate feature space against aggregated global prototypes.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[10px] sm:text-[11px] text-white/50">
                      <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#C5A878]">
                        Timestamp: {analysisData.timestamp || 'Real-Time'}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-white/60">
                        Model: MobileViT-XS (1.827M Frozen)
                      </span>
                    </div>
                  </div>

                  {/* Quantitative Metric Callout Capsule */}
                  <div className="lg:col-span-5 p-4 sm:p-5 rounded-[18px] sm:rounded-[20px] bg-white/[0.03] border border-white/[0.08] space-y-2.5 sm:space-y-3 font-mono shadow-sm w-full max-w-full min-w-0">
                    <div className="flex flex-wrap justify-between items-baseline gap-2">
                      <span className="text-[10.5px] sm:text-[11px] text-[#C5A878] uppercase font-semibold">Nearest Distance (d):</span>
                      <span className="text-[18px] sm:text-[22px] font-bold text-white">
                        {analysisData.pred_dist < 0.001
                          ? analysisData.pred_dist.toExponential(3)
                          : analysisData.pred_dist.toFixed(6)}
                      </span>
                    </div>

                    {relativeProximity !== undefined && (
                      <div className="flex flex-wrap justify-between items-baseline gap-2">
                        <span className="text-[10.5px] sm:text-[11px] text-[#70B9C4] uppercase font-semibold">Relative Proximity:</span>
                        <span className="text-[15px] sm:text-[16px] font-bold text-[#70B9C4]">
                          {Number(relativeProximity).toFixed(1)}%
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-between items-baseline gap-2 border-t border-white/[0.06] pt-2">
                      <span className="text-[10px] sm:text-[10.5px] text-white/50 uppercase">Separation Margin Δd:</span>
                      <span className="text-[12px] sm:text-[13px] font-bold text-[#C5A878]">
                        +{separationMargin}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION B: CENTRAL OPTICAL ATTRIBUTIONS TRIAD */}
              <div className="space-y-4 w-full max-w-full min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                  <span className="text-[12.5px] sm:text-[13.5px] font-semibold text-white flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[#C5A878] shrink-0" />
                    <span>Dermoscopic & Grad-CAM Visual Attributions</span>
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-mono text-[#C5A878]">
                    Target: {targetLayerLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5 w-full max-w-full min-w-0">
                  
                  {/* 1. Original Dermoscopic Scan */}
                  <div className="space-y-2 text-center group w-full max-w-full min-w-0">
                    <div className="text-[10.5px] sm:text-[11px] font-mono font-semibold text-white/60 uppercase flex items-center justify-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#70B9C4]" />
                      <span>1. Input Lesion Scan</span>
                    </div>
                    <div className="relative aspect-square max-w-[320px] mx-auto rounded-[20px] sm:rounded-[22px] overflow-hidden border border-white/[0.08] bg-[#071521] p-2 sm:p-2.5 shadow-lg flex items-center justify-center transition-all group-hover:border-white/[0.18]">
                      <img
                        src={explainData?.orig_image_b64 || analysisData.image_b64}
                        alt="Original Dermoscopic Lesion"
                        className="w-full h-full object-contain rounded-[14px] sm:rounded-[16px]"
                      />
                      <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/70 border border-white/[0.10] text-[9px] sm:text-[9.5px] font-mono text-white/60 truncate max-w-[150px]">
                        {analysisData.filename || 'lesion.png'}
                      </div>
                    </div>
                    <p className="text-[10px] sm:text-[10.5px] text-white/50">Unpadded native aspect dermoscopy photograph</p>
                  </div>

                  {/* 2. Gradient Heatmap */}
                  <div className="space-y-2 text-center group w-full max-w-full min-w-0">
                    <div className="text-[10.5px] sm:text-[11px] font-mono font-semibold text-[#C5A878] uppercase flex items-center justify-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C5A878]" />
                      <span>2. Gradient Attention Heatmap</span>
                    </div>
                    <div className="relative aspect-square max-w-[320px] mx-auto rounded-[20px] sm:rounded-[22px] overflow-hidden border border-white/[0.10] bg-[#071521] p-2 sm:p-2.5 shadow-lg flex items-center justify-center transition-all group-hover:border-white/[0.18]">
                      {loadingExplain ? (
                        <div className="text-center space-y-2">
                          <div className="w-8 h-8 rounded-full border-2 border-white/[0.10] border-t-[#70B9C4] animate-spin mx-auto" />
                          <span className="text-[11px] font-mono text-[#C5A878]">Rendering Heatmap...</span>
                        </div>
                      ) : explainData?.heatmap_b64 ? (
                        <img
                          src={explainData.heatmap_b64}
                          alt="Grad-CAM Heatmap"
                          className="w-full h-full object-contain rounded-[14px] sm:rounded-[16px]"
                        />
                      ) : (
                        <div className="text-[11px] font-mono text-white/50">Heatmap on backbone.final_conv</div>
                      )}
                    </div>
                    <p className="text-[10px] sm:text-[10.5px] text-white/50">Spatial gradients at backbone.final_conv</p>
                  </div>

                  {/* 3. Blended Overlay */}
                  <div className="space-y-2 text-center sm:col-span-2 md:col-span-1 group w-full max-w-full min-w-0">
                    <div className="text-[10.5px] sm:text-[11px] font-mono font-semibold text-white uppercase flex items-center justify-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C5A878]" />
                      <span>3. Attributed Overlay</span>
                    </div>
                    <div className="relative aspect-square max-w-[320px] mx-auto rounded-[20px] sm:rounded-[22px] overflow-hidden border border-white/[0.14] bg-[#071521] p-2 sm:p-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.6)] flex items-center justify-center transition-all group-hover:border-white/[0.22]">
                      {loadingExplain ? (
                        <div className="text-center space-y-2">
                          <div className="w-8 h-8 rounded-full border-2 border-white/[0.10] border-t-[#70B9C4] animate-spin mx-auto" />
                          <span className="text-[11px] font-mono text-[#C5A878]">Blending Overlay...</span>
                        </div>
                      ) : explainData?.overlay_b64 ? (
                        <img
                          src={explainData.overlay_b64}
                          alt="Grad-CAM Overlay"
                          className="w-full h-full object-contain rounded-[14px] sm:rounded-[16px]"
                        />
                      ) : (
                        <div className="text-[11px] font-mono text-white/50">Attribution Overlay</div>
                      )}
                    </div>
                    <p className="text-[10px] sm:text-[10.5px] text-white/50">Aligned morphological saliency overlay</p>
                  </div>

                </div>
              </div>

              {/* SECTION C: 7-CLASS PROTOTYPE DISTANCE RANKING */}
              <div className="space-y-3 w-full max-w-full min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                  <span className="text-[12.5px] sm:text-[13.5px] font-semibold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#C5A878] shrink-0" />
                    <span>Euclidean Distance Breakdown Across 7 HAM10000 Classes</span>
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-mono text-[#C5A878]">
                    Formula: d_c(x) = ||z(x) - p_c||_2
                  </span>
                </div>

                {/* Mobile-Friendly Zero-Overflow Stacked Ranking Cards (< sm) */}
                <div className="sm:hidden space-y-2 font-mono">
                  {analysisData.rankings.map((row) => {
                    const isRank1 = row.rank === 1;
                    const maxDist = Math.max(...analysisData.distances);
                    const minDist = Math.min(...analysisData.distances);
                    const pct = Math.min(100, Math.max(12, (1.0 - ((row.distance - minDist) / (maxDist - minDist + 1e-8))) * 100));
                    const badge = getRiskInfo(row.code);

                    return (
                      <div
                        key={`mobile-${row.code}`}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          isRank1
                            ? 'bg-white/[0.06] border-[#C5A878]/50 text-white'
                            : 'bg-white/[0.02] border-white/[0.08] text-white/75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isRank1 ? 'bg-[#C5A878] text-black' : 'bg-white/10 text-white/60'}`}>
                                {isRank1 ? '★ #1' : `#${row.rank}`}
                              </span>
                              <span className="font-bold text-[#C5A878] text-[12px]">{row.code}</span>
                              <span className={`text-[8.5px] px-2 py-0.5 rounded-full border ${badge.color}`}>
                                {badge.label}
                              </span>
                            </div>
                            <div className="font-sans text-[12px] font-medium text-white/90 mt-1 break-words">
                              {row.full_name}
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-bold text-[12px] text-white">
                            d = {row.distance < 0.001 && row.distance > 0 ? row.distance.toExponential(3) : row.distance.toFixed(6)}
                          </div>
                        </div>
                        <div className="w-full bg-white/[0.06] rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isRank1 ? 'bg-gradient-to-r from-[#70B9C4] to-[#C5A878]' : 'bg-white/25'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet Full Scientific Matrix Table (sm & up) */}
                <div className="hidden sm:block w-full max-w-full min-w-0 overflow-x-auto border border-white/[0.08] rounded-[20px] bg-white/[0.02]">
                  <table className="w-full min-w-[620px] text-left text-[12px] font-mono">
                    <thead className="bg-white/[0.04] text-[#C5A878] uppercase font-semibold text-[10.5px] tracking-wider border-b border-white/[0.06]">
                      <tr>
                        <th className="p-3.5 pl-5">Rank</th>
                        <th className="p-3.5">Code</th>
                        <th className="p-3.5">Full Classification Name</th>
                        <th className="p-3.5">Category</th>
                        <th className="p-3.5 text-right">Distance (d)</th>
                        <th className="p-3.5 text-right pr-5">Proximity Spectrum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {analysisData.rankings.map((row) => {
                        const isRank1 = row.rank === 1;
                        const maxDist = Math.max(...analysisData.distances);
                        const minDist = Math.min(...analysisData.distances);
                        const pct = Math.min(100, Math.max(12, (1.0 - ((row.distance - minDist) / (maxDist - minDist + 1e-8))) * 100));
                        const badge = getRiskInfo(row.code);

                        return (
                          <tr
                            key={row.code}
                            className={`transition-colors ${
                              isRank1
                                ? 'bg-white/[0.05] font-semibold text-white'
                                : 'text-white/60 hover:bg-white/[0.02]'
                            }`}
                          >
                            <td className="p-3.5 pl-5">
                              {isRank1 ? (
                                <span className="text-[#C5A878] flex items-center gap-1 font-bold">
                                  ★ #1
                                </span>
                              ) : (
                                `#${row.rank}`
                              )}
                            </td>
                            <td className="p-3.5 font-bold text-[#C5A878]">{row.code}</td>
                            <td className="p-3.5 font-sans font-medium text-white/90">{row.full_name}</td>
                            <td className="p-3.5">
                              <span className={`text-[9.5px] font-mono px-2 py-0.5 rounded-full border ${badge.color}`}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="p-3.5 text-right font-mono font-bold text-white">
                              {row.distance < 0.001 ? row.distance.toExponential(3) : row.distance.toFixed(6)}
                            </td>
                            <td className="p-3.5 text-right w-44 pr-5">
                              <div className="w-full bg-white/[0.06] rounded-full h-1.5 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-700 ${
                                    isRank1 ? 'bg-gradient-to-r from-[#70B9C4] to-[#C5A878]' : 'bg-white/20'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION D: CLINICAL EXPLAINABILITY & RECOMMENDATIONS */}
              {explainData && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 w-full max-w-full min-w-0">
                  <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[22px] bg-white/[0.03] border border-white/[0.08] space-y-2.5 w-full max-w-full min-w-0 box-border">
                    <div className="text-[11px] font-mono text-[#C5A878] font-bold uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
                      <Sparkles className="w-3.5 h-3.5 text-[#C5A878] shrink-0" />
                      <span>Clinical Morphological Saliency</span>
                    </div>
                    <h4 className="text-[14px] sm:text-[15px] font-semibold text-white">
                      Neural Attention Rationale
                    </h4>
                    <p className="text-[12.5px] sm:text-[13px] text-white/70 leading-relaxed break-words">
                      {explainData.patient_explanation}
                    </p>
                  </div>

                  <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[22px] bg-white/[0.03] border border-white/[0.08] space-y-2.5 w-full max-w-full min-w-0 box-border">
                    <div className="text-[11px] font-mono text-[#70B9C4] font-bold uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#70B9C4] shrink-0" />
                      <span>Clinical Action Directives</span>
                    </div>
                    <h4 className="text-[14px] sm:text-[15px] font-semibold text-white">
                      Recommended Follow-Up Pathway
                    </h4>
                    <ul className="space-y-2 text-[12px] sm:text-[12.5px] text-white/70">
                      {explainData.next_steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="text-[#C5A878] font-bold mt-0.5 shrink-0">•</span>
                          <span className="break-words">{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* SECTION E: FEDERATED PRIVACY & ALGORITHMIC AUDIT TRAIL */}
              <div className="p-4 sm:p-6 lg:p-7 rounded-[20px] sm:rounded-[22px] bg-white/[0.03] border border-white/[0.08] space-y-4 w-full max-w-full min-w-0 box-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/[0.06] pb-3">
                  <span className="text-[11.5px] sm:text-[12px] font-mono font-bold text-[#C5A878] uppercase tracking-wider flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#C5A878] shrink-0" />
                    <span>Federated Privacy & Algorithmic Audit Trail</span>
                  </span>
                  <span className="text-[9.5px] sm:text-[10px] font-mono text-[#70B9C4] bg-[#70B9C4]/10 px-2.5 py-0.5 rounded-full border border-[#70B9C4]/25 self-start sm:self-auto">
                    Zero Raw Image Leakage Guaranteed
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 font-mono text-[11px] w-full max-w-full min-w-0">
                  <div className="p-3.5 sm:p-4 rounded-[16px] bg-white/[0.02] border border-white/[0.06] space-y-1 min-w-0">
                    <div className="text-white/50 uppercase text-[10px]">Federated Nodes</div>
                    <div className="text-white font-bold text-[13px] truncate">4 Simulated Nodes</div>
                    <div className="text-[9.5px] text-[#C5A878] truncate">Virtual Partitions</div>
                  </div>

                  <div className="p-3.5 sm:p-4 rounded-[16px] bg-white/[0.02] border border-white/[0.06] space-y-1 min-w-0">
                    <div className="text-white/50 uppercase text-[10px]">Gradient Clipping</div>
                    <div className="text-white font-bold text-[13px] truncate">L2 Bound C = 1.0</div>
                    <div className="text-[9.5px] text-[#70B9C4] truncate">Formal ε: Not Claimed</div>
                  </div>

                  <div className="p-3.5 sm:p-4 rounded-[16px] bg-white/[0.02] border border-white/[0.06] space-y-1 min-w-0">
                    <div className="text-white/50 uppercase text-[10px]">Backbone Model</div>
                    <div className="text-white font-bold text-[13px] truncate">
                      {analysisData?.model_metadata?.backbone_label || 'MobileViT-XS (B5 R11)'}
                    </div>
                    <div className="text-[9.5px] text-[#C5A878] truncate">
                      {analysisData?.model_metadata?.embedding_space_label || '320-D L2-Norm Cosine'}
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-4 rounded-[16px] bg-white/[0.02] border border-white/[0.06] space-y-1 min-w-0">
                    <div className="text-white/50 uppercase text-[10px]">Aggregation Protocol</div>
                    <div className="text-white font-bold text-[13px] truncate">
                      {analysisData?.model_metadata?.aggregation_label || 'FedAvg + FedProx (μ=0.01)'}
                    </div>
                    <div className="text-[9.5px] text-[#70B9C4] truncate">
                      {analysisData?.model_metadata?.rounds_label || '11 Selected Rounds'}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION F: CLINICAL RESEARCH & HISTOPATHOLOGY DISCLAIMER */}
              <div className="border-t border-white/[0.08] pt-4 sm:pt-5 space-y-2 text-white/50 w-full max-w-full min-w-0">
                <div className="text-[10.5px] sm:text-[11px] font-bold text-[#C5A878] uppercase tracking-wider flex items-center gap-2 font-mono flex-wrap">
                  <AlertTriangle className="w-4 h-4 text-[#C5A878] shrink-0" />
                  <span>Academic Research Notice & Histopathological Biopsy Disclaimer</span>
                </div>
                <p className="text-[11.5px] sm:text-[12px] leading-relaxed break-words">
                  This digital analysis report is generated by DERMA-FED AI academic prototype software. All metrics reflect mathematical non-parametric Euclidean distance calculations in 320-dimensional space against aggregated centroid prototypes. This output is strictly intended for scientific evaluation and dermatological workflow support, and does not replace certified pathological examination, dermatoscope histology, or clinical surgical consultation.
                </p>
              </div>

              {/* Error Notification */}
              {downloadErr && (
                <div className="p-3.5 rounded-[16px] bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2 break-words">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{downloadErr}</span>
                </div>
              )}

            </div>

          </SpatialPanel>

          {/* FLOATING ACTION TOOLBAR AT BOTTOM */}
          <div className="spatial-panel flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-5 rounded-[22px] sm:rounded-[26px] w-full max-w-full min-w-0 box-border">
            <SpatialButton
              variant="secondary"
              size="md"
              icon={ArrowLeft}
              className="w-full sm:w-auto justify-center"
              onClick={() => {
                setActiveTab('explainability');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Back to Explainability Studio
            </SpatialButton>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <SpatialButton
                variant="primary"
                size="md"
                icon={Activity}
                className="w-full sm:w-auto justify-center"
                onClick={() => {
                  setActiveTab('analyze');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                New Specimen Scan
              </SpatialButton>

              <SpatialButton
                variant="teal"
                size="md"
                icon={Download}
                className="w-full sm:w-auto justify-center"
                disabled={downloading}
                onClick={handleDownloadPdf}
              >
                {downloading ? 'Compiling PDF Dossier...' : 'Export Publication PDF'}
              </SpatialButton>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
