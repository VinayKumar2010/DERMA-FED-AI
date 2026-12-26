import React from 'react';

/**
 * SkinAnatomyCutawaySvg
 *
 * Original inline SVG schematic matching the Phase 14.4 approved visual proposal:
 * - Three principal illustrated layers: Epidermis, Dermis, Hypodermis
 * - Individual dendritic Melanocytes rendered inside the basal epidermis (stratum basale)
 * - Approximate site-dependent layer depth references (no thickness range assigned to melanocytes)
 * - Orbital cyan scanner rings and Spatial Glass palette
 * - Zero external raster dependencies; educational non-diagnostic illustration only
 */
export default function SkinAnatomyCutawaySvg({ activeLayer = 'epidermis' }) {
  const isLayerDimmed = (id) => (activeLayer && activeLayer !== id ? 0.78 : 1);

  return (
    <svg
      viewBox="0 0 520 350"
      className="w-full max-w-[440px] max-h-[252px] sm:max-h-[268px] h-auto mx-auto select-none"
      role="img"
      aria-labelledby="skin-cutaway-svg-title skin-cutaway-svg-desc"
    >
      <title id="skin-cutaway-svg-title">
        Educational Skin Anatomy Cutaway Schematic
      </title>
      <desc id="skin-cutaway-svg-desc">
        Schematic cross-section illustration showing three principal skin layers
        (Epidermis, Dermis, Hypodermis) and individual dendritic melanocyte cells
        within the basal epidermis above cyan orbital rings. Not to scale.
      </desc>

      <defs>
        <radialGradient id="skinCutawayDiscGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.62" />
          <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.34" />
          <stop offset="75%" stopColor="#0284C7" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="skinCutawayEpiTop" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F7D0BC" />
          <stop offset="100%" stopColor="#E7AC93" />
        </linearGradient>
        <linearGradient id="skinCutawayEpiLeft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E8A98E" />
          <stop offset="100%" stopColor="#D28970" />
        </linearGradient>
        <linearGradient id="skinCutawayEpiRight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D9947A" />
          <stop offset="100%" stopColor="#C0745B" />
        </linearGradient>
        <linearGradient id="skinCutawayDermLeft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D47467" />
          <stop offset="100%" stopColor="#AD4B43" />
        </linearGradient>
        <linearGradient id="skinCutawayDermRight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#BD594E" />
          <stop offset="100%" stopColor="#943934" />
        </linearGradient>
        <linearGradient id="skinCutawayHypoLeft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E8B96E" />
          <stop offset="100%" stopColor="#C6893B" />
        </linearGradient>
        <linearGradient id="skinCutawayHypoRight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D69F4E" />
          <stop offset="100%" stopColor="#AD7026" />
        </linearGradient>
        <filter id="skinCutawayCyanGlow" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Orbital Cyan Hologram Rings */}
      <ellipse
        cx="260"
        cy="182"
        rx="212"
        ry="54"
        fill="none"
        stroke="#7DD3FC"
        strokeOpacity="0.48"
        strokeWidth="1.5"
      />
      <ellipse cx="260" cy="282" rx="198" ry="46" fill="url(#skinCutawayDiscGrad)" />
      <ellipse
        cx="260"
        cy="282"
        rx="190"
        ry="41"
        fill="none"
        stroke="#7DD3FC"
        strokeOpacity="0.88"
        strokeWidth="2"
        filter="url(#skinCutawayCyanGlow)"
      />
      <ellipse
        cx="260"
        cy="284"
        rx="148"
        ry="31"
        fill="none"
        stroke="#E0F2FE"
        strokeOpacity="0.85"
        strokeWidth="1.3"
      />
      <ellipse
        cx="260"
        cy="286"
        rx="106"
        ry="20"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.70"
        strokeWidth="1.0"
      />

      {/* PRINCIPAL LAYER 3: HYPODERMIS */}
      <g
        id="layer-hypodermis"
        style={{
          opacity: isLayerDimmed('hypodermis'),
          transition: 'opacity 200ms ease',
        }}
      >
        <polygon
          points="148,214 260,260 260,296 148,250"
          fill="url(#skinCutawayHypoLeft)"
          stroke={activeLayer === 'hypodermis' ? '#FDE68A' : '#FCD34D'}
          strokeOpacity={activeLayer === 'hypodermis' ? '0.85' : '0.35'}
          strokeWidth={activeLayer === 'hypodermis' ? '1.6' : '1'}
        />
        <polygon
          points="260,260 372,214 372,250 260,296"
          fill="url(#skinCutawayHypoRight)"
          stroke={activeLayer === 'hypodermis' ? '#FDE68A' : '#F59E0B'}
          strokeOpacity={activeLayer === 'hypodermis' ? '0.85' : '0.35'}
          strokeWidth={activeLayer === 'hypodermis' ? '1.6' : '1'}
        />
        <g
          fill="#FDE68A"
          fillOpacity="0.60"
          stroke="#92400E"
          strokeOpacity="0.45"
          strokeWidth="0.9"
        >
          <circle cx="168" cy="241" r="8.5" />
          <circle cx="188" cy="250" r="9.5" />
          <circle cx="209" cy="258" r="8.5" />
          <circle cx="230" cy="267" r="9.5" />
          <circle cx="249" cy="276" r="8" />
          <circle cx="177" cy="256" r="6.5" />
          <circle cx="198" cy="265" r="7.5" />
          <circle cx="220" cy="274" r="7.5" />
          <circle cx="240" cy="283" r="7" />
          <circle cx="272" cy="275" r="8.5" />
          <circle cx="292" cy="266" r="9.5" />
          <circle cx="313" cy="257" r="8.5" />
          <circle cx="334" cy="248" r="9.5" />
          <circle cx="354" cy="239" r="8" />
          <circle cx="283" cy="282" r="6.5" />
          <circle cx="304" cy="272" r="7.5" />
          <circle cx="325" cy="263" r="7.5" />
          <circle cx="345" cy="253" r="6.5" />
        </g>
      </g>

      {/* PRINCIPAL LAYER 2: DERMIS */}
      <g
        id="layer-dermis"
        style={{
          opacity: isLayerDimmed('dermis'),
          transition: 'opacity 200ms ease',
        }}
      >
        <path
          d="M148,136 Q166,149 185,147 Q204,164 222,162 Q241,178 260,180 L260,260 L148,214 Z"
          fill="url(#skinCutawayDermLeft)"
          stroke={activeLayer === 'dermis' ? '#7DD3FC' : 'none'}
          strokeWidth={activeLayer === 'dermis' ? '1.3' : '0'}
        />
        <path
          d="M260,180 Q279,178 298,162 Q316,164 335,147 Q354,149 372,136 L372,214 L260,260 Z"
          fill="url(#skinCutawayDermRight)"
          stroke={activeLayer === 'dermis' ? '#7DD3FC' : 'none'}
          strokeWidth={activeLayer === 'dermis' ? '1.3' : '0'}
        />
        <g
          stroke="#FECDD3"
          strokeOpacity={activeLayer === 'dermis' ? '0.68' : '0.44'}
          strokeWidth="1.25"
          fill="none"
          strokeLinecap="round"
        >
          <path d="M160,166 C188,180 218,190 250,206" />
          <path d="M156,184 C190,202 218,210 252,228" />
          <path d="M162,202 C192,216 222,230 250,245" />
          <path d="M270,206 C300,192 332,180 362,166" />
          <path d="M268,228 C300,212 332,200 362,184" />
          <path d="M270,245 C300,230 332,216 360,202" />
        </g>
        <path
          d="M180,222 L180,164 Q185,153 190,164 L190,226"
          stroke="#EF4444"
          strokeWidth="1.7"
          fill="none"
          strokeOpacity="0.82"
        />
        <path
          d="M216,236 L216,178 Q221,167 226,178 L226,240"
          stroke="#3B82F6"
          strokeWidth="1.7"
          fill="none"
          strokeOpacity="0.82"
        />
        <path
          d="M302,236 L302,175 Q307,164 312,175 L312,232"
          stroke="#EF4444"
          strokeWidth="1.7"
          fill="none"
          strokeOpacity="0.78"
        />
        <path
          d="M308,108 C309,149 301,186 290,218 C286,229 298,234 303,224 C314,200 318,160 318,110"
          fill="#4A251B"
          stroke="#78350F"
          strokeWidth="1"
        />
        <ellipse
          cx="295"
          cy="180"
          rx="8.5"
          ry="5.5"
          transform="rotate(-18 295 180)"
          fill="#FDBA74"
          fillOpacity="0.82"
        />
      </g>

      {/* PRINCIPAL LAYER 1: EPIDERMIS + NATURAL BASEMENT MEMBRANE CONTOUR */}
      <g
        id="layer-epidermis"
        style={{
          opacity: activeLayer === 'melanocyte' ? 0.94 : isLayerDimmed('epidermis'),
          transition: 'opacity 200ms ease',
        }}
      >
        <polygon
          points="260,50 372,96 260,142 148,96"
          fill="url(#skinCutawayEpiTop)"
          stroke={activeLayer === 'epidermis' ? '#E0F2FE' : '#FDE2D2'}
          strokeOpacity={activeLayer === 'epidermis' ? '0.92' : '0.65'}
          strokeWidth={activeLayer === 'epidermis' ? '1.6' : '1'}
        />
        <g stroke="#C98268" strokeOpacity="0.32" strokeWidth="0.9" fill="none">
          <path d="M190,78 L302,124 M224,64 L336,110 M184,110 L296,64 M220,126 L332,80" />
        </g>
        <path
          d="M148,96 L260,142 L260,180 Q241,178 222,162 Q204,164 185,147 Q166,149 148,136 Z"
          fill="url(#skinCutawayEpiLeft)"
        />
        <path
          d="M260,142 L372,96 L372,136 Q354,149 335,147 Q316,164 298,162 Q279,178 260,180 Z"
          fill="url(#skinCutawayEpiRight)"
        />
        {/* Natural tissue basement membrane boundary contour */}
        <path
          d="M148,136 Q166,149 185,147 Q204,164 222,162 Q241,178 260,180 Q279,178 298,162 Q316,164 335,147 Q354,149 372,136"
          fill="none"
          stroke="#F6C8B6"
          strokeOpacity="0.72"
          strokeWidth="1.2"
        />
        <path
          d="M308,108 C312,78 320,52 332,28"
          stroke="#3B1D14"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M309,107 C313,78 321,53 332,30"
          stroke="#854D27"
          strokeWidth="1.0"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* INDIVIDUAL PIGMENT-PRODUCING MELANOCYTES INSIDE BASAL EPIDERMIS */}
      <g
        id="basal-melanocytes"
        style={{
          opacity: activeLayer === 'melanocyte' ? 1 : 0.88,
          transition: 'opacity 200ms ease',
        }}
      >
        <g transform="translate(178,135)">
          {activeLayer === 'melanocyte' && (
            <circle
              cx="0"
              cy="-2"
              r="9.5"
              fill="#38BDF8"
              fillOpacity="0.18"
              stroke="#7DD3FC"
              strokeOpacity="0.75"
              strokeWidth="0.9"
            />
          )}
          <path
            d="M0,0 L-7,-8 M0,0 L-2,-11 M0,0 L5,-10 M0,0 L9,-5"
            stroke="#3B1F16"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <ellipse cx="0" cy="1" rx="4.2" ry="3.2" fill="#5C2D1E" stroke="#7DD3FC" strokeWidth="0.9" />
          <circle cx="-1" cy="-9" r="1.0" fill="#78350F" />
          <circle cx="5" cy="-9" r="1.0" fill="#78350F" />
        </g>

        <g transform="translate(218,153)">
          {activeLayer === 'melanocyte' && (
            <circle
              cx="0"
              cy="-2"
              r="9.5"
              fill="#38BDF8"
              fillOpacity="0.18"
              stroke="#7DD3FC"
              strokeOpacity="0.75"
              strokeWidth="0.9"
            />
          )}
          <path
            d="M0,0 L-8,-8 M0,0 L-1,-12 M0,0 L6,-10 M0,0 L10,-4"
            stroke="#3B1F16"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <ellipse cx="0" cy="1" rx="4.4" ry="3.3" fill="#5C2D1E" stroke="#7DD3FC" strokeWidth="1.0" />
          <circle cx="-2" cy="-10" r="1.0" fill="#78350F" />
          <circle cx="7" cy="-8" r="1.0" fill="#78350F" />
        </g>

        <g transform="translate(298,153)">
          <circle
            cx="0"
            cy="-2"
            r={activeLayer === 'melanocyte' ? '12' : '9.5'}
            fill="#38BDF8"
            fillOpacity={activeLayer === 'melanocyte' ? '0.28' : '0.16'}
            stroke="#7DD3FC"
            strokeOpacity={activeLayer === 'melanocyte' ? '0.92' : '0.62'}
            strokeWidth="1.0"
          />
          <path
            d="M0,0 L-7,-9 M0,0 L0,-12 M0,0 L7,-9 M0,0 L10,-3"
            stroke="#2D160F"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <ellipse cx="0" cy="1" rx="4.5" ry="3.4" fill="#5C2D1E" stroke="#E0F2FE" strokeWidth="1.1" />
          <circle cx="-5" cy="-8" r="1.1" fill="#92400E" />
          <circle cx="6" cy="-8" r="1.1" fill="#92400E" />
        </g>

        <g transform="translate(342,135)">
          {activeLayer === 'melanocyte' && (
            <circle
              cx="0"
              cy="-2"
              r="9.5"
              fill="#38BDF8"
              fillOpacity="0.18"
              stroke="#7DD3FC"
              strokeOpacity="0.75"
              strokeWidth="0.9"
            />
          )}
          <path
            d="M0,0 L-7,-8 M0,0 L0,-11 M0,0 L6,-9 M0,0 L8,-3"
            stroke="#3B1F16"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <ellipse cx="0" cy="1" rx="4.2" ry="3.2" fill="#5C2D1E" stroke="#7DD3FC" strokeWidth="0.9" />
          <circle cx="5" cy="-8" r="1.0" fill="#78350F" />
        </g>
      </g>

      {/* Crisp Isometric Outer Edge */}
      <polygon
        points="260,50 372,96 372,250 260,296 148,250 148,96"
        fill="none"
        stroke="#7DD3FC"
        strokeOpacity="0.34"
        strokeWidth="1"
      />

      {/* High-Contrast Leader Callout Badges */}
      <g fontFamily="'JetBrains Mono', Consolas, monospace" fontSize="9.5">
        {/* 1. Epidermis */}
        <line x1="148" y1="108" x2="134" y2="108" stroke="#7DD3FC" strokeWidth="1.2" />
        <circle cx="148" cy="108" r="2.6" fill="#E0F2FE" />
        <rect
          x="4"
          y="92"
          width="130"
          height="32"
          rx="6"
          fill="#06142B"
          fillOpacity="0.90"
          stroke={activeLayer === 'epidermis' ? '#38BDF8' : '#7DD3FC'}
          strokeOpacity={activeLayer === 'epidermis' ? '0.92' : '0.45'}
        />
        <text x="11" y="106" fill="#FFFFFF" fontWeight="700">
          1. EPIDERMIS
        </text>
        <text x="11" y="119" fill="#7DD3FC" fontSize="8.6">
          Approx. 0.05–0.15 mm*
        </text>

        {/* Melanocytes (Basal Cell Type — no mm thickness) */}
        <line
          x1="308"
          y1="145"
          x2="386"
          y2="132"
          stroke="#38BDF8"
          strokeWidth="1.4"
          strokeDasharray="3 2"
        />
        <circle cx="308" cy="145" r="2.8" fill="#E0F2FE" />
        <rect
          x="386"
          y="116"
          width="130"
          height="34"
          rx="6"
          fill="#06142B"
          fillOpacity="0.92"
          stroke={activeLayer === 'melanocyte' ? '#38BDF8' : '#7DD3FC'}
          strokeOpacity={activeLayer === 'melanocyte' ? '0.95' : '0.55'}
        />
        <text x="393" y="130" fill="#FFFFFF" fontWeight="700">
          MELANOCYTES
        </text>
        <text x="393" y="143" fill="#BAE6FD" fontSize="8.6">
          Basal epidermis cells
        </text>

        {/* 2. Dermis */}
        <line x1="148" y1="186" x2="134" y2="186" stroke="#7DD3FC" strokeWidth="1.2" />
        <circle cx="148" cy="186" r="2.6" fill="#E0F2FE" />
        <rect
          x="4"
          y="170"
          width="130"
          height="32"
          rx="6"
          fill="#06142B"
          fillOpacity="0.90"
          stroke={activeLayer === 'dermis' ? '#38BDF8' : '#7DD3FC'}
          strokeOpacity={activeLayer === 'dermis' ? '0.92' : '0.45'}
        />
        <text x="11" y="184" fill="#FFFFFF" fontWeight="700">
          2. DERMIS
        </text>
        <text x="11" y="197" fill="#7DD3FC" fontSize="8.6">
          Approx. 0.15–3.0 mm*
        </text>

        {/* 3. Hypodermis */}
        <line x1="372" y1="236" x2="386" y2="236" stroke="#C5A878" strokeWidth="1.2" />
        <circle cx="372" cy="236" r="2.6" fill="#FDE68A" />
        <rect
          x="386"
          y="220"
          width="130"
          height="32"
          rx="6"
          fill="#06142B"
          fillOpacity="0.90"
          stroke={activeLayer === 'hypodermis' ? '#FDE68A' : '#C5A878'}
          strokeOpacity={activeLayer === 'hypodermis' ? '0.92' : '0.55'}
        />
        <text x="393" y="234" fill="#FFFFFF" fontWeight="700">
          3. HYPODERMIS
        </text>
        <text x="393" y="247" fill="#FDE68A" fontSize="8.6">
          Approx. 3.0–10 mm*
        </text>
      </g>

      {/* Foreground Cyan Rim Glint overlapping lower edge */}
      <path
        d="M 70 282 A 190 41 0 0 0 450 282"
        fill="none"
        stroke="#A5F3FC"
        strokeOpacity="0.88"
        strokeWidth="1.8"
      />
    </svg>
  );
}
