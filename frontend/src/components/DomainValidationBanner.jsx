import React from 'react';
import { ShieldCheck, AlertTriangle, ShieldAlert, Info } from 'lucide-react';
import { formatDomainRejectionCopy } from '../utils/userMessages';

/**
 * Displays the skin lesion suitability check status across Analyze, Studio, and Dossier.
 * Explicitly non-diagnostic: never presents image checks as a medical diagnosis.
 */
export default function DomainValidationBanner({ domainValidation, compact = false }) {
  if (!domainValidation) return null;

  const status = domainValidation.status || (domainValidation.gate_enabled === false ? 'disabled' : 'unavailable');

  // Subtle neutral status when check is off or passive
  if (status === 'disabled' || status === 'shadow_logged') {
    const label =
      status === 'shadow_logged'
        ? 'Image Suitability Check: Passive Monitoring'
        : 'Image Suitability Check: Off';
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status={status}
        className="w-full max-w-full min-w-0 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CBE7FF]"
      >
        <span className="flex items-center gap-1.5 min-w-0 break-words">
          <Info className="w-3.5 h-3.5 text-[#9BAAB5] shrink-0" />
          <span className="break-words">{label}</span>
        </span>
        <span className="text-[10px] text-white/60 shrink-0">
          Not a medical diagnosis
        </span>
      </div>
    );
  }

  // Unavailable check
  if (status === 'unavailable') {
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status="unavailable"
        className="w-full max-w-full min-w-0 p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-1 text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Image Suitability Check Unavailable</span>
          </span>
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-100 border border-amber-500/30">
            Unverified Image
          </span>
        </div>
        {!compact && (
          <p className="text-xs text-amber-100/85 leading-relaxed break-words">
            We couldn&apos;t automatically verify whether this is a close-up skin photo right now. Please make sure your uploaded image clearly shows the skin lesion.
          </p>
        )}
      </div>
    );
  }

  // Zone 3: Accepted Skin / Dermoscopic Image
  if (status === 'accepted_dermoscopic') {
    return (
      <div
        data-testid="ood-gate-banner"
        data-ood-status="accepted_dermoscopic"
        className="w-full max-w-full min-w-0 p-3 rounded-xl bg-[#70B9C4]/10 border border-[#70B9C4]/30 space-y-1 text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#70B9C4] flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#70B9C4] shrink-0" />
            <span className="break-words">Skin Image Accepted (Research Prototype Only)</span>
          </span>
          <span className="text-[10px] text-white/75 shrink-0">
            Image Quality Check • Not a Medical Diagnosis
          </span>
        </div>
        {!compact && (
          <p className="text-[11.5px] text-white/80 leading-relaxed break-words">
            Your image appears suitable for research inspection. Outputs are informational only and do not replace evaluation by a clinician.
          </p>
        )}
      </div>
    );
  }

  // Zone 2 Strict Blocked OR Legacy Advisory Warning
  if (status === 'clinical_borderline_rejected' || status === 'clinical_borderline') {
    const isZone2Rejected = status === 'clinical_borderline_rejected';
    const copy = formatDomainRejectionCopy({ ...domainValidation, zone: 2 });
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
          <span className="text-xs sm:text-[13px] font-semibold text-[#FDE68A] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span className="break-words">
              {isZone2Rejected ? copy.title : 'Image View May Be Unclear'}
            </span>
          </span>
          <span
            className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${
              isZone2Rejected
                ? 'bg-amber-500/25 text-amber-100 border-amber-400/45'
                : 'bg-[#C5A878]/20 text-[#E8D5B5] border-[#C5A878]/35'
            }`}
          >
            {isZone2Rejected ? copy.badge : 'Check Image View'}
          </span>
        </div>
        {!compact && (
          <p className="text-xs text-[#E8EEF2]/95 leading-relaxed break-words">
            {isZone2Rejected
              ? copy.message
              : 'This photo looks borderline or taken from a wider distance. For clearer results, use a closer, well-lit skin or dermoscopic photo.'}{' '}
            <span className="text-white/70">(Image check only — not a medical diagnosis.)</span>
          </p>
        )}
      </div>
    );
  }

  // Zone 1 (Strict Blocked OR Advisory Warning): Unsupported / Non-Dermoscopic Input
  const copy = formatDomainRejectionCopy({ ...domainValidation, zone: 1 }, domainValidation.user_message);
  return (
    <div
      data-testid="ood-gate-banner"
      data-ood-status={status}
      className="w-full max-w-full min-w-0 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/45 space-y-1.5 text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-xs sm:text-[13px] font-semibold text-rose-200 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
          <span className="break-words">{copy.title}</span>
        </span>
        <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-rose-500/25 text-rose-100 border border-rose-500/40 shrink-0">
          {copy.badge}
        </span>
      </div>
      {!compact && (
        <p className="text-xs text-rose-100/90 leading-relaxed break-words">
          {copy.message} <span className="text-rose-200/75">(Image suitability check — not a medical diagnosis.)</span>
        </p>
      )}
    </div>
  );
}
