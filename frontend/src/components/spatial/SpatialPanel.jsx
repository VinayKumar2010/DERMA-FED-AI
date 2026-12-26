import React from 'react';

/**
 * SpatialPanel — Pinterest Master Reference Translucent Smoky Taupe Glass Panel
 *
 * Implements warm smoky taupe/brown glass with visible background room bleed,
 * carefully calibrated backdrop blur, subtle edge highlights, and layered depth.
 */
export default function SpatialPanel({
  variant = 'default', // 'default' | 'window' | 'card' | 'elevated' | 'glass'
  header = null,
  title = '',
  subtitle = '',
  icon: Icon = null,
  badge = null,
  actions = null,
  children,
  className = '',
  padding = 'p-6 sm:p-7',
  ...props
}) {
  const variantClasses = {
    window: 'spatial-window',
    default: 'spatial-panel',
    elevated: 'spatial-panel border-white/90',
    card: 'spatial-card',
    glass: 'spatial-card',
  };

  return (
    <div
      className={`relative overflow-hidden transition-all duration-300 w-full max-w-full min-w-0 box-border ${variantClasses[variant] || variantClasses.default} ${className}`}
      {...props}
    >
      {/* Optional Integrated Panel Header */}
      {(header || title) && (
        <div className="lab-header-bar px-6 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
          {header || (
            <div className="flex items-center gap-3">
              {Icon && (
                <div className="w-8 h-8 rounded-full bg-white/20 border border-white/45 flex items-center justify-center text-white shadow-inner shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-sans font-semibold text-[14px] sm:text-[15px] text-white tracking-tight">
                    {title}
                  </h3>
                  {badge && (
                    <span className="text-[10px] font-mono font-medium px-2.5 py-0.5 rounded-full bg-white/20 text-[#E0F2FE] border border-white/40">
                      {badge}
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="text-[12px] text-[#E0F2FE]/85 font-normal leading-relaxed mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          )}

          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}

      {/* Internal Content Area */}
      <div className={padding}>{children}</div>
    </div>
  );
}
