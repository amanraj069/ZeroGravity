"use client";

import BadgeArt, { badgeCrestCy, tierAccent } from "./BadgeArt";

/**
 * A badge the user hasn't uncovered yet. Its real silhouette shows (so the shape gives away the
 * rarity) with a faint glow in the tier's colour, but its colours and symbol stay hidden behind
 * a pulsing question mark.
 */
export default function MysteryBadge({
  badgeId,
  className = "",
  style,
}: {
  badgeId: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const cy = badgeCrestCy(badgeId);
  return (
    <div className={`relative ${className}`} style={style} aria-hidden>
      {/* Flat silhouette with an outline glow in the tier colour */}
      {/* Still: a light sweep can't show through the silhouette filter, but would redraw it every frame */}
      <BadgeArt
        badgeId={badgeId}
        still
        className="h-full w-full [filter:brightness(0)_invert(0.8)_drop-shadow(0_0_1.5px_var(--mystery-edge))_drop-shadow(0_0_10px_var(--mystery-glow))] dark:[filter:brightness(0)_invert(0.17)_drop-shadow(0_0_1.5px_var(--mystery-edge))_drop-shadow(0_0_10px_var(--mystery-glow))]"
        style={
          {
            "--mystery-edge": `${tierAccent(badgeId)}99`,
            "--mystery-glow": `${tierAccent(badgeId)}33`,
          } as React.CSSProperties
        }
      />
      {/* Question mark where the symbol would be */}
      <svg viewBox="0 0 96 96" className="absolute inset-0 h-full w-full text-slate-500 dark:text-slate-300">
        <text
          x="48"
          y={cy + 10}
          textAnchor="middle"
          className="mystery-q"
          fill="currentColor"
          fontSize="28"
          fontWeight="600"
          fontFamily="inherit"
        >
          ?
        </text>
      </svg>
    </div>
  );
}
