import React from 'react';

/**
 * SpatialSegmentedControl — Pinterest Master Reference Segmented Tab Control
 *
 * Smoked glass capsule track with a floating active indicator pill.
 * Ideal for view mode switches, filter selections, and layout toggles.
 */
export default function SpatialSegmentedControl({
  options = [],
  value,
  onChange,
  size = 'md',
  variant = 'gold', // 'gold' | 'teal' | 'glass'
  className = '',
}) {
  const sizeClasses = {
    sm: 'p-0.5 text-[10.5px]',
    md: 'p-1 text-[11.5px]',
    lg: 'p-1.5 text-[12.5px]',
  };

  const itemSizeClasses = {
    sm: 'py-1 px-2.5 sm:px-3 gap-1.5',
    md: 'py-1.5 px-3 sm:px-3.5 gap-2',
    lg: 'py-2 px-4 sm:px-4.5 gap-2.5',
  };

  const activeVariantClasses = {
    gold: 'segmented-spatial-item-active font-semibold',
    teal: 'segmented-spatial-item-teal font-semibold',
    glass: 'bg-white/85 text-[#0B2240] font-semibold shadow-sm border border-white',
  };

  return (
    <div
      className={`segmented-spatial flex-wrap max-w-full select-none ${sizeClasses[size] || sizeClasses.md} ${className}`}
    >
      {options.map((opt, idx) => {
        const optValue = opt.value !== undefined ? opt.value : opt.id;
        const optKey = optValue !== undefined ? optValue : idx;
        const isSelected = value === optValue;
        const Icon = opt.icon;
        return (
          <button
            key={optKey}
            type="button"
            onClick={() => onChange(optValue)}
            className={`inline-flex items-center justify-center rounded-full font-sans tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap ${
              itemSizeClasses[size] || itemSizeClasses.md
            } ${
              isSelected
                ? activeVariantClasses[variant] || activeVariantClasses.gold
                : 'text-[#E0F2FE] hover:text-white hover:bg-white/15'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-90" />}
            <span>{opt.label}</span>
            {opt.badge && (
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-white/25 text-white' : 'bg-white/15 text-[#E0F2FE]'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

