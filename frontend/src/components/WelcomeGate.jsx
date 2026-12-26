import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Brain,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import OperationTheatreDoors from './OperationTheatreDoors';
import FederatedCoreModal from './FederatedCoreModal';

/**
 * WelcomeGate Component — Reference-Matched Clinical Entry Screen
 *
 * Desktop (>= 1024px wide landscape): Renders the spatial frosted-glass CSS
 * backdrop and subtle HIBA dermoscopy texture with left-side typography,
 * right optical scanner beam, and bottom-center CTA.
 *
 * Mobile & Portrait (< 1024px / aspect < 3:2): Recreates the deep navy & electric-blue
 * mobile reference design featuring the left hero typography, right-side HUD lesion
 * scanner with live animated beam, hexagonal accents, privacy pill, glowing CTA,
 * "Explore Our Features" cards, and bottom wave-grid footer.
 */
export default function WelcomeGate({ onDoorsClosed, onComplete }) {
  const [doorPhase, setDoorPhase] = useState('idle'); // 'idle' | 'activating' | 'closing' | 'locked' | 'opening' | 'complete'
  const [isHovered, setIsHovered] = useState(false);
  const [showCoreModal, setShowCoreModal] = useState(false);
  const targetTabRef = useRef('home');

  // Lock body scroll while welcome gate is active
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Trigger existing clinical workspace door transition (preserving optional target tab)
  const handleEnterClick = React.useCallback(
    (nextTab = 'home') => {
      if (doorPhase !== 'idle') return;
      targetTabRef.current = typeof nextTab === 'string' && nextTab ? nextTab : 'home';

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) {
        if (onDoorsClosed) onDoorsClosed(targetTabRef.current);
        if (onComplete) onComplete();
        return;
      }

      setDoorPhase('activating');

      setTimeout(() => {
        setDoorPhase('closing');
      }, 260);

      setTimeout(() => {
        setDoorPhase('locked');
      }, 1010);

      setTimeout(() => {
        setDoorPhase('opening');
      }, 1550);
    },
    [doorPhase, onDoorsClosed, onComplete]
  );

  // Keyboard accessibility (Enter or Space triggers CTA)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && doorPhase === 'idle' && !showCoreModal) {
        e.preventDefault();
        handleEnterClick('home');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doorPhase, showCoreModal, handleEnterClick]);

  const handleDoorsClosedInternal = () => {
    if (onDoorsClosed) onDoorsClosed(targetTabRef.current);
  };

  const handleCompleteInternal = () => {
    setDoorPhase('complete');
    if (onComplete) onComplete();
  };

  const isTransitioning = doorPhase !== 'idle' && doorPhase !== 'complete';

  const mobileFeatures = [
    {
      title: 'AI Skin Analysis',
      description: 'Multi-class model for skin condition classification.',
      icon: BarChart3,
      targetTab: 'analyze',
    },
    {
      title: 'Explainable AI with Grad-CAM',
      description: 'Visual insights for transparent AI predictions.',
      icon: Brain,
      targetTab: 'explainability',
    },
    {
      title: 'Privacy-Preserving Federated Learning',
      description: 'Collaborative training without exposing local data.',
      icon: ShieldCheck,
      targetTab: 'research',
    },
  ];

  return (
    <div
      data-welcome-gate="true"
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-x-hidden overflow-y-auto text-white select-none ${
        doorPhase === 'locked' || doorPhase === 'opening'
          ? 'bg-transparent pointer-events-none'
          : 'bg-[#05142C]'
      }`}
    >
      {/* Main Welcome Screen Layer (fades smoothly during door seal) */}
      <div
        className={`relative min-h-full w-full flex flex-col justify-between transition-opacity duration-300 ${
          doorPhase === 'locked' || doorPhase === 'opening'
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
      >
        {/* =========================================================================
            EDGE-TO-EDGE STERILE CORRIDOR ARCHITECTURAL ENVIRONMENT (CSS + INLINE SVG)
            ========================================================================= */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0 welcome-hero-bg"
        />

        {/* Desktop Three-Plane Surgical & Research Laboratory Corridor SVG */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="welcome-desktop-only fixed inset-0 w-full h-full pointer-events-none z-0"
          fill="none"
        >
          <defs>
            <linearGradient id="deskCeilingDiffuser" x1="720" y1="0" x2="720" y2="230" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="deskGlassBayL" x1="0" y1="90" x2="430" y2="620" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#08244E" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="deskGlassBayR" x1="1440" y1="90" x2="1010" y2="620" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#08244E" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="deskFloorPersp" x1="720" y1="585" x2="720" y2="900" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.46" />
            </linearGradient>
            <linearGradient id="deskArcCyan" x1="680" y1="80" x2="1380" y2="780" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#C5A878" stopOpacity="0.22" />
            </linearGradient>
            <radialGradient id="deskScannerHalo" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
              <stop offset="65%" stopColor="#0284C7" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#041026" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Receding Architectural Ceiling Luminaire Canopy */}
          <polygon points="310,0 1130,0 950,185 490,185" fill="url(#deskCeilingDiffuser)" />
          <polygon points="500,24 940,24 892,98 548,98" stroke="#E0F2FE" strokeOpacity="0.36" strokeWidth="1.4" fill="url(#deskCeilingDiffuser)" />
          <line x1="120" y1="0" x2="430" y2="270" stroke="#7DD3FC" strokeOpacity="0.28" strokeWidth="1.8" />
          <line x1="330" y1="0" x2="510" y2="270" stroke="#BAE6FD" strokeOpacity="0.22" strokeWidth="1.2" />
          <line x1="1110" y1="0" x2="930" y2="270" stroke="#BAE6FD" strokeOpacity="0.22" strokeWidth="1.2" />
          <line x1="1320" y1="0" x2="1010" y2="270" stroke="#7DD3FC" strokeOpacity="0.28" strokeWidth="1.8" />

          {/* Left & Right Frosted Glass Clean-Room Corridor Walls */}
          <polygon points="0,70 430,240 430,590 0,760" fill="url(#deskGlassBayL)" stroke="#7DD3FC" strokeOpacity="0.30" strokeWidth="1.4" />
          <line x1="150" y1="130" x2="150" y2="700" stroke="#BAE6FD" strokeOpacity="0.22" strokeWidth="1.2" />
          <line x1="295" y1="186" x2="295" y2="644" stroke="#7DD3FC" strokeOpacity="0.24" strokeWidth="1.2" />
          <polygon points="1440,70 1010,240 1010,590 1440,760" fill="url(#deskGlassBayR)" stroke="#BAE6FD" strokeOpacity="0.28" strokeWidth="1.4" />
          <line x1="1290" y1="130" x2="1290" y2="700" stroke="#BAE6FD" strokeOpacity="0.20" strokeWidth="1.2" />

          {/* Distant Airlock Bay Threshold & Polished Resin Floor Lines */}
          <rect x="430" y="240" width="580" height="350" rx="18" stroke="#7DD3FC" strokeOpacity="0.22" strokeWidth="1.2" />
          <line x1="0" y1="670" x2="1440" y2="670" stroke="url(#deskFloorPersp)" strokeWidth="1.1" />
          <line x1="0" y1="775" x2="1440" y2="775" stroke="url(#deskFloorPersp)" strokeWidth="1.2" />
          <line x1="430" y1="590" x2="30" y2="900" stroke="url(#deskFloorPersp)" strokeWidth="1.4" />
          <line x1="600" y1="590" x2="420" y2="900" stroke="url(#deskFloorPersp)" strokeWidth="1.1" />
          <line x1="840" y1="590" x2="1020" y2="900" stroke="url(#deskFloorPersp)" strokeWidth="1.1" />
          <line x1="1010" y1="590" x2="1410" y2="900" stroke="url(#deskFloorPersp)" strokeWidth="1.4" />

          {/* Precision Scanner Aperture HUD Concentric Calibration Rings */}
          <circle cx="1128" cy="404" r="335" fill="url(#deskScannerHalo)" />
          <circle cx="1128" cy="404" r="280" stroke="url(#deskArcCyan)" strokeWidth="1.5" />
          <circle cx="1128" cy="404" r="246" stroke="#7DD3FC" strokeOpacity="0.34" strokeWidth="1.2" strokeDasharray="10 12" />
          <circle cx="1128" cy="404" r="216" stroke="#C5A878" strokeOpacity="0.30" strokeWidth="1.1" strokeDasharray="4 10" />
          <path d="M 832 404 H 856 M 1400 404 H 1424 M 1128 108 V 132 M 1128 676 V 700" stroke="#BAE6FD" strokeOpacity="0.52" strokeWidth="1.6" />
        </svg>

        {/* Mobile Deep Navy & Electric-Blue Cinematic Overlay */}
        <div
          aria-hidden="true"
          className="welcome-mobile-only fixed inset-0 pointer-events-none z-0"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(4, 18, 46, 0.72) 0%, rgba(7, 29, 68, 0.34) 44%, rgba(5, 22, 58, 0.76) 72%, rgba(4, 16, 44, 0.94) 100%)',
          }}
        />

        {/* Desktop Subtle Directional Contrast Gradient (Preserved) */}
        <div
          aria-hidden="true"
          className="welcome-desktop-only fixed inset-0 pointer-events-none z-0"
          style={{
            backgroundImage:
              'linear-gradient(95deg, rgba(6, 20, 42, 0.42) 0%, rgba(7, 23, 46, 0.20) 48%, rgba(6, 20, 42, 0.0) 76%)',
          }}
        />

        {/* Mobile Decorative Hexagonal Mesh & Luminous Blue Arc Backdrop */}
        <svg
          aria-hidden="true"
          viewBox="0 0 430 820"
          preserveAspectRatio="none"
          className="welcome-mobile-only fixed inset-0 w-full h-full pointer-events-none z-0 opacity-80"
          fill="none"
        >
          <defs>
            <linearGradient id="mobArcCyan" x1="180" y1="60" x2="430" y2="540" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Sweeping translucent parabolic blue lens arc framing the right side */}
          <path
            d="M 432 82 C 258 148, 222 332, 432 452"
            stroke="url(#mobArcCyan)"
            strokeWidth="2.2"
          />
          <path
            d="M 432 108 C 282 164, 250 326, 432 428"
            stroke="url(#mobArcCyan)"
            strokeWidth="1.1"
            strokeOpacity="0.65"
          />
          {/* Top-right subtle medical hexagon cluster */}
          <polygon
            points="232,126 247,117 262,126 262,144 247,153 232,144"
            stroke="#7DD3FC"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          <polygon
            points="262,144 277,135 292,144 292,162 277,171 262,162"
            stroke="#38BDF8"
            strokeOpacity="0.24"
            strokeWidth="1"
          />
          {/* Lower-right hexagon accent */}
          <polygon
            points="356,396 371,387 386,396 386,414 371,423 356,414"
            stroke="#7DD3FC"
            strokeOpacity="0.30"
            strokeWidth="1"
          />
          {/* Translucent diagonal glass horizon wave mid-screen */}
          <path
            d="M -10 385 Q 115 360 245 432 T 445 450"
            stroke="#38BDF8"
            strokeOpacity="0.26"
            strokeWidth="1.5"
          />
        </svg>

        {/* =========================================================================
            1. HEADER (TOP-LEFT): DERMA-FED AI LOGO + VERTICAL SEPARATOR + BRAND TEXT
            ========================================================================= */}
        <header className="relative z-20 flex items-center gap-3 min-[375px]:gap-4 sm:gap-5 px-4 min-[375px]:px-6 sm:px-12 lg:px-16 pt-4 min-[375px]:pt-5 sm:pt-9">
          {/* Glowing Cyan Medical Cross with Integrated Dermal/Follicle Emblem */}
          <div className="relative flex items-center justify-center shrink-0 animate-emblem-glow">
            <svg
              className="w-10 h-10 min-[375px]:w-11 min-[375px]:h-11 sm:w-14 sm:h-14"
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="dermaCrossGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#22D3EE" />
                  <stop offset="100%" stopColor="#0284C7" />
                </linearGradient>
              </defs>
              <path
                d="M24 8C24 6.343 25.343 5 27 5H37C38.657 5 40 6.343 40 8V24H56C57.657 24 59 25.343 59 27V37C59 38.657 57.657 40 56 40H40V56C40 57.657 38.657 59 37 59H27C25.343 59 24 57.657 24 56V40H8C6.343 40 5 38.657 5 37V27C5 25.343 6.343 24 8 24H24V8Z"
                fill="url(#dermaCrossGrad)"
              />
              <circle cx="32" cy="34" r="10.5" fill="#07192D" fillOpacity="0.88" stroke="#A5F3FC" strokeWidth="1.2" />
              <path
                d="M23.5 34.5C27 32.5 37 32.5 40.5 34.5"
                stroke="#7DD3FC"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path
                d="M32 39C32 33 32.5 29 36 25"
                stroke="#E0F2FE"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="29.5" cy="37.2" r="1.1" fill="#38BDF8" />
              <circle cx="34.5" cy="37.5" r="0.9" fill="#38BDF8" />
            </svg>
          </div>

          {/* Thin Vertical Cyan Separator */}
          <div className="w-[1.5px] h-9 min-[375px]:h-10 sm:h-12 bg-gradient-to-b from-[#38BDF8]/15 via-[#7DD3FC]/85 to-[#38BDF8]/15 shrink-0" />

          {/* Brand Wordmark & Research Subtitle */}
          <div className="flex flex-col text-left drop-shadow-[0_2px_10px_rgba(4,12,24,0.85)] min-w-0">
            <h1
              className="text-[18px] min-[375px]:text-xl sm:text-2xl lg:text-[26px] font-bold tracking-[0.04em] leading-tight text-white"
              style={{ fontFamily: "'Plus Jakarta Sans', 'Manrope', system-ui, sans-serif" }}
            >
              DERMA-FED <span className="text-[#38BDF8]">AI</span>
            </h1>
            <p className="text-[11px] min-[375px]:text-xs sm:text-[13.5px] text-[#DCEEFB]/95 font-normal tracking-wide mt-0.5 truncate">
              Federated Dermatology Research
            </p>
          </div>
        </header>

        {/* =========================================================================
            2. MAIN STAGE: HERO CONTENT + RESPONSIVE RIGHT-SIDE OPTICAL SCANNER
            ========================================================================= */}
        <main className="relative z-20 flex-1 w-full max-w-[1440px] mx-auto px-4 min-[375px]:px-6 sm:px-12 lg:px-16 pt-3 pb-2 flex flex-col justify-center">
          <div className="welcome-main-layout w-full">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="welcome-hero-copy space-y-2 sm:space-y-4"
            >
              <div className="space-y-1">
                <h2
                  className="font-semibold tracking-tight text-white leading-[1.04] drop-shadow-[0_6px_26px_rgba(4,14,28,0.90)]"
                  style={{ fontFamily: "'Plus Jakarta Sans', 'Manrope', system-ui, sans-serif" }}
                >
                  <span className="block text-[22px] min-[360px]:text-[25px] min-[390px]:text-[26px] min-[420px]:text-[28px] sm:text-[42px] lg:text-[62px] xl:text-[72px] font-medium text-white/95">
                    Healthy Skin.
                  </span>
                  <span className="block text-[25px] min-[360px]:text-[29px] min-[390px]:text-[32px] min-[420px]:text-[36px] sm:text-[50px] lg:text-[62px] xl:text-[72px] italic font-extrabold lg:font-bold lg:whitespace-nowrap bg-gradient-to-r from-[#22D3EE] via-[#38BDF8] to-[#CBEAFE] bg-clip-text text-transparent pr-1 pb-0.5">
                    Confident
                    <br className="lg:hidden" /> Tomorrow.
                  </span>
                </h2>

                {/* Thin Curved Cyan Underline (Desktop + Spacious Tablet) */}
                <svg
                  className="welcome-desktop-only welcome-hero-underline w-[430px] xl:w-[520px] h-4 overflow-visible pt-1"
                  viewBox="0 0 520 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="heroCurveGrad" x1="0" y1="8" x2="520" y2="8" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
                      <stop offset="65%" stopColor="#7DD3FC" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 2 13 Q 200 1 510 5"
                    stroke="url(#heroCurveGrad)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Desktop Inline Federated Learning Info Row */}
              <div className="welcome-desktop-only welcome-hero-info items-center gap-3.5 pt-2">
                <div className="relative w-10 h-10 rounded-xl bg-[#0C2D4D]/80 border border-[#38BDF8]/45 flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.45)] shrink-0">
                  <ShieldCheck className="w-5 h-5 text-[#7DD3FC] drop-shadow-[0_0_8px_#38BDF8]" />
                </div>
                <span className="text-base lg:text-[17px] text-[#E6F4FE] font-normal tracking-wide drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                  Federated Learning <span className="text-[#38BDF8] mx-1">•</span> Privacy-Aware Research
                </span>
              </div>
            </motion.div>

            {/* Right-Aligned Responsive Optical Scanner HUD + Animated Beam (Never Hidden) */}
            <div aria-hidden="true" className="welcome-scanner-stage">
              <div className="welcome-scanner-canvas">
                {/* Concentric glowing HUD ring halo around mobile aperture */}
                <div className="welcome-mobile-ring absolute -inset-2.5 rounded-full border border-[#38BDF8]/65 shadow-[0_0_20px_rgba(56,189,248,0.48)] pointer-events-none" />
                <div className="welcome-mobile-ring absolute -inset-5 rounded-full border border-dashed border-[#7DD3FC]/35 pointer-events-none animate-hud-orbit" />

                <div
                  data-scanner-beam-boundary
                  className="welcome-scanner-aperture"
                >
                  <div
                    data-cinematic-scan-beam
                    className="absolute inset-0 pointer-events-none animate-cinematic-scan"
                  >
                    {/* Thin luminous champagne/ice-cyan laser hairline */}
                    <div
                      className="absolute top-0 inset-x-0 h-[1.5px]"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(186, 230, 253, 0.55) 18%, rgba(255, 252, 245, 0.98) 50%, rgba(186, 230, 253, 0.55) 82%, transparent 100%)',
                        boxShadow:
                          '0 0 12px rgba(56, 189, 248, 0.85), 0 0 24px rgba(186, 230, 253, 0.42)',
                      }}
                    />
                    {/* Soft trailing vertical light haze */}
                    <div
                      className="absolute -top-3.5 inset-x-2 h-7 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, transparent 0%, rgba(56, 189, 248, 0.22) 50%, transparent 100%)',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Reference Privacy Pill Strip (positioned neatly beneath hero split) */}
          <div className="welcome-mobile-only mt-2.5 mb-1">
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#072146]/72 border border-[#38BDF8]/40 backdrop-blur-md shadow-[0_6px_22px_rgba(4,16,38,0.55)] max-w-full">
              <div className="w-6 h-6 rounded-lg bg-[#0C2F5E]/90 border border-[#38BDF8]/55 flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.4)] shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#7DD3FC]" />
              </div>
              <span className="text-[11px] min-[375px]:text-[12px] sm:text-xs text-[#E6F4FE] font-normal tracking-wide leading-tight">
                Federated Learning <span className="text-[#38BDF8] mx-0.5">•</span> Privacy-Aware Research
              </span>
            </div>
          </div>
        </main>

        {/* =========================================================================
            3. PRIMARY CTA + MOBILE FEATURE CARDS + WAVE-GRID FOOTER
            ========================================================================= */}
        <section className="relative z-20 flex flex-col items-center w-full max-w-[1440px] mx-auto px-4 min-[375px]:px-5 sm:px-10 pt-2 pb-5 sm:pb-8 lg:pb-10 space-y-4">
          {/* Glowing Light-Blue Pill CTA Button */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.15 }}
            onClick={() => handleEnterClick('home')}
            disabled={isTransitioning}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="group relative inline-flex items-center justify-center gap-2.5 sm:gap-3.5 h-[48px] min-[375px]:h-[52px] sm:h-[58px] px-6 min-[375px]:px-8 sm:px-10 rounded-full bg-gradient-to-b from-[#FFFFFF] via-[#E9F6FF] to-[#C8EAFF] text-[#092440] text-[13.5px] min-[375px]:text-[14.5px] sm:text-[15.5px] font-semibold tracking-tight transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_40px_rgba(125,211,252,0.85),0_14px_34px_rgba(4,16,32,0.65)] active:translate-y-0 active:scale-[0.98] cursor-pointer disabled:opacity-60 border border-white/95 shadow-[0_0_28px_rgba(56,189,248,0.68),0_10px_28px_rgba(4,14,28,0.60)]"
            style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
          >
            <Stethoscope className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#0C3559] shrink-0" />
            <span>Enter Clinical Workspace</span>
            <ArrowRight
              className={`w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#0C3559] transition-transform duration-200 shrink-0 ${
                isHovered ? 'translate-x-1' : ''
              }`}
            />
          </motion.button>

          {/* Mobile Feature Showcase Row (hidden cleanly on wide desktop) */}
          <div className="welcome-mobile-only w-full max-w-2xl space-y-2.5 pt-1">
            <div className="flex items-center gap-2 px-0.5">
              <Sparkles className="w-4 h-4 text-[#38BDF8] drop-shadow-[0_0_8px_#38BDF8] shrink-0" />
              <h3 className="text-[13.5px] min-[375px]:text-[14.5px] font-semibold text-white tracking-tight">
                Explore Our Features
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {mobileFeatures.map((card) => {
                const CardIcon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    disabled={isTransitioning}
                    onClick={() => handleEnterClick(card.targetTab)}
                    className="w-full flex sm:flex-col items-center sm:items-stretch justify-between gap-3 sm:gap-2.5 p-3 sm:p-3.5 rounded-2xl bg-[#051B3E]/72 hover:bg-[#082654]/85 border border-[#38BDF8]/55 hover:border-[#7DD3FC] backdrop-blur-md text-left cursor-pointer transition-all active:scale-[0.98] shadow-[0_6px_22px_rgba(3,12,32,0.55),inset_0_1px_0_rgba(125,211,252,0.22)] min-h-[58px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#0B326B]/80 border border-[#38BDF8]/50 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(56,189,248,0.35)]">
                        <CardIcon className="w-5 h-5 text-[#38BDF8]" strokeWidth={2.1} />
                      </div>
                      <div className="min-w-0 sm:hidden">
                        <div className="text-[12.5px] min-[390px]:text-[13px] font-bold text-white leading-snug">
                          {card.title}
                        </div>
                        <div className="text-[11px] text-[#DCEEFB]/90 leading-snug mt-0.5">
                          {card.description}
                        </div>
                      </div>
                      <div className="hidden sm:block text-[12.5px] font-bold text-white leading-tight">
                        {card.title}
                      </div>
                    </div>

                    <p className="hidden sm:block text-[11px] text-[#DCEEFB]/90 leading-snug flex-1">
                      {card.description}
                    </p>

                    <div className="sm:self-end w-7 h-7 rounded-full bg-[#0A3066]/85 border border-[#38BDF8]/75 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(56,189,248,0.40)]">
                      <ChevronRight className="w-4 h-4 text-[#7DD3FC]" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* =========================================================================
            4. MOBILE FOOTER WITH GLOWING BLUE WAVE-GRID DECORATION
            ========================================================================= */}
        <footer className="welcome-mobile-only relative z-20 w-full overflow-hidden pt-2 pb-4 px-4">
          {/* Glowing Cyan Mesh Wave Decoration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 430 72"
            preserveAspectRatio="none"
            className="w-full h-14 pointer-events-none block opacity-85"
            fill="none"
          >
            <defs>
              <linearGradient id="waveStrokeGrad" x1="0" y1="36" x2="430" y2="36" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="35%" stopColor="#0EA5E9" stopOpacity="0.18" />
                <stop offset="65%" stopColor="#0EA5E9" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <path d="M-10 18 C 75 5, 130 62, 215 58 C 300 54, 355 5, 440 18" stroke="url(#waveStrokeGrad)" strokeWidth="1.4" />
            <path d="M-10 26 C 72 14, 132 64, 215 62 C 298 60, 358 14, 440 26" stroke="url(#waveStrokeGrad)" strokeWidth="1.1" />
            <path d="M-10 34 C 70 24, 135 66, 215 66 C 295 66, 360 24, 440 34" stroke="url(#waveStrokeGrad)" strokeWidth="0.95" />
            <path d="M-10 42 C 68 35, 138 68, 215 70 C 292 68, 362 35, 440 42" stroke="url(#waveStrokeGrad)" strokeWidth="0.85" />
            <path d="M-10 50 C 66 46, 140 70, 215 72 C 290 70, 364 46, 440 50" stroke="url(#waveStrokeGrad)" strokeWidth="0.75" />
          </svg>

          <div className="relative -mt-8 flex items-center justify-center gap-3 text-center">
            <span className="h-[1px] w-7 sm:w-10 bg-gradient-to-r from-transparent to-[#7DD3FC]/75" />
            <span className="text-[11.5px] min-[375px]:text-[12.5px] font-medium tracking-wide text-[#E6F4FE] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              Innovating Dermatology. Together.
            </span>
            <span className="h-[1px] w-7 sm:w-10 bg-gradient-to-l from-transparent to-[#7DD3FC]/75" />
          </div>
        </footer>
      </div>

      {/* Existing Clinical Entry Doors Transition */}
      <OperationTheatreDoors
        phase={doorPhase}
        onDoorsClosed={handleDoorsClosedInternal}
        onComplete={handleCompleteInternal}
      />

      {/* Federated Core Modal (preserved) */}
      {showCoreModal && (
        <FederatedCoreModal
          isOpen={showCoreModal}
          onClose={() => setShowCoreModal(false)}
        />
      )}
    </div>
  );
}
