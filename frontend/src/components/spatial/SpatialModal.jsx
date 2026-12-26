import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import SpatialIconButton from './SpatialIconButton';

/**
 * SpatialModal — Pinterest Master Reference Floating Glass Modal Dialog
 *
 * Translucent smoked glass modal window suspended in the spatial environment.
 * Features a frosted backdrop blur, specular top highlight, and smooth dismiss.
 */
export default function SpatialModal({
  isOpen,
  onClose,
  title = '',
  subtitle = '',
  icon: Icon = null,
  children,
  maxWidth = 'max-w-2xl',
  className = '',
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 overflow-y-auto select-none">
      {/* Blurred Ambient Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#0B2240]/45 backdrop-blur-xl transition-opacity animate-in fade-in duration-200"
      />

      {/* Floating Ice-Blue Glass Modal Window */}
      <div
        className={`relative w-full ${maxWidth} rounded-[28px] spatial-window overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200 ${className}`}
      >
        {/* Top Header */}
        <div className="lab-header-bar px-6 sm:px-8 py-4.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {Icon && (
              <div className="w-9 h-9 rounded-full bg-white/20 border border-white/45 flex items-center justify-center text-white shadow-inner shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            )}
            <div>
              <h3 className="font-sans font-bold text-base sm:text-lg text-white tracking-tight">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-[#E0F2FE]/85 font-normal leading-relaxed mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <SpatialIconButton
            icon={X}
            onClick={onClose}
            ariaLabel="Close Modal"
            variant="glass"
            size="sm"
          />
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

