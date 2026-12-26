import React from 'react';

/**
 * SpatialIconButton — Pinterest Master Reference Circular Icon Control
 *
 * Compact circular control with translucent smoked-glass surface,
 * subtle specular rim, low-contrast border, and tactile pressed states.
 */
export default function SpatialIconButton({
  icon: Icon,
  variant = 'glass',
  size = 'md',
  active = false,
  disabled = false,
  onClick,
  title = '',
  className = '',
  ariaLabel = '',
  ...props
}) {
  const sizeClasses = {
    xs: 'w-7 h-7 text-[12px]',
    sm: 'w-8 h-8 text-[13px]',
    md: 'w-9 h-9 sm:w-9.5 sm:h-9.5 text-[14px]',
    lg: 'w-11 h-11 text-[16px]',
  };

  const iconSizes = {
    xs: 'w-3 h-3',
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  const variantClasses = {
    glass: active
      ? 'bg-gradient-to-br from-[#2589F5] to-[#38BDF8] text-white border-white/75 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
      : 'bg-white/65 hover:bg-white/90 text-[#0B2240] border border-white/80 shadow-sm',
    teal: active
      ? 'bg-gradient-to-br from-[#2589F5] to-[#38BDF8] text-white border-white/75 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
      : 'bg-[#0EA5E9]/15 hover:bg-[#0EA5E9]/25 text-[#0369A1] border border-[#38BDF8]/45',
    ghost: active
      ? 'bg-white/40 text-[#0B2240]'
      : 'bg-transparent hover:bg-white/30 text-[#2D4A6D] hover:text-[#0B2240]',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel || title}
      className={`inline-flex items-center justify-center rounded-full transition-all duration-200 cursor-pointer select-none active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.glass} ${className}`}
      {...props}
    >
      {Icon && <Icon className={`${iconSizes[size] || iconSizes.md} shrink-0`} />}
    </button>
  );
}

