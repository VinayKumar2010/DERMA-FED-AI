import React from 'react';

export default function BiometricOpticalLens() {
  return (
    <div className="absolute -left-28 sm:-left-36 lg:-left-44 top-[46%] -translate-y-1/2 w-[380px] sm:w-[460px] lg:w-[520px] h-[380px] sm:h-[460px] lg:h-[520px] pointer-events-none select-none z-0 opacity-70">
      <svg
        className="w-full h-full"
        viewBox="0 0 500 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="lensGradCyan" x1="0" y1="0" x2="500" y2="500" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#73D9E8" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#43BFC7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.05" />
          </linearGradient>

          <filter id="lensGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Outer Fine Measurement Scale Arc */}
        <circle
          cx="250"
          cy="250"
          r="230"
          stroke="#73D9E8"
          strokeWidth="1"
          strokeOpacity="0.22"
          strokeDasharray="4 8"
        />

        {/* Secondary Concentric Ring */}
        <circle
          cx="250"
          cy="250"
          r="205"
          stroke="#73D9E8"
          strokeWidth="1.2"
          strokeOpacity="0.35"
        />

        {/* Thick Glowing Cyan Segment Arc */}
        <path
          d="M 250 55 A 195 195 0 0 1 435 320"
          stroke="url(#lensGradCyan)"
          strokeWidth="5.5"
          strokeLinecap="round"
          filter="url(#lensGlow)"
        />

        {/* Inner Counter Arc */}
        <path
          d="M 65 250 A 185 185 0 0 1 250 65"
          stroke="#73D9E8"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.5"
        />

        {/* Precision Radial Dial Ticks */}
        <g className="animate-core-orbit" style={{ transformOrigin: '250px 250px', animationDuration: '75s' }}>
          {Array.from({ length: 48 }).map((_, i) => {
            const angle = (i * 360) / 48;
            const rad = (angle * Math.PI) / 180;
            const r1 = i % 4 === 0 ? 175 : 182;
            const r2 = 192;
            const x1 = 250 + r1 * Math.cos(rad);
            const y1 = 250 + r1 * Math.sin(rad);
            const x2 = 250 + r2 * Math.cos(rad);
            const y2 = 250 + r2 * Math.sin(rad);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#73D9E8"
                strokeWidth={i % 4 === 0 ? '1.8' : '1'}
                strokeOpacity={i % 4 === 0 ? '0.65' : '0.3'}
              />
            );
          })}
        </g>

        {/* Middle Cyan Ring */}
        <circle
          cx="250"
          cy="250"
          r="145"
          stroke="#73D9E8"
          strokeWidth="1.5"
          strokeOpacity="0.45"
          strokeDasharray="12 6"
        />

        {/* Inner Solid Ring */}
        <circle
          cx="250"
          cy="250"
          r="115"
          stroke="#73D9E8"
          strokeWidth="1"
          strokeOpacity="0.25"
        />

        {/* Inner Glowing Core Disc */}
        <circle
          cx="250"
          cy="250"
          r="80"
          fill="#071822"
          stroke="#73D9E8"
          strokeWidth="1.5"
          strokeOpacity="0.65"
          filter="url(#lensGlow)"
        />

        {/* Center Crosshairs */}
        <line x1="220" y1="250" x2="280" y2="250" stroke="#73D9E8" strokeWidth="1" strokeOpacity="0.5" />
        <line x1="250" y1="220" x2="250" y2="280" stroke="#73D9E8" strokeWidth="1" strokeOpacity="0.5" />
        <circle cx="250" cy="250" r="3.5" fill="#73D9E8" />

        {/* Technical Corner Focus Brackets */}
        <path d="M 50 110 L 50 70 L 90 70" stroke="#73D9E8" strokeWidth="1.8" strokeOpacity="0.5" fill="none" />
        <path d="M 450 110 L 450 70 L 410 70" stroke="#73D9E8" strokeWidth="1.8" strokeOpacity="0.5" fill="none" />
        <path d="M 50 390 L 50 430 L 90 430" stroke="#73D9E8" strokeWidth="1.8" strokeOpacity="0.5" fill="none" />
        <path d="M 450 390 L 450 430 L 410 430" stroke="#73D9E8" strokeWidth="1.8" strokeOpacity="0.5" fill="none" />
      </svg>

      {/* Floating Precision Text Overlays (Positioned cleanly) */}
      <div className="absolute top-16 right-8 text-[9.5px] font-mono text-[#73D9E8]/85 font-medium tracking-wider">
        <div>Micro-Biometric</div>
        <div>Optical Lens</div>
      </div>

      <div className="absolute top-1/2 right-2 -translate-y-1/2 text-[10px] font-mono text-[#73D9E8]/75 font-medium">
        500µm
      </div>

      <div className="absolute bottom-16 left-16 text-[9.5px] font-mono text-[#73D9E8]/60">
        1mm
      </div>
    </div>
  );
}
