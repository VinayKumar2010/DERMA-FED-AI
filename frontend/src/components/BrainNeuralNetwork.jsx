import React from 'react';
import { Sparkles } from 'lucide-react';

export default function BrainNeuralNetwork() {
  // 20 synaptic nodes mapping the cerebral cortex and brain structure
  const synapticNodes = [
    // Frontal Lobe (left side of head)
    { id: 1, cx: 80, cy: 110, r: 3.5, color: 'cyan', delay: '0s' },
    { id: 2, cx: 105, cy: 90, r: 4.0, color: 'gold', delay: '0.6s' },
    { id: 3, cx: 125, cy: 120, r: 3.0, color: 'cyan', delay: '1.2s' },
    { id: 4, cx: 95, cy: 145, r: 3.2, color: 'cyan', delay: '1.8s' },

    // Superior / Parietal Lobe (top of brain)
    { id: 5, cx: 145, cy: 75, r: 4.5, color: 'gold', delay: '0.4s' },
    { id: 6, cx: 175, cy: 70, r: 3.5, color: 'cyan', delay: '1.0s' },
    { id: 7, cx: 160, cy: 105, r: 4.0, color: 'cyan', delay: '1.6s' },
    { id: 8, cx: 195, cy: 90, r: 3.8, color: 'gold', delay: '2.2s' },

    // Occipital Lobe (back of brain)
    { id: 9, cx: 230, cy: 110, r: 4.2, color: 'cyan', delay: '0.8s' },
    { id: 10, cx: 245, cy: 140, r: 3.5, color: 'gold', delay: '1.4s' },
    { id: 11, cx: 220, cy: 155, r: 3.2, color: 'cyan', delay: '2.0s' },

    // Central & Temporal Lobe (middle/lower brain)
    { id: 12, cx: 140, cy: 150, r: 4.0, color: 'gold', delay: '0.3s' },
    { id: 13, cx: 175, cy: 140, r: 4.5, color: 'cyan', delay: '0.9s' },
    { id: 14, cx: 170, cy: 175, r: 3.5, color: 'cyan', delay: '1.5s' },
    { id: 15, cx: 130, cy: 180, r: 3.0, color: 'gold', delay: '2.1s' },

    // Cerebellum & Brain Stem (lower back and descending spinal cord)
    { id: 16, cx: 215, cy: 195, r: 3.8, color: 'cyan', delay: '0.5s' },
    { id: 17, cx: 190, cy: 215, r: 4.0, color: 'gold', delay: '1.1s' },
    { id: 18, cx: 180, cy: 255, r: 3.2, color: 'cyan', delay: '1.7s' },
    { id: 19, cx: 185, cy: 295, r: 3.0, color: 'cyan', delay: '2.3s' },
    { id: 20, cx: 190, cy: 340, r: 2.8, color: 'gold', delay: '0.7s' },
  ];

  // Synaptic Axon Connections
  const connections = [
    { from: 1, to: 2, path: 'M 80 110 Q 92 98 105 90' },
    { from: 2, to: 5, path: 'M 105 90 Q 125 80 145 75' },
    { from: 5, to: 6, path: 'M 145 75 Q 160 72 175 70' },
    { from: 6, to: 8, path: 'M 175 70 Q 185 80 195 90' },
    { from: 8, to: 9, path: 'M 195 90 Q 212 98 230 110' },
    { from: 9, to: 10, path: 'M 230 110 Q 240 125 245 140' },
    { from: 10, to: 11, path: 'M 245 140 Q 232 150 220 155' },
    { from: 1, to: 4, path: 'M 80 110 Q 88 128 95 145' },
    { from: 4, to: 12, path: 'M 95 145 Q 118 148 140 150' },
    { from: 2, to: 3, path: 'M 105 90 Q 115 105 125 120' },
    { from: 3, to: 7, path: 'M 125 120 Q 142 112 160 105' },
    { from: 7, to: 13, path: 'M 160 105 Q 168 122 175 140' },
    { from: 12, to: 13, path: 'M 140 150 Q 158 145 175 140' },
    { from: 13, to: 14, path: 'M 175 140 Q 172 158 170 175' },
    { from: 11, to: 16, path: 'M 220 155 Q 218 175 215 195' },
    { from: 14, to: 17, path: 'M 170 175 Q 180 195 190 215' },
    { from: 16, to: 17, path: 'M 215 195 Q 202 205 190 215' },
    { from: 17, to: 18, path: 'M 190 215 Q 185 235 180 255' },
    { from: 18, to: 19, path: 'M 180 255 Q 182 275 185 295' },
    { from: 19, to: 20, path: 'M 185 295 Q 188 318 190 340' },
  ];

  return (
    <div className="absolute top-[8%] sm:top-[12%] right-[2%] sm:right-[5%] md:right-[7%] lg:right-[9%] w-[320px] sm:w-[380px] lg:w-[420px] h-[400px] sm:h-[460px] pointer-events-none select-none z-10 hidden sm:block">
      
      {/* 1. Volumetric Brain Activity Glow (Cerebral Cortex Ambient Illumination) */}
      <div
        className="absolute top-[10%] left-[20%] w-[220px] h-[170px] rounded-full pointer-events-none animate-brain-glow"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(115, 217, 232, 0.22) 0%, rgba(240, 205, 125, 0.12) 40%, transparent 70%)',
          filter: 'blur(35px)',
        }}
      />

      {/* 2. SVG Synaptic Pathways & Action Potential Pulses */}
      <svg
        className="w-full h-full"
        viewBox="0 0 320 380"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="axonCyan" x1="0" y1="0" x2="320" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#73D9E8" stopOpacity="0.75" />
            <stop offset="50%" stopColor="#43BFC7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.8" />
          </linearGradient>

          <linearGradient id="axonGold" x1="0" y1="0" x2="320" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE082" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#F5D076" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.7" />
          </linearGradient>

          <filter id="synapseGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Neural Axon Fibers */}
        {connections.map((c, i) => (
          <g key={i}>
            {/* Background connection stroke */}
            <path
              d={c.path}
              stroke={i % 3 === 0 ? 'url(#axonGold)' : 'url(#axonCyan)'}
              strokeWidth={i % 2 === 0 ? '1.5' : '1.2'}
              strokeOpacity="0.6"
              strokeLinecap="round"
            />
            {/* Moving dash highlight along axon */}
            <path
              d={c.path}
              stroke="#FFFFFF"
              strokeWidth="0.8"
              strokeDasharray="4 8"
              className="animate-stream-flow"
              strokeOpacity="0.7"
            />
          </g>
        ))}

        {/* Traveling Action Potential Light Pulses */}
        <circle r="2.8" fill="#73D9E8" filter="url(#synapseGlow)">
          <animateMotion dur="3.2s" repeatCount="indefinite" path="M 105 90 Q 125 80 145 75" />
        </circle>
        <circle r="2.5" fill="#FFE082" filter="url(#synapseGlow)">
          <animateMotion dur="3.8s" repeatCount="indefinite" path="M 160 105 Q 168 122 175 140" />
        </circle>
        <circle r="3.0" fill="#73D9E8" filter="url(#synapseGlow)">
          <animateMotion dur="4.2s" repeatCount="indefinite" path="M 170 175 Q 180 195 190 215" />
        </circle>
        <circle r="2.5" fill="#FFE082" filter="url(#synapseGlow)">
          <animateMotion dur="4.5s" repeatCount="indefinite" path="M 180 255 Q 182 275 185 295" />
        </circle>

        {/* Synaptic Neuron Nodes with Staggered Pulses */}
        {synapticNodes.map((n) => {
          const isGold = n.color === 'gold';
          return (
            <g key={n.id} className={isGold ? 'animate-synapse-gold' : 'animate-synapse-cyan'} style={{ transformOrigin: `${n.cx}px ${n.cy}px`, animationDelay: n.delay }}>
              {/* Outer halo */}
              <circle
                cx={n.cx}
                cy={n.cy}
                r={n.r * 2.2}
                fill={isGold ? 'rgba(255, 224, 130, 0.18)' : 'rgba(115, 217, 232, 0.22)'}
              />
              {/* Main Node */}
              <circle
                cx={n.cx}
                cy={n.cy}
                r={n.r}
                fill={isGold ? '#FFE082' : '#73D9E8'}
                filter="url(#synapseGlow)"
              />
              {/* Node Center Highlight */}
              <circle cx={n.cx} cy={n.cy} r={n.r * 0.45} fill="#FFFFFF" />
            </g>
          );
        })}
      </svg>

      {/* Prominent 4-Point Star Sparkle on Right Chest Area */}
      <div className="absolute bottom-4 right-10 pointer-events-none z-20">
        <Sparkles className="w-8 h-8 text-[#73D9E8] drop-shadow-[0_0_16px_rgba(115,217,232,0.9)] animate-pulse" />
      </div>

    </div>
  );
}
