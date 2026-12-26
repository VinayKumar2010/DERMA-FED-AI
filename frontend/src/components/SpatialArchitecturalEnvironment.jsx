import React, { useState, useEffect } from 'react';

const TAB_SCENE_PROFILES = {
  home: {
    image: '/architectural/spatial_architectural_universe.jpg',
    glowPrimary: 'rgba(56, 189, 248, 0.24)',
    ringStroke: '#38BDF8',
    accentStroke: '#BAE6FD',
  },
  analyze: {
    image: '/architectural/spatial_architectural_analyze.jpg',
    glowPrimary: 'rgba(34, 211, 238, 0.26)',
    ringStroke: '#22D3EE',
    accentStroke: '#C5A878',
  },
  explainability: {
    image: '/dermatology/dermatology_research_suite_bright.jpg',
    glowPrimary: 'rgba(45, 212, 191, 0.24)',
    ringStroke: '#2DD4BF',
    accentStroke: '#818CF8',
  },
  report: {
    image: '/architectural/spatial_architectural_universe.jpg',
    glowPrimary: 'rgba(125, 211, 252, 0.22)',
    ringStroke: '#7DD3FC',
    accentStroke: '#C5A878',
  },
  federated: {
    image: '/architectural/spatial_architectural_welcome.jpg',
    glowPrimary: 'rgba(56, 189, 248, 0.24)',
    ringStroke: '#38BDF8',
    accentStroke: '#5EEAD4',
  },
  evaluation: {
    image: '/dermatology/dermatology_research_suite_bright.jpg',
    glowPrimary: 'rgba(59, 130, 246, 0.24)',
    ringStroke: '#60A5FA',
    accentStroke: '#C5A878',
  },
  research: {
    image: '/architectural/spatial_architectural_welcome.jpg',
    glowPrimary: 'rgba(56, 189, 248, 0.24)',
    ringStroke: '#38BDF8',
    accentStroke: '#A5B4FC',
  },
  history: {
    image: '/architectural/spatial_architectural_universe.jpg',
    glowPrimary: 'rgba(125, 211, 252, 0.22)',
    ringStroke: '#7DD3FC',
    accentStroke: '#93C5FD',
  },
  settings: {
    image: '/architectural/spatial_architectural_welcome.jpg',
    glowPrimary: 'rgba(103, 232, 249, 0.22)',
    ringStroke: '#67E8F9',
    accentStroke: '#C5A878',
  },
  help: {
    image: '/dermatology/dermatology_research_suite_bright.jpg',
    glowPrimary: 'rgba(56, 189, 248, 0.22)',
    ringStroke: '#38BDF8',
    accentStroke: '#BAE6FD',
  },
};

function renderComplementaryOverlay(tabKey, profile, isDark) {
  const strokeOp = isDark ? 0.24 : 0.20;

  switch (tabKey) {
    case 'analyze':
      return (
        <g opacity={strokeOp}>
          <g transform="translate(1035 450)">
            <circle r="245" stroke={profile.ringStroke} strokeWidth="1.4" />
            <circle r="218" stroke={profile.accentStroke} strokeWidth="1.1" strokeDasharray="10 8" />
            <path d="M -258 0 H -226 M 226 0 H 258 M 0 -258 V -226 M 0 226 V 258" stroke="#E0F2FE" strokeWidth="1.6" />
          </g>
        </g>
      );

    case 'explainability':
      return (
        <g opacity={strokeOp}>
          <g transform="translate(1010 440)">
            <path d="M -220 -25 C -170 -145, 70 -180, 195 -80 C 265 -20, 240 120, 110 165 C -35 215, -255 110, -220 -25 Z" stroke={profile.ringStroke} strokeWidth="1.4" />
            <path d="M -160 -15 C -120 -105, 55 -125, 145 -52 C 195 -8, 175 88, 78 120 C -25 155, -188 78, -160 -15 Z" stroke={profile.accentStroke} strokeWidth="1.2" strokeDasharray="8 6" />
          </g>
        </g>
      );

    case 'report':
      return (
        <g opacity={strokeOp} stroke={profile.accentStroke} strokeWidth="1.4">
          <path d="M 210 230 V 185 H 255 M 1185 185 H 1230 V 230 M 210 670 V 715 H 255 M 1185 715 H 1230 V 670" />
        </g>
      );

    case 'federated':
      return (
        <g opacity={strokeOp}>
          <g transform="translate(720 440)">
            <circle r="128" stroke={profile.ringStroke} strokeWidth="1.5" strokeDasharray="8 6" />
            <path d="M -390 -195 Q -190 -130 -106 -68 M 390 -195 Q 190 -130 106 -68 M -390 195 Q -190 130 -106 68 M 390 195 Q 190 130 106 68" stroke={profile.accentStroke} strokeWidth="1.4" strokeDasharray="8 6" />
          </g>
          {[
            { cx: 295, cy: 235 },
            { cx: 1145, cy: 235 },
            { cx: 295, cy: 645 },
            { cx: 1145, cy: 645 },
          ].map((node, idx) => (
            <circle key={idx} cx={node.cx} cy={node.cy} r="54" stroke="#BAE6FD" strokeWidth="1.2" strokeDasharray="5 5" />
          ))}
        </g>
      );

    default:
      return (
        <g opacity={strokeOp}>
          <circle cx="960" cy="465" r="190" stroke={profile.ringStroke} strokeWidth="1.2" strokeDasharray="10 12" />
        </g>
      );
  }
}

/**
 * SpatialArchitecturalEnvironment Component
 *
 * Renders the restored photorealistic empty medical laboratory & imaging suite
 * backgrounds behind the frosted spatial computing glass UI, paired with
 * gentle mouse-tracked parallax, Light/Dark contrast toning, and subtle
 * peripheral vector overlays.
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
      const xPct = e.clientX / window.innerWidth - 0.5;
      const yPct = e.clientY / window.innerHeight - 0.5;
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

  const normalizedTab = TAB_SCENE_PROFILES[activeTab] ? activeTab : 'home';
  const profile = TAB_SCENE_PROFILES[normalizedTab];
  const isDark = theme === 'dark';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none z-0 overflow-hidden select-none transition-colors duration-500 ${
        isDark ? 'bg-[#071326]' : 'bg-[#16447D]'
      }`}
    >
      {/* Photorealistic Clinical Dermatology Laboratory Background with Gentle Parallax */}
      <div
        className="absolute -inset-4 bg-cover bg-center transition-all duration-700 ease-in-out will-change-transform"
        style={{
          backgroundImage: `url('${profile.image}')`,
          opacity: 1,
          filter: isDark
            ? 'brightness(0.46) contrast(1.16) saturate(1.15)'
            : 'brightness(0.84) contrast(1.08) saturate(1.16)',
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(1.03)`,
        }}
      >
        {/* Subtle Peripheral Vector Calibration Overlay (keeps background photograph unobstructed) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full pointer-events-none"
          fill="none"
        >
          {renderComplementaryOverlay(normalizedTab, profile, isDark)}
        </svg>
      </div>

      {/* Atmospheric Contrast Wash (preserves room visibility while supporting panel text legibility) */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-500"
        style={{
          background: isDark
            ? 'linear-gradient(155deg, rgba(6, 16, 36, 0.44) 0%, rgba(10, 32, 66, 0.24) 50%, rgba(4, 14, 30, 0.52) 100%)'
            : 'linear-gradient(180deg, rgba(10, 44, 96, 0.36) 0%, rgba(16, 68, 138, 0.14) 44%, rgba(10, 44, 96, 0.28) 100%)',
        }}
      />

      {/* Luminous Floor Horizon Specular Glow */}
      <div
        className="absolute inset-x-0 bottom-0 h-40 pointer-events-none transition-all duration-500"
        style={{
          background: isDark
            ? `radial-gradient(ellipse 95% 75% at 22% 100%, ${profile.glowPrimary} 0%, rgba(14, 116, 180, 0.10) 52%, transparent 80%)`
            : 'radial-gradient(ellipse 95% 75% at 22% 100%, rgba(56, 189, 248, 0.34) 0%, rgba(37, 99, 235, 0.12) 50%, transparent 80%)',
        }}
      />
    </div>
  );
}
