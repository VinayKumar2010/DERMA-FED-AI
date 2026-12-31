import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Camera,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Layers,
  Info,
  ShieldCheck,
  Cpu,
  Activity,
  Crosshair,
  Eye,
  FileText,
} from 'lucide-react';
import {
  SpatialButton,
  SpatialToolbar,
  SpatialPanel,
} from '../components/spatial';
import { analyzeImage, explainImage } from '../api/client';
import {
  validateClientImageFile,
  inspectLoadedImageQuality,
} from '../utils/imageValidation';
import { getUserErrorMessage } from '../utils/userMessages';
import SpatialLensModal from '../components/SpatialLensModal';
import DomainValidationBanner from '../components/DomainValidationBanner';
import PrototypeDistanceBarChart, {
  formatScientificDistance,
} from '../components/PrototypeDistanceBarChart';
import { PATIENT_EXPLANATIONS, NEXT_STEPS_GUIDANCE } from '../data/clinicalKnowledge';

/**
 * Seven HAM10000 Diagnostic Classes Reference
 */
const HAM10000_CLASSES = [
  { code: 'MEL', name: 'Melanoma', type: 'Malignant Neoplasm' },
  { code: 'NV', name: 'Melanocytic Nevus', type: 'Benign Melanocytic' },
  { code: 'BCC', name: 'Basal Cell Carcinoma', type: 'Malignant Carcinoma' },
  { code: 'AKIEC', name: 'Actinic Keratosis / Intraepithelial Carcinoma', type: 'Pre-Malignant' },
  { code: 'BKL', name: 'Benign Keratosis-like Lesions', type: 'Benign Lesion' },
  { code: 'DF', name: 'Dermatofibroma', type: 'Benign Fibroma' },
  { code: 'VASC', name: 'Vascular Lesions', type: 'Benign Vascular' },
];

export default function Analyze({
  setActiveTab,
  activeFile,
  setActiveFile,
  analysisData,
  setAnalysisData,
  domainRejection,
  setDomainRejection,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showSpatialLens, setShowSpatialLens] = useState(false);
  const [loadingStep, setLoadingStep] = useState(1);
  const [qualityAdvisories, setQualityAdvisories] = useState([]);

  // Grad-CAM preview state
  const [gradcamPreview, setGradcamPreview] = useState(null);
  const [loadingGradcam, setLoadingGradcam] = useState(false);
  const [activeImageMode, setActiveImageMode] = useState('original'); // 'original' | 'overlay' | 'heatmap'

  // Refs to native hidden file and camera inputs
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // Synchronize preview URL whenever activeFile changes
  useEffect(() => {
    if (activeFile) {
      const objectUrl = URL.createObjectURL(activeFile);
      setPreviewUrl(objectUrl);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    } else {
      setPreviewUrl(null);
      setGradcamPreview(null);
    }
  }, [activeFile]);

  // Clear stale Grad-CAM preview immediately whenever specimen file changes
  useEffect(() => {
    setGradcamPreview(null);
    setActiveImageMode('original');
  }, [activeFile]);

  // When analysis completes, fetch aligned un-mirrored Grad-CAM overlay
  useEffect(() => {
    if (analysisData && activeFile && !gradcamPreview && !loadingGradcam) {
      let isMounted = true;
      setLoadingGradcam(true);
      explainImage(activeFile, analysisData.pred_class_idx)
        .then((res) => {
          if (isMounted) {
            setGradcamPreview(res);
          }
        })
        .catch(() => {
          // Silent fallback if explainability is pending
        })
        .finally(() => {
          if (isMounted) {
            setLoadingGradcam(false);
          }
        });
      return () => {
        isMounted = false;
      };
    }
  }, [analysisData, activeFile]);

  // Risk categorization helper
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

  /**
   * Handle File Selection with Full Validation & Input Reset
   */
  const handleFileSelection = (file) => {
    const check = validateClientImageFile(file);
    if (!check.valid) {
      setError(check.error);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      return;
    }

    setError(null);
    setQualityAdvisories([]);
    setAnalysisData(null);
    setGradcamPreview(null);
    setActiveImageMode('original');
    setActiveFile(file);

    // Reset file & camera input values so user can re-select the identical image if desired
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
    }
  };

  /**
   * Execute Real Python Backend Inference
   */
  const runInference = async (fileToAnalyze = activeFile) => {
    if (!fileToAnalyze || loading) return;

    setError(null);
    setGradcamPreview(null);
    setActiveImageMode('original');
    setLoading(true);
    setLoadingStep(1);

    const stepTimer = setInterval(() => {
      setLoadingStep((prev) => (prev < 3 ? prev + 1 : prev));
    }, 350);

    try {
      if (setDomainRejection) setDomainRejection(null);
      const result = await analyzeImage(fileToAnalyze);
      clearInterval(stepTimer);
      setAnalysisData(result);
    } catch (err) {
      clearInterval(stepTimer);
      setAnalysisData(null);
      setGradcamPreview(null);
      if (err?.isDomainRejection && setDomainRejection) {
        setDomainRejection({
          status: err.status || 422,
          message: err.detailText || err.message,
          domainValidation: err.domainValidation,
        });
        setError(null);
      } else {
        if (setDomainRejection) setDomainRejection(null);
        setError(getUserErrorMessage(err, { action: 'analyze' }));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const loadSample = async (filename) => {
    try {
      setError(null);
      const res = await fetch(`/${filename}`);
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.startsWith('image/')) {
        throw new Error('The sample image could not be loaded right now. Please try uploading an image from your device.');
      }
      const blob = await res.blob();
      const sampleFile = new File([blob], filename, { type: blob.type || 'image/jpeg' });
      handleFileSelection(sampleFile);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'sample' }));
    }
  };

  const handleReset = () => {
    setActiveFile(null);
    setAnalysisData(null);
    if (setDomainRejection) setDomainRejection(null);
    setPreviewUrl(null);
    setGradcamPreview(null);
    setQualityAdvisories([]);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
    }
  };

  const riskInfo = analysisData ? getRiskInfo(analysisData.pred_code) : null;

  // Active displayed viewport image source
  const currentViewportImage =
    activeImageMode === 'overlay' && gradcamPreview?.overlay_b64
      ? gradcamPreview.overlay_b64
      : activeImageMode === 'heatmap' && gradcamPreview?.heatmap_b64
      ? gradcamPreview.heatmap_b64
      : previewUrl;

  return (
    <div className="flex-1 flex flex-col pt-16 sm:pt-24 lg:pt-[90px] pb-28 sm:pb-24 lg:pb-8 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1680px] min-w-0 box-border mx-auto">
      
      {/* Hidden Native File & Camera Inputs for Android / iOS / Desktop */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/jpg"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileSelection(e.target.files[0]);
          }
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileSelection(e.target.files[0]);
          }
        }}
      />

      {/* =========================================================================
          SPATIAL DIAGNOSTIC WORKSTATION (Master Floating Display Window)
          ========================================================================= */}
      <section className="relative w-full my-auto">
        <div className="spatial-window">
          
          {/* Integrated Browser-Style Spatial Toolbar */}
          <SpatialToolbar
            className="rounded-t-[24px]"
            title="derma-fed.spatial // diagnostic-workbench"
            statusBadge="CALIBRATED (256×256 RGB)"
            leftControls={
              <div className="flex items-center gap-2 text-[11px] font-mono text-white">
                <Camera className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span className="font-bold tracking-wider uppercase hidden sm:inline">
                  DERMOSCOPIC OPTICAL GANTRY
                </span>
              </div>
            }
          >
            <div className="hidden sm:flex items-center gap-2 text-[10.5px] font-mono text-white">
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/35 flex items-center gap-1.5">
                <Cpu className="w-3 h-3 text-[#7DD3FC]" />
                <span>MobileViT Backbone</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/35 flex items-center gap-1.5">
                <Layers className="w-3 h-3 text-[#BAE6FD]" />
                <span>320-D Centroid Space</span>
              </span>
            </div>
          </SpatialToolbar>

          {/* Main Workstation Interior: Balanced Dual-Column Clinical Workstation (48% Left / 52% Right) */}
          <div className="p-3 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-[12fr_13fr] gap-5 lg:gap-8 items-start min-w-0">
            
            {/* ===================================================================
                LEFT COLUMN — CLINICAL IMAGE WORKSPACE (~48% Desktop Content Width)
                1. Uploaded Dermoscopic Image Viewer (Optical / Grad-CAM / Heatmap)
                2. Optical Quality & Specimen Telemetry
                3. Grad-CAM Visual Attention (Desktop)
                4. Image Inspection Controls (Desktop)
                =================================================================== */}
            <div className="w-full max-w-full min-w-0 space-y-4 lg:sticky lg:top-24 self-start">
              
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] sm:text-[13px] font-bold text-[#FFFFFF] flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-[#C5A878] shrink-0" />
                  <span>Dermoscopic Optical Examination Viewport</span>
                </span>
                
                {/* Visual Viewport Mode Switcher when Grad-CAM is ready */}
                {gradcamPreview && (
                  <div className="flex items-center gap-1 p-1 rounded-full bg-black/40 border border-white/[0.10] text-[10px] font-mono">
                    <button
                      type="button"
                      onClick={() => setActiveImageMode('original')}
                      className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                        activeImageMode === 'original'
                          ? 'bg-white/20 text-white font-bold'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      Optical
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageMode('overlay')}
                      className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                        activeImageMode === 'overlay'
                          ? 'bg-[#70B9C4]/30 text-[#70B9C4] font-bold'
                          : 'text-white/60 hover:text-[#70B9C4]'
                      }`}
                    >
                      Grad-CAM
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageMode('heatmap')}
                      className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                        activeImageMode === 'heatmap'
                          ? 'bg-[#C5A878]/30 text-[#C5A878] font-bold'
                          : 'text-white/60 hover:text-[#C5A878]'
                      }`}
                    >
                      Heatmap
                    </button>
                  </div>
                )}
              </div>

              {/* Optical Scanner Chamber Frame */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative min-h-[300px] sm:min-h-[380px] lg:min-h-[460px] rounded-[24px] flex flex-col items-center justify-center transition-all duration-300 spatial-card overflow-hidden ${
                  isDragging
                    ? '!border-[#C5A878] shadow-[0_0_40px_rgba(197,168,120,0.30)]'
                    : ''
                }`}
              >
                {/* Optical Reticle Lines */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-25">
                  <div className="w-full h-[1px] bg-[#70B9C4]" />
                  <div className="h-full w-[1px] bg-[#70B9C4] absolute" />
                  <div className="w-28 h-28 rounded-full border border-white/30 absolute" />
                </div>

                {!previewUrl ? (
                  /* STATE 1: EMPTY DROPZONE + DUAL GALLERY / CAMERA PICKER */
                  <div className="text-center space-y-5 max-w-md p-5 sm:p-8 z-10 w-full">
                    
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="relative mx-auto w-16 h-16 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-[#C5A878] shadow-inner group cursor-pointer transition-all duration-200"
                    >
                      <Upload className="w-7 h-7 text-[#C5A878] transition-transform duration-200 group-hover:-translate-y-0.5" />
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-[17px] sm:text-[18px] font-bold text-[#FFFFFF] tracking-tight">
                        Drop Dermoscopic Scan
                      </h3>
                      <p className="text-[12.5px] sm:text-[13px] text-[#9BAAB5] leading-relaxed">
                        Select a clinical dermoscopy photograph or capture directly with your camera.
                      </p>
                      <div className="text-[10px] font-mono text-[#C5A878] pt-0.5">
                        SUPPORTS: JPEG • PNG • WEBP (UP TO 10MB)
                      </div>
                    </div>

                    {/* Dual Action Buttons: Gallery Picker + Camera Capture (Touch-friendly 44px+) */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[46px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#70B9C4]/25 to-[#70B9C4]/15 hover:from-[#70B9C4]/35 hover:to-[#70B9C4]/25 border border-[#70B9C4]/50 text-white font-sans font-semibold text-xs tracking-wide shadow-[0_2px_12px_rgba(112,185,196,0.25)] transition-all cursor-pointer active:scale-95"
                      >
                        <Upload className="w-4 h-4 text-[#70B9C4]" />
                        <span>Browse Gallery / Files</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="min-h-[46px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.16] text-[#C5A878] font-sans font-semibold text-xs tracking-wide shadow-sm transition-all cursor-pointer active:scale-95"
                      >
                        <Camera className="w-4 h-4 text-[#C5A878]" />
                        <span>Take Photo (Camera)</span>
                      </button>
                    </div>

                    {/* Benchmark Clinical Demo Samples */}
                    <div className="pt-4 border-t border-white/[0.06] space-y-2.5">
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-[#C5A878] uppercase tracking-wider">
                        <span>Benchmark Test Specimens</span>
                        <span className="text-[#9BAAB5]">Instant Load</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* Sample 1: NV (Authentic CC-BY Dermoscopic Specimen: ISIC_0079358) */}
                        <button
                          type="button"
                          onClick={() => loadSample('demo_sample_1.jpg')}
                          className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-all text-left cursor-pointer group"
                        >
                          <div className="w-8 h-8 rounded-xl bg-black/40 border border-white/[0.10] flex items-center justify-center text-[#C5A878] font-bold font-mono text-xs group-hover:scale-105 transition-transform">
                            NV
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[12px] font-semibold text-[#FFFFFF] group-hover:text-[#C5A878] transition-colors leading-tight">
                              Nevus Specimen
                            </span>
                            <span className="text-[10px] text-[#70B9C4] font-mono mt-0.5">
                              Benign • ISIC HIBA CC-BY
                            </span>
                          </div>
                        </button>

                        {/* Sample 2: MEL (Authentic CC-BY Dermoscopic Specimen: ISIC_0095134) */}
                        <button
                          type="button"
                          onClick={() => loadSample('demo_sample_2.jpg')}
                          className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 transition-all text-left cursor-pointer group"
                        >
                          <div className="w-8 h-8 rounded-xl bg-black/40 border border-rose-500/30 flex items-center justify-center text-rose-400 font-bold font-mono text-xs group-hover:scale-105 transition-transform">
                            MEL
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[12px] font-semibold text-[#FFFFFF] group-hover:text-rose-400 transition-colors leading-tight">
                              Melanoma Specimen
                            </span>
                            <span className="text-[10px] text-rose-400/90 font-mono mt-0.5">
                              Malignant • ISIC HIBA CC-BY
                            </span>
                          </div>
                        </button>
                      </div>
                    </div>

                  </div>
                ) : (
                  /* STATE 2: LOADED SPECIMEN WITH TELEMETRY HUD & CONTROLS */
                  <div className="w-full h-full p-4 sm:p-6 flex flex-col justify-between items-center z-10 space-y-4">
                    
                    <div className="relative w-full max-w-[420px] aspect-square rounded-[22px] overflow-hidden border border-white/[0.14] shadow-[0_0_35px_rgba(0,0,0,0.85)] bg-[#070F17] flex items-center justify-center">
                      <img
                        src={currentViewportImage}
                        alt="Dermoscopic Lesion"
                        onLoad={(e) => {
                          if (activeImageMode === 'original' && activeFile) {
                            const q = inspectLoadedImageQuality(e.currentTarget);
                            if (!q.validResolution) {
                              setActiveFile(null);
                              setAnalysisData(null);
                              setPreviewUrl(null);
                              setGradcamPreview(null);
                              setQualityAdvisories([]);
                              setError(q.error);
                              return;
                            }
                            setQualityAdvisories(q.advisories);
                          }
                        }}
                        onError={() => {
                          if (activeImageMode === 'original') {
                            setActiveFile(null);
                            setAnalysisData(null);
                            setPreviewUrl(null);
                            setGradcamPreview(null);
                            setQualityAdvisories([]);
                            setError(
                              'Image could not be decoded cleanly. Please upload an uncorrupted JPEG, PNG, or WEBP scan.'
                            );
                          }
                        }}
                        className="w-full h-full object-contain p-2 transition-all duration-300"
                      />

                      {/* Active Laser Sweep Beam */}
                      <div className="absolute inset-0 pointer-events-none">
                        <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#70B9C4] shadow-[0_0_12px_#70B9C4] animate-beam-scan opacity-90" />
                      </div>

                      {/* HUD Overlays */}
                      <div className="absolute top-2.5 left-3 text-[9.5px] font-mono text-[#C5A878] bg-black/70 px-2.5 py-0.5 rounded-full border border-white/[0.10] backdrop-blur-sm pointer-events-none">
                        VIEW: {activeImageMode.toUpperCase()}
                      </div>

                      <div className="absolute top-2.5 right-3 text-[9.5px] font-mono text-[#70B9C4] bg-black/70 px-2.5 py-0.5 rounded-full border border-white/[0.10] backdrop-blur-sm pointer-events-none">
                        OPTIC: 1.0X DERMATO
                      </div>

                      <div className="absolute bottom-2.5 left-3 text-[9.5px] font-mono text-[#9BAAB5] bg-black/75 px-2.5 py-0.5 rounded-full border border-white/[0.08] backdrop-blur-sm max-w-[200px] truncate pointer-events-none">
                        {activeFile?.name || 'specimen.png'}
                      </div>
                    </div>

                    {/* Action Controls Row (Touch friendly with Gallery & Camera triggers) */}
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2 w-full">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[44px] px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-mono text-white/80 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#70B9C4]" />
                        <span>Gallery</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="min-h-[44px] px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-mono text-[#C5A878] flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#C5A878]" />
                        <span>Camera</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleReset}
                        className="min-h-[44px] px-3.5 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-mono text-rose-300 active:scale-95 transition-all cursor-pointer"
                      >
                        Remove
                      </button>

                      {!analysisData && !loading && (
                        <button
                          type="button"
                          onClick={() => runInference(activeFile)}
                          className="min-h-[44px] flex-1 sm:flex-none px-5 py-2 rounded-full bg-gradient-to-r from-[#C5A878] to-[#9E8256] text-[#14110F] font-mono font-bold text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(197,168,120,0.35)] flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer hover:brightness-110"
                        >
                          <Sparkles className="w-4 h-4 text-[#14110F]" />
                          <span>Analyze Lesion Scan</span>
                        </button>
                      )}
                    </div>

                  </div>
                )}
              </div>

              {/* 3. Image Quality & Optical Metadata Summary (Shown when specimen is loaded) */}
              {activeFile && (
                <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                  <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.04]">
                    <div className="text-[9px] text-[#9BAAB5] uppercase">Resolution</div>
                    <div className="text-[11px] font-bold text-white mt-0.5">256 × 256</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.04]">
                    <div className="text-[9px] text-[#9BAAB5] uppercase">Color Space</div>
                    <div className="text-[11px] font-bold text-[#70B9C4] mt-0.5">sRGB 3-Chan</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.04]">
                    <div className="text-[9px] text-[#9BAAB5] uppercase">Optical Gantry</div>
                    <div className="text-[11px] font-bold text-[#C5A878] mt-0.5">1.0X Dermato</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.04]">
                    <div className="text-[9px] text-[#9BAAB5] uppercase">Normalizer</div>
                    <div className="text-[11px] font-bold text-white mt-0.5">[0, 1] Native</div>
                  </div>
                </div>
              )}

              {/* Advisory Quality Metrics Pill (Non-blocking; dark tones/gel glare tolerated) */}
              {activeFile && qualityAdvisories.length > 0 && (
                <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 text-[11px] font-mono text-amber-100/90 space-y-1">
                  {qualityAdvisories.map((msg, i) => (
                    <div key={i}>{msg}</div>
                  ))}
                  <div className="text-[10px] text-amber-200/65 italic">
                    Advisory quality feedback only — does not establish clinical or dermoscopic suitability.
                  </div>
                </div>
              )}

              {/* 4. DESKTOP GRAD-CAM ATTENTION & INSPECTION CONTROLS (Fills previously empty left column on desktop >= 1024px) */}
              {analysisData && (
                <div className="hidden lg:block space-y-4">
                  {/* Grad-CAM Visual Attention Card */}
                  <div className="p-4 rounded-2xl bg-black/40 border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-bold text-white flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#70B9C4]" />
                        <span>Grad-CAM Visual Attention</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#70B9C4] px-2 py-0.5 rounded-full bg-[#70B9C4]/10 border border-[#70B9C4]/25">
                        Layer: backbone.final_conv
                      </span>
                    </div>

                    {loadingGradcam ? (
                      <div className="py-4 text-center text-[11px] font-mono text-[#9BAAB5]">
                        <RefreshCw className="w-3.5 h-3.5 text-[#70B9C4] animate-spin inline mr-2" />
                        Generating spatial attention heatmap...
                      </div>
                    ) : gradcamPreview ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2.5">
                          {/* Overlay Thumbnail */}
                          <div
                            onClick={() => setActiveImageMode('overlay')}
                            className={`p-1.5 rounded-xl bg-black/60 border cursor-pointer text-center space-y-1 transition-all ${
                              activeImageMode === 'overlay'
                                ? 'border-[#70B9C4] shadow-[0_0_12px_rgba(112,185,196,0.30)] ring-1 ring-[#70B9C4]/50'
                                : 'border-white/[0.08] hover:border-[#70B9C4]/40'
                            }`}
                          >
                            <div className="relative aspect-[4/3] sm:h-20 w-full overflow-hidden rounded-lg bg-[#071521]">
                              <img
                                src={gradcamPreview.overlay_b64}
                                alt="Grad-CAM Overlay"
                                className="w-full h-full object-contain"
                              />
                              {activeImageMode === 'overlay' && (
                                <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#70B9C4] shadow-[0_0_6px_#70B9C4]" />
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-white/80 block font-semibold">
                              Attention Overlay
                            </span>
                          </div>

                          {/* Raw Heatmap Thumbnail */}
                          <div
                            onClick={() => setActiveImageMode('heatmap')}
                            className={`p-1.5 rounded-xl bg-black/60 border cursor-pointer text-center space-y-1 transition-all ${
                              activeImageMode === 'heatmap'
                                ? 'border-[#C5A878] shadow-[0_0_12px_rgba(197,168,120,0.30)] ring-1 ring-[#C5A878]/50'
                                : 'border-white/[0.08] hover:border-[#C5A878]/40'
                            }`}
                          >
                            <div className="relative aspect-[4/3] sm:h-20 w-full overflow-hidden rounded-lg bg-[#071521]">
                              <img
                                src={gradcamPreview.heatmap_b64}
                                alt="Grad-CAM Heatmap"
                                className="w-full h-full object-contain"
                              />
                              {activeImageMode === 'heatmap' && (
                                <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#C5A878] shadow-[0_0_6px_#C5A878]" />
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-white/80 block font-semibold">
                              Raw Heatmap
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-[#9BAAB5] leading-relaxed">
                          Grad-CAM activation highlights morphological features that guided the 320-D feature embedding. Click either preview above to display it in the main optical viewport.
                        </p>

                        <SpatialButton
                          size="sm"
                          variant="teal"
                          icon={ArrowRight}
                          iconPosition="right"
                          onClick={() => {
                            setActiveTab('explainability');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="w-full"
                        >
                          Open Full Grad-CAM Studio
                        </SpatialButton>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#9BAAB5]">
                        Grad-CAM activation highlights morphological features that guided the 320-D feature embedding.
                      </p>
                    )}
                  </div>

                  {/* Desktop Centroid Geometry Inspection Button & Privacy Tag */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] space-y-2">
                    <SpatialButton
                      size="md"
                      variant="secondary"
                      icon={Sparkles}
                      onClick={() => setShowSpatialLens(true)}
                      className="w-full shadow-sm"
                    >
                      Inspect 320-D Centroid Geometry
                    </SpatialButton>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#9BAAB5] px-1">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3 h-3 text-[#70B9C4]" />
                        <span>Client L2 Clipping C=1.0</span>
                      </span>
                      <span>Non-Parametric Prototype Match</span>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* ===================================================================
                RIGHT COLUMN — INFERENCE RESULTS & DIAGNOSTICS (~52% Desktop Content Width)
                1. Status Banner & Timing
                2. Predicted Lesion Class & Risk Indicator
                3. Nearest Prototype Centroid Distance Score
                4. Seven-Class Prototype Euclidean Distance Bar Graph
                5. Seven-Class Ranked Comparison
                6. Grad-CAM Visual Attention (Mobile Only)
                7. Clinical Interpretation & Recommended Protocols
                8. Centroid Inspection Controls (Mobile Only)
                =================================================================== */}
            <div className="w-full max-w-full min-w-0 space-y-4">
              
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-[13px] font-bold text-[#FFFFFF] flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#C5A878]" />
                  <span>Federated Inference Engine</span>
                </span>
                <span className="text-[10.5px] font-mono text-[#9BAAB5]">
                  Nearest-Centroid Matching
                </span>
              </div>

              {/* STATE A: LOADING INFERENCE */}
              {loading ? (
                <SpatialPanel padding="p-8 sm:p-10 text-center space-y-6">
                  <div className="relative w-16 h-16 mx-auto">
                    <div className="absolute inset-0 rounded-full border-2 border-white/[0.10] border-t-[#70B9C4] animate-spin" />
                    <div
                      className="absolute inset-2 rounded-full border-2 border-white/[0.08] border-b-[#C5A878] animate-spin"
                      style={{ animationDirection: 'reverse', animationDuration: '1.2s' }}
                    />
                    <div className="absolute inset-4 rounded-full bg-[#70B9C4]/15 flex items-center justify-center animate-pulse">
                      <Sparkles className="w-4 h-4 text-[#C5A878]" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[13px] font-bold text-[#C5A878] tracking-wider uppercase font-mono">
                      Extracting 320-D Feature Vector...
                    </div>
                    <p className="text-[12px] text-[#9BAAB5] leading-relaxed max-w-xs mx-auto">
                      Forward pass through frozen MobileViT stages and evaluating L2 Euclidean distances across 7 global federated prototype centroids.
                    </p>
                  </div>

                  {/* 3 Progressive Inference Steps */}
                  <div className="p-3.5 rounded-2xl bg-black/35 border border-white/[0.08] space-y-2 text-[11px] font-mono text-left">
                    <div className={`flex items-center gap-2 ${loadingStep >= 1 ? 'text-[#C5A878]' : 'text-[#6B7D8A]'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>1. Preprocessing 256×256 [0, 1] tensor</span>
                    </div>
                    <div className={`flex items-center gap-2 ${loadingStep >= 2 ? 'text-[#C5A878]' : 'text-[#6B7D8A]'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>2. Extracting 320-D penultimate embedding</span>
                    </div>
                    <div className={`flex items-center gap-2 ${loadingStep >= 3 ? 'text-[#C5A878]' : 'text-[#6B7D8A]'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>3. Computing Euclidean prototype distance d_c = ||z - p_c||_2</span>
                    </div>
                  </div>
                </SpatialPanel>
              ) : domainRejection ? (
                /* STATE B0: ZONE 1 NON-DERMOSCOPIC OR ZONE 2 BORDERLINE REJECTION (HTTP 422 — NO PREDICTION DISPLAYED) */
                <SpatialPanel data-testid="domain-rejection-panel" padding="p-6 space-y-4 border-rose-500/45 bg-rose-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-rose-500/25">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[10px] font-bold uppercase tracking-wider font-mono flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      <span>
                        {domainRejection.domainValidation?.zone === 2
                          ? 'Domain Suitability Unverified • Borderline Upload Blocked'
                          : 'Upload Rejected • Non-Dermoscopic Image'}
                      </span>
                    </span>
                  </div>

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

                  <div className="p-3.5 rounded-xl bg-black/40 border border-rose-500/25 space-y-1.5 text-[11.5px] font-mono text-rose-100/85">
                    <p className="leading-relaxed">
                      {domainRejection.domainValidation?.zone === 2
                        ? 'Suitability for the contact dermoscopy classification model cannot be established for this input. Lesion classification, Grad-CAM, and PDF generation remain blocked. Next step: use a suitable contact dermoscopic image.'
                        : 'Lesion classification, 7-class prototype chart, Grad-CAM explainability, and clinical dossier PDF export have been blocked so out-of-domain uploads cannot receive misleading nearest-centroid predictions.'}
                    </p>
                    {domainRejection.domainValidation?.decision_reason && (
                      <div className="text-[10.5px] text-rose-300/80 pt-1 border-t border-white/[0.06]">
                        Gate Rule Triggered: {domainRejection.domainValidation.decision_reason}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <SpatialButton
                      size="sm"
                      variant="secondary"
                      onClick={handleReset}
                    >
                      Use a Suitable Dermoscopic Image
                    </SpatialButton>
                  </div>
                </SpatialPanel>
              ) : error ? (
                /* STATE B: ERROR DISPLAY */
                <SpatialPanel padding="p-6 space-y-4 border-rose-500/30">
                  <div className="flex items-center gap-2 text-rose-400 font-semibold text-[13.5px]">
                    <AlertTriangle className="w-5 h-5 text-rose-400" />
                    <span>Inference Error</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-black/40 border border-rose-500/25">
                    <p className="text-[12px] font-mono text-rose-200 leading-relaxed whitespace-pre-line">{error}</p>
                  </div>
                  <div className="flex gap-2">
                    {activeFile && (
                      <SpatialButton
                        size="sm"
                        variant="primary"
                        onClick={() => runInference(activeFile)}
                      >
                        Retry Analysis
                      </SpatialButton>
                    )}
                    <SpatialButton
                      size="sm"
                      variant="secondary"
                      onClick={handleReset}
                    >
                      Reset
                    </SpatialButton>
                  </div>
                </SpatialPanel>
              ) : !analysisData ? (
                /* STATE C: SPECIMEN READY OR AWAITING INPUT */
                <SpatialPanel padding="p-6 sm:p-7 space-y-5">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <span className="text-[10.5px] font-mono font-bold text-[#C5A878] uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#70B9C4] shadow-[0_0_6px_#70B9C4]" />
                      <span>ENGINE READINESS</span>
                    </span>
                    <span className="text-[10px] font-mono text-[#70B9C4] bg-[#70B9C4]/15 px-2.5 py-0.5 rounded-full border border-[#70B9C4]/25">
                      {activeFile ? 'Specimen Loaded' : 'Awaiting Specimen'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-[17px] font-bold text-[#FFFFFF]">
                      {activeFile ? 'Specimen Ready for Analysis' : 'Awaiting Dermoscopic Scan'}
                    </h3>
                    <p className="text-[13px] text-[#9BAAB5] leading-relaxed">
                      {activeFile
                        ? 'Click the button below to execute MobileViT feature extraction and prototype distance matching against 7 HAM10000 classes.'
                        : 'Upload or drop a dermoscopic image to evaluate genuine Euclidean distances against federated prototype centroids.'}
                    </p>
                  </div>

                  {/* Primary Call to Action Button */}
                  {activeFile && (
                    <div className="pt-2">
                      <SpatialButton
                        size="lg"
                        variant="primary"
                        icon={Sparkles}
                        onClick={() => runInference(activeFile)}
                        className="w-full shadow-[0_0_25px_rgba(197,168,120,0.30)]"
                      >
                        Analyze Lesion Scan
                      </SpatialButton>
                    </div>
                  )}

                  {/* Mathematical Formulation Spec Box */}
                  <div className="p-4 rounded-2xl bg-black/35 border border-white/[0.08] space-y-2 text-[11px] font-mono text-[#9BAAB5]">
                    <div className="flex justify-between items-center">
                      <span>Vision Backbone:</span>
                      <span className="font-semibold text-[#FFFFFF]">MobileViT-XS (Federated)</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Embedding Space:</span>
                      <span className="font-semibold text-[#FFFFFF]">320-D Penultimate</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Prototype Matrix:</span>
                      <span className="font-semibold text-[#FFFFFF]">[7, 320] Centroids</span>
                    </div>
                    <div className="flex justify-between items-center border-t border-white/[0.06] pt-2">
                      <span>Distance Metric:</span>
                      <span className="font-semibold text-[#C5A878]">d_c = ||z(x) - p_c||_2</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-[#9BAAB5] italic flex items-center gap-2">
                    <Info className="w-3.5 h-3.5 text-[#C5A878]" />
                    <span>Zero fabricated probabilities • 100% Euclidean mathematical honesty</span>
                  </div>
                </SpatialPanel>
              ) : (
                /* ===============================================================
                   STATE D: PREDICTION RESULT INTERFACE (Order Strictly Per Part 4)
                   1. Uploaded image (Left viewport)
                   2. Predicted lesion class
                   3. Actual prototype distance score with correct terminology
                   4. Seven-Class Lesion Analysis horizontal bar chart
                   5. Grad-CAM explainability visualization
                   6. Short clinical interpretation
                   =============================================================== */
                <SpatialPanel padding="p-3.5 sm:p-6 space-y-5 sm:space-y-6">
                  
                  {/* Status Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                    {analysisData.domain_validation?.zone === 2 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C5A878]/20 border border-[#C5A878]/45 text-[#E8D5B5] text-[10px] font-bold uppercase tracking-wider font-mono flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#C5A878]" />
                        <span>Completed with Image Suitability Advisory</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#70B9C4]/15 border border-[#70B9C4]/30 text-[#70B9C4] text-[10px] font-bold uppercase tracking-wider font-mono flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#70B9C4]" />
                        <span>Inference Complete • Research Prototype</span>
                      </span>
                    )}
                    <div className="text-[10px] font-mono text-[#9BAAB5] flex items-center gap-2">
                      {analysisData.timings && (
                        <span className="text-[#C5A878]">
                          {analysisData.timings.total_inference_ms}ms
                        </span>
                      )}
                      <span>{analysisData.timestamp || 'Real-Time'}</span>
                    </div>
                  </div>

                  {/* Phase 3 OOD Dermoscopic Domain Validation Status Banner */}
                  <DomainValidationBanner domainValidation={analysisData.domain_validation} />

                  {/* -------------------------------------------------------------
                      2. PREDICTED LESION CLASS
                      ------------------------------------------------------------- */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[10.5px] font-mono text-[#C5A878] uppercase tracking-wider font-bold">
                        PREDICTED LESION CLASS
                      </span>
                      {riskInfo && (
                        <span className={`text-[9.5px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${riskInfo.color}`}>
                          {riskInfo.label}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <h2 className="text-[23px] sm:text-[26px] font-bold text-[#FFFFFF] font-sans tracking-tight">
                        {analysisData.pred_full}
                      </h2>
                      <span className="text-[14px] font-mono font-bold text-[#C5A878]">
                        ({analysisData.pred_code})
                      </span>
                    </div>
                  </div>

                  {/* -------------------------------------------------------------
                      3. PROTOTYPE DISTANCE SCORE WITH CORRECT TERMINOLOGY
                      ------------------------------------------------------------- */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-[#C5A878] uppercase">
                      <span>Nearest Prototype Distance</span>
                      <span className="text-[#9BAAB5]">||z(x) - p_c||_2 (320-D)</span>
                    </div>

                    <div className="flex items-baseline justify-between flex-wrap gap-2">
                      <div className="text-[18px] sm:text-[20px] font-mono font-bold text-[#FFFFFF]">
                        d = {analysisData.pred_dist < 0.001 ? formatScientificDistance(analysisData.pred_dist, 'math') : analysisData.pred_dist.toFixed(6)}
                      </div>
                      {(analysisData.relative_proximity ?? analysisData.relative_similarity) !== undefined && (
                        <div className="text-[11.5px] font-mono text-[#70B9C4] font-semibold">
                          {(analysisData.relative_proximity ?? analysisData.relative_similarity).toFixed(1)}% Relative Prototype Proximity
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono border-t border-white/[0.06] pt-1.5 min-w-0">
                      <span className="text-white/55">Separation Margin Δd (d₂ − d₁):</span>
                      <span className="text-[#C5A878] font-bold">
                        +{(() => {
                          const margin =
                            analysisData.separation_margin !== undefined
                              ? analysisData.separation_margin
                              : analysisData.rankings && analysisData.rankings.length >= 2
                              ? analysisData.rankings[1].distance - analysisData.rankings[0].distance
                              : 0;
                          return margin < 0.001 && margin > 0 ? margin.toExponential(3) : margin.toFixed(6);
                        })()}
                      </span>
                    </div>

                    <div className="text-[9.5px] font-mono text-white/55">
                      Un-calibrated L2 hypersphere geometry (not a calibrated clinical probability or diagnosis)
                    </div>

                    {analysisData.rankings && analysisData.rankings.length >= 2 && (
                      <div className="p-2.5 rounded-xl bg-white/[0.03] border border-[#C5A878]/25 text-[10px] font-mono text-white/75 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[#E8D5B5] font-semibold">
                          <span>
                            Nearest vs. Runner-Up: #{1} {analysisData.rankings[0].code} (d={analysisData.rankings[0].distance.toFixed(4)}) vs. #{2} {analysisData.rankings[1].code} (d={analysisData.rankings[1].distance.toFixed(4)})
                          </span>
                          {analysisData.is_dual_model && (
                            <span className="px-2 py-0.5 rounded-full bg-[#C5A878]/20 text-[#E8D5B5] border border-[#C5A878]/35 text-[9px]">
                              A1 Research (Exp 3 Clf + B5 OOD)
                            </span>
                          )}
                        </div>
                        <div className="text-white/55">
                          {analysisData.model_metadata?.closed_set_note ||
                            'Closed-set 7-class prototype matching forces every accepted scan into HAM10000 classes; external non-HAM10000 accuracy is limited (B5 binary external range 55.5%–73.6%).'}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* -------------------------------------------------------------
                      PREMIUM 7-CLASS PROTOTYPE DISTANCE VERTICAL BAR GRAPH
                      Exact 7 HAM10000 classes, genuine Euclidean distances, predicted class highlighted
                      ------------------------------------------------------------- */}
                  <PrototypeDistanceBarChart analysisData={analysisData} />

                  {/* -------------------------------------------------------------
                      4. SEVEN-CLASS LESION ANALYSIS HORIZONTAL RANKING BREAKDOWN
                      ------------------------------------------------------------- */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13px] font-bold text-[#FFFFFF] flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-[#C5A878]" />
                        <span>Seven-Class Lesion Analysis</span>
                      </h3>
                      <span className="text-[9.5px] font-mono text-[#70B9C4]">
                        Euclidean Metric (L2)
                      </span>
                    </div>

                    {/* Chart Container */}
                    <div className="space-y-2 font-mono text-[11px]">
                      {analysisData.rankings.map((item) => {
                        const isRank1 = item.rank === 1;
                        const minDistance = Math.min(...analysisData.distances);
                        const maxDistance = Math.max(...analysisData.distances);
                        const range = maxDistance - minDistance || 1.0;
                        
                        // Relative proximity percentage: Rank 1 is 100%, furthest is scaled
                        const proximityWidth = Math.max(
                          18,
                          Math.min(100, Math.round((1.0 - (item.distance - minDistance) / range) * 100))
                        );

                        return (
                          <div
                            key={item.code}
                            className={`p-2.5 rounded-xl border transition-all ${
                              isRank1
                                ? 'bg-[#C5A878]/15 border-[#C5A878]/60 shadow-[0_0_15px_rgba(197,168,120,0.20)]'
                                : 'bg-black/25 border-white/[0.06] hover:border-white/[0.12]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5 mb-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`shrink-0 text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                                    isRank1
                                      ? 'bg-[#C5A878] text-black font-extrabold'
                                      : 'bg-white/10 text-[#9BAAB5]'
                                  }`}
                                >
                                  #{item.rank}
                                </span>
                                <span className={`truncate font-sans text-[11px] sm:text-[12px] ${isRank1 ? 'text-white font-bold' : 'text-white/85'}`}>
                                  {item.full_name}
                                </span>
                                <span className="shrink-0 text-[9.5px] sm:text-[10px] text-[#C5A878]/90 font-mono">
                                  ({item.code})
                                </span>
                              </div>

                              <span className={`shrink-0 font-mono text-[10.5px] sm:text-[11px] ${isRank1 ? 'text-[#C5A878] font-bold' : 'text-[#9BAAB5]'}`}>
                                d = {item.distance < 0.001 && item.distance > 0 ? formatScientificDistance(item.distance, 'math') : item.distance.toFixed(6)}
                              </span>
                            </div>

                            {/* Horizontal Proximity Bar */}
                            <div className="w-full bg-black/50 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${
                                  isRank1
                                    ? 'bg-gradient-to-r from-[#70B9C4] to-[#C5A878] shadow-[0_0_8px_#C5A878]'
                                    : 'bg-white/20'
                                }`}
                                style={{ width: `${proximityWidth}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Scientific Non-Parametric Methodology Note */}
                    <div className="text-[10px] text-[#9BAAB5] leading-relaxed italic bg-black/30 p-2.5 rounded-xl border border-white/[0.06] flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#C5A878] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-white not-italic">Non-Parametric Centroid Matching:</strong> Distances represent true L2 Euclidean distance d_c = ||z(x) - p_c||_2 in 320-D MobileViT-XS feature space against federated prototype centroids. Lower distance indicates closer prototype alignment.
                      </span>
                    </div>
                  </div>

                  {/* -------------------------------------------------------------
                      5. GRAD-CAM EXPLAINABILITY VISUALIZATION (Mobile Only)
                      On desktop (>= 1024px), Grad-CAM renders in the left column under the image.
                      On mobile (< 1024px), it renders here after the 7-class chart and rankings.
                      ------------------------------------------------------------- */}
                  <div className="block lg:hidden p-3.5 rounded-2xl bg-black/40 border border-white/[0.08] space-y-3 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <span className="text-[12px] font-bold text-white flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#70B9C4]" />
                        <span>Grad-CAM Visual Attention</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#70B9C4]">
                        Layer: backbone.final_conv
                      </span>
                    </div>

                    {loadingGradcam ? (
                      <div className="py-3 text-center text-[11px] font-mono text-[#9BAAB5]">
                        <RefreshCw className="w-3.5 h-3.5 text-[#70B9C4] animate-spin inline mr-2" />
                        Generating spatial attention heatmap...
                      </div>
                    ) : gradcamPreview ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div
                            onClick={() => setActiveImageMode('overlay')}
                            className="p-1 rounded-xl bg-black/50 border border-white/[0.08] hover:border-[#70B9C4]/50 cursor-pointer text-center space-y-1 transition-all"
                          >
                            <img
                              src={gradcamPreview.overlay_b64}
                              alt="Grad-CAM Overlay"
                              className="w-full h-24 object-contain rounded-lg bg-[#071521]"
                            />
                            <span className="text-[9.5px] font-mono text-white/70 block">
                              Attention Overlay
                            </span>
                          </div>
                          <div
                            onClick={() => setActiveImageMode('heatmap')}
                            className="p-1 rounded-xl bg-black/50 border border-white/[0.08] hover:border-[#C5A878]/50 cursor-pointer text-center space-y-1 transition-all"
                          >
                            <img
                              src={gradcamPreview.heatmap_b64}
                              alt="Grad-CAM Heatmap"
                              className="w-full h-24 object-contain rounded-lg bg-[#071521]"
                            />
                            <span className="text-[9.5px] font-mono text-white/70 block">
                              Raw Activation Heatmap
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#9BAAB5]">
                        Grad-CAM activation highlights morphological features that guided the 320-D feature embedding.
                      </p>
                    )}

                    <SpatialButton
                      size="sm"
                      variant="teal"
                      icon={ArrowRight}
                      iconPosition="right"
                      onClick={() => {
                        setActiveTab('explainability');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-full"
                    >
                      Open Full Grad-CAM Studio
                    </SpatialButton>
                  </div>

                  {/* -------------------------------------------------------------
                      6. SHORT CLINICAL INTERPRETATION
                      Histological Profile & Recommended Protocol
                      ------------------------------------------------------------- */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-black/40 border border-white/[0.08] space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-bold text-white">
                      <FileText className="w-3.5 h-3.5 text-[#C5A878]" />
                      <span>Clinical Interpretation</span>
                    </div>

                    <p className="text-[11.5px] text-[#DCD3CB] leading-relaxed">
                      {PATIENT_EXPLANATIONS[analysisData.pred_code] ||
                        'Morphologic patterns align most closely with the nearest federated prototype centroid.'}
                    </p>

                    <div className="pt-1 border-t border-white/[0.06] space-y-1">
                      <span className="text-[10px] font-mono text-[#C5A878] uppercase font-semibold">
                        Recommended Next Protocol:
                      </span>
                      <ul className="text-[11px] text-[#9BAAB5] space-y-1 list-disc pl-4 leading-relaxed">
                        {(NEXT_STEPS_GUIDANCE[analysisData.pred_code] || [
                          'Review dermoscopic feature concordance with clinical findings.',
                          'Consult a qualified dermatologist for definitive biopsy evaluation.',
                        ]).map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Centroid Inspection Button (Mobile Only) */}
                  <div className="block lg:hidden space-y-2 pt-1">
                    <SpatialButton
                      size="md"
                      variant="secondary"
                      icon={Sparkles}
                      onClick={() => setShowSpatialLens(true)}
                      className="w-full"
                    >
                      Inspect 320-D Centroid Geometry
                    </SpatialButton>
                  </div>

                </SpatialPanel>
              )}

            </div>

          </div>

          {/* Window Status Footer Bar */}
          <div className="lab-header-bar rounded-b-[24px] px-5 sm:px-7 py-3 border-t border-[var(--glass-border)] flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono text-white">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>CLIENT L2 CLIPPING C=1.0 • FEDERATED NEAREST-CENTROID MATCHING</span>
            </div>
            <div className="text-[11px] font-bold text-[#BAE6FD]">
              ACADEMIC RESEARCH WORKSTATION
            </div>
          </div>

        </div>
      </section>

      {/* Spatial Lens Modal */}
      <SpatialLensModal
        isOpen={showSpatialLens}
        onClose={() => setShowSpatialLens(false)}
        analysisData={analysisData}
        activeFile={activeFile}
      />

    </div>
  );
}
