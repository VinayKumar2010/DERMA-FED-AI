import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Lock, Activity } from 'lucide-react';

export default function OperationTheatreDoors({ phase, onDoorsClosed, onComplete }) {
  // phase can be: 'idle' | 'closing' | 'locked' | 'opening' | 'complete'
  const sealActive = phase === 'locked';

  useEffect(() => {
    if (phase === 'locked') {
      const timer = setTimeout(() => {
        if (onDoorsClosed) onDoorsClosed();
      }, 450);
      return () => clearTimeout(timer);
    } else if (phase === 'opening') {
      const timer = setTimeout(() => {
        if (onComplete) onComplete();
      }, 850);
      return () => clearTimeout(timer);
    }
  }, [phase, onDoorsClosed, onComplete]);

  if (phase === 'idle' || phase === 'complete') {
    return null;
  }

  // Determine door position based on phase
  // 'closing' or 'locked': doors meet at 0 (center)
  // 'opening': doors slide apart (-100% and +100%)
  const isClosed = phase === 'closing' || phase === 'locked';

  return (
    <div className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none">
      {/* =========================================================================
          LEFT OPERATION THEATRE DOOR PANEL (Slides in from -100% to 0%, then back to -105%)
          ========================================================================= */}
      <motion.div
        initial={{ x: '-100%' }}
        animate={{
          x: isClosed ? '0%' : '-105%',
        }}
        transition={{
          duration: isClosed ? 0.75 : 0.85,
          ease: isClosed ? [0.22, 1, 0.36, 1] : [0.65, 0, 0.35, 1],
        }}
        className="absolute top-0 left-0 w-1/2 h-full bg-gradient-to-r from-[#071521] via-[#182630] to-[#0D1B26] border-r-2 border-[#C5A878] shadow-[25px_0_60px_rgba(0,0,0,0.95)] flex flex-col justify-between p-6 sm:p-12 overflow-hidden pointer-events-auto"
        style={{
          boxShadow: isClosed
            ? '10px 0 40px rgba(197, 168, 120, 0.4), inset -2px 0 15px rgba(197, 168, 120, 0.25)'
            : 'none',
        }}
      >
        {/* Subtle Brushed Metal Texture & Seam Lines */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(0deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Ambient Cyan Volumetric Lighting across door panel */}
        <div className="absolute top-1/4 right-0 w-80 h-80 rounded-full bg-[#C5A878]/10 blur-3xl pointer-events-none" />

        {/* Top Header of Left Door */}
        <div className="relative z-10 flex items-center justify-between border-b border-[rgba(197,168,120,0.20)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#071521] border border-[#C5A878]/50 flex items-center justify-center text-[#C5A878] shadow-[0_0_10px_rgba(197,168,120,0.25)]">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-[11px] font-bold text-[#E8EEF2] tracking-wider uppercase">
                DERMA-FED SURGICAL CORE
              </span>
              <span className="font-mono text-[8.5px] text-[#C5A878] tracking-widest uppercase">
                HERMETIC OPERATION THEATRE // UNIT 01
              </span>
            </div>
          </div>

          <div className="px-2.5 py-1 rounded bg-[#071521] border border-[rgba(197,168,120,0.25)] text-[9px] font-mono text-[#C5A878]">
            SECURE ACCESS
          </div>
        </div>

        {/* Center Section: Elongated Vertical Inspection Glass Viewport */}
        <div className="relative z-10 flex items-center justify-end my-auto pr-2 sm:pr-8">
          <div className="flex flex-col items-center gap-4">
            {/* Observation Glass Window */}
            <div className="relative w-10 sm:w-14 h-64 sm:h-80 rounded-full bg-[#071521] border border-[rgba(197,168,120,0.35)] shadow-[0_0_25px_rgba(115,217,232,0.25),inset_0_0_20px_rgba(197,168,120,0.20)] overflow-hidden flex flex-col items-center justify-between py-6">
              {/* Internal graticule crosshair */}
              <div className="w-full h-[1px] bg-[#C5A878]/40" />
              <div className="w-full h-[1px] bg-[#C5A878]/40" />
              <div className="w-full h-[1px] bg-[#C5A878]/40" />

              {/* Cyan laser scan beam inside window */}
              <div className="absolute left-0 right-0 h-1 bg-[#70B9C4] shadow-[0_0_10px_#70B9C4] animate-beam-scan pointer-events-none" />

              <span className="font-mono text-[8px] text-[#C5A878]/80 tracking-widest uppercase rotate-90">
                CHAMBER A
              </span>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-mono font-bold text-[#E8EEF2]">BIO-ISOLATION ACTIVE</div>
              <div className="text-[8.5px] font-mono text-[#C5A878]">HEPA PRESSURE: 101.3 kPa</div>
            </div>
          </div>
        </div>

        {/* Bottom Section: Warning Chevrons & Decal Markings */}
        <div className="relative z-10 border-t border-[rgba(197,168,120,0.20)] pt-4 flex items-center justify-between">
          <div className="font-mono text-[9px] text-[#9BAAB5] tracking-widest uppercase">
            RESTRICTED ENTRY // AUTHORIZED CLINICIANS ONLY
          </div>
          {/* Cyan Warning Hatching */}
          <div
            className="w-24 sm:w-36 h-3 rounded opacity-40"
            style={{
              backgroundImage:
                'repeating-linear-gradient(45deg, #C5A878, #C5A878 6px, transparent 6px, transparent 12px)',
            }}
          />
        </div>

        {/* Illuminated Vertical Edge Strip (Right Edge) */}
        <div className="absolute top-0 right-0 bottom-0 w-[3px] bg-[#C5A878] shadow-[0_0_16px_#C5A878,0_0_30px_#70B9C4]" />
      </motion.div>

      {/* =========================================================================
          RIGHT OPERATION THEATRE DOOR PANEL (Slides in from +100% to 0%, then back to +105%)
          ========================================================================= */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{
          x: isClosed ? '0%' : '105%',
        }}
        transition={{
          duration: isClosed ? 0.75 : 0.85,
          ease: isClosed ? [0.22, 1, 0.36, 1] : [0.65, 0, 0.35, 1],
        }}
        className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-[#071521] via-[#182630] to-[#0D1B26] border-l-2 border-[#C5A878] shadow-[-25px_0_60px_rgba(0,0,0,0.95)] flex flex-col justify-between p-6 sm:p-12 overflow-hidden pointer-events-auto"
        style={{
          boxShadow: isClosed
            ? '-10px 0 40px rgba(197, 168, 120, 0.4), inset 2px 0 15px rgba(197, 168, 120, 0.25)'
            : 'none',
        }}
      >
        {/* Subtle Brushed Metal Texture & Seam Lines */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(0deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Ambient Cyan Volumetric Lighting across door panel */}
        <div className="absolute top-1/4 left-0 w-80 h-80 rounded-full bg-[#C5A878]/10 blur-3xl pointer-events-none" />

        {/* Top Header of Right Door */}
        <div className="relative z-10 flex items-center justify-between border-b border-[rgba(197,168,120,0.20)] pb-4">
          <div className="px-2.5 py-1 rounded bg-[#071521] border border-[rgba(197,168,120,0.25)] text-[9px] font-mono text-[#C5A878]">
            AI DIAGNOSTICS ENCLAVE
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex flex-col text-right">
              <span className="font-mono text-[11px] font-bold text-[#E8EEF2] tracking-wider uppercase">
                SPATIAL VISION TRANSFORMER
              </span>
              <span className="font-mono text-[8.5px] text-[#C5A878] tracking-widest uppercase">
                MOBILEVIT-CALIBRATED BACKBONE
              </span>
            </div>
            <div className="w-7 h-7 rounded-lg bg-[#071521] border border-[#C5A878]/50 flex items-center justify-center text-[#C5A878] shadow-[0_0_10px_rgba(197,168,120,0.25)]">
              <Activity className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Center Section: Elongated Vertical Inspection Glass Viewport */}
        <div className="relative z-10 flex items-center justify-start my-auto pl-2 sm:pl-8">
          <div className="flex flex-col items-center gap-4">
            {/* Observation Glass Window */}
            <div className="relative w-10 sm:w-14 h-64 sm:h-80 rounded-full bg-[#071521] border border-[rgba(197,168,120,0.35)] shadow-[0_0_25px_rgba(115,217,232,0.25),inset_0_0_20px_rgba(197,168,120,0.20)] overflow-hidden flex flex-col items-center justify-between py-6">
              {/* Internal graticule crosshair */}
              <div className="w-full h-[1px] bg-[#C5A878]/40" />
              <div className="w-full h-[1px] bg-[#C5A878]/40" />
              <div className="w-full h-[1px] bg-[#C5A878]/40" />

              {/* Cyan laser scan beam inside window */}
              <div className="absolute left-0 right-0 h-1 bg-[#70B9C4] shadow-[0_0_10px_#70B9C4] animate-beam-scan pointer-events-none" />

              <span className="font-mono text-[8px] text-[#C5A878]/80 tracking-widest uppercase -rotate-90">
                CHAMBER B
              </span>
            </div>

            <div className="text-left">
              <div className="text-[10px] font-mono font-bold text-[#E8EEF2]">PNEUMATIC SEAL LOCKED</div>
              <div className="text-[8.5px] font-mono text-[#C5A878]">STERILIZATION: 99.98%</div>
            </div>
          </div>
        </div>

        {/* Bottom Section: Warning Chevrons & Decal Markings */}
        <div className="relative z-10 border-t border-[rgba(197,168,120,0.20)] pt-4 flex items-center justify-between">
          {/* Cyan Warning Hatching */}
          <div
            className="w-24 sm:w-36 h-3 rounded opacity-40"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #C5A878, #C5A878 6px, transparent 6px, transparent 12px)',
            }}
          />
          <div className="font-mono text-[9px] text-[#9BAAB5] tracking-widest uppercase">
            AUTOMATIC RAPID SLIDING DOORS // ACTUATOR OK
          </div>
        </div>

        {/* Illuminated Vertical Edge Strip (Left Edge) */}
        <div className="absolute top-0 left-0 bottom-0 w-[3px] bg-[#C5A878] shadow-[0_0_16px_#C5A878,0_0_30px_#70B9C4]" />
      </motion.div>

      {/* =========================================================================
          CENTER LOCK SEAL STATUS BADGE (Appears when doors meet at the center)
          ========================================================================= */}
      <AnimatePresence>
        {isClosed && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.25 }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center"
          >
            {/* Center Interlock Disc */}
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#071521] border-2 border-[#C5A878] shadow-[0_0_35px_rgba(115,217,232,0.8),inset_0_0_20px_rgba(115,217,232,0.4)] flex flex-col items-center justify-center p-2">
              <div className="w-10 h-10 rounded-full border border-dashed border-[#C5A878] flex items-center justify-center animate-core-orbit">
                <Lock className="w-4 h-4 text-[#C5A878]" />
              </div>
              <div className="w-2 h-2 rounded-full bg-[#70B9C4] shadow-[0_0_8px_#70B9C4] mt-1 animate-ping" />
            </div>

            {/* Status Pill beneath Disc */}
            <div className="mt-3 px-4 py-1 rounded-full bg-[#071521]/95 border border-[#C5A878] shadow-[0_0_20px_rgba(197,168,120,0.35)] text-center whitespace-nowrap">
              <div className="text-[10px] sm:text-[11px] font-mono font-bold text-[#C5A878] tracking-widest uppercase">
                {sealActive ? 'OPENING STERILE RESEARCH THEATRE...' : 'HERMETIC SEAL ENGAGED'}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
