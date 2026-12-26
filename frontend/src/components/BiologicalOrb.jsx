import React from 'react';
import { Building2, Cpu, Sparkles, Activity, Database, Camera } from 'lucide-react';

export default function BiologicalOrb() {

  // Left-side converging neural hospital nodes (matching screenshot)
  const leftNodes = [
    { id: 'h-a', label: 'HOSPITAL A', y: 130, delay: 0 },
    { id: 'h-d', label: 'HOSPITAL D', y: 190, delay: 0.5 },
    { id: 'h-c', label: 'HOSPITAL C', y: 260, delay: 1.0 },
    { id: 'h-e', label: 'HOSPITAL E', y: 310, delay: 1.5 },
    { id: 'h-f', label: 'HOSPITAL F', y: 360, delay: 2.0 },
    { id: 'h-h', label: 'HOSPITAL H', y: 410, delay: 2.5 },
  ];

  return (
    <div className="relative w-full max-w-[660px] h-[520px] flex items-center justify-center select-none">
      
      {/* Soft Ambient Cinematic Glow behind Network */}
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-500/10 via-sky-500/10 to-amber-500/10 blur-3xl pointer-events-none" />

      {/* =========================================================================
          SVG NEURAL NETWORK HIGHWAY & LIVING DATA PARTICLES
          ========================================================================= */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 660 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Cyan to Amber Gradient */}
          <linearGradient id="axonCyanGold" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#20BDD0" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.9" />
          </linearGradient>

          {/* Cyan to Medical Blue */}
          <linearGradient id="connCyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#20BDD0" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.4" />
          </linearGradient>

          <radialGradient id="coreAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#20BDD0" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#0284c7" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#060B18" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* --- Organic Left Branches Converging to Coordination Core (360, 260) --- */}
        {/* Branch A (Hospital A) */}
        <path id="path-la" d="M 120 130 C 190 130, 260 210, 360 260" stroke="#20BDD0" strokeWidth="1.4" strokeOpacity="0.45" />
        {/* Branch D (Hospital D) */}
        <path id="path-ld" d="M 120 190 C 190 190, 250 230, 360 260" stroke="#38BDF8" strokeWidth="1.2" strokeOpacity="0.4" />
        {/* Branch C (Hospital C) */}
        <path id="path-lc" d="M 120 260 C 200 260, 260 260, 360 260" stroke="#F59E0B" strokeWidth="1.4" strokeOpacity="0.4" />
        {/* Branch E (Hospital E) */}
        <path id="path-le" d="M 120 310 C 200 310, 260 280, 360 260" stroke="#20BDD0" strokeWidth="1.2" strokeOpacity="0.4" />
        {/* Branch F (Hospital F) */}
        <path id="path-lf" d="M 120 360 C 210 360, 270 300, 360 260" stroke="#38BDF8" strokeWidth="1.3" strokeOpacity="0.4" />
        {/* Branch H (Hospital H) */}
        <path id="path-lh" d="M 120 410 C 220 410, 280 320, 360 260" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.35" />

        {/* --- Top/Bottom Card Synapses to Core (360, 260) --- */}
        {/* Hospital A Card (Top-Left: 140, 70) */}
        <path id="path-card-a" d="M 180 80 Q 260 170 360 260" stroke="url(#axonCyanGold)" strokeWidth="1.6" strokeDasharray="3 3" />
        {/* Hospital B Card (Top-Right: 520, 70) */}
        <path id="path-card-b" d="M 480 80 Q 430 170 360 260" stroke="url(#axonCyanGold)" strokeWidth="1.6" strokeDasharray="3 3" />
        {/* Hospital C Card (Bottom-Left: 140, 440) */}
        <path id="path-card-c" d="M 180 440 Q 260 350 360 260" stroke="url(#axonCyanGold)" strokeWidth="1.6" strokeDasharray="3 3" />
        {/* Hospital D Card (Bottom-Right: 520, 440) */}
        <path id="path-card-d" d="M 480 440 Q 430 350 360 260" stroke="url(#axonCyanGold)" strokeWidth="1.6" strokeDasharray="3 3" />

        {/* --- Radiating Axon Filaments from Core to Right Cybernetic Hand/Face --- */}
        <path d="M 360 260 C 440 220, 520 200, 620 180" stroke="#20BDD0" strokeWidth="1" strokeOpacity="0.35" />
        <path d="M 360 260 C 450 240, 540 240, 630 230" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.3" />
        <path d="M 360 260 C 460 270, 540 300, 625 320" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.35" />
        <path d="M 360 260 C 430 300, 500 350, 590 390" stroke="#20BDD0" strokeWidth="0.9" strokeOpacity="0.25" />
        <path d="M 360 260 C 460 250, 560 270, 640 280" stroke="#F59E0B" strokeWidth="0.8" strokeOpacity="0.25" />

        {/* --- Animated Moving Data Particles (Cyan & Gold Streams) --- */}
        {/* Left branches into Core */}
        <circle r="2.8" fill="#20BDD0">
          <animateMotion dur="3.6s" repeatCount="indefinite" path="M 120 130 C 190 130, 260 210, 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="2.5" fill="#F59E0B">
          <animateMotion dur="4.2s" repeatCount="indefinite" path="M 120 190 C 190 190, 250 230, 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="3.0" fill="#38BDF8">
          <animateMotion dur="3.2s" repeatCount="indefinite" path="M 120 260 C 200 260, 260 260, 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="2.5" fill="#20BDD0">
          <animateMotion dur="3.8s" repeatCount="indefinite" path="M 120 310 C 200 310, 260 280, 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="2.8" fill="#F59E0B">
          <animateMotion dur="4.5s" repeatCount="indefinite" path="M 120 360 C 210 360, 270 300, 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>

        {/* Card Connections into Core */}
        <circle r="3.2" fill="#20BDD0">
          <animateMotion dur="4s" repeatCount="indefinite" path="M 180 80 Q 260 170 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="3.2" fill="#F59E0B">
          <animateMotion dur="4.4s" repeatCount="indefinite" path="M 480 80 Q 430 170 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="3.0" fill="#20BDD0">
          <animateMotion dur="3.9s" repeatCount="indefinite" path="M 180 440 Q 260 350 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="3.0" fill="#38BDF8">
          <animateMotion dur="4.2s" repeatCount="indefinite" path="M 480 440 Q 430 350 360 260" keyPoints="0;1" keyTimes="0;1" />
        </circle>

        {/* Broadcast pulses outward to right cybernetic hand */}
        <circle r="2.2" fill="#F59E0B">
          <animateMotion dur="3.8s" repeatCount="indefinite" path="M 360 260 C 450 240, 540 240, 630 230" keyPoints="0;1" keyTimes="0;1" />
        </circle>
        <circle r="2.2" fill="#20BDD0">
          <animateMotion dur="4.2s" repeatCount="indefinite" path="M 360 260 C 440 220, 520 200, 620 180" keyPoints="0;1" keyTimes="0;1" />
        </circle>
      </svg>

      {/* =========================================================================
          LEFT HUD: NEURAL ANALYSIS ACTIVE & BRANCHING HOSPITAL TAGS
          ========================================================================= */}
      <div className="absolute left-0 top-12 z-20 flex flex-col space-y-1 font-mono text-[9px] pointer-events-auto">
        <div className="flex items-center gap-2 text-cyan-400 font-bold tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
          <span>NEURAL ANALYSIS ACTIVE</span>
        </div>
        <div className="text-slate-400 text-[8px] pl-3.5">
          507.034.572
        </div>
        <div className="text-slate-500 text-[7.5px] pl-3.5">
          D+: 0 &nbsp;|&nbsp; R+: 950
        </div>
      </div>

      {/* Converging Hospital Node Badges along Left Paths */}
      {leftNodes.map((n) => (
        <div
          key={n.id}
          className="absolute z-20"
          style={{ left: '55px', top: `${n.y - 10}px` }}
        >
          <div className="px-2 py-0.5 rounded-full bg-[#081224]/85 border border-cyan-500/30 text-[8px] font-mono text-cyan-300 shadow-sm backdrop-blur-sm hover:border-cyan-400 hover:text-white transition-all cursor-default">
            {n.label}
          </div>
        </div>
      ))}

      {/* =========================================================================
          CENTRAL LUMINOUS COORDINATION CORE (360, 260)
          ========================================================================= */}
      <div
        className="absolute z-30 flex flex-col items-center justify-center p-4 text-center cursor-pointer group transition-transform duration-300 hover:scale-105"
        style={{ left: '360px', top: '260px', transform: 'translate(-50%, -50%)' }}
      >
        {/* Outer Golden Halo Ring */}
        <div className="absolute w-44 h-44 rounded-full border border-amber-500/40 animate-pulse pointer-events-none shadow-[0_0_24px_rgba(245,158,11,0.2)]" />
        
        {/* Inner Cyan Glowing Ring */}
        <div className="absolute w-36 h-36 rounded-full border border-cyan-400/60 pointer-events-none shadow-[0_0_20px_rgba(32,189,208,0.35)]" />

        {/* Central Core Disk */}
        <div className="relative w-32 h-32 rounded-full bg-gradient-to-br from-[#0B1A30] via-[#081426] to-[#040A14] border-2 border-cyan-400/80 shadow-[0_0_35px_rgba(32,189,208,0.45),inset_0_1px_3px_rgba(255,255,255,0.2)] flex flex-col items-center justify-center p-2">
          
          {/* Emblem Icon in Squircle */}
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-sky-400 flex items-center justify-center text-slate-950 shadow-md shadow-cyan-500/40 mb-1">
            <Cpu className="w-4 h-4 animate-pulse text-slate-950" />
          </div>

          <div className="text-[10px] font-black uppercase tracking-wider text-white drop-shadow-sm">
            COORDINATION CORE
          </div>
          <div className="text-[7.5px] font-medium text-cyan-300/80 tracking-tight">
            Shared Model Aggregating
          </div>

          {/* GEO-D-Prototype Score pill */}
          <div className="mt-1 flex items-center gap-1 text-[7.5px] font-mono text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded-full border border-cyan-500/40 shadow-xs">
            <Sparkles className="w-2 h-2 text-cyan-400" />
            <span>GEO-D-Prototype Space</span>
          </div>

          <div className="text-[6.5px] font-mono text-slate-400 mt-0.5">
            Local A_T A_T
          </div>
        </div>
      </div>

      {/* =========================================================================
          FOUR FLOATING VIRTUAL HOSPITAL CARDS (MATCHING REFERENCE SCREENSHOT)
          ========================================================================= */}

      {/* 1. HOSPITAL A (Top-Left) */}
      <div className="absolute top-1 left-20 z-20 group">
        <div className="w-44 bg-[#091326]/85 backdrop-blur-md border border-cyan-500/30 shadow-[0_12px_32px_rgba(0,0,0,0.6)] hover:shadow-[0_16px_40px_rgba(32,189,208,0.25)] hover:border-cyan-400 rounded-2xl p-2.5 transition-all duration-300 transform hover:-translate-y-1">
          <div className="flex items-center justify-between pb-1 border-b border-slate-700/50">
            <div className="flex items-center gap-1.5">
              <div className="w-4.5 h-4.5 rounded-md bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Building2 className="w-2.5 h-2.5" />
              </div>
              <span className="font-display font-bold text-[11px] text-white">Hospital A</span>
            </div>
            <span className="text-[7.5px] font-mono text-amber-300 font-semibold bg-amber-950/80 px-1.5 py-0.2 rounded-full border border-amber-500/50">
              ● Active
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1.5">
            <div className="w-6 h-6 rounded-lg bg-amber-950/60 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Cpu className="w-3.5 h-3.5" />
            </div>
            <div className="text-left">
              <div className="text-[9px] font-bold text-white">Local Model Training</div>
              <div className="text-[7.5px] font-mono text-slate-400">Penultimate Feat Extract</div>
            </div>
          </div>

          <div className="mt-1 pt-1 border-t border-slate-800 flex items-center justify-between text-[7.5px] font-mono text-slate-400">
            <span>Raw Data: Local</span>
            <span className="text-amber-400 font-semibold">Speed: 10k</span>
          </div>
        </div>
      </div>

      {/* 2. HOSPITAL B (Top-Right) */}
      <div className="absolute top-1 right-8 z-20 group">
        <div className="w-44 bg-[#091326]/85 backdrop-blur-md border border-cyan-500/30 shadow-[0_12px_32px_rgba(0,0,0,0.6)] hover:shadow-[0_16px_40px_rgba(32,189,208,0.25)] hover:border-cyan-400 rounded-2xl p-2.5 transition-all duration-300 transform hover:-translate-y-1">
          <div className="flex items-center justify-between pb-1 border-b border-slate-700/50">
            <div className="flex items-center gap-1.5">
              <div className="w-4.5 h-4.5 rounded-md bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Building2 className="w-2.5 h-2.5" />
              </div>
              <span className="font-display font-bold text-[11px] text-white">Hospital B</span>
            </div>
            <span className="text-[7.5px] font-mono text-cyan-300 font-semibold bg-cyan-950/80 px-1.5 py-0.2 rounded-full border border-cyan-500/50">
              ● Client β
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1.5">
            <div className="w-6 h-6 rounded-lg bg-amber-950/60 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Camera className="w-3.5 h-3.5" />
            </div>
            <div className="text-left">
              <div className="text-[9px] font-bold text-white">Feature Extraction</div>
              <div className="text-[7.5px] font-mono text-slate-400">ViT Local Backbone</div>
            </div>
          </div>

          <div className="mt-1 pt-1 border-t border-slate-800 flex items-center justify-between text-[7.5px] font-mono text-slate-400">
            <span>Raw Data: Local</span>
            <span className="text-cyan-400 font-semibold">Update: Ready</span>
          </div>
        </div>
      </div>

      {/* 3. HOSPITAL C (Bottom-Left) */}
      <div className="absolute bottom-1 left-20 z-20 group">
        <div className="w-44 bg-[#091326]/85 backdrop-blur-md border border-cyan-500/30 shadow-[0_12px_32px_rgba(0,0,0,0.6)] hover:shadow-[0_16px_40px_rgba(32,189,208,0.25)] hover:border-cyan-400 rounded-2xl p-2.5 transition-all duration-300 transform hover:-translate-y-1">
          <div className="flex items-center justify-between pb-1 border-b border-slate-700/50">
            <div className="flex items-center gap-1.5">
              <div className="w-4.5 h-4.5 rounded-md bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Building2 className="w-2.5 h-2.5" />
              </div>
              <span className="font-display font-bold text-[11px] text-white">Hospital C</span>
            </div>
            <span className="text-[7.5px] font-mono text-amber-300 font-semibold bg-amber-950/80 px-1.5 py-0.2 rounded-full border border-amber-500/50">
              🔒 Private
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1.5">
            <div className="w-6 h-6 rounded-lg bg-sky-950/60 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <Database className="w-3.5 h-3.5" />
            </div>
            <div className="text-left">
              <div className="text-[9px] font-bold text-white">On-Premises Vault</div>
              <div className="text-[7.5px] font-mono text-slate-400">Patient Data Privacy</div>
            </div>
          </div>

          <div className="mt-1 pt-1 border-t border-slate-800 flex items-center justify-between text-[7.5px] font-mono text-slate-400">
            <span>Raw Data: Local</span>
            <span className="text-cyan-400 font-semibold">Speed: --</span>
          </div>
        </div>
      </div>

      {/* 4. HOSPITAL D (Bottom-Right) */}
      <div className="absolute bottom-1 right-8 z-20 group">
        <div className="w-44 bg-[#091326]/85 backdrop-blur-md border border-cyan-500/30 shadow-[0_12px_32px_rgba(0,0,0,0.6)] hover:shadow-[0_16px_40px_rgba(32,189,208,0.25)] hover:border-cyan-400 rounded-2xl p-2.5 transition-all duration-300 transform hover:-translate-y-1">
          <div className="flex items-center justify-between pb-1 border-b border-slate-700/50">
            <div className="flex items-center gap-1.5">
              <div className="w-4.5 h-4.5 rounded-md bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Building2 className="w-2.5 h-2.5" />
              </div>
              <span className="font-display font-bold text-[11px] text-white">Hospital D</span>
            </div>
            <span className="text-[7.5px] font-mono text-cyan-300 font-semibold bg-cyan-950/80 px-1.5 py-0.2 rounded-full border border-cyan-500/50">
              ● Client δ
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1.5">
            <div className="w-6 h-6 rounded-lg bg-cyan-950/60 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Activity className="w-3.5 h-3.5" />
            </div>
            <div className="text-left">
              <div className="text-[9px] font-bold text-white">Gradient Alignment</div>
              <div className="text-[7.5px] font-mono text-slate-400">To Prototype Space</div>
            </div>
          </div>

          <div className="mt-1 pt-1 border-t border-slate-800 flex items-center justify-between text-[7.5px] font-mono text-slate-400">
            <span>Raw Data: Local</span>
            <span className="text-cyan-400 font-semibold">Status: Ready</span>
          </div>
        </div>
      </div>

    </div>
  );
}
