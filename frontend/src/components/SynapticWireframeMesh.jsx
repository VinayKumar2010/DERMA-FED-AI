import React from 'react';

/**
 * SynapticWireframeMesh Component
 * Recreates the lower-left 3D topographical wireframe & molecular graph network
 * visible in the reference screenshot:
 * - Isometric polygonal terrain mesh (cyan/teal on the left)
 * - Transitions smoothly into an amber/golden synaptic particle lattice (on the right)
 * - Pulsing bioluminescent nodes & flowing signal pulses
 */
export default function SynapticWireframeMesh() {
  // Grid vertices for 3D perspective surface
  const meshPoints = [
    // Back row (cyan/deep)
    { x: 30, y: 160, color: '#43BFC7', r: 2.2 },
    { x: 80, y: 152, color: '#43BFC7', r: 2.5 },
    { x: 130, y: 140, color: '#73D9E8', r: 2.5 },
    { x: 185, y: 132, color: '#73D9E8', r: 2.8, pulse: true },
    { x: 245, y: 145, color: '#FBBF24', r: 3.0 },
    { x: 310, y: 165, color: '#F59E0B', r: 2.8, pulse: true },

    // Mid-back row
    { x: 15, y: 195, color: '#43BFC7', r: 2.2 },
    { x: 65, y: 185, color: '#43BFC7', r: 2.5 },
    { x: 120, y: 172, color: '#73D9E8', r: 3.0, pulse: true },
    { x: 175, y: 160, color: '#73D9E8', r: 3.2 },
    { x: 235, y: 178, color: '#FBBF24', r: 3.2, pulse: true },
    { x: 300, y: 202, color: '#F59E0B', r: 3.0 },
    { x: 365, y: 220, color: '#F59E0B', r: 2.5 },

    // Mid-front row
    { x: 45, y: 225, color: '#43BFC7', r: 2.5 },
    { x: 105, y: 208, color: '#73D9E8', r: 2.8 },
    { x: 160, y: 195, color: '#73D9E8', r: 3.5, pulse: true },
    { x: 220, y: 215, color: '#FBBF24', r: 3.5 },
    { x: 285, y: 240, color: '#F59E0B', r: 3.2, pulse: true },
    { x: 350, y: 255, color: '#F59E0B', r: 2.8 },

    // Front row
    { x: 85, y: 248, color: '#43BFC7', r: 2.5 },
    { x: 145, y: 232, color: '#73D9E8', r: 3.0 },
    { x: 205, y: 252, color: '#FBBF24', r: 3.2, pulse: true },
    { x: 270, y: 275, color: '#F59E0B', r: 3.0 },
    { x: 335, y: 290, color: '#F59E0B', r: 2.5 },
  ];

  // Triangulation lines connecting the vertices
  const meshLines = [
    // Longitudinal lines
    'M 30 160 L 80 152 L 130 140 L 185 132 L 245 145 L 310 165',
    'M 15 195 L 65 185 L 120 172 L 175 160 L 235 178 L 300 202 L 365 220',
    'M 45 225 L 105 208 L 160 195 L 220 215 L 285 240 L 350 255',
    'M 85 248 L 145 232 L 205 252 L 270 275 L 335 290',

    // Diagonal transversal lines
    'M 30 160 L 65 185 L 105 208 L 145 232',
    'M 80 152 L 120 172 L 160 195 L 205 252',
    'M 130 140 L 175 160 L 220 215 L 270 275',
    'M 185 132 L 235 178 L 285 240 L 335 290',
    'M 245 145 L 300 202 L 350 255',

    // Cross-links creating polygonal mesh
    'M 80 152 L 65 185',
    'M 130 140 L 120 172',
    'M 185 132 L 175 160',
    'M 245 145 L 235 178',
    'M 310 165 L 300 202',
    'M 65 185 L 105 208',
    'M 120 172 L 160 195',
    'M 175 160 L 220 215',
    'M 235 178 L 285 240',
    'M 300 202 L 350 255',
  ];

  return (
    <div className="absolute left-0 bottom-4 w-[380px] sm:w-[460px] lg:w-[540px] h-[280px] sm:h-[320px] pointer-events-none select-none z-10 opacity-75">
      <svg
        className="w-full h-full"
        viewBox="0 0 440 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Gradient transitioning from cyan on left to golden amber on right */}
          <linearGradient id="meshGrad" x1="0" y1="180" x2="400" y2="240" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#43BFC7" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#73D9E8" stopOpacity="0.75" />
            <stop offset="75%" stopColor="#FBBF24" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.6" />
          </linearGradient>

          <filter id="meshNodeGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* 1. Underlying Wireframe Polygon Connections */}
        {meshLines.map((d, i) => (
          <path
            key={i}
            d={d}
            stroke="url(#meshGrad)"
            strokeWidth={i < 4 ? '1.2' : '0.9'}
            strokeOpacity="0.7"
            strokeLinecap="round"
          />
        ))}

        {/* 2. Streaming Dashed Action Potential along Key Ridge */}
        <path
          d="M 15 195 L 65 185 L 120 172 L 175 160 L 235 178 L 300 202 L 365 220"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          className="animate-stream-flow"
        />

        {/* 3. Traveling Signal Pulse */}
        <circle r="3.2" fill="#73D9E8" filter="url(#meshNodeGlow)">
          <animateMotion
            dur="4s"
            repeatCount="indefinite"
            path="M 15 195 L 65 185 L 120 172 L 175 160 L 235 178 L 300 202 L 365 220"
          />
        </circle>
        <circle r="2.8" fill="#FBBF24" filter="url(#meshNodeGlow)">
          <animateMotion
            dur="3.4s"
            repeatCount="indefinite"
            path="M 45 225 L 105 208 L 160 195 L 220 215 L 285 240 L 350 255"
          />
        </circle>

        {/* 4. Bioluminescent Node Vertices */}
        {meshPoints.map((pt, i) => (
          <g key={i}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={pt.r}
              fill={pt.color}
              filter="url(#meshNodeGlow)"
              className={pt.pulse ? 'animate-pulse' : ''}
              style={{ animationDuration: `${2 + (i % 3)}s` }}
            />
            {pt.pulse && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r={pt.r * 2.2}
                stroke={pt.color}
                strokeWidth="0.8"
                strokeOpacity="0.4"
                className="animate-ping"
                style={{ animationDuration: `${3 + (i % 2)}s` }}
              />
            )}
          </g>
        ))}

        {/* Technical Coordinate Scale Tick Marks */}
        <line x1="20" y1="285" x2="60" y2="285" stroke="#73D9E8" strokeWidth="1" strokeOpacity="0.4" />
        <line x1="20" y1="280" x2="20" y2="290" stroke="#73D9E8" strokeWidth="1" strokeOpacity="0.4" />
        <line x1="60" y1="280" x2="60" y2="290" stroke="#73D9E8" strokeWidth="1" strokeOpacity="0.4" />
        <text x="70" y="288" fill="#73D9E8" fontSize="8" fontFamily="monospace" opacity="0.65">
          500µm LAT-GRID
        </text>
      </svg>
    </div>
  );
}
