import React from "react";

interface CreditIconProps {
  className?: string;
  /** On a filled dark/light button (bg-gray-900 / dark:bg-white): swaps the shades to match */
  inverted?: boolean;
  /** Rendered size in px */
  size?: number;
  /** Its name, also shown on hover. Pass "" where the text beside it already says it */
  title?: string;
}

/**
 * AI credits: a minted silver token with a four-point spark, the usual sign for "AI".
 * Monochrome on purpose so it sits with the rest of the UI, and clearly not the green coin gem.
 * Flat fills (no gradients) keep it crisp at 12px and need no SVG ids, so a page can show many.
 */
export function CreditIcon({ className = "", size = 16, title = "AI credits", inverted = false }: CreditIconProps) {
  const c = inverted
    ? { rim: "fill-gray-500 dark:fill-gray-400", face: "fill-gray-700 dark:fill-gray-200", ring: "stroke-gray-500 dark:stroke-gray-400", spark: "fill-white dark:fill-gray-900", glint: "fill-gray-300 dark:fill-gray-600" }
    : { rim: "fill-gray-300 dark:fill-gray-500", face: "fill-gray-100 dark:fill-gray-800", ring: "stroke-gray-300 dark:stroke-gray-600", spark: "fill-gray-900 dark:fill-white", glint: "fill-gray-500 dark:fill-gray-300" };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      className={`inline-block shrink-0 ${className}`}
    >
      {title && <title>{title}</title>}
      {/* Token: a rim, then the face */}
      <circle cx="12" cy="12" r="11" className={c.rim} />
      <circle cx="12" cy="12" r="9.25" className={c.face} />
      {/* Minted inner ring */}
      <circle cx="12" cy="12" r="7.6" fill="none" strokeWidth="0.75" className={c.ring} />
      {/* The spark */}
      <path
        d="M12 5.4 C12.5 9.4 13.6 10.9 17.6 12 C13.6 13.1 12.5 14.6 12 18.6 C11.5 14.6 10.4 13.1 6.4 12 C10.4 10.9 11.5 9.4 12 5.4 Z"
        className={c.spark}
      />
      {/* A small second spark, like a glint */}
      <path
        d="M16.6 5.6 C16.75 6.7 17.05 7 18.1 7.15 C17.05 7.3 16.75 7.6 16.6 8.7 C16.45 7.6 16.15 7.3 15.1 7.15 C16.15 7 16.45 6.7 16.6 5.6 Z"
        className={c.glint}
      />
    </svg>
  );
}

/** "12" + the icon, for prices and balances */
export function CreditAmount({
  amount,
  size = 14,
  className = "",
}: {
  amount: number | string;
  size?: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`}>
      <CreditIcon size={size} />
      {amount}
    </span>
  );
}
