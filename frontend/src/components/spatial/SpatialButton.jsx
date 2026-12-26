import React from 'react';

/**
 * SpatialButton — Pinterest Master Reference Pill Button
 *
 * Implements muted warm-grey and taupe translucent materials,
 * soft rounded-full geometry, minimal borders, natural shadows,
 * and subtle hover highlights.
 */
export default function SpatialButton({
  variant = 'secondary',
  size = 'md',
  icon: Icon = null,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  onClick,
  children,
  className = '',
  type = 'button',
  ...props
}) {
  const sizeClasses = {
    sm: 'h-8 px-3.5 text-[11px] gap-1.5',
    md: 'h-9 sm:h-10 px-4 sm:px-5 text-[12px] sm:text-[12.5px] gap-2',
    lg: 'h-11 sm:h-12 px-6 sm:px-7 text-[13px] sm:text-[13.5px] gap-2.5',
  };

  const variantClasses = {
    primary: 'btn-lab-azure',
    teal: 'btn-lab-cobalt',
    secondary: 'btn-spatial-glass',
    glass: 'btn-spatial-glass',
    ghost:
      'bg-transparent hover:bg-white/15 text-white border border-transparent active:scale-[0.98]',
    danger:
      'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold border border-rose-400/40 shadow-sm backdrop-blur-md active:scale-[0.98]',
  };

  const baseClasses =
    'inline-flex items-center justify-center rounded-full font-sans tracking-wide transition-all duration-200 cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseClasses} ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.secondary} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0" />
      ) : (
        Icon && iconPosition === 'left' && <Icon className="w-3.5 h-3.5 shrink-0 opacity-90" />
      )}
      {children && <span className="truncate">{children}</span>}
      {!loading && Icon && iconPosition === 'right' && (
        <Icon className="w-3.5 h-3.5 shrink-0 opacity-90" />
      )}
    </button>
  );
}
