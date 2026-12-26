import React from 'react';

/**
 * SpatialCategoryDock — Floating Category Dock (Pinterest Reference Element #8)
 *
 * Suspended horizontally below the main central glass dashboard.
 * Provides quick category filtering across the 7 HAM10000 lesion classes.
 */
export default function SpatialCategoryDock({
  activeCategory = 'ALL',
  onSelectCategory,
  className = '',
}) {
  const categories = [
    { id: 'ALL', label: 'All Classes', badge: '7' },
    { id: 'MEL', label: 'Melanoma', badge: 'MEL', risk: 'critical' },
    { id: 'BCC', label: 'Basal Cell', badge: 'BCC', risk: 'elevated' },
    { id: 'AKIEC', label: 'Actinic Keratoses', badge: 'AKIEC', risk: 'moderate' },
    { id: 'BKL', label: 'Benign Keratosis', badge: 'BKL', risk: 'benign' },
    { id: 'DF', label: 'Dermatofibroma', badge: 'DF', risk: 'benign' },
    { id: 'NV', label: 'Melanocytic Nevus', badge: 'NV', risk: 'benign' },
    { id: 'VASC', label: 'Vascular Lesion', badge: 'VASC', risk: 'benign' },
  ];

  return (
    <nav
      aria-label="Dermatological Taxonomy Category Dock"
      className={`mx-auto inline-flex items-center gap-1.5 p-1.5 rounded-full bg-[rgba(36,30,25,0.60)] backdrop-blur-2xl border border-white/[0.14] shadow-[0_20px_50px_-10px_rgba(15,10,7,0.55),inset_0_1px_1px_rgba(255,255,255,0.22)] select-none overflow-x-auto max-w-full ${className}`}
    >
      {categories.map((cat) => {
        const isActive = activeCategory === cat.id;

        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory && onSelectCategory(cat.id)}
            className={`px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-[11.5px] font-sans font-medium tracking-wide transition-all duration-200 cursor-pointer flex items-center gap-2 shrink-0 ${
              isActive
                ? 'bg-[rgba(197,168,120,0.28)] text-white border border-[rgba(197,168,120,0.50)] shadow-[0_2px_10px_rgba(197,168,120,0.25)]'
                : 'text-white/65 hover:text-white hover:bg-white/[0.08] border border-transparent'
            }`}
          >
            <span>{cat.label}</span>
            <span
              className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-full font-semibold ${
                isActive
                  ? 'bg-white/20 text-[#FFF8F0]'
                  : 'bg-white/[0.06] text-white/50'
              }`}
            >
              {cat.badge}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

