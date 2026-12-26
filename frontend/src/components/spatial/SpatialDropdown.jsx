import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * SpatialDropdown — Pinterest Master Reference Translucent Glass Dropdown
 *
 * Compact floating selector pill with smoked-glass popover menu,
 * subtle check indicators, and smooth keyboard/click dismissal.
 */
export default function SpatialDropdown({
  options = [],
  value,
  onChange,
  placeholder = 'Select option...',
  icon: Icon = null,
  size = 'md',
  className = '',
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);

  const sizeClasses = {
    sm: 'h-8 px-3 text-[11px]',
    md: 'h-9 sm:h-10 px-3.5 text-[12px]',
    lg: 'h-11 px-4 text-[13px]',
  };

  return (
    <div ref={dropdownRef} className={`relative inline-block ${className}`}>
      {/* Dropdown Trigger Pill */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`inline-flex items-center justify-between gap-2.5 rounded-full bg-white/75 hover:bg-white/90 text-[#0B2240] border border-white/85 shadow-sm transition-all duration-200 cursor-pointer select-none active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${
          sizeClasses[size] || sizeClasses.md
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {Icon && <Icon className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#2D4A6D] transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Floating Glass Menu Popover */}
      {isOpen && (
        <div className="absolute z-50 mt-2 min-w-[200px] w-full max-h-60 overflow-y-auto p-1.5 rounded-2xl spatial-panel animate-in fade-in zoom-in-95 duration-150">
          {options.map((opt) => {
            const isSelected = value === opt.value;
            const OptIcon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] font-sans text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#2589F5] text-white font-semibold shadow-sm'
                    : 'text-[#0B2240] hover:bg-white/60'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {OptIcon && <OptIcon className="w-3.5 h-3.5 opacity-80" />}
                  <span className="truncate">{opt.label}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

