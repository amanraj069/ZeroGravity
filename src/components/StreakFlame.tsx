"use client";

import { useId } from "react";
import { Flame } from "lucide-react";

export type StreakFlameState = "active" | "partial" | "inactive";

const STATE_CLASS: Record<StreakFlameState, string> = {
  active: "streak-fire-active", // all of today's tasks done: filled, glowing
  partial: "streak-fire-partial", // some done: warm outline
  inactive: "streak-fire-inactive", // none done: grey outline
};

/** The streak flame used in the navbar, and anywhere else a streak is shown. */
export default function StreakFlame({
  state = "active",
  className = "w-5 h-5",
}: {
  state?: StreakFlameState;
  className?: string;
}) {
  // Unique per instance so two flames on one page don't share (or lose) a gradient
  const gradientId = `fire-${useId().replace(/:/g, "")}`;
  const active = state === "active";

  return (
    <>
      <Flame
        className={`transition-all duration-300 ${STATE_CLASS[state]} ${className}`}
        fill={active ? `url(#${gradientId})` : "none"}
        strokeWidth={active ? 1.5 : 2}
      />
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
        </defs>
      </svg>
    </>
  );
}
