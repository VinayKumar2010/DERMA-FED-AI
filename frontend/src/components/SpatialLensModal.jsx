import React, { useState, useEffect, Component } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, ArrowLeft } from 'lucide-react';
import { SpatialButton, SpatialIconButton } from './spatial';

class SpatialLensErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Spatial AI Lens Error Boundary caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
          <div className="w-full max-w-md p-7 border border-rose-500/30 text-center space-y-4 bg-[#0E1620] rounded-[24px] shadow-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
              ✦ SPATIAL AI LENS
            </div>
            <h3 className="text-lg font-bold text-white">Unable to open visualization</h3>
            <p className="text-xs text-white/60">
              An unexpected error occurred while rendering the prototype decision space.
            </p>
            <SpatialButton
              variant="teal"
              size="sm"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                if (this.props.onClose) this.props.onClose();
              }}
            >
              Return to Analysis
            </SpatialButton>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function SpatialLensModalContent({
  isOpen,
  onClose,
  analysisData,
}) {
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !analysisData) return null;

  const classExplanations = {
    AKIEC: 'Actinic Keratoses and Intraepithelial Carcinoma. Pre-cancerous epidermal lesions caused by cumulative UV exposure.',
    BCC: 'Basal Cell Carcinoma. The most prevalent non-melanoma skin malignancy, usually exhibiting slow peripheral expansion.',
    BKL: 'Benign Keratosis-like Lesions. Non-malignant epidermal skin conditions including seborrheic keratosis.',
    DF: 'Dermatofibroma. Benign cutaneous histiocytoma nodules commonly located on extremities.',
    MEL: 'Melanoma. Malignant neoplasm originating from epidermal melanocytes necessitating urgent histological excision.',
    NV: 'Melanocytic Nevi. Common benign melanocytic proliferations (moles).',
    VASC: 'Vascular Lesions. Non-cancerous vascular proliferations like hemangiomas and angiokeratomas.',
  };

  const rankings = Array.isArray(analysisData?.rankings) ? analysisData.rankings : [];
  const predCode = analysisData?.pred_code || 'N/A';
  const predFull = analysisData?.pred_full || 'Unknown Lesion';

  const validDistances = rankings
    .map((r) => r?.distance)
    .filter((d) => typeof d === 'number' && !isNaN(d));

  const maxDistance = validDistances.length > 0 ? Math.max(...validDistances) : 1.0;
  const minDistance = validDistances.length > 0 ? Math.min(...validDistances) : 0.0;

  const nodePositions = [
    { code: 'AKIEC', x: 80, y: 15 },
    { code: 'BCC', x: 85, y: 50 },
    { code: 'BKL', x: 75, y: 85 },
    { code: 'DF', x: 25, y: 85 },
    { code: 'MEL', x: 15, y: 50 },
    { code: 'NV', x: 20, y: 15 },
    { code: 'VASC', x: 50, y: 8 },
  ];

  const modalNode = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-[100] overflow-y-auto bg-black/75 backdrop-blur-2xl flex flex-col items-center justify-start p-2.5 sm:p-4 md:p-6"
      >
        <motion.div
          initial={{ scale: 0.96, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.96, y: 20 }}
          className="spatial-window w-full max-w-5xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6 rounded-[24px] sm:rounded-[28px] relative my-auto text-white"
        >
          {/* Header Bar */}
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4 sm:pb-5">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
              <SpatialButton
                variant="secondary"
                size="sm"
                icon={ArrowLeft}
                onClick={onClose}
              >
                Back
              </SpatialButton>

              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#C5A878] text-[9.5px] sm:text-[10.5px] font-semibold uppercase tracking-wider font-mono">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#C5A878] shrink-0" />
                  <span>PROTOTYPE DECISION SPACE (320-D)</span>
                </div>
                <h2 className="text-lg sm:text-2xl font-bold text-white mt-1 tracking-tight font-display leading-snug">
                  Nearest Centroid: <span>{predFull}</span>{' '}
                  <span className="text-[#C5A878] text-sm sm:text-base font-mono">({predCode})</span>
                </h2>
              </div>
            </div>

            <SpatialIconButton
              icon={X}
              size="md"
              label="Close Modal"
              onClick={onClose}
            />
          </div>

          {/* Main 2D Radial Node Map (Desktop/Tablet) + Non-Overlapping Mobile Card View (< 640px) */}
          <div className="sm:hidden glass-surface rounded-[20px] p-4 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl border-2 border-[#C5A878] p-0.5 bg-[#071521] shrink-0 overflow-hidden">
                {analysisData?.image_b64 ? (
                  <img src={analysisData.image_b64} alt="Analyzed Lesion" className="w-full h-full object-cover rounded-[12px]" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-[#C5A878]">No Image</div>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-[#C5A878] uppercase">CURRENT LESION ANCHOR</div>
                <div className="text-xs text-white/80 font-sans mt-0.5">Tap any prototype node below to inspect 320-D Euclidean separation.</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {nodePositions.map((pos) => {
                const rankingItem = rankings.find((r) => r?.code === pos.code);
                const isClosest = pos.code === predCode;
                const isSelected = selectedNode?.code === pos.code;
                return (
                  <button
                    key={`mob-${pos.code}`}
                    type="button"
                    onClick={() => setSelectedNode(rankingItem || { code: pos.code, distance: maxDistance, rank: '-' })}
                    className={`p-2.5 rounded-xl border text-left font-mono transition-all cursor-pointer min-h-[48px] ${
                      isClosest
                        ? 'bg-white/[0.14] border-[#C5A878] text-white font-bold'
                        : isSelected
                        ? 'bg-white/[0.10] border-white/40 text-white'
                        : 'bg-[#071521]/80 border-white/[0.12] text-white/75'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span>{pos.code} {isClosest ? '★' : ''}</span>
                      <span className="text-[10px] text-[#7DD3FC]">#{rankingItem?.rank ?? '-'}</span>
                    </div>
                    <div className="text-[10px] text-white/60 mt-0.5">
                      d = {typeof rankingItem?.distance === 'number' ? rankingItem.distance.toFixed(4) : '-'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden sm:flex relative glass-surface rounded-[22px] p-6 min-h-[420px] flex-col justify-between overflow-hidden">
            
            {/* SVG Connecting Lines between Center Image and Prototype Nodes */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {nodePositions.map((pos) => {
                const rankingItem = rankings.find((r) => r?.code === pos.code);
                const dist = typeof rankingItem?.distance === 'number' ? rankingItem.distance : maxDistance;
                const isClosest = pos.code === predCode;

                const distDiff = maxDistance - minDistance;
                const rawOpacity = distDiff > 0 ? 1.0 - (dist - minDistance) / distDiff : 0.5;
                const normOpacity = isNaN(rawOpacity) ? 0.3 : Math.max(0.18, Math.min(1.0, rawOpacity));
                const strokeColor = isClosest ? '#C5A878' : 'rgba(255, 255, 255, 0.25)';
                const strokeWidth = isClosest ? 2 : 1;

                return (
                  <line
                    key={pos.code}
                    x1="50%"
                    y1="50%"
                    x2={`${pos.x}%`}
                    y2={`${pos.y}%`}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeOpacity={normOpacity}
                    strokeDasharray={isClosest ? 'none' : '4 4'}
                  />
                );
              })}
            </svg>

            {/* Centerpiece: Uploaded Image */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 text-center">
              <div className="relative group">
                <div className="w-28 h-28 md:w-32 md:h-32 rounded-[20px] border-2 border-[#C5A878] p-1 bg-[#071521] shadow-[0_10px_30px_rgba(0,0,0,0.6)] overflow-hidden mx-auto">
                  {analysisData?.image_b64 ? (
                    <img
                      src={analysisData.image_b64}
                      alt="Analyzed Lesion"
                      className="w-full h-full object-cover rounded-[15px]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#C5A878]">
                      No Image
                    </div>
                  )}
                </div>
                <div className="mt-2 px-3 py-0.5 rounded-full bg-black/70 border border-white/[0.12] text-[9.5px] font-mono text-[#C5A878] font-semibold inline-block backdrop-blur-md">
                  CURRENT LESION
                </div>
              </div>
            </div>

            {/* 7 Prototype Nodes */}
            {nodePositions.map((pos) => {
              const rankingItem = rankings.find((r) => r?.code === pos.code);
              const isClosest = pos.code === predCode;
              const isSelected = selectedNode?.code === pos.code;

              return (
                <div
                  key={pos.code}
                  style={{ top: `${pos.y}%`, left: `${pos.x}%` }}
                  onClick={() => setSelectedNode(rankingItem || { code: pos.code, distance: maxDistance, rank: '-' })}
                  onMouseEnter={() => setSelectedNode(rankingItem || { code: pos.code, distance: maxDistance, rank: '-' })}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer transition-all duration-300 ${
                    isClosest ? 'scale-110' : 'hover:scale-105'
                  }`}
                >
                  <div
                    className={`px-3.5 py-1.5 rounded-full border text-[12px] font-mono flex items-center gap-1.5 transition-all shadow-md backdrop-blur-md ${
                      isClosest
                        ? 'bg-white/[0.12] border-[#C5A878] text-white font-bold ring-2 ring-[#C5A878]/30 shadow-[0_0_20px_rgba(197,168,120,0.3)]'
                        : isSelected
                        ? 'bg-white/[0.08] border-white/[0.25] text-white'
                        : 'bg-[#071521]/90 border-white/[0.10] text-white/60 hover:border-white/[0.20]'
                    }`}
                  >
                    <span>{pos.code}</span>
                    {isClosest && <span className="text-[#C5A878]">★</span>}
                  </div>
                </div>
              );
            })}

            <div className="relative z-10 flex justify-between items-center text-[10.5px] text-[#C5A878]/70 font-mono pt-[360px]">
              <div>• Hover or click nodes to inspect 320-D Euclidean distance</div>
              <div>Line Opacity = Proximity in 320-D Penultimate Space</div>
            </div>
          </div>

          {/* Node Inspector Detail Panel */}
          {selectedNode && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-5 rounded-[20px] border border-white/[0.08] bg-white/[0.03] space-y-3 shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold text-[#C5A878]">
                    NODE INSPECTOR:
                  </span>
                  <span className="text-[14px] font-bold text-white">
                    {selectedNode.code} — {selectedNode.full_name || selectedNode.code}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-white/60">
                  Rank: <strong className="text-white">#{selectedNode.rank}</strong> | Distance:{' '}
                  <strong className="text-[#C5A878]">
                    {typeof selectedNode.distance === 'number'
                      ? selectedNode.distance.toFixed(6)
                      : selectedNode.distance}
                  </strong>
                </div>
              </div>
              <p className="text-[12.5px] text-white/70 leading-relaxed">
                {classExplanations[selectedNode.code] || 'Standard HAM10000 classification prototype.'}
              </p>
            </motion.div>
          )}

          {/* Close Action Pill */}
          <div className="flex justify-end pt-2">
            <SpatialButton
              variant="secondary"
              size="sm"
              onClick={onClose}
            >
              Close Spatial Lens
            </SpatialButton>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

export default function SpatialLensModal(props) {
  return (
    <SpatialLensErrorBoundary onClose={props.onClose}>
      <SpatialLensModalContent {...props} />
    </SpatialLensErrorBoundary>
  );
}
