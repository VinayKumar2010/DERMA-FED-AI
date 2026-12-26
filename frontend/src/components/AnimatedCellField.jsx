import React from 'react';

export default function AnimatedCellField() {
  return (
    <div className="absolute top-0 left-0 w-full md:w-[48%] h-full pointer-events-none select-none z-10 overflow-hidden">
      
      {/* =========================================================================
          INDEPENDENT FLOATING CELLS (Each has its own SVG, depth, opacity, and timeline)
          ========================================================================= */}

      {/* Cell 1: Focal Foreground Cell (Largest, crisp membrane, detailed organelles) */}
      <div
        className="absolute top-[32%] left-[8%] sm:left-[12%] w-40 h-40 sm:w-48 sm:h-48 animate-cell-1"
        style={{ transformOrigin: 'center center' }}
      >
        <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-[0_0_24px_rgba(115,217,232,0.45)]">
          <defs>
            <radialGradient id="cellGrad1" cx="45%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#8EE8F5" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#38B2BF" stopOpacity="0.25" />
              <stop offset="85%" stopColor="#114555" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.8" />
            </radialGradient>
            <radialGradient id="nucleusGrad1" cx="40%" cy="40%" r="50%">
              <stop offset="0%" stopColor="#11313F" stopOpacity="0.95" />
              <stop offset="70%" stopColor="#0B1F28" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#43BFC7" stopOpacity="0.7" />
            </radialGradient>
          </defs>

          {/* Outer Membrane Halo */}
          <circle cx="100" cy="100" r="92" stroke="#73D9E8" strokeWidth="2.5" strokeOpacity="0.85" />
          <circle cx="100" cy="100" r="88" stroke="#43BFC7" strokeWidth="1" strokeOpacity="0.4" strokeDasharray="6 4" />

          {/* Cytoplasm Body */}
          <circle cx="100" cy="100" r="90" fill="url(#cellGrad1)" />

          {/* Internal Organelles & Mitochondria-like vesicles */}
          <ellipse cx="65" cy="75" rx="10" ry="6" fill="#73D9E8" fillOpacity="0.3" transform="rotate(-20 65 75)" />
          <ellipse cx="138" cy="80" rx="9" ry="5" fill="#73D9E8" fillOpacity="0.25" transform="rotate(35 138 80)" />
          <ellipse cx="70" cy="130" rx="8" ry="5" fill="#43BFC7" fillOpacity="0.3" transform="rotate(40 70 130)" />
          <ellipse cx="130" cy="135" rx="11" ry="6" fill="#73D9E8" fillOpacity="0.25" transform="rotate(-15 130 135)" />

          {/* Spherical Nucleus */}
          <circle cx="100" cy="100" r="38" fill="url(#nucleusGrad1)" stroke="#73D9E8" strokeWidth="1.8" strokeOpacity="0.75" />
          {/* Nucleolus Core */}
          <circle cx="95" cy="95" r="16" fill="#06131A" stroke="#73D9E8" strokeWidth="1.2" strokeOpacity="0.8" />
          <circle cx="92" cy="92" r="6" fill="#73D9E8" fillOpacity="0.85" />
        </svg>
      </div>

      {/* Cell 2: Upper Midground Cell (Independent drifting & subtle blur) */}
      <div
        className="absolute top-[10%] left-[6%] sm:left-[10%] w-28 h-28 sm:w-36 sm:h-36 animate-cell-2"
        style={{ transformOrigin: 'center center', filter: 'blur(0.8px)', opacity: 0.85 }}
      >
        <svg viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-[0_0_18px_rgba(115,217,232,0.35)]">
          <defs>
            <radialGradient id="cellGrad2" cx="45%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#73D9E8" stopOpacity="0.4" />
              <stop offset="60%" stopColor="#258694" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.75" />
            </radialGradient>
          </defs>
          <circle cx="80" cy="80" r="74" stroke="#73D9E8" strokeWidth="2" strokeOpacity="0.75" />
          <circle cx="80" cy="80" r="72" fill="url(#cellGrad2)" />
          <circle cx="80" cy="80" r="28" fill="#0A1E29" stroke="#73D9E8" strokeWidth="1.5" strokeOpacity="0.65" />
          <circle cx="76" cy="76" r="11" fill="#051016" />
          <circle cx="74" cy="74" r="4" fill="#73D9E8" fillOpacity="0.8" />
        </svg>
      </div>

      {/* Cell 3: Lower Foreground Cell (Independent floating timeline) */}
      <div
        className="absolute bottom-[14%] left-[10%] sm:left-[14%] w-32 h-32 sm:w-40 sm:h-40 animate-cell-3"
        style={{ transformOrigin: 'center center' }}
      >
        <svg viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-[0_0_20px_rgba(115,217,232,0.4)]">
          <defs>
            <radialGradient id="cellGrad3" cx="42%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#7CE0EE" stopOpacity="0.45" />
              <stop offset="65%" stopColor="#1A6875" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.8" />
            </radialGradient>
          </defs>
          <circle cx="80" cy="80" r="74" stroke="#73D9E8" strokeWidth="2" strokeOpacity="0.8" />
          <circle cx="80" cy="80" r="72" fill="url(#cellGrad3)" />
          <circle cx="80" cy="80" r="30" fill="#0A1D28" stroke="#73D9E8" strokeWidth="1.5" strokeOpacity="0.7" />
          <circle cx="77" cy="77" r="12" fill="#040D12" />
          <circle cx="75" cy="75" r="4" fill="#73D9E8" fillOpacity="0.85" />
        </svg>
      </div>

      {/* Cell 4: Far-Left Midground Cell */}
      <div
        className="absolute top-[48%] -left-6 sm:left-2 w-24 h-24 sm:w-32 sm:h-32 animate-cell-4"
        style={{ transformOrigin: 'center center', filter: 'blur(1.2px)', opacity: 0.7 }}
      >
        <svg viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <circle cx="70" cy="70" r="64" stroke="#73D9E8" strokeWidth="1.8" strokeOpacity="0.6" />
          <circle cx="70" cy="70" r="62" fill="#134755" fillOpacity="0.25" />
          <circle cx="70" cy="70" r="24" fill="#091A23" stroke="#73D9E8" strokeWidth="1.2" strokeOpacity="0.5" />
          <circle cx="68" cy="68" r="8" fill="#73D9E8" fillOpacity="0.5" />
        </svg>
      </div>

      {/* Cell 5: Rightward Satellite Cell (Smaller, deeper in background) */}
      <div
        className="absolute top-[24%] left-[26%] sm:left-[30%] w-20 h-20 sm:w-26 sm:h-26 animate-cell-2"
        style={{ transformOrigin: 'center center', filter: 'blur(1.6px)', opacity: 0.6 }}
      >
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <circle cx="60" cy="60" r="54" stroke="#73D9E8" strokeWidth="1.5" strokeOpacity="0.5" />
          <circle cx="60" cy="60" r="52" fill="#0E3945" fillOpacity="0.25" />
          <circle cx="60" cy="60" r="20" fill="#071720" stroke="#73D9E8" strokeWidth="1" strokeOpacity="0.4" />
        </svg>
      </div>

      {/* Orbiting micro-vesicles / extracellular particles */}
      <div className="absolute top-[38%] left-[22%] w-2 h-2 rounded-full bg-[#73D9E8] shadow-[0_0_8px_#73D9E8] animate-pulse" />
      <div className="absolute top-[28%] left-[16%] w-1.5 h-1.5 rounded-full bg-[#FFE4A0] shadow-[0_0_6px_#FFE4A0] animate-ping" style={{ animationDuration: '4s' }} />
      <div className="absolute bottom-[28%] left-[24%] w-2 h-2 rounded-full bg-[#73D9E8] shadow-[0_0_8px_#73D9E8] animate-pulse" style={{ animationDelay: '1.5s' }} />

      {/* =========================================================================
          SCIENTIFIC RETICLE & HUD ELEMENTS
          ========================================================================= */}
      <div className="absolute top-12 left-6 sm:left-12 bottom-12 w-64 pointer-events-none z-20 hidden md:block">
        {/* Reticle Focus Corners */}
        <div className="absolute top-16 left-6 w-12 h-12 border-t-2 border-l-2 border-[#73D9E8]/60" />
        <div className="absolute top-16 left-32 w-12 h-12 border-t-2 border-r-2 border-[#73D9E8]/60" />
        <div className="absolute top-44 left-6 w-12 h-12 border-b-2 border-l-2 border-[#73D9E8]/60" />
        <div className="absolute top-44 left-32 w-12 h-12 border-b-2 border-r-2 border-[#73D9E8]/60" />

        {/* Status Tag: BIO-OPTIC CORE */}
        <div className="absolute top-56 left-8 flex flex-col space-y-1">
          <div className="px-2 py-0.5 rounded bg-[#07111B]/85 border border-[#73D9E8]/45 text-[9px] font-mono text-[#73D9E8] tracking-widest uppercase inline-block shadow-[0_0_8px_rgba(115,217,232,0.2)]">
            BIO-OPTIC CORE
          </div>
          <div className="text-[8px] font-mono text-[#73D9E8]/60 tracking-wider">
            RESOLVING EPIDERMAL MATRIX
          </div>
        </div>

        {/* Rotating Circular Target Ring */}
        <div className="absolute top-36 right-0 w-14 h-14 rounded-full border border-dashed border-[#73D9E8]/40 animate-core-orbit flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border border-[#73D9E8]/50" />
          <div className="w-2 h-2 rounded-full bg-[#73D9E8]/80" />
        </div>

        {/* AI GENOMICS Tag */}
        <div className="absolute bottom-36 left-12 px-2.5 py-0.5 rounded bg-[#07111B]/85 border border-[#73D9E8]/35 text-[8.5px] font-mono text-[#73D9E8]/90 tracking-widest uppercase">
          AI GENOMICS
        </div>

        {/* 1mm Vertical Scale Bar */}
        <div className="absolute bottom-16 left-2 flex items-center gap-2">
          <div className="flex flex-col items-center justify-between h-16 w-3 border-l-2 border-[#73D9E8]/70 py-0.5">
            <div className="w-2 h-[1px] bg-[#73D9E8]/85 self-start" />
            <div className="w-1.5 h-[1px] bg-[#73D9E8]/55 self-start" />
            <div className="w-1.5 h-[1px] bg-[#73D9E8]/55 self-start" />
            <div className="w-2 h-[1px] bg-[#73D9E8]/85 self-start" />
          </div>
          <span className="font-mono text-[11px] text-[#73D9E8]/95 font-medium">1mm</span>
        </div>
      </div>

    </div>
  );
}
