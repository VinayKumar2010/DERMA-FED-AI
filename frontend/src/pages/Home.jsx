import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Activity,
  CheckCircle2,
  Sparkles,
  Image as ImageIcon,
  Camera,
  ShieldCheck,
  BarChart3,
  Brain,
  ChevronRight,
  ArrowRight,
  Upload,
  RefreshCw,
  X,
} from 'lucide-react';
import { analyzeImage } from '../api/client';
import SkinAnatomyCutawaySvg from '../components/SkinAnatomyCutawaySvg';
import {
  validateClientImageFile,
  inspectLoadedImageQuality,
} from '../utils/imageValidation';
import { getUserErrorMessage } from '../utils/userMessages';

/**
 * Home — Spatial Laboratory Dashboard
 *
 * Skin Intelligence anatomical reference panel (original vector schematic SVG) paired
 * with the Skin Lesion Analysis Workspace (upload, Gallery/Camera, sample load, Analyze CTA)
 * and three translucent "Powerful Features" navigation cards.
 */
export default function Home({
  setActiveTab,
  activeFile,
  setActiveFile,
  analysisData,
  setAnalysisData,
  setDomainRejection,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [analysisStep, setAnalysisStep] = useState(1);
  const [activeLayer, setActiveLayer] = useState('epidermis');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [imageDims, setImageDims] = useState(null);
  const [qualityAdvisories, setQualityAdvisories] = useState([]);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const stageRef = useRef(null);

  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (activeFile) {
      const objectUrl = URL.createObjectURL(activeFile);
      setPreviewUrl(objectUrl);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    } else {
      setPreviewUrl(null);
      setImageDims(null);
    }
  }, [activeFile]);

  const handleStageMouseMove = (e) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: y * -7,
      y: x * 9,
    });
  };

  const handleStageMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const anatomicalStrata = [
    {
      id: 'epidermis',
      category: 'principal',
      name: '1. Epidermis',
      sub: 'Stratum Corneum & Basale',
      depth: 'Approx. 0.05–0.15 mm*',
      desc: 'Protective stratified squamous epithelial barrier at skin surface (site-dependent).',
    },
    {
      id: 'dermis',
      category: 'principal',
      name: '2. Dermis',
      sub: 'Papillary & Reticular Matrix',
      depth: 'Approx. 0.15–3.0 mm*',
      desc: 'Interwoven collagen fibers, capillary loops, sebaceous gland & hair follicle.',
    },
    {
      id: 'hypodermis',
      category: 'principal',
      name: '3. Hypodermis',
      sub: 'Subcutaneous Adipose Tissue',
      depth: 'Approx. 3.0–10 mm*',
      desc: 'Deep adipose lipid lobules providing structural cushioning and neurovascular support.',
    },
    {
      id: 'melanocyte',
      category: 'cellular',
      name: 'Melanocytes',
      sub: 'Basal Epidermis (Stratum Basale)',
      depth: 'Basal epidermis cells',
      desc: 'Individual dendritic pigment-producing cells situated inside the basal epidermis.',
    },
  ];

  const principalLayers = anatomicalStrata.filter((s) => s.category === 'principal');
  const basalCellFeature = anatomicalStrata.find((s) => s.id === 'melanocyte');

  const currentStratum =
    anatomicalStrata.find((s) => s.id === activeLayer) || anatomicalStrata[0];

  const handleFile = (file) => {
    const check = validateClientImageFile(file);
    if (!check.valid) {
      setAnalysisError(check.error);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      return;
    }
    setAnalysisError(null);
    setQualityAdvisories([]);
    setImageDims(null);
    if (setAnalysisData) {
      setAnalysisData(null);
    }
    if (setActiveFile) {
      setActiveFile(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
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
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const loadSampleSpecimen = async (
    samplePath = '/demo_sample_1.jpg',
    sampleName = 'ISIC_0079358_nv_hiba.jpg'
  ) => {
    try {
      setAnalysisError(null);
      const res = await fetch(samplePath);
      if (!res.ok) throw new Error('Specimen not accessible');
      const blob = await res.blob();
      const testFile = new File([blob], sampleName, { type: blob.type || 'image/jpeg' });
      handleFile(testFile);
    } catch {
      setAnalysisError('Could not load sample dermoscopic specimen.');
    }
  };

  const handleClearImage = () => {
    setPreviewUrl(null);
    if (setActiveFile) {
      setActiveFile(null);
    }
    if (setAnalysisData) {
      setAnalysisData(null);
    }
    if (setDomainRejection) {
      setDomainRejection(null);
    }
    setImageDims(null);
    setQualityAdvisories([]);
    setAnalysisError(null);
    setIsAnalyzing(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleStartAnalysis = async () => {
    if (!activeFile && !previewUrl) {
      setActiveTab('analyze');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisStep(1);

    const stepTimer = setInterval(() => {
      setAnalysisStep((prev) => (prev < 3 ? prev + 1 : prev));
    }, 450);

    try {
      if (activeFile) {
        if (setDomainRejection) setDomainRejection(null);
        const result = await analyzeImage(activeFile);
        if (setAnalysisData) {
          setAnalysisData(result);
        }
      }
      clearInterval(stepTimer);
      setActiveTab('analyze');
    } catch (err) {
      clearInterval(stepTimer);
      if (setAnalysisData) setAnalysisData(null);
      if (err?.isDomainRejection && setDomainRejection) {
        setDomainRejection({
          status: err.status || 422,
          message: err.detailText || err.message,
          domainValidation: err.domainValidation,
        });
        setActiveTab('analyze');
      } else {
        if (setDomainRejection) setDomainRejection(null);
        setAnalysisError(getUserErrorMessage(err, { action: 'analyze' }));
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Bottom strip status — strictly honest (real inference OR selected histological stratum)
  const predFullName = analysisData?.pred_full || analysisData?.prediction?.class_name;
  const predShortCode = analysisData?.pred_code || analysisData?.prediction?.class_code;
  const predDistVal = analysisData?.pred_dist ?? analysisData?.prediction?.distance;
  const hasRealPrediction = Boolean(predFullName);
  const bottomStripTitle = hasRealPrediction
    ? `${predFullName} (${predShortCode})`
    : currentStratum.name;
  const bottomStripSubtitle = hasRealPrediction
    ? `Nearest Prototype Distance: ${Number(predDistVal).toFixed(4)} — Click Analyze Specimen for full dossier.`
    : `${currentStratum.sub} — ${currentStratum.desc}`;

  const featureCards = [
    {
      title: 'AI Skin Lesion Analysis',
      description: 'Multi-class model for skin lesion classification and prototype distance matching.',
      icon: BarChart3,
      targetTab: 'analyze',
    },
    {
      title: 'Explainable AI with Grad-CAM',
      description: 'Visual insights for transparent attribution and reliable inspection.',
      icon: Brain,
      targetTab: 'explainability',
    },
    {
      title: 'Privacy-Preserving Federated Learning',
      description: 'Collaborative model training across 4 simulated nodes without exposing raw scans.',
      icon: ShieldCheck,
      targetTab: 'research',
    },
  ];

  return (
    <div className="flex-1 w-full max-w-[1580px] mx-auto box-border px-4 sm:px-7 lg:px-8 pt-20 sm:pt-[86px] pb-8 flex flex-col">
      <div className="w-full my-auto flex flex-col gap-6 lg:gap-7">

      {/* =========================================================================
          MAIN TWO-PANEL ROW (COMPACT LANDSCAPE PROPORTIONS MATCHING IMAGE 2)
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">

        {/* ---------------------------------------------------------------------
            LEFT PANEL: SKIN INTELLIGENCE
            --------------------------------------------------------------------- */}
        <section
          ref={stageRef}
          onMouseMove={handleStageMouseMove}
          onMouseLeave={handleStageMouseLeave}
          aria-label="Skin Intelligence Anatomical Reference"
          className="lg:col-span-6 spatial-window overflow-hidden flex flex-col justify-between lg:min-h-[438px]"
        >
          {/* Compact Header */}
          <div className="lab-header-bar px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] shadow-[0_0_12px_#38BDF8] shrink-0" />
              <h1 className="text-[15.5px] sm:text-[17.5px] font-bold text-white tracking-tight whitespace-nowrap">
                Skin Intelligence
              </h1>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white/12 border border-white/40 text-[10.5px] sm:text-[11.5px] font-semibold text-[#E0F2FE] backdrop-blur-md shadow-sm shrink-0">
              <Box className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="sm:hidden">Non-Diagnostic</span>
              <span className="hidden sm:inline">Vector Schematic • Non-Diagnostic</span>
            </div>
          </div>

          {/* Center Visualization Stage: Original Inline Vector Cutaway + Structured Reference */}
          <div className="relative flex-1 grid grid-cols-1 sm:grid-cols-12 items-center px-3.5 sm:px-5 py-2 gap-3 sm:gap-3 min-h-[210px] sm:min-h-[260px]">

            {/* Left 7 Cols: Original Vector Skin Anatomy Cutaway SVG */}
            <div className="sm:col-span-7 relative flex items-center justify-center h-full min-h-[195px] sm:min-h-[250px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div
                  className="w-[320px] h-[220px] rounded-full blur-2xl opacity-65"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.45) 0%, rgba(14, 165, 233, 0.18) 55%, transparent 80%)',
                  }}
                />
              </div>

              <div
                className="relative z-10 w-full flex items-center justify-center transition-transform duration-200 ease-out motion-reduce:transform-none"
                style={{
                  transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                  transformStyle: 'preserve-3d',
                }}
              >
                <SkinAnatomyCutawaySvg activeLayer={activeLayer} />
              </div>
            </div>

            {/* Right 5 Cols: Three Principal Layers + Basal Cellular Feature + Disclaimer */}
            <div className="sm:col-span-5 relative flex flex-col justify-center gap-2 pl-0 sm:pl-1">
              <div className="text-[9.5px] font-mono uppercase tracking-[0.08em] text-[#7DD3FC] px-1">
                Three Principal Illustrated Layers
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-col gap-1.5">
                {principalLayers.map((layer) => {
                  const isSelected = activeLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setActiveLayer(layer.id)}
                      aria-pressed={isSelected}
                      className={`group/item flex items-center gap-2 text-left min-h-[40px] sm:min-h-0 py-1 px-2 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#38BDF8]/18 border-[#7DD3FC]/55'
                          : 'bg-[#081A36]/40 border-white/10 hover:border-[#7DD3FC]/35'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 transition-all ${
                          isSelected
                            ? 'bg-[#E0F2FE] ring-4 ring-[#38BDF8]/45 shadow-[0_0_12px_#38BDF8]'
                            : 'bg-[#5CE1FF] ring-2 ring-[#38BDF8]/25 shadow-[0_0_8px_rgba(56,189,248,0.75)] group-hover/item:scale-110'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] sm:text-[12.5px] font-bold leading-tight text-white">
                          {layer.name}
                        </div>
                        <div className="text-[10px] sm:text-[10.5px] font-mono text-[#BAE6FD] mt-0.5 leading-tight">
                          {layer.depth}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {basalCellFeature && (
                  <>
                    <div className="hidden sm:block text-[9.5px] font-mono uppercase tracking-[0.08em] text-[#7DD3FC] px-1 pt-1">
                      Basal Epidermal Cell Type
                    </div>
                    <button
                      key={basalCellFeature.id}
                      type="button"
                      onClick={() => setActiveLayer(basalCellFeature.id)}
                      aria-pressed={activeLayer === basalCellFeature.id}
                      className={`group/item flex items-center gap-2 text-left min-h-[40px] sm:min-h-0 py-1 px-2 rounded-xl border transition-all cursor-pointer ${
                        activeLayer === basalCellFeature.id
                          ? 'bg-[#38BDF8]/20 border-[#7DD3FC]/65'
                          : 'bg-[#081A36]/45 border-white/15 hover:border-[#7DD3FC]/40'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 transition-all ${
                          activeLayer === basalCellFeature.id
                            ? 'bg-[#E0F2FE] ring-4 ring-[#38BDF8]/45 shadow-[0_0_12px_#38BDF8]'
                            : 'bg-[#5CE1FF] ring-2 ring-[#38BDF8]/25 shadow-[0_0_8px_rgba(56,189,248,0.75)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] sm:text-[12.5px] font-bold leading-tight text-white">
                          {basalCellFeature.name}
                        </div>
                        <div className="text-[10px] sm:text-[10.5px] font-mono text-[#BAE6FD] mt-0.5 leading-tight">
                          {basalCellFeature.depth}
                        </div>
                      </div>
                    </button>
                  </>
                )}
              </div>

              <div className="px-2 py-1.5 rounded-lg bg-[#06142B]/65 border border-dashed border-[#7DD3FC]/35 text-[10px] leading-snug text-[#DCEEFF]">
                *Schematic illustration — not to scale. Anatomical dimensions vary by body site.
              </div>
            </div>
          </div>

          {/* Bottom Intelligence Strip matching Image 2 */}
          <div className="mx-3.5 sm:mx-5 mb-3.5 sm:mb-4 rounded-[16px] px-3 sm:px-4 py-2.5 bg-[var(--glass-nested-bg)] border border-[var(--glass-border)] backdrop-blur-md flex items-center justify-between gap-2.5 sm:gap-3 shadow-[inset_0_1px_0_var(--glass-highlight)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white/12 border border-[#7DD3FC]/65 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(56,189,248,0.3)]">
                <ShieldCheck className="w-4.5 h-4.5 text-[#7DD3FC]" />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] sm:text-[14px] font-bold text-white flex flex-wrap items-baseline gap-x-2">
                  <span>{bottomStripTitle}</span>
                  {!hasRealPrediction && (
                    <span className="text-[10.5px] font-medium text-[#7DD3FC]">
                      Educational • Non-Diagnostic
                    </span>
                  )}
                </div>
                <div className="text-[11.5px] sm:text-[12px] text-[#DCEEFF] leading-snug mt-0.5">
                  {bottomStripSubtitle}
                </div>
              </div>
            </div>

            <svg
              className="w-18 h-6 shrink-0 text-[#5CE1FF]"
              viewBox="0 0 88 26"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 15H20L27 5L34 22L40 10L46 15H86"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </section>

        {/* ---------------------------------------------------------------------
            RIGHT PANEL: SKIN LESION ANALYSIS WORKSPACE
            --------------------------------------------------------------------- */}
        <section
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="Skin Lesion Analysis Workspace"
          className={`lg:col-span-6 spatial-window overflow-hidden flex flex-col justify-between lg:h-[438px] transition-all ${
            isDragging ? 'ring-4 ring-[#38BDF8]/75' : ''
          }`}
        >
          {/* Compact Header */}
          <div className="lab-header-bar px-5 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4.5 h-4.5 text-[#5CE1FF] drop-shadow-[0_0_8px_#38BDF8]" />
              <h2 className="text-[16.5px] sm:text-[17.5px] font-bold text-white tracking-tight">
                Skin Lesion Analysis Workspace
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[var(--glass-nested-bg)] border border-[var(--glass-border)] text-[12px] font-semibold text-white backdrop-blur-md">
              <span
                className={`w-2 h-2 rounded-full ${
                  isAnalyzing ? 'bg-amber-300 animate-ping' : 'bg-[#2DD4BF]'
                } shadow-[0_0_8px_#2DD4BF]`}
              />
              <span>{isAnalyzing ? `Analyzing (${analysisStep}/3)` : 'Ready'}</span>
            </div>
          </div>

          {/* Hidden native inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/jpg"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFile(e.target.files[0]);
            }}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFile(e.target.files[0]);
            }}
            className="hidden"
          />

          {/* Compact Reference Body */}
          <div className="px-4 sm:px-6 py-4 flex-1 flex flex-col justify-between gap-3 sm:gap-2">
            {/* Top-left progress ticks */}
            <div className="flex items-center gap-1.5">
              <span className="w-8 h-[3px] rounded-full bg-[#38BDF8]" />
              <span className="w-4 h-[3px] rounded-full bg-[#7DD3FC]/75" />
              <span className="w-2.5 h-[3px] rounded-full bg-white/45" />
            </div>

            {analysisError && (
              <div className="px-3.5 py-2 rounded-xl bg-rose-950/65 border border-rose-400/60 text-rose-100 text-xs font-medium">
                {analysisError}
              </div>
            )}

            {!analysisError && qualityAdvisories.length > 0 && (
              <div className="px-3 py-1.5 rounded-xl bg-amber-950/45 border border-amber-400/45 text-amber-100 text-[11px] leading-snug">
                {qualityAdvisories[0]} (Advisory only — does not verify clinical suitability.)
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 lg:gap-7 items-center my-auto">
              {/* LEFT: Rounded Dermoscopic Specimen Preview Frame matching Image 2 */}
              <div className="sm:col-span-6 flex items-center justify-center">
                <div className="relative w-full max-w-[248px] aspect-square rounded-[20px] overflow-hidden border border-white/60 bg-gradient-to-br from-[#185EB0]/35 via-[#10498F]/22 to-[#0C3B78]/38 shadow-[0_16px_38px_rgba(6,28,72,0.42)] backdrop-blur-sm">
                  {previewUrl ? (
                    <>
                      <img
                        src={previewUrl}
                        alt={activeFile?.name || 'Loaded dermoscopic specimen'}
                        onLoad={(e) => {
                          const q = inspectLoadedImageQuality(e.currentTarget);
                          if (!q.validResolution) {
                            setPreviewUrl(null);
                            if (setActiveFile) setActiveFile(null);
                            if (setAnalysisData) setAnalysisData(null);
                            setImageDims(null);
                            setQualityAdvisories([]);
                            setAnalysisError(q.error);
                            return;
                          }
                          setImageDims({ width: q.width, height: q.height });
                          setQualityAdvisories(q.advisories);
                        }}
                        onError={() => {
                          setPreviewUrl(null);
                          if (setActiveFile) setActiveFile(null);
                          if (setAnalysisData) setAnalysisData(null);
                          setImageDims(null);
                          setQualityAdvisories([]);
                          setAnalysisError(
                            'Image could not be decoded cleanly. Please upload an uncorrupted JPEG, PNG, or WEBP scan.'
                          );
                        }}
                        className="w-full h-full object-cover scale-[1.14]"
                      />
                      <button
                        type="button"
                        onClick={handleClearImage}
                        title="Remove specimen"
                        aria-label="Remove specimen"
                        className="absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-full bg-[#061830]/75 hover:bg-rose-600 text-white flex items-center justify-center border border-white/55 shadow-md transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-full flex flex-col items-center justify-center gap-2.5 p-4 text-center cursor-pointer group hover:bg-white/10 transition-colors"
                    >
                      <div className="relative w-20 h-20 rounded-full border border-[#7DD3FC]/70 flex items-center justify-center bg-white/12 shadow-[inset_0_0_24px_rgba(56,189,248,0.28)] group-hover:scale-105 transition-transform">
                        <Upload className="w-6.5 h-6.5 text-[#BAE6FD]" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[14px] font-bold text-white">
                          Upload Lesion Scan
                        </div>
                        <div className="text-[11.5px] font-medium text-[#E0F2FE]">
                          Click or drop JPEG / PNG
                        </div>
                      </div>
                    </button>
                  )}

                  {/* 4 Crisp Luminous Cyan Corner Brackets matching Image 2 */}
                  <span className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t-[2.5px] border-l-[2.5px] border-[#67E8F9] rounded-tl-md drop-shadow-[0_0_8px_#38BDF8]" />
                  <span className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t-[2.5px] border-r-[2.5px] border-[#67E8F9] rounded-tr-md drop-shadow-[0_0_8px_#38BDF8]" />
                  <span className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b-[2.5px] border-l-[2.5px] border-[#67E8F9] rounded-bl-md drop-shadow-[0_0_8px_#38BDF8]" />
                  <span className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b-[2.5px] border-r-[2.5px] border-[#67E8F9] rounded-br-md drop-shadow-[0_0_8px_#38BDF8]" />
                </div>
              </div>

              {/* RIGHT: Specimen Metadata + Primary Glowing CTA + Gallery/Camera */}
              <div className="sm:col-span-6 flex flex-col gap-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#14B8A6] text-white flex items-center justify-center shadow-[0_0_12px_rgba(20,184,166,0.70)] shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[14px] font-bold text-[#5EEAD4]">
                    {previewUrl ? 'Specimen Loaded & Calibrated' : 'Optical Stage Ready'}
                  </span>
                </div>

                <div className="space-y-0.5 text-white">
                  <div className="text-[17px] font-bold truncate">
                    {activeFile ? activeFile.name : 'No specimen selected'}
                  </div>
                  <div className="text-[13px] font-medium text-[#E0F2FE]">
                    {previewUrl && activeFile
                      ? `Size: ${
                          imageDims ? `${imageDims.width} × ${imageDims.height}` : 'Reading...'
                        } (${(activeFile.size / 1024).toFixed(1)} KB)`
                      : 'Upload via Gallery, Camera, or sample below'}
                  </div>
                  <div className="text-[13px] font-medium text-[#E0F2FE]">
                    Status:{' '}
                    <span className="font-semibold text-white">
                      {isAnalyzing
                        ? 'Running MobileViT-XS Inference...'
                        : previewUrl
                        ? 'Ready for analysis'
                        : 'Awaiting dermoscopic specimen'}
                    </span>
                  </div>
                </div>

                {/* Primary Full-Width Glowing CTA */}
                <button
                  type="button"
                  onClick={handleStartAnalysis}
                  disabled={isAnalyzing}
                  className="btn-lab-azure w-full py-3 px-5 flex items-center justify-center gap-2 text-[15.5px] font-bold disabled:opacity-70 mt-0.5"
                >
                  {isAnalyzing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{isAnalyzing ? 'Analyzing Specimen...' : 'Analyze Specimen'}</span>
                  {!isAnalyzing && <ArrowRight className="w-4 h-4" />}
                </button>

                {/* Gallery & Camera Translucent Glass Buttons */}
                <div className="grid grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-lab-cobalt py-2.5 px-3.5 flex items-center justify-center gap-2 text-[13.5px]"
                  >
                    <ImageIcon className="w-4 h-4 text-[#7DD3FC]" />
                    <span>Gallery</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="btn-lab-cobalt py-2.5 px-3.5 flex items-center justify-center gap-2 text-[13.5px]"
                  >
                    <Camera className="w-4 h-4 text-[#7DD3FC]" />
                    <span>Camera</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      loadSampleSpecimen('/demo_sample_1.jpg', 'ISIC_0079358_nv_hiba.jpg')
                    }
                    className="text-[11.5px] font-semibold text-white/95 hover:text-white underline decoration-[#7DD3FC] underline-offset-4 cursor-pointer transition-colors drop-shadow-[0_1px_5px_rgba(6,28,66,0.9)] text-left min-h-[32px] flex items-center"
                  >
                    {previewUrl ? 'Reload Sample Specimen' : 'Load Sample Dermoscopic Specimen'}
                  </button>
                  <span className="text-[10.5px] font-mono text-white/90 drop-shadow-[0_1px_4px_rgba(6,28,66,0.85)] whitespace-nowrap">
                    ISIC HIBA CC-BY • 320-D
                  </span>
                </div>
              </div>
            </div>

            <div />
          </div>
        </section>
      </div>

      {/* =========================================================================
          BOTTOM ROW: "POWERFUL FEATURES" PILL + DIVIDER + 3 TRANSLUCENT CARDS
          Positioned slightly lower & moderately enlarged matching Reference
          ========================================================================= */}
      <section aria-label="Powerful Features" className="space-y-4 mt-3 lg:mt-6">
        <div className="flex items-center gap-4">
          <div className="lab-cobalt-card backdrop-blur-[10px] backdrop-saturate-[1.4] inline-flex items-center gap-2 px-5 py-1.5 rounded-full text-[15px] font-semibold text-white shrink-0">
            <Sparkles className="w-4 h-4 text-[#7DD3FC]" />
            <span>Powerful Features</span>
          </div>
          <div className="h-[1.5px] flex-1 bg-gradient-to-r from-white/75 via-[#7DD3FC]/55 to-white/10" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => {
                  setActiveTab(card.targetTab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="lab-feature-card backdrop-blur-[12px] backdrop-saturate-[1.45] rounded-[20px] sm:rounded-[22px] px-4 sm:px-7 py-4 sm:py-5 min-h-[88px] sm:min-h-[122px] lg:h-[128px] flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 sm:gap-4.5 min-w-0">
                  <div className="w-11 h-11 sm:w-[54px] sm:h-[54px] rounded-full bg-[rgba(12,72,148,0.36)] border border-[#7DE1FF]/60 flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(14,165,233,0.35)] group-hover:scale-105 transition-transform">
                    <Icon className="w-5.5 h-5.5 sm:w-7 sm:h-7 text-[#5CE1FF] drop-shadow-[0_1px_6px_rgba(6,36,84,0.7)]" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[15px] sm:text-[17px] font-bold text-white tracking-tight leading-snug">
                      {card.title}
                    </h3>
                    <p className="text-[12.5px] sm:text-[13.5px] text-white mt-1 sm:mt-1.5 leading-snug line-clamp-2">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[rgba(12,72,148,0.34)] border border-[#7DE1FF]/85 flex items-center justify-center shrink-0 group-hover:bg-[#38BDF8] group-hover:border-white transition-all shadow-[0_0_14px_rgba(56,189,248,0.42)]">
                  <ChevronRight className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white group-hover:text-[#061830]" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
      </div>
    </div>
  );
}
