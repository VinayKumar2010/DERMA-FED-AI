import React from 'react';

/**
 * SpatialInput — Pinterest Master Reference Translucent Glass Input
 *
 * Smoked glass input field with integrated icon support, subtle focus glow,
 * low-contrast border, and refined rounded pill geometry.
 */
export default function SpatialInput({
  icon: Icon = null,
  rightElement = null,
  value,
  onChange,
  placeholder = '',
  type = 'text',
  disabled = false,
  className = '',
  size = 'md',
  ...props
}) {
  const sizeClasses = {
    sm: 'h-8 text-[11.5px] px-3.5',
    md: 'h-9.5 sm:h-10 text-[12.5px] px-4',
    lg: 'h-11 sm:h-12 text-[13.5px] px-5',
  };

  return (
    <div className={`relative flex items-center w-full ${className}`}>
      {Icon && (
        <div className="absolute left-3.5 pointer-events-none text-[#2D4A6D] flex items-center justify-center">
          <Icon className="w-4 h-4 opacity-80" />
        </div>
      )}

      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        className={`w-full rounded-full bg-white/75 border border-white/85 text-[#0B2240] placeholder-[#4A6A8E] shadow-inner transition-all duration-200 outline-none focus:border-[#38BDF8] focus:shadow-[0_0_12px_rgba(56,189,248,0.30)] disabled:opacity-40 disabled:cursor-not-allowed ${
          Icon ? 'pl-10' : ''
        } ${rightElement ? 'pr-10' : ''} ${sizeClasses[size] || sizeClasses.md}`}
        {...props}
      />

      {rightElement && (
        <div className="absolute right-3 text-[#2D4A6D] flex items-center">
          {rightElement}
        </div>
      )}
    </div>
  );
}

