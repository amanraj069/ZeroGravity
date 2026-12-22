"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * The streak's flame as a medal, in the badges' own material: a metal rim with a beaded edge
 * around dark enamel. Cold steel with an unlit flame until the day is finished, then copper with
 * the flame alight. It catches once and then stays still.
 */

// The app's flame (StreakFlame), so the medal and the top bar show the same shape
const FLAME =
  "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z";
const FLAME_MID =
  "M12 20.6c-2.8 0-4.8-1.9-4.8-4.3 0-.5.1-.9.2-1.3.6.5 1.3.7 2 .6 1.9-.3 3-1.9 2.9-3.9 0-.8-.2-1.5-.3-2.2 2.6 1.7 4.9 3.9 4.9 6.7 0 2.5-2.1 4.4-4.9 4.4z";
const FLAME_CORE =
  "M12.1 20.6c-1.6 0-2.7-1.1-2.7-2.5 0-1.3 1-1.9 1.9-2.8.6-.6 1-1.2 1.2-1.9 1.3 1 2.3 2.6 2.3 4.4 0 1.6-1.1 2.8-2.7 2.8z";

const BEADS = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2;
  // Rounded, so the server and the browser write the same numbers
  return [48 + Math.cos(a) * 37.6, 48 + Math.sin(a) * 37.6].map((n) => Math.round(n * 100) / 100);
});

const METAL = {
  cold: { rim: ["#e2e8f0", "#64748b", "#cbd5e1"], enamel: ["#262c36", "#0c0f14"], bead: "#e2e8f0" },
  lit: { rim: ["#ffe3c2", "#b45a24", "#fbbf77"], enamel: ["#4a1d0c", "#150603"], bead: "#ffe3c2" },
};

function Disc({ id, metal }: { id: string; metal: (typeof METAL)["cold"] }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.rim[0]} />
          <stop offset="0.5" stopColor={metal.rim[1]} />
          <stop offset="1" stopColor={metal.rim[2]} />
        </linearGradient>
        <radialGradient id={`${id}-enamel`} cx="0.5" cy="0.62" r="0.62">
          <stop offset="0" stopColor={metal.enamel[0]} />
          <stop offset="1" stopColor={metal.enamel[1]} />
        </radialGradient>
      </defs>
      <circle cx="48" cy="48" r="45" fill={`url(#${id}-rim)`} />
      <circle cx="48" cy="48" r="41.5" fill={metal.enamel[1]} />
      <circle cx="48" cy="48" r="34" fill={`url(#${id}-enamel)`} stroke={`url(#${id}-rim)`} strokeWidth="1.4" />
      <g fill={metal.bead} opacity="0.55">
        {BEADS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1" />
        ))}
      </g>
    </>
  );
}

export default function StreakMedal({ lit, className = "" }: { lit: boolean; className?: string }) {
  const id = `medal-${useId().replace(/:/g, "")}`;
  const reduce = useReducedMotion();
  const fade = { duration: reduce ? 0 : 0.45 };
  return (
    <svg viewBox="0 0 96 96" className={`overflow-visible ${className}`} aria-hidden>
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0.55" stopColor="#f97316" stopOpacity="0.38" />
          <stop offset="1" stopColor="#f97316" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-outer`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#dc2626" />
          <stop offset="0.55" stopColor="#f4511e" />
          <stop offset="1" stopColor="#fb923c" />
        </linearGradient>
        <linearGradient id={`${id}-mid`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f97316" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id={`${id}-core`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#fffbeb" />
        </linearGradient>
      </defs>

      {/* Cold: steel, the flame only engraved */}
      <Disc id={`${id}-cold`} metal={METAL.cold} />
      <g transform="translate(18.5 15.5) scale(2.45)">
        <path d={FLAME} fill="#0b0e13" stroke="#94a3b8" strokeWidth="1" strokeLinejoin="round" />
      </g>

      {/* Lit: copper, laid over the cold one */}
      <motion.g initial={false} animate={{ opacity: lit ? 1 : 0 }} transition={fade}>
        <circle cx="48" cy="48" r="62" fill={`url(#${id}-halo)`} />
        <Disc id={`${id}-lit`} metal={METAL.lit} />
        <g transform="translate(18.5 15.5) scale(2.45)">
          <motion.g
            style={{ originX: 0.5, originY: 1 }}
            initial={false}
            animate={lit ? { scaleY: 1, scaleX: 1 } : { scaleY: 0.45, scaleX: 0.8 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 13 }}
          >
            <path d={FLAME} fill={`url(#${id}-outer)`} stroke="#7c1d0a" strokeWidth="0.5" strokeLinejoin="round" />
            <path d={FLAME_MID} fill={`url(#${id}-mid)`} />
            <path d={FLAME_CORE} fill={`url(#${id}-core)`} />
          </motion.g>
        </g>
      </motion.g>
    </svg>
  );
}
