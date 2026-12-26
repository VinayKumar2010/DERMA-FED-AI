import React, { useState, useEffect } from 'react';

/**
 * SpatialArchitecturalEnvironment Component
 *
 * Implements the Futuristic Clinical Dermatology Research Laboratory Environment:
 * - Empty, pristine, world-class medical imaging research facility
 * - Realistic clinical machines, multispectral dermoscopy workstations, and diagnostic monitors
 * - Premium graphite architectural panels, frosted glass partitions, polished clinical resin flooring
 * - Cool white ambient lighting, muted clinical teal accents, soft blue-grey illumination
 * - Subtle camera depth parallax tracking mouse movement
 * - STRICT NO HUMANS: Completely empty laboratory
 * - Preserves the foreground spatial computing interface as the visual focal point
 */
export default function SpatialArchitecturalEnvironment({ activeTab = 'home', theme = 'dark' }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let animId;

    const handleMouseMove = (e) => {
      // Gentle depth parallax: max +/- 12px horizontal, +/- 8px vertical
      const xPct = (e.clientX / window.innerWidth) - 0.5;
      const yPct = (e.clientY / window.innerHeight) - 0.5;
      targetX = xPct * -14;
      targetY = yPct * -8;
    };

    const updateParallax = () => {
      currentX += (targetX - currentX) * 0.04;
      currentY += (targetY - currentY) * 0.04;
      setOffset({ x: currentX, y: currentY });
      animId = requestAnimationFrame(updateParallax);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    animId = requestAnimationFrame(updateParallax);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animId);
    };
  }, []);

  const getTabAccentProfile = () => {
    switch (activeTab) {
      case 'analyze':
        return {
          glowPrimary: 'rgba(56, 189, 248, 0.34)',
          glowSecondary: 'rgba(197, 168, 120, 0.16)',
          ringStroke: '#38BDF8',
          gridOpacity: 0.24,
        };
      case 'explainability':
        return {
          glowPrimary: 'rgba(34, 211, 238, 0.36)',
          glowSecondary: 'rgba(99, 102, 241, 0.18)',
          ringStroke: '#22D3EE',
          gridOpacity: 0.22,
        };
      case 'report':
        return {
          glowPrimary: 'rgba(125, 211, 252, 0.30)',
          glowSecondary: 'rgba(197, 168, 120, 0.22)',
          ringStroke: '#7DD3FC',
          gridOpacity: 0.2,
        };
      case 'home':
      default:
        return {
          glowPrimary: 'rgba(56, 189, 248, 0.32)',
          glowSecondary: 'rgba(14, 165, 233, 0.18)',
          ringStroke: '#38BDF8',
          gridOpacity: 0.22,
        };
    }
  };

  const isDark = theme === 'dark';
  const accent = getTabAccentProfile();

  return (
    <div
      className={`fixed inset-0 pointer-events-none z-0 overflow-hidden select-none transition-colors duration-500 ${
        isDark ? 'bg-[#071326]' : 'bg-[#16447D]'
      }`}
    >

      {/* Pure CSS + Inline SVG Medical Laboratory Architectural Backdrop (Public-Safe Original Geometry) */}
      <div
        className="absolute -inset-4 transition-all duration-700 ease-in-out will-change-transform"
        style={{
          background: isDark
            ? `radial-gradient(ellipse 85% 65% at 72% 28%, ${accent.glowPrimary} 0%, rgba(12, 42, 84, 0.42) 48%, rgba(7, 19, 38, 0.96) 100%), radial-gradient(ellipse 60% 50% at 18% 78%, ${accent.glowSecondary} 0%, transparent 72%), linear-gradient(155deg, #061326 0%, #0A2247 52%, #051022 100%)`
            : `radial-gradient(ellipse 85% 65% at 72% 28%, rgba(125, 211, 252, 0.52) 0%, rgba(30, 86, 160, 0.45) 48%, rgba(15, 52, 108, 0.95) 100%), radial-gradient(ellipse 60% 50% at 18% 78%, ${accent.glowSecondary} 0%, transparent 72%), linear-gradient(155deg, #103A72 0%, #1C589E 52%, #113C76 100%)`,
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(1.025)`,
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          fill="none"
        >
          <defs>
            <linearGradient id="spatialCeilingBeam" x1="240" y1="0" x2="1200" y2="540" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#C5A878" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id="spatialFloorGrid" x1="720" y1="520" x2="720" y2="900" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.04" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.34" />
            </linearGradient>
            <radialGradient id="spatialGantryGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
              <stop offset="70%" stopColor="#0284C7" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#071326" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Architectural Perspective Ceiling Light Strips */}
          <g opacity={isDark ? accent.gridOpacity : accent.gridOpacity + 0.14}>
            <line x1="120" y1="0" x2="540" y2="390" stroke="url(#spatialCeilingBeam)" strokeWidth="2" />
            <line x1="360" y1="0" x2="640" y2="390" stroke="url(#spatialCeilingBeam)" strokeWidth="1.5" />
            <line x1="1080" y1="0" x2="800" y2="390" stroke="url(#spatialCeilingBeam)" strokeWidth="1.5" />
            <line x1="1320" y1="0" x2="900" y2="390" stroke="url(#spatialCeilingBeam)" strokeWidth="2" />
            <rect x="470" y="388" width="500" height="190" rx="18" stroke="#7DD3FC" strokeOpacity="0.16" strokeWidth="1" />
          </g>

          {/* Clean Optical Gantry Rings in Right-Center Research Bay */}
          <g transform="translate(960 470)">
            <circle r="210" fill="url(#spatialGantryGlow)" />
            <circle r="175" stroke={accent.ringStroke} strokeOpacity={isDark ? '0.20' : '0.32'} strokeWidth="1.2" />
            <circle r="142" stroke="#C5A878" strokeOpacity={isDark ? '0.18' : '0.24'} strokeWidth="1" strokeDasharray="8 12" />
            <circle r="108" stroke="#BAE6FD" strokeOpacity={isDark ? '0.22' : '0.34'} strokeWidth="1" />
          </g>

          {/* Subtle Clinical Floor Perspective Grid */}
          <g opacity={isDark ? 0.34 : 0.45}>
            <line x1="0" y1="620" x2="1440" y2="620" stroke="url(#spatialFloorGrid)" strokeWidth="1" />
            <line x1="0" y1="710" x2="1440" y2="710" stroke="url(#spatialFloorGrid)" strokeWidth="1" />
            <line x1="0" y1="815" x2="1440" y2="815" stroke="url(#spatialFloorGrid)" strokeWidth="1.2" />
            <line x1="480" y1="578" x2="80" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.4" />
            <line x1="640" y1="578" x2="430" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.2" />
            <line x1="800" y1="578" x2="1010" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.2" />
            <line x1="960" y1="578" x2="1360" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.4" />
          </g>
        </svg>
      </div>

      {/* Atmospheric Laboratory Lighting Wash (Bright Cyan Lab in Light Mode / Deep Midnight Lab in Dark Mode) */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-500"
        style={{
          background: isDark
            ? 'linear-gradient(155deg, rgba(6, 16, 36, 0.54) 0%, rgba(10, 32, 66, 0.34) 50%, rgba(4, 14, 30, 0.62) 100%)'
            : 'linear-gradient(160deg, rgba(16, 78, 162, 0.14) 0%, rgba(56, 152, 232, 0.05) 50%, rgba(14, 68, 145, 0.16) 100%)',
        }}
      />

      {/* Floor Horizon Reflection */}
      <div
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none transition-all duration-500"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 95% 75% at 22% 100%, rgba(34, 211, 238, 0.24) 0%, rgba(14, 116, 180, 0.12) 52%, transparent 80%)'
            : 'radial-gradient(ellipse 95% 75% at 22% 100%, rgba(56, 189, 248, 0.45) 0%, rgba(37, 99, 235, 0.16) 50%, transparent 80%)',
        }}
      />

    </div>
  );
}
