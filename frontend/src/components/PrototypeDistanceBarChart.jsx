import React, { useState, useEffect, useId } from 'react';
import {
  Layers,
  Sparkles,
  Info,
  CheckCircle2,
  TrendingDown,
  Activity,
  Crosshair,
} from 'lucide-react';

/**
 * Deterministic Seven HAM10000 Classes in Exact Clinical Benchmark Order:
 * 1. MEL (Melanoma)
 * 2. NV (Melanocytic Nevus)
 * 3. BCC (Basal Cell Carcinoma)
 * 4. AKIEC (Actinic Keratosis / Intraepithelial Carcinoma)
 * 5. BKL (Benign Keratosis-like Lesions)
 * 6. DF (Dermatofibroma)
 * 7. VASC (Vascular Lesions)
 */
export const ORDERED_HAM10000_CLASSES = [
  { code: 'MEL', name: 'Melanoma', type: 'Malignant Neoplasm', risk: 'CRITICAL' },
  { code: 'NV', name: 'Melanocytic Nevus', type: 'Benign Melanocytic', risk: 'STABLE' },
  { code: 'BCC', name: 'Basal Cell Carcinoma', type: 'Malignant Carcinoma', risk: 'ELEVATED' },
  { code: 'AKIEC', name: 'Actinic Keratosis / Intraepithelial Carcinoma', type: 'Pre-Malignant', risk: 'MODERATE' },
  { code: 'BKL', name: 'Benign Keratosis-like Lesions', type: 'Benign Lesion', risk: 'STABLE' },
  { code: 'DF', name: 'Dermatofibroma', type: 'Benign Fibroma', risk: 'STABLE' },
  { code: 'VASC', name: 'Vascular Lesions', type: 'Benign Vascular', risk: 'STABLE' },
];

/**
 * Adaptive scientific distance formatting.
 * Prevents misleading 0.000 rounding for minute floating-point distances,
 * rendering accurate scientific notation (e.g. 1.09e-6 or 1.085 × 10⁻⁶).
 */
export function formatScientificDistance(val, mode = 'compact') {
  if (val === undefined || val === null || isNaN(val)) return '0.00';
  if (val === 0) return '0.00';

  const absVal = Math.abs(val);

  if (absVal < 0.01) {
    if (mode === 'math') {
      const exp = Math.floor(Math.log10(absVal));
      const mantissa = val / Math.pow(10, exp);
      const superDigits = {
        '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³',
        '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
      };
      const expStr = String(exp).split('').map((c) => superDigits[c] || c).join('');
      return `${mantissa.toFixed(3)} × 10${expStr}`;
    }
    if (mode === 'compact') {
      return val.toExponential(2);
    }
    if (mode === 'axis') {
      return val.toExponential(1);
    }
    return val.toExponential(4);
  }

  if (absVal < 0.1) {
    return val.toFixed(mode === 'compact' ? 3 : 4);
  }
  if (absVal < 10) {
    return val.toFixed(3);
  }
  return val.toFixed(mode === 'compact' ? 1 : 2);
}

/**
 * Professional Scientific 7-Class Prototype Euclidean Distance Bar Chart
 *
 * Implements publication-grade vertical bar chart visualizing d_c = ||z(x) - p_c||_2
 * in 320-D MobileViT feature space against federated prototype centroids.
 */
export default function PrototypeDistanceBarChart({ analysisData }) {
  const gradientId = useId();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const hasValidData = Boolean(analysisData && analysisData.distances && analysisData.distances.length >= 7);

  // Sync active inspection bar with predicted class whenever a new analysis loads
  useEffect(() => {
    if (!hasValidData) return;
    const predIdx = ORDERED_HAM10000_CLASSES.findIndex(
      (cls, idx) => analysisData.pred_code === cls.code || analysisData.pred_class_idx === idx
    );
    setSelectedIdx(predIdx >= 0 ? predIdx : 0);
    setHoveredIdx(null);
  }, [analysisData, hasValidData]);

  if (!hasValidData) {
    return null;
  }

  // Map 7 classes with real distance, rank, and predicted status
  const chartItems = ORDERED_HAM10000_CLASSES.map((cls, idx) => {
    const distance = analysisData.distances[idx];
    const rankingItem = (analysisData.rankings || []).find((r) => r.code === cls.code);
    const rank = rankingItem ? rankingItem.rank : idx + 1;
    const isPredicted = analysisData.pred_code === cls.code || analysisData.pred_class_idx === idx;

    return {
      index: idx,
      code: cls.code,
      name: cls.name,
      type: cls.type,
      risk: cls.risk,
      distance: distance,
      rank: rank,
      isPredicted: isPredicted,
    };
  });

  const activeItem = hoveredIdx !== null ? chartItems[hoveredIdx] : chartItems[selectedIdx] || chartItems[0];

  // SVG Chart Geometry
  const svgWidth = 660;
  const svgHeight = 310;
  const marginLeft = 68;
  const marginRight = 24;
  const marginTop = 38;
  const marginBottom = 54;

  const plotWidth = svgWidth - marginLeft - marginRight; // 568
  const plotHeight = svgHeight - marginTop - marginBottom; // 218

  // Calculate dynamic Y-axis maximum with 18% headroom for bar labels
  const rawMax = Math.max(...chartItems.map((d) => d.distance), 1e-7);
  const yMax = rawMax * 1.18;

  // 4 Y-axis horizontal ticks (0, 1/3, 2/3, 1)
  const yTicks = [0, yMax * 0.333, yMax * 0.666, yMax];

  // Bar column geometry
  const numBars = 7;
  const colWidth = plotWidth / numBars; // ~81.14px
  const barWidth = 38; // Clean vertical bar width matching reference

  return (
    <div className="lab-dark-panel w-full max-w-full min-w-0 overflow-hidden rounded-2xl sm:rounded-3xl shadow-[0_20px_50px_rgba(10,32,64,0.35)] p-4 sm:p-6 space-y-4 font-sans backdrop-blur-xl transition-all">
      
      {/* Chart Header & Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/[0.08] min-w-0">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-[13.5px] sm:text-[15px] font-bold text-[#F8FAFC] tracking-tight break-words">
              Prototype Euclidean Distance by Lesion Class
            </h3>
          </div>
          <p className="text-[10.5px] sm:text-[11px] font-mono text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span>Metric: <strong className="text-[#38BDF8]">d_c = ||z(x) - p_c||_2</strong></span>
            <span className="text-white/20 hidden sm:inline">•</span>
            <span>MobileViT 320-D Penultimate Vector Space</span>
          </p>
        </div>

        {/* Diagnostic Badges */}
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
          <span className="px-2.5 py-1 rounded-full bg-black/40 border border-white/[0.10] text-[#94A3B8] flex items-center gap-1.5">
            <Activity className="w-3 h-3 text-[#38BDF8]" />
            <span>HAM10000 Centroids [7, 320]</span>
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] font-bold">
            Non-Parametric
          </span>
        </div>
      </div>

      {/* Main SVG Visualization */}
      <div className="relative w-full overflow-hidden select-none">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto max-h-[340px] drop-shadow-sm"
          preserveAspectRatio="xMidYMid meet"
          aria-label="Prototype Euclidean Distance Bar Chart"
        >
          <defs>
            {/* Predicted Class Cyan Highlight Gradient */}
            <linearGradient id={`cyanGradient-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="1" />
              <stop offset="65%" stopColor="#0284C7" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0369A1" stopOpacity="0.9" />
            </linearGradient>

            {/* Slate-Azure Bar Gradient for Non-predicted Classes */}
            <linearGradient id={`slateGradient-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4775A3" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#1E3A5F" stopOpacity="0.92" />
            </linearGradient>

            {/* Active Hover / Selection Slate Gradient */}
            <linearGradient id={`slateActiveGradient-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="1" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.95" />
            </linearGradient>

            {/* Cyan Glow Filter */}
            <filter id={`glow-${gradientId}`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#38BDF8" floodOpacity="0.55" />
            </filter>
          </defs>

          {/* Chart Background Canvas */}
          <rect
            x={marginLeft}
            y={marginTop}
            width={plotWidth}
            height={plotHeight}
            fill="rgba(8, 28, 62, 0.36)"
            rx="10"
          />

          {/* Horizontal Subtle Cyan-Slate Grid Lines & Y-Axis Tick Labels */}
          {yTicks.map((tickVal, idx) => {
            const yPos = marginTop + plotHeight - (tickVal / yMax) * plotHeight;
            return (
              <g key={`ytick-${idx}`}>
                <line
                  x1={marginLeft}
                  y1={yPos}
                  x2={marginLeft + plotWidth}
                  y2={yPos}
                  stroke="#7DD3FC"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity={idx === 0 ? 0.34 : 0.18}
                />
                <text
                  x={marginLeft - 8}
                  y={yPos + 3.5}
                  textAnchor="end"
                  fill="#CBD5E1"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {formatScientificDistance(tickVal, 'axis')}
                </text>
              </g>
            );
          })}

          {/* Y-Axis Title (Rotated) */}
          <text
            x={-(marginTop + plotHeight / 2)}
            y="18"
            transform="rotate(-90)"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="monospace"
            letterSpacing="0.08em"
            fontWeight="bold"
          >
            EUCLIDEAN DISTANCE (d_c)
          </text>

          {/* X-Axis Baseline Spine */}
          <line
            x1={marginLeft}
            y1={marginTop + plotHeight}
            x2={marginLeft + plotWidth}
            y2={marginTop + plotHeight}
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Seven Vertical Bars */}
          {chartItems.map((item, idx) => {
            const colCenterX = marginLeft + (idx + 0.5) * colWidth;
            const barLeft = colCenterX - barWidth / 2;
            
            // Calculate proportional bar height (minimum 5px for baseline visibility)
            const calculatedHeight = (item.distance / yMax) * plotHeight;
            const barHeight = Math.max(5, calculatedHeight);
            const barTop = marginTop + plotHeight - barHeight;

            const isCurrentHover = hoveredIdx === idx;
            const isCurrentSelected = selectedIdx === idx;
            const isFocused = isCurrentHover || isCurrentSelected;

            return (
              <g
                key={item.code}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setSelectedIdx(idx)}
              >
                {/* Invisible Broad Hit Area for Easy Touch on Mobile */}
                <rect
                  x={marginLeft + idx * colWidth}
                  y={marginTop}
                  width={colWidth}
                  height={plotHeight + marginBottom}
                  fill={isFocused ? 'rgba(56, 189, 248, 0.05)' : 'transparent'}
                  className="transition-colors"
                />

                {/* Vertical Bar */}
                <rect
                  x={barLeft}
                  y={barTop}
                  width={barWidth}
                  height={barHeight}
                  rx="4"
                  ry="4"
                  fill={
                    item.isPredicted
                      ? `url(#cyanGradient-${gradientId})`
                      : isFocused
                      ? `url(#slateActiveGradient-${gradientId})`
                      : `url(#slateGradient-${gradientId})`
                  }
                  stroke={
                    item.isPredicted
                      ? '#38BDF8'
                      : isFocused
                      ? '#64748B'
                      : '#334155'
                  }
                  strokeWidth={item.isPredicted ? '1.5' : '1'}
                  filter={item.isPredicted ? `url(#glow-${gradientId})` : undefined}
                  className="transition-all duration-200"
                />

                {/* Small Numerical Label Above Every Bar */}
                <text
                  x={colCenterX}
                  y={Math.max(marginTop - 6, barTop - 6)}
                  textAnchor="middle"
                  fill={item.isPredicted ? '#38BDF8' : '#CBD5E1'}
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight={item.isPredicted ? 'bold' : '600'}
                  className="transition-colors pointer-events-none"
                >
                  {formatScientificDistance(item.distance, 'compact')}
                </text>

                {/* X-Axis Class Label */}
                <text
                  x={colCenterX}
                  y={marginTop + plotHeight + 20}
                  textAnchor="middle"
                  fill={item.isPredicted ? '#38BDF8' : '#F1F5F9'}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight={item.isPredicted ? 'bold' : '600'}
                  className="transition-colors pointer-events-none"
                >
                  {item.code}
                </text>

                {/* Predicted Indicator Dot under predicted class */}
                {item.isPredicted && (
                  <circle
                    cx={colCenterX}
                    cy={marginTop + plotHeight + 30}
                    r="2.5"
                    fill="#38BDF8"
                    filter={`url(#glow-${gradientId})`}
                  />
                )}
              </g>
            );
          })}

          {/* X-Axis Title */}
          <text
            x={marginLeft + plotWidth / 2}
            y={svgHeight - 6}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="monospace"
            letterSpacing="0.08em"
            fontWeight="bold"
          >
            HAM10000 LESION CLASS
          </text>
        </svg>
      </div>

      {/* Interactive Telemetry & Tooltip Inspection Panel */}
      <div className="p-3 sm:p-3.5 rounded-xl bg-[#071529]/80 border border-[#7DD3FC]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs min-w-0 w-full box-border">
        
        {/* Left: Class Identity & Type */}
        <div className="flex items-center gap-3 w-full sm:w-auto min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 border ${
              activeItem.isPredicted
                ? 'bg-[#38BDF8]/20 border-[#38BDF8]/50 text-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.30)]'
                : 'bg-white/[0.06] border-white/[0.12] text-[#94A3B8]'
            }`}
          >
            {activeItem.code}
          </div>

          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-bold text-[#F8FAFC] text-[13px] tracking-tight break-words min-w-0">
                {activeItem.name}
              </span>
              {activeItem.isPredicted && (
                <span className="px-2 py-0.5 rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] text-[9px] font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <Sparkles className="w-2.5 h-2.5 shrink-0" />
                  <span>Predicted Match</span>
                </span>
              )}
            </div>
            <div className="text-[10.5px] font-mono text-[#94A3B8] flex items-center gap-2">
              <span>{activeItem.type}</span>
              <span className="text-white/20">•</span>
              <span className="text-[#C5A878]">Rank #{activeItem.rank} of 7</span>
            </div>
          </div>
        </div>

        {/* Right: Exact Euclidean Mathematical Distance Values */}
        <div className="flex items-center sm:items-end flex-col text-left sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-white/[0.06] w-full sm:w-auto font-mono">
          <div className="flex items-baseline gap-2">
            <span className="text-[10px] text-[#94A3B8] uppercase">Euclidean Distance:</span>
            <span
              className={`text-[14px] sm:text-[15px] font-bold ${
                activeItem.isPredicted ? 'text-[#38BDF8]' : 'text-[#F8FAFC]'
              }`}
            >
              d = {formatScientificDistance(activeItem.distance, 'math')}
            </span>
          </div>
          <div className="text-[9.5px] text-[#93C5FD]">
            Raw: {activeItem.distance.toFixed(8)} • Hover / tap any bar to inspect
          </div>
        </div>

      </div>

      {/* Chart Legend & Scientific Non-Parametric Methodology Note */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 text-[10px] font-mono text-[#BAE6FD]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border border-[#38BDF8] shadow-[0_0_6px_#38BDF8]" />
            <span className="text-white font-semibold">Predicted Lesion Class (Minimal Centroid Distance)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#2B4E77] border border-[#60A5FA]/50" />
            <span>Alternative Prototypes</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[#BAE6FD]/85 italic">
          <Info className="w-3 h-3 text-[#38BDF8]" />
          <span>Non-parametric L2 nearest centroid classification • 0% fabricated softmax</span>
        </div>
      </div>

    </div>
  );
}

