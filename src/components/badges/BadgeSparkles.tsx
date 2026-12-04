"use client";

import { useRef } from "react";
import BadgeArt, { badgeTier, type Tier } from "./BadgeArt";
import { useBadgeLite, useBadgeLive } from "@/lib/badgeMotion";
import { BADGE_VISUALS } from "@/services/badgeService";

/** A badge's own colour as rgba(), taken from its glow */
export const badgeTint = (badgeId: string, alpha: number) => {
  const rgb =
    BADGE_VISUALS[badgeId]?.glow.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)?.slice(1, 4).join(",") ?? "148,163,184";
  return `rgba(${rgb},${alpha})`;
};

/** Emblem with sparkles and a glow in its colour, for showing earned badges off (profile slots) */
export function ShowcaseBadge({ badgeId, className }: { badgeId: string; className: string }) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <BadgeSparkles badgeId={badgeId} color={badgeTint(badgeId, 1)} sizeScale={0.6} />
      <BadgeArt
        badgeId={badgeId}
        className="relative h-full w-full"
        style={{ filter: `drop-shadow(0 3px 10px ${badgeTint(badgeId, 0.55)})` }}
      />
    </div>
  );
}

// Fixed sparkle layout (percent of the emblem box), so cards don't jump between renders
const SPARKLES = [
  { x: 8, y: 30, s: 5, d: 0, t: 3.6 },
  { x: 90, y: 22, s: 4, d: 1.1, t: 4.2 },
  { x: 16, y: 74, s: 3, d: 2.3, t: 3.9 },
  { x: 86, y: 66, s: 5, d: 0.6, t: 4.6 },
  { x: 50, y: 0, s: 3, d: 1.8, t: 3.3 },
  { x: 2, y: 52, s: 3, d: 3.0, t: 4.4 },
  { x: 97, y: 46, s: 3, d: 2.6, t: 3.7 },
  { x: 28, y: 8, s: 4, d: 0.9, t: 4.1 },
  { x: 72, y: 6, s: 3, d: 2.0, t: 3.5 },
  { x: 32, y: 88, s: 4, d: 1.4, t: 4.8 },
  { x: 68, y: 86, s: 3, d: 3.3, t: 4.0 },
  { x: 94, y: 84, s: 4, d: 0.3, t: 3.8 },
];

// Rarer badges get more, bigger, livelier sparkles
const SPARKLE_TIER: Record<Tier, { count: number; scale: number; speed: number; stars: number }> = {
  bronze: { count: 2, scale: 0.7, speed: 1.4, stars: 0 },
  silver: { count: 3, scale: 0.8, speed: 1.25, stars: 0 },
  gold: { count: 6, scale: 1, speed: 1, stars: 0.5 },
  diamond: { count: 9, scale: 1.1, speed: 0.85, stars: 0.6 },
  cosmic: { count: 12, scale: 1.25, speed: 0.75, stars: 0.75 },
};

/**
 * Sparkles drifting around a badge emblem. Place inside a `relative` box the size of the emblem.
 * `dim` is for locked badges (fainter, brighter on group hover).
 */
export default function BadgeSparkles({
  badgeId,
  color,
  dim = false,
  sizeScale = 1,
}: {
  badgeId: string;
  color: string;
  dim?: boolean;
  /** Shrink sparkles for small emblems (e.g. profile slots) */
  sizeScale?: number;
}) {
  const tier = badgeTier(badgeId);
  const cfg = SPARKLE_TIER[tier];
  const ref = useRef<HTMLDivElement>(null);
  // Frozen off screen and behind dialogs; left out in lite mode (weaker devices)
  const live = useBadgeLive(ref);
  const lite = useBadgeLite();
  if (lite) return null;
  return (
    <div
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute inset-0 ${dim ? "opacity-40 group-hover:opacity-80" : ""} ${live ? "" : "badge-still"}`}
    >
      {SPARKLES.slice(0, cfg.count).map((p, i) => {
        const size = Math.max(3, Math.round(p.s * 2 * cfg.scale * sizeScale));
        // Cosmic badges mix white starlight in with their own colour
        const c = tier === "cosmic" && i % 3 === 0 ? "#ffffff" : color;
        const isStar = i / cfg.count < cfg.stars;
        return (
          <svg
            key={i}
            viewBox="0 0 10 10"
            className="badge-sparkle absolute"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: size,
              height: size,
              color: c,
              animationDelay: `${p.d * cfg.speed}s`,
              animationDuration: `${p.t * cfg.speed}s`,
            }}
          >
            {isStar ? (
              <path d="M5 0 6 4 10 5 6 6 5 10 4 6 0 5 4 4Z" fill="currentColor" />
            ) : (
              <circle cx="5" cy="5" r="1.8" fill="currentColor" />
            )}
          </svg>
        );
      })}
    </div>
  );
}
