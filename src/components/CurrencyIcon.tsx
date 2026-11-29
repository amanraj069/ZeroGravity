import React from 'react';

interface CurrencyIconProps {
  className?: string;
  size?: number;
}

/**
 * Osmic Coins: a cut emerald gem in the platform's greens.
 * Flat facet colours (no gradients) keep it crisp at small sizes and need no SVG ids,
 * so any number of icons can share a page.
 */
export const CurrencyIcon: React.FC<CurrencyIconProps> = ({ className = "", size = 12 }) => {
  // Drawn a bit larger than `size` so it reads clearly next to numbers, even at small sizes
  const px = Math.round(size * 1.75);
  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 ml-2 ${className}`}
      title="Osmic Coins"
    >
      {/* Soft emerald halo behind the gem */}
      <span
        aria-hidden
        className="absolute rounded-full bg-emerald-300/30 blur-[5px] dark:bg-emerald-400/35 dark:blur-[6px]"
        style={{ width: px * 0.9, height: px * 0.9 }}
      />
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        aria-hidden
        // Light backgrounds: a crisp small shadow so it doesn't wash out.
        // Dark backgrounds: a bright tight glow on the edges, then a wider soft one.
        className="relative [filter:drop-shadow(0_1px_1px_rgba(4,120,87,0.35))_drop-shadow(0_0_3px_rgba(16,185,129,0.35))] dark:[filter:drop-shadow(0_0_1.5px_rgba(167,243,208,0.9))_drop-shadow(0_0_6px_rgba(16,185,129,0.65))]"
      >
        {/* Four outer facets: lit from the top left */}
        <polygon points="12,1.5 1.5,12 12,12" fill="#6ee7b7" />
        <polygon points="12,1.5 22.5,12 12,12" fill="#34d399" />
        <polygon points="1.5,12 12,22.5 12,12" fill="#10b981" />
        <polygon points="22.5,12 12,22.5 12,12" fill="#047857" />
        {/* Table (the flat top of the cut) */}
        <polygon points="12,6.5 17.5,12 12,17.5 6.5,12" fill="#a7f3d0" opacity="0.55" />
        {/* Crisp edge */}
        <polygon
          points="12,1.5 22.5,12 12,22.5 1.5,12"
          fill="none"
          // darker edge on light backgrounds, pale edge on dark ones
          className="stroke-emerald-700/40 dark:stroke-emerald-100/60"
          strokeWidth="0.75"
          strokeLinejoin="round"
        />
        {/* Glint */}
        <circle cx="9" cy="8.5" r="1.4" fill="#ffffff" opacity="0.9" />
      </svg>
    </span>
  );
};
