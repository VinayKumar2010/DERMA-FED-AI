import React, { useState, useRef, useLayoutEffect, useEffect } from 'react';

/**
 * FederatedNetworkVisual Component
 * Symmetrical 2x2 Federated Learning Network with dynamically anchored Coordination Core.
 * Restyled with rounded-full smoked glass pills and subtle specular highlights to match
 * the Pinterest spatial computing design system.
 */
export default function FederatedNetworkVisual({ onOpenCore }) {
  const [hoveredNode, setHoveredNode] = useState(null);

  const containerRef = useRef(null);
  const coreRef = useRef(null);
  const portARef = useRef(null);
  const portBRef = useRef(null);
  const portCRef = useRef(null);
  const portDRef = useRef(null);

  const [netCoords, setNetCoords] = useState(null);

  // Dynamically compute exact SVG connection endpoints and Bezier curves
  const updateCoords = () => {
    if (!containerRef.current || !coreRef.current) return;
    const cRect = containerRef.current.getBoundingClientRect();
    const coreRect = coreRef.current.getBoundingClientRect();

    const getCenter = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - cRect.left,
        y: r.top + r.height / 2 - cRect.top,
      };
    };

    const coreCenter = {
      x: coreRect.left + coreRect.width / 2 - cRect.left,
      y: coreRect.top + coreRect.height / 2 - cRect.top,
      radius: coreRect.width / 2,
    };

    const pA = getCenter(portARef.current);
    const pB = getCenter(portBRef.current);
    const pC = getCenter(portCRef.current);
    const pD = getCenter(portDRef.current);

    if (!pA || !pB || !pC || !pD) return;

    // Helper to calculate exact termination point on core outer circular boundary
    const getCoreBoundaryPoint = (p, core) => {
      const angle = Math.atan2(p.y - core.y, p.x - core.x);
      return {
        x: core.x + core.radius * Math.cos(angle),
        y: core.y + core.radius * Math.sin(angle),
      };
    };

    const targetA = getCoreBoundaryPoint(pA, coreCenter);
    const targetB = getCoreBoundaryPoint(pB, coreCenter);
    const targetC = getCoreBoundaryPoint(pC, coreCenter);
    const targetD = getCoreBoundaryPoint(pD, coreCenter);

    // Natural smooth Bezier trajectories from Hospital -> Core
    const createForwardPath = (start, end) => {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const cp1x = start.x + dx * 0.42;
      const cp1y = start.y + dy * 0.08;
      const cp2x = start.x + dx * 0.72;
      const cp2y = start.y + dy * 0.92;
      return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
    };

    const createReversePath = (start, end) => {
      const dx = start.x - end.x;
      const dy = start.y - end.y;
      const cp1x = end.x + dx * 0.28;
      const cp1y = end.y + dy * 0.08;
      const cp2x = end.x + dx * 0.58;
      const cp2y = end.y + dy * 0.92;
      return `M ${end.x.toFixed(1)} ${end.y.toFixed(1)} C ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
    };

    setNetCoords({
      width: cRect.width,
      height: cRect.height,
      coreCenter,
      pA, pB, pC, pD,
      targetA, targetB, targetC, targetD,
      pathA: createForwardPath(pA, targetA),
      pathB: createForwardPath(pB, targetB),
      pathC: createForwardPath(pC, targetC),
      pathD: createForwardPath(pD, targetD),
      revPathA: createReversePath(pA, targetA),
      revPathB: createReversePath(pB, targetB),
      revPathC: createReversePath(pC, targetC),
      revPathD: createReversePath(pD, targetD),
    });
  };

  useLayoutEffect(() => {
    updateCoords();
  }, []);

  useEffect(() => {
    const handleResize = () => updateCoords();
    window.addEventListener('resize', handleResize);

    let ro;
    if (containerRef.current && window.ResizeObserver) {
      ro = new ResizeObserver(() => updateCoords());
      ro.observe(containerRef.current);
    }

    const timer = setTimeout(updateCoords, 60);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (ro) ro.disconnect();
      clearTimeout(timer);
    };
  }, []);

  const coords = netCoords || {
    width: 780,
    height: 488,
    coreCenter: { x: 390, y: 244, radius: 80 },
    pA: { x: 234, y: 120 },
    pB: { x: 546, y: 120 },
    pC: { x: 234, y: 368 },
    pD: { x: 546, y: 368 },
    targetA: { x: 332, y: 186 },
    targetB: { x: 448, y: 186 },
    targetC: { x: 332, y: 302 },
    targetD: { x: 448, y: 302 },
    pathA: 'M 234 120 C 275 125, 305 180, 332 186',
    pathB: 'M 546 120 C 505 125, 475 180, 448 186',
    pathC: 'M 234 368 C 275 363, 305 308, 332 302',
    pathD: 'M 546 368 C 505 363, 475 308, 448 302',
    revPathA: 'M 332 186 C 305 180, 275 125, 234 120',
    revPathB: 'M 448 186 C 475 180, 505 125, 546 120',
    revPathC: 'M 332 302 C 305 308, 275 363, 234 368',
    revPathD: 'M 448 302 C 475 308, 505 363, 546 368',
  };

  const hospitalCards = [
    {
      id: 'A',
      name: 'Virtual Client A',
      clientBadge: 'Simulated 01',
      samples: '812 Lesions',
      accuracy: '812 Train',
      posStyle: { top: '6%', left: '4%' },
      portClass: 'top-[50%] -right-1.5 -translate-y-1/2',
      portRef: portARef,
    },
    {
      id: 'B',
      name: 'Virtual Client B',
      clientBadge: 'Simulated 02',
      samples: '2,090 Lesions',
      accuracy: '2,090 Train',
      posStyle: { top: '6%', right: '4%' },
      portClass: 'top-[50%] -left-1.5 -translate-y-1/2',
      portRef: portBRef,
    },
    {
      id: 'C',
      name: 'Virtual Client C',
      clientBadge: 'Simulated 03',
      samples: '408 Lesions',
      accuracy: '408 Train',
      posStyle: { bottom: '6%', left: '4%' },
      portClass: 'top-[50%] -right-1.5 -translate-y-1/2',
      portRef: portCRef,
    },
    {
      id: 'D',
      name: 'Virtual Client D',
      clientBadge: 'Simulated 04',
      samples: '3,671 Lesions',
      accuracy: '3,671 Train',
      posStyle: { bottom: '6%', right: '4%' },
      portClass: 'top-[50%] -left-1.5 -translate-y-1/2',
      portRef: portDRef,
    },
  ];

  return (
    <div className="w-full">
      {/* MOBILE RESPONSIVE FEDERATED TOPOLOGY (< 640px): Non-overlapping hub + 4 readable client cards */}
      <div className="sm:hidden space-y-3 py-1 select-none">
        <button
          type="button"
          onClick={onOpenCore}
          className="w-full mx-auto max-w-[230px] rounded-full bg-[#0A2344]/92 border border-[#7DD3FC]/45 px-4 py-3 flex items-center justify-center gap-3 shadow-[0_10px_28px_rgba(10,32,64,0.55)] cursor-pointer active:scale-[0.98] transition-all"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8] animate-pulse shrink-0" />
          <div className="text-left">
            <div className="font-display font-semibold text-[11.5px] text-white tracking-wider uppercase leading-tight">
              COORDINATION CORE
            </div>
            <div className="text-[9.5px] font-mono text-[#7DD3FC] mt-0.5">
              Prototype Aggregation • 4 Nodes Synced
            </div>
          </div>
        </button>

        <div className="flex justify-center" aria-hidden="true">
          <div className="w-[1.5px] h-4 bg-gradient-to-b from-[#38BDF8] to-[#7DD3FC]/30" />
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
          {hospitalCards.map((h) => (
            <button
              key={`mob-${h.id}`}
              type="button"
              onClick={onOpenCore}
              className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-[#0D2B52]/90 border border-[#7DD3FC]/40 hover:border-[#38BDF8] shadow-[0_6px_18px_rgba(10,32,64,0.40)] flex items-center gap-2.5 cursor-pointer active:scale-[0.98] transition-all min-h-[54px]"
            >
              <span className="w-2 h-2 rounded-full bg-[#38BDF8] shrink-0" />
              <div className="min-w-0">
                <div className="font-display font-semibold text-[12px] text-white truncate">
                  {h.name}
                </div>
                <div className="text-[10px] font-mono text-[#CFE8FF] mt-0.5 flex flex-wrap items-center gap-1">
                  <span>{h.clientBadge}</span>
                  <span>•</span>
                  <span className="text-[#7DD3FC] font-semibold">{h.accuracy}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* DESKTOP & TABLET SYMMETRICAL 2x2 FEDERATED SVG TOPOLOGY (>= 640px) */}
      <div
        ref={containerRef}
        className="hidden sm:block relative w-full aspect-[16/10] min-h-[340px] max-w-full mx-auto select-none overflow-hidden p-3"
      >
      {/* 1. ANCHORED SVG TRAJECTORIES */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
        viewBox={`0 0 ${coords.width} ${coords.height}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id="connGradTeal"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.90" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Outer Boundary Ring around Central Core */}
        <circle
          cx={coords.coreCenter.x}
          cy={coords.coreCenter.y}
          r={coords.coreCenter.radius + 10}
          stroke="rgba(125, 211, 252, 0.35)"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />

        {/* --- 4 PRIMARY BEZIER CONNECTIONS --- */}
        <path
          d={coords.pathA}
          stroke="url(#connGradTeal)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={coords.pathB}
          stroke="url(#connGradTeal)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={coords.pathC}
          stroke="url(#connGradTeal)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={coords.pathD}
          stroke="url(#connGradTeal)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Subtle, restrained data flow pulses */}
        <circle r="1.5" fill="#70B9C4">
          <animateMotion dur="3.0s" repeatCount="indefinite" path={coords.pathA} key={`in-a-${coords.pathA}`} />
        </circle>
        <circle r="1.5" fill="#70B9C4">
          <animateMotion dur="3.2s" repeatCount="indefinite" path={coords.pathB} key={`in-b-${coords.pathB}`} />
        </circle>
        <circle r="1.5" fill="#70B9C4">
          <animateMotion dur="3.1s" repeatCount="indefinite" path={coords.pathC} key={`in-c-${coords.pathC}`} />
        </circle>
        <circle r="1.5" fill="#70B9C4">
          <animateMotion dur="2.9s" repeatCount="indefinite" path={coords.pathD} key={`in-d-${coords.pathD}`} />
        </circle>
      </svg>

      {/* 2. CENTRAL COORDINATION CORE */}
      <div
        ref={coreRef}
        onClick={onOpenCore}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[128px] h-[128px] sm:w-[150px] sm:h-[150px] rounded-full flex flex-col items-center justify-center cursor-pointer group transition-all duration-300"
      >
        <div className="relative w-[116px] h-[116px] sm:w-[136px] sm:h-[136px] rounded-full bg-[#0A2344]/92 border border-[#7DD3FC]/45 flex flex-col items-center justify-center p-3 text-center shadow-[0_15px_40px_rgba(10,32,64,0.65)] group-hover:border-[#38BDF8] group-hover:scale-[1.03] transition-all backdrop-blur-2xl">
          <div className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] mb-1.5 shadow-[0_0_8px_#38BDF8] animate-pulse" />
          <div className="font-display font-semibold text-[11px] sm:text-[12px] text-white tracking-wider leading-tight uppercase">
            COORDINATION
            <br />
            CORE
          </div>
          <div className="text-[8px] sm:text-[8.5px] text-[#BAE6FD] font-sans mt-0.5 tracking-tight leading-tight">
            Prototype Aggregation
          </div>
          <div className="text-[7.5px] sm:text-[8px] font-mono text-[#7DD3FC] mt-1 flex items-center gap-1 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
            <span>4 Nodes Synced</span>
          </div>
        </div>
      </div>

      {/* 3. FOUR MINIMAL SCIENTIFIC HOSPITAL NODES (Sapphire Glass Pills) */}
      {hospitalCards.map((h) => {
        const isHovered = hoveredNode === h.id;

        return (
          <div
            key={h.id}
            style={h.posStyle}
            onMouseEnter={() => setHoveredNode(h.id)}
            onMouseLeave={() => setHoveredNode(null)}
            onClick={onOpenCore}
            className={`absolute z-20 px-4 py-2.5 rounded-full bg-[#0D2B52]/90 hover:bg-[#133A6B]/95 border border-[#7DD3FC]/40 hover:border-[#38BDF8] shadow-[0_8px_25px_rgba(10,32,64,0.45)] cursor-pointer transition-all duration-200 flex items-center gap-3 backdrop-blur-xl ${
              isHovered ? 'scale-105 border-[#38BDF8]' : ''
            }`}
          >
            {/* Connection Endpoint */}
            <div
              ref={h.portRef}
              className={`absolute ${h.portClass} w-2 h-2 rounded-full bg-[#38BDF8] border border-white z-30`}
            />

            {/* Status Dot */}
            <div className="w-2 h-2 rounded-full bg-[#38BDF8] shrink-0" />

            {/* Identification: Name & Client ID */}
            <div className="flex flex-col text-left">
              <div className="font-display font-semibold text-[12px] sm:text-[12.5px] text-white tracking-tight leading-tight">
                {h.name}
              </div>
              <div className="text-[9.5px] font-mono text-[#CFE8FF] tracking-wide mt-0.5 flex items-center gap-1.5">
                <span>{h.clientBadge}</span>
                <span>•</span>
                <span className="text-[#7DD3FC] font-medium">{h.accuracy}</span>
              </div>
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
}
