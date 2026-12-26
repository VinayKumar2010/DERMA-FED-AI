import React from 'react';
import { ShieldCheck, AlertTriangle, ShieldAlert, Info } from 'lucide-react';

/**
 * Displays the Phase 3 OOD Dermoscopic Domain Gate status across Analyze, Studio, and Dossier.
 * Explicitly non-diagnostic: never presents domain validation as a medical diagnosis.
 */
export default function DomainValidationBanner({ domainValidation, compact = false }) {
  if (!domainValidation) return null;

  const status = domainValidation.status || (domainValidation.gate_enabled === false ? 'disabled' : 'unavailable');

  // Subtle neutral status when disabled or shadow-only
  if (status === 'disabled' || status === 'shadow_logged') {
    const label =
      status === 'shadow_logged'
        ? 'OOD Safety Gate: Shadow Mode Active (Telemetry Logged • Prediction Unaltered)'
        : 'OOD Safety Gate Disabled (Legacy B5 Mode)';
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status={status}
        className="w-full max-w-full min-w-0 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#9BAAB5]"
      >
        <span className="flex items-center gap-1.5 min-w-0 break-words">
          <Info className="w-3.5 h-3.5 text-[#9BAAB5] shrink-0" />
          <span className="break-words">{label}</span>
        </span>
        <span className="text-[9.5px] uppercase tracking-wider text-white/45 shrink-0">
          DERMA_OOD_GATE={domainValidation.gate_enabled ? 'SHADOW' : 'OFF'}
        </span>
      </div>
    );
  }

  // Unavailable / failed gate while enabled (never claims protection is active)
  if (status === 'unavailable') {
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status="unavailable"
        className="w-full max-w-full min-w-0 p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-1 text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{domainValidation.banner_title || 'OOD Safety Gate Unavailable'}</span>
          </span>
          <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/30">
            UNVERIFIED DOMAIN
          </span>
        </div>
        {!compact && (
          <p className="text-[11px] text-amber-100/80 leading-relaxed break-words">
            {domainValidation.user_message}
          </p>
        )}
      </div>
    );
  }

  // Zone 3: Accepted Dermoscopic
  if (status === 'accepted_dermoscopic') {
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status="accepted_dermoscopic"
        className="w-full max-w-full min-w-0 p-3 rounded-xl bg-[#70B9C4]/10 border border-[#70B9C4]/30 space-y-1 text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono font-semibold text-[#70B9C4] flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#70B9C4] shrink-0" />
            <span className="break-words">{domainValidation.banner_title || 'Dermoscopic Image Accepted (Research Prototype Only)'}</span>
          </span>
          <span className="text-[9.5px] font-mono text-white/65 shrink-0">
            Zone 3 Domain Check • Not a Medical Diagnosis
          </span>
        </div>
        {!compact && domainValidation.user_message && (
          <p className="text-[10.5px] text-white/75 leading-relaxed break-words">
            {domainValidation.user_message}
          </p>
        )}
      </div>
    );
  }

  // Zone 2 Strict Blocked OR Legacy Advisory Warning
  if (status === 'clinical_borderline_rejected' || status === 'clinical_borderline') {
    const isZone2Rejected = status === 'clinical_borderline_rejected';
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status={status}
        className={`w-full max-w-full min-w-0 p-3.5 rounded-xl space-y-1.5 text-left ${
          isZone2Rejected
            ? 'bg-amber-500/15 border border-amber-500/50'
            : 'bg-[#C5A878]/15 border border-[#C5A878]/45'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11px] sm:text-[11.5px] font-mono font-bold text-[#FDE68A] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span className="break-words">
              {domainValidation.banner_title ||
                (isZone2Rejected
                  ? 'Input Suitability Unverified: Dermoscopic Scan Required (Zone 2)'
                  : 'Clinical / Borderline Image Advisory')}
            </span>
          </span>
          <span
            className={`text-[9.5px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${
              isZone2Rejected
                ? 'bg-amber-500/25 text-amber-100 border-amber-400/45'
                : 'bg-[#C5A878]/20 text-[#E8D5B5] border-[#C5A878]/35'
            }`}
          >
            {isZone2Rejected ? 'ZONE 2 BLOCKED (HTTP 422)' : 'ZONE 2 ADVISORY'}
          </span>
        </div>
        {!compact && (
          <p className="text-[11px] text-[#E8EEF2]/90 leading-relaxed break-words">
            {domainValidation.user_message}{' '}
            <span className="text-white/65 italic">(Domain suitability check only — not a medical diagnosis.)</span>
          </p>
        )}
      </div>
    );
  }

  // Zone 1 (Strict Blocked OR Advisory Warning): Non-Dermoscopic Input Detected
  const isRejected = status === 'non_dermoscopic_rejected';
  return (
    <div
      data-testid="ood-gate-banner"
      data-ood-status={status}
      className="w-full max-w-full min-w-0 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/45 space-y-1.5 text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] sm:text-[11.5px] font-mono font-bold text-rose-200 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="break-words">
            {domainValidation.banner_title ||
              (isRejected
                ? 'Input Rejected: Non-Dermoscopic Image Detected'
                : 'Potential Non-Dermoscopic Image Detected')}
          </span>
        </span>
        <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-500/40 shrink-0">
          {isRejected ? 'ZONE 1 BLOCKED (HTTP 422)' : 'NON-DERMOSCOPIC WARNING'}
        </span>
      </div>
      {!compact && (
        <p className="text-[11px] text-rose-100/85 leading-relaxed break-words">
          {domainValidation.user_message}{' '}
          <span className="text-rose-200/70 italic">(Input domain screening only — not a medical diagnosis.)</span>
        </p>
      )}
    </div>
  );
}
