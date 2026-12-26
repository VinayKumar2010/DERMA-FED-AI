import React from 'react';

/**
 * SpatialToolbar — Pinterest Master Reference Browser-Style Window Toolbar
 *
 * Integrated top control bar for the master spatial display window.
 * Features window reticle controls, a central floating URL/workspace capsule,
 * compact mode switches, and right-hand action controls.
 */
export default function SpatialToolbar({
  title = 'derma-fed.spatial // matrix',
  statusBadge = 'ONLINE • 4-NODE MESH',
  children,
  leftControls,
  rightControls,
  className = '',
}) {
  return (
    <div
      className={`spatial-toolbar px-4 sm:px-6 py-2.5 sm:py-3 rounded-t-[24px] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs select-none w-full max-w-full min-w-0 box-border ${className}`}
    >
      {/* Left: Branding & Identity Controls */}
      <div className="flex items-center gap-3 text-white min-w-0 max-w-full">
        {leftControls || (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
            <span className="text-xs font-semibold tracking-[0.14em] text-white uppercase font-mono">
              DERMA-FED AI
            </span>
          </div>
        )}
      </div>

      {/* Center: Floating Workspace Address Capsule */}
      <div className="hidden md:flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 border border-white/35 text-[11px] font-mono text-white shadow-inner backdrop-blur-md">
        <span className="w-1.5 h-1.5 rounded-full bg-[#7DE1FF] animate-pulse" />
        <span className="text-white font-medium tracking-wide">{title}</span>
        {statusBadge && (
          <>
            <span className="text-white/50">•</span>
            <span className="text-[#E0F2FE] text-[10px] uppercase font-semibold">{statusBadge}</span>
          </>
        )}
      </div>

      {/* Right: Actions / Mode Switches */}
      <div className="flex items-center gap-2 text-white min-w-0 max-w-full">
        {children || rightControls}
      </div>
    </div>
  );
}

