import React, { useState, useEffect } from 'react';

const TAB_SCENE_PROFILES = {
  home: {
    glowPrimary: 'rgba(56, 189, 248, 0.36)',
    glowSecondary: 'rgba(14, 165, 233, 0.22)',
    glowAccent: 'rgba(197, 168, 120, 0.14)',
    ringStroke: '#38BDF8',
    accentStroke: '#BAE6FD',
    archOpacityDark: 0.48,
    archOpacityLight: 0.62,
  },
  analyze: {
    glowPrimary: 'rgba(34, 211, 238, 0.42)',
    glowSecondary: 'rgba(56, 189, 248, 0.24)',
    glowAccent: 'rgba(197, 168, 120, 0.20)',
    ringStroke: '#22D3EE',
    accentStroke: '#C5A878',
    archOpacityDark: 0.52,
    archOpacityLight: 0.66,
  },
  explainability: {
    glowPrimary: 'rgba(45, 212, 191, 0.38)',
    glowSecondary: 'rgba(99, 102, 241, 0.24)',
    glowAccent: 'rgba(56, 189, 248, 0.22)',
    ringStroke: '#2DD4BF',
    accentStroke: '#818CF8',
    archOpacityDark: 0.50,
    archOpacityLight: 0.64,
  },
  report: {
    glowPrimary: 'rgba(125, 211, 252, 0.36)',
    glowSecondary: 'rgba(197, 168, 120, 0.24)',
    glowAccent: 'rgba(186, 230, 253, 0.18)',
    ringStroke: '#7DD3FC',
    accentStroke: '#C5A878',
    archOpacityDark: 0.48,
    archOpacityLight: 0.62,
  },
  federated: {
    glowPrimary: 'rgba(56, 189, 248, 0.40)',
    glowSecondary: 'rgba(45, 212, 191, 0.24)',
    glowAccent: 'rgba(197, 168, 120, 0.18)',
    ringStroke: '#38BDF8',
    accentStroke: '#5EEAD4',
    archOpacityDark: 0.50,
    archOpacityLight: 0.64,
  },
  evaluation: {
    glowPrimary: 'rgba(59, 130, 246, 0.38)',
    glowSecondary: 'rgba(34, 211, 238, 0.24)',
    glowAccent: 'rgba(197, 168, 120, 0.18)',
    ringStroke: '#60A5FA',
    accentStroke: '#C5A878',
    archOpacityDark: 0.50,
    archOpacityLight: 0.64,
  },
  research: {
    glowPrimary: 'rgba(56, 189, 248, 0.38)',
    glowSecondary: 'rgba(129, 140, 248, 0.22)',
    glowAccent: 'rgba(45, 212, 191, 0.18)',
    ringStroke: '#38BDF8',
    accentStroke: '#A5B4FC',
    archOpacityDark: 0.48,
    archOpacityLight: 0.62,
  },
  history: {
    glowPrimary: 'rgba(125, 211, 252, 0.34)',
    glowSecondary: 'rgba(56, 189, 248, 0.20)',
    glowAccent: 'rgba(197, 168, 120, 0.16)',
    ringStroke: '#7DD3FC',
    accentStroke: '#93C5FD',
    archOpacityDark: 0.46,
    archOpacityLight: 0.60,
  },
  settings: {
    glowPrimary: 'rgba(103, 232, 249, 0.34)',
    glowSecondary: 'rgba(59, 130, 246, 0.20)',
    glowAccent: 'rgba(197, 168, 120, 0.16)',
    ringStroke: '#67E8F9',
    accentStroke: '#C5A878',
    archOpacityDark: 0.46,
    archOpacityLight: 0.60,
  },
  help: {
    glowPrimary: 'rgba(56, 189, 248, 0.36)',
    glowSecondary: 'rgba(14, 165, 233, 0.22)',
    glowAccent: 'rgba(186, 230, 253, 0.18)',
    ringStroke: '#38BDF8',
    accentStroke: '#BAE6FD',
    archOpacityDark: 0.46,
    archOpacityLight: 0.60,
  },
};

function renderPageMotif(tabKey, profile, isDark) {
  const op = isDark ? 0.85 : 0.96;

  switch (tabKey) {
    case 'analyze':
      return (
        <g opacity={op}>
          {/* Asymmetric Precision Optical Dermoscopy Lens Assembly (Right Stage) */}
          <g transform="translate(1035 450)">
            <circle r="270" fill="url(#spatialGantryGlow)" />
            <circle r="245" stroke={profile.ringStroke} strokeOpacity="0.42" strokeWidth="1.6" />
            <circle r="218" stroke={profile.accentStroke} strokeOpacity="0.34" strokeWidth="1.2" strokeDasharray="10 8" />
            <circle r="184" stroke="#E0F2FE" strokeOpacity="0.44" strokeWidth="1.5" />
            <circle r="144" stroke={profile.ringStroke} strokeOpacity="0.36" strokeWidth="1.2" strokeDasharray="4 10" />
            <circle r="92" stroke="#BAE6FD" strokeOpacity="0.50" strokeWidth="1.4" />
            {/* Vernier Micrometer Ticks */}
            <path d="M -258 0 H -226 M 226 0 H 258 M 0 -258 V -226 M 0 226 V 258" stroke="#E0F2FE" strokeOpacity="0.52" strokeWidth="1.8" />
            <path d="M -182 -182 L -160 -160 M 160 -160 L 182 -182 M -182 182 L -160 160 M 160 160 L 182 182" stroke={profile.accentStroke} strokeOpacity="0.42" strokeWidth="1.4" />
          </g>
          {/* Left Calibration Bracket Marks (256x256 Viewport Motif) */}
          <g stroke="#7DD3FC" strokeOpacity="0.36" strokeWidth="1.5">
            <path d="M 190 250 H 236 M 190 250 V 296" />
            <path d="M 590 250 H 544 M 590 250 V 296" />
            <path d="M 190 650 H 236 M 190 650 V 604" />
            <path d="M 590 650 H 544 M 590 650 V 604" />
            <line x1="250" y1="628" x2="530" y2="628" strokeOpacity="0.22" strokeDasharray="6 8" />
          </g>
        </g>
      );

    case 'explainability':
      return (
        <g opacity={op}>
          {/* Topographic Grad-CAM Saliency Iso-Contours */}
          <g transform="translate(1010 440)">
            <ellipse rx="285" ry="205" fill="url(#spatialTealThermalGlow)" />
            <path d="M -220 -25 C -170 -145, 70 -180, 195 -80 C 265 -20, 240 120, 110 165 C -35 215, -255 110, -220 -25 Z" stroke={profile.ringStroke} strokeOpacity="0.44" strokeWidth="1.6" />
            <path d="M -160 -15 C -120 -105, 55 -125, 145 -52 C 195 -8, 175 88, 78 120 C -25 155, -188 78, -160 -15 Z" stroke={profile.accentStroke} strokeOpacity="0.40" strokeWidth="1.4" strokeDasharray="8 6" />
            <path d="M -95 -8 C -72 -62, 35 -74, 88 -30 C 120 -2, 108 52, 46 74 C -18 96, -112 46, -95 -8 Z" stroke="#E0F2FE" strokeOpacity="0.50" strokeWidth="1.5" />
            <circle cx="14" cy="12" r="24" stroke="#5EEAD4" strokeOpacity="0.55" strokeWidth="1.4" />
          </g>
          {/* Spatial Feature Map 16x16 Tensor Grid (Left Mid-Plane) */}
          <g stroke="#7DD3FC" strokeOpacity="0.22" strokeWidth="1">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <React.Fragment key={i}>
                <line x1={180 + i * 44} y1="260" x2={180 + i * 44} y2="524" />
                <line x1="180" y1={260 + i * 44} x2="444" y2={260 + i * 44} />
              </React.Fragment>
            ))}
          </g>
        </g>
      );

    case 'report':
      return (
        <g opacity={op}>
          {/* Precision Clinical Dossier Grid & Champagne-Gold Architectural Frame */}
          <g stroke={profile.accentStroke} strokeOpacity="0.34" strokeWidth="1.4">
            <rect x="210" y="185" width="1020" height="530" rx="22" strokeOpacity="0.26" />
            <rect x="228" y="203" width="984" height="494" rx="16" stroke="#BAE6FD" strokeOpacity="0.20" strokeDasharray="10 10" />
            <path d="M 210 230 V 185 H 255 M 1185 185 H 1230 V 230 M 210 670 V 715 H 255 M 1185 715 H 1230 V 670" strokeWidth="2.2" strokeOpacity="0.55" />
          </g>
          {/* Institutional Dossier Seal Watermark */}
          <g transform="translate(1065 450)">
            <circle r="158" fill="url(#spatialGoldHalo)" />
            <circle r="134" stroke={profile.accentStroke} strokeOpacity="0.42" strokeWidth="1.5" />
            <circle r="112" stroke="#BAE6FD" strokeOpacity="0.36" strokeWidth="1.1" strokeDasharray="5 7" />
            <polygon points="0,-78 68,-39 68,39 0,78 -68,39 -68,-39" stroke={profile.accentStroke} strokeOpacity="0.34" strokeWidth="1.2" />
          </g>
        </g>
      );

    case 'federated':
      return (
        <g opacity={op}>
          {/* Central Coordinator Ring & 4 Symmetric Simulated Node Bays (No Fake Hospital Labels) */}
          <g transform="translate(720 440)">
            <circle r="165" fill="url(#spatialGantryGlow)" />
            <circle r="128" stroke={profile.ringStroke} strokeOpacity="0.48" strokeWidth="1.8" />
            <circle r="96" stroke={profile.accentStroke} strokeOpacity="0.42" strokeWidth="1.4" strokeDasharray="8 6" />
            <circle r="54" stroke="#E0F2FE" strokeOpacity="0.46" strokeWidth="1.4" />
            {/* Synchronization Arcs to Four Peripheral Simulated Node Bays */}
            <path d="M -390 -195 Q -190 -130 -106 -68" stroke={profile.ringStroke} strokeOpacity="0.48" strokeWidth="1.8" strokeDasharray="8 6" />
            <path d="M 390 -195 Q 190 -130 106 -68" stroke={profile.accentStroke} strokeOpacity="0.48" strokeWidth="1.8" strokeDasharray="8 6" />
            <path d="M -390 195 Q -190 130 -106 68" stroke={profile.accentStroke} strokeOpacity="0.48" strokeWidth="1.8" strokeDasharray="8 6" />
            <path d="M 390 195 Q 190 130 106 68" stroke={profile.ringStroke} strokeOpacity="0.48" strokeWidth="1.8" strokeDasharray="8 6" />
          </g>
          {[
            { cx: 295, cy: 235 },
            { cx: 1145, cy: 235 },
            { cx: 295, cy: 645 },
            { cx: 1145, cy: 645 },
          ].map((node, idx) => (
            <g key={idx} transform={`translate(${node.cx} ${node.cy})`}>
              <circle r="68" fill="url(#spatialGantryGlow)" />
              <circle r="54" stroke="#BAE6FD" strokeOpacity="0.46" strokeWidth="1.5" />
              <circle r="36" stroke={profile.accentStroke} strokeOpacity="0.42" strokeWidth="1.2" strokeDasharray="5 5" />
              <circle r="10" fill={profile.ringStroke} fillOpacity="0.55" />
            </g>
          ))}
        </g>
      );

    case 'evaluation':
      return (
        <g opacity={op}>
          {/* Quantitative Calibration & Confusion Matrix Coordinate Lattice */}
          <g stroke="#93C5FD" strokeOpacity="0.26" strokeWidth="1.1">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <React.Fragment key={i}>
                <line x1={320 + i * 115} y1="200" x2={320 + i * 115} y2="660" />
                <line x1="280" y1={215 + i * 62} x2="1160" y2={215 + i * 62} />
              </React.Fragment>
            ))}
          </g>
          {/* ROC / Calibration Diagonal & Performance Envelope */}
          <line x1="320" y1="650" x2="1125" y2="215" stroke="#BAE6FD" strokeOpacity="0.34" strokeWidth="1.5" strokeDasharray="8 8" />
          <path d="M 320 650 Q 430 285 1125 215" stroke={profile.accentStroke} strokeOpacity="0.54" strokeWidth="2.2" />
          <path d="M 320 650 Q 540 375 1125 245" stroke={profile.ringStroke} strokeOpacity="0.42" strokeWidth="1.6" />
        </g>
      );

    case 'research':
      return (
        <g opacity={op}>
          {/* Triad Hub Orbital Coordination Rings */}
          <g transform="translate(720 440)">
            <ellipse rx="360" ry="155" stroke="#7DD3FC" strokeOpacity="0.30" strokeWidth="1.4" transform="rotate(-12)" />
            <ellipse rx="360" ry="155" stroke={profile.accentStroke} strokeOpacity="0.28" strokeWidth="1.4" transform="rotate(12)" />
            <circle r="195" fill="url(#spatialGantryGlow)" />
            <circle r="165" stroke="#BAE6FD" strokeOpacity="0.36" strokeWidth="1.4" strokeDasharray="10 10" />
          </g>
        </g>
      );

    case 'history':
      return (
        <g opacity={op}>
          {/* Chronological Clinical Archive Ledger Bands */}
          <g stroke="#93C5FD" strokeOpacity="0.30" strokeWidth="1.2">
            {[250, 340, 430, 520, 610].map((y, i) => (
              <g key={y}>
                <line x1="210" y1={y} x2="1230" y2={y} strokeDasharray={i % 2 === 0 ? undefined : '10 8'} />
                <circle cx="245" cy={y} r="5.5" fill={profile.ringStroke} fillOpacity="0.50" />
              </g>
            ))}
            <line x1="245" y1="210" x2="245" y2="660" stroke="#7DD3FC" strokeOpacity="0.44" strokeWidth="1.8" />
          </g>
        </g>
      );

    case 'settings':
      return (
        <g opacity={op}>
          {/* Precision Calibration Aperture & Workstation Control Arcs */}
          <g transform="translate(1060 445)">
            <circle r="210" fill="url(#spatialGantryGlow)" />
            <circle r="185" stroke={profile.ringStroke} strokeOpacity="0.38" strokeWidth="1.5" strokeDasharray="14 8" />
            <circle r="140" stroke={profile.accentStroke} strokeOpacity="0.34" strokeWidth="1.4" />
            <circle r="92" stroke="#E0F2FE" strokeOpacity="0.40" strokeWidth="1.2" strokeDasharray="4 8" />
            <line x1="-220" y1="0" x2="220" y2="0" stroke="#BAE6FD" strokeOpacity="0.26" strokeWidth="1.2" />
            <line x1="0" y1="-220" x2="0" y2="220" stroke="#BAE6FD" strokeOpacity="0.26" strokeWidth="1.2" />
          </g>
        </g>
      );

    case 'help':
      return (
        <g opacity={op}>
          {/* System Architecture Pipeline Blueprint Schematic */}
          <g stroke="#BAE6FD" strokeOpacity="0.36" strokeWidth="1.5">
            <line x1="230" y1="440" x2="1210" y2="440" strokeDasharray="10 8" />
            {[290, 505, 720, 935, 1150].map((cx) => (
              <g key={cx} transform={`translate(${cx} 440)`}>
                <rect x="-56" y="-42" width="112" height="84" rx="16" stroke={profile.ringStroke} strokeOpacity="0.42" fill="url(#spatialPanelTint)" />
                <circle r="16" stroke="#E0F2FE" strokeOpacity="0.45" />
              </g>
            ))}
          </g>
        </g>
      );

    case 'home':
    default:
      return (
        <g opacity={op}>
          {/* Primary Optical Clinical Workstation Bay & Monitor Silhouettes */}
          <g transform="translate(960 465)">
            <circle r="240" fill="url(#spatialGantryGlow)" />
            <circle r="190" stroke={profile.ringStroke} strokeOpacity="0.38" strokeWidth="1.6" />
            <circle r="154" stroke={profile.accentStroke} strokeOpacity="0.34" strokeWidth="1.3" strokeDasharray="10 12" />
            <circle r="118" stroke="#BAE6FD" strokeOpacity="0.42" strokeWidth="1.2" />
          </g>
          {/* Left Wall Clinical Display Bay Silhouette */}
          <g stroke="#93C5FD" strokeOpacity="0.32" strokeWidth="1.4">
            <rect x="215" y="255" width="235" height="150" rx="14" fill="url(#spatialPanelTint)" />
            <path d="M 235 352 L 275 352 L 292 315 L 315 372 L 336 332 L 354 352 L 428 352" stroke="#67E8F9" strokeOpacity="0.52" strokeWidth="1.6" />
          </g>
        </g>
      );
  }
}

/**
 * SpatialArchitecturalEnvironment
 *
 * Original Three-Plane Architectural Medical Research Laboratory Backdrop:
 * - Plane 1: Atmospheric calibrated CSS gradient base + volumetric diffuser lighting
 * - Plane 2: Shared receding clean-room architectural bay (ceiling light panels,
 *   frosted glass structural partitions, specular trim, perspective resin floor)
 * - Plane 3: Page-specific scientific workstation motif tailored to activeTab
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
  const archOpacity = isDark ? profile.archOpacityDark : profile.archOpacityLight;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none z-0 overflow-hidden select-none transition-colors duration-500 ${
        isDark ? 'bg-[#061224]' : 'bg-[#123D75]'
      }`}
    >
      {/* Plane 1: Volumetric Atmospheric Lighting Canvas + GPU Parallax Architectural SVG */}
      <div
        className="absolute -inset-5 transition-all duration-700 ease-out will-change-transform"
        style={{
          background: isDark
            ? `radial-gradient(ellipse 74% 58% at 74% 26%, ${profile.glowPrimary} 0%, rgba(12, 40, 82, 0.44) 48%, rgba(5, 16, 34, 0.96) 100%), radial-gradient(ellipse 58% 52% at 18% 76%, ${profile.glowSecondary} 0%, transparent 72%), radial-gradient(ellipse 46% 34% at 50% 6%, rgba(186, 230, 253, 0.16) 0%, transparent 70%), linear-gradient(155deg, #051122 0%, #092246 52%, #040E1F 100%)`
            : `radial-gradient(ellipse 78% 60% at 74% 26%, rgba(125, 211, 252, 0.56) 0%, rgba(28, 86, 164, 0.42) 50%, rgba(14, 52, 108, 0.96) 100%), radial-gradient(ellipse 58% 52% at 18% 76%, ${profile.glowSecondary} 0%, transparent 72%), radial-gradient(ellipse 52% 36% at 50% 4%, rgba(224, 242, 254, 0.34) 0%, transparent 72%), linear-gradient(155deg, #0F376E 0%, #1C5CA8 48%, #103A73 100%)`,
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(1.03)`,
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
            <linearGradient id="spatialCeilingBeam" x1="220" y1="0" x2="1220" y2="380" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.62" />
              <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#C5A878" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="spatialDiffuserFill" x1="720" y1="0" x2="720" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="spatialGlassWallL" x1="0" y1="120" x2="420" y2="620" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.07" />
              <stop offset="100%" stopColor="#08244E" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="spatialGlassWallR" x1="1440" y1="120" x2="1020" y2="620" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.18" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#08244E" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="spatialPanelTint" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.03" />
            </linearGradient>
            <linearGradient id="spatialFloorGrid" x1="720" y1="540" x2="720" y2="900" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.12" />
              <stop offset="52%" stopColor="#38BDF8" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.52" />
            </linearGradient>
            <radialGradient id="spatialGantryGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
              <stop offset="65%" stopColor="#0284C7" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#061224" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="spatialTealThermalGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#6366F1" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#061224" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="spatialGoldHalo" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#C5A878" stopOpacity="0.26" />
              <stop offset="70%" stopColor="#38BDF8" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#061224" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Plane 2: Receding Clean-Room Medical Laboratory Shell */}
          <g opacity={archOpacity}>
            {/* Ceiling Structural Perspective Beams & Overhead Light Panel Diffusers */}
            <polygon points="280,0 1160,0 990,158 450,158" fill="url(#spatialDiffuserFill)" />
            <polygon points="480,26 960,26 905,94 535,94" stroke="#E0F2FE" strokeOpacity="0.38" strokeWidth="1.4" fill="url(#spatialDiffuserFill)" />
            <line x1="90" y1="0" x2="420" y2="290" stroke="url(#spatialCeilingBeam)" strokeWidth="2.2" />
            <line x1="290" y1="0" x2="495" y2="290" stroke="url(#spatialCeilingBeam)" strokeWidth="1.6" />
            <line x1="1150" y1="0" x2="945" y2="290" stroke="url(#spatialCeilingBeam)" strokeWidth="1.6" />
            <line x1="1350" y1="0" x2="1020" y2="290" stroke="url(#spatialCeilingBeam)" strokeWidth="2.2" />

            {/* Left Frosted Glass Laboratory Partition Wing */}
            <polygon points="0,85 420,255 420,585 0,745" fill="url(#spatialGlassWallL)" stroke="#BAE6FD" strokeOpacity="0.34" strokeWidth="1.5" />
            <line x1="140" y1="142" x2="140" y2="690" stroke="#7DD3FC" strokeOpacity="0.28" strokeWidth="1.2" />
            <line x1="280" y1="198" x2="280" y2="638" stroke="#BAE6FD" strokeOpacity="0.30" strokeWidth="1.2" />

            {/* Right Frosted Glass Laboratory Partition Wing */}
            <polygon points="1440,85 1020,255 1020,585 1440,745" fill="url(#spatialGlassWallR)" stroke="#E0F2FE" strokeOpacity="0.36" strokeWidth="1.5" />
            <line x1="1300" y1="142" x2="1300" y2="690" stroke="#7DD3FC" strokeOpacity="0.28" strokeWidth="1.2" />
            <line x1="1160" y1="198" x2="1160" y2="638" stroke="#BAE6FD" strokeOpacity="0.30" strokeWidth="1.2" />

            {/* Distant Rear Clean-Room Aperture Bay Frame */}
            <rect x="420" y="255" width="600" height="330" rx="16" stroke="#BAE6FD" strokeOpacity="0.30" strokeWidth="1.5" />
            <line x1="420" y1="585" x2="1020" y2="585" stroke="#7DD3FC" strokeOpacity="0.48" strokeWidth="1.8" />
          </g>

          {/* Respective Floor Perspective Resin Reflection Grid */}
          <g opacity={isDark ? 0.42 : 0.56}>
            <line x1="0" y1="635" x2="1440" y2="635" stroke="url(#spatialFloorGrid)" strokeWidth="1.1" />
            <line x1="0" y1="715" x2="1440" y2="715" stroke="url(#spatialFloorGrid)" strokeWidth="1.2" />
            <line x1="0" y1="815" x2="1440" y2="815" stroke="url(#spatialFloorGrid)" strokeWidth="1.4" />
            <line x1="420" y1="585" x2="15" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.5" />
            <line x1="570" y1="585" x2="355" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.2" />
            <line x1="720" y1="585" x2="720" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.1" strokeDasharray="8 10" />
            <line x1="870" y1="585" x2="1085" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.2" />
            <line x1="1020" y1="585" x2="1425" y2="900" stroke="url(#spatialFloorGrid)" strokeWidth="1.5" />
          </g>

          {/* Plane 3: Active Page Scientific Workstation Motif */}
          {renderPageMotif(normalizedTab, profile, isDark)}
        </svg>
      </div>

      {/* Subtle Edge Contrast Wash (Leaves Center Architectural Depth Visible) */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-500"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 90% 80% at 50% 45%, rgba(6, 18, 38, 0.14) 0%, rgba(4, 14, 30, 0.56) 100%)'
            : 'radial-gradient(ellipse 90% 80% at 50% 45%, rgba(28, 92, 172, 0.04) 0%, rgba(12, 52, 112, 0.24) 100%)',
        }}
      />

      {/* Luminous Floor Horizon Specular Bounce */}
      <div
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none transition-all duration-500"
        style={{
          background: isDark
            ? `radial-gradient(ellipse 95% 75% at 50% 100%, ${profile.glowPrimary} 0%, rgba(14, 116, 180, 0.10) 54%, transparent 82%)`
            : 'radial-gradient(ellipse 95% 75% at 50% 100%, rgba(125, 211, 252, 0.42) 0%, rgba(37, 99, 235, 0.16) 52%, transparent 82%)',
        }}
      />
    </div>
  );
}
