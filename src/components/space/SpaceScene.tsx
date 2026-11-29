// Shared "space" visuals used by the auth pages and the landing page.
// Everything is deterministic so server and client render the same markup.

// Pseudo-random in [0, 1) from two integers. Integer-only maths (no Math.sin), so it gives
// bit-identical results on the server and in every browser; otherwise hydration can mismatch.
export const hash = (a: number, b: number) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

/** Sparse starfield filling its nearest positioned parent. Every fifth star twinkles slowly. */
export function StarField({
  count = 70,
  maxTop = 85,
  seed = 0,
  className = "",
}: {
  count?: number;
  maxTop?: number;
  seed?: number;
  className?: string; // e.g. "hidden dark:block" to show stars only at night
}) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const k = i + seed * 1000;
        const twinkle = i % 5 === 0;
        const size = hash(k, 3) < 0.85 ? 1 : 2;
        return (
          <span
            key={i}
            className={`absolute rounded-full bg-white ${twinkle ? "animate-pulse" : ""}`}
            style={{
              left: `${(hash(k, 1) * 100).toFixed(2)}%`,
              top: `${(hash(k, 2) * maxTop).toFixed(2)}%`,
              width: size,
              height: size,
              opacity: Number((0.25 + hash(k, 4) * 0.55).toFixed(2)),
              animationDuration: twinkle ? "4s" : undefined,
              animationDelay: twinkle ? `${(hash(k, 5) * 4).toFixed(2)}s` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * Planet horizon: light rising from behind a dark planet whose rim is brightest at the top
 * of the arc. Renders absolutely inside its parent; the parent sets the size and position.
 */
export function PlanetHorizon() {
  return (
    <>
      {/* Light rising from behind the planet */}
      <div className="absolute left-1/2 top-0 h-32 w-[70%] -translate-x-1/2 rounded-[50%] bg-emerald-500/25 blur-[60px]" />
      {/* Surface: covers the lower half of that light */}
      <div className="absolute left-1/2 top-12 w-[220%] aspect-square -translate-x-1/2 rounded-full bg-[#07080c]" />
      {/* Rim: brightest at the top of the arc, fading out toward the sides */}
      <div className="absolute left-1/2 top-12 w-[220%] aspect-square -translate-x-1/2 rounded-full shadow-[inset_0_1px_0_0_rgba(167,243,208,0.7),inset_0_18px_40px_-22px_rgba(52,211,153,0.35)] [mask-image:linear-gradient(to_right,transparent_20%,black_42%,black_58%,transparent_80%)]" />
    </>
  );
}

const HEAT_COLORS = ["bg-white/[0.06]", "bg-emerald-900", "bg-emerald-700", "bg-emerald-500", "bg-emerald-300"];

const heatLevel = (week: number, day: number, weeks: number) => {
  const v = hash(week, day) * 0.6 + (week / weeks) * 0.55; // later weeks are busier
  if (v < 0.35) return 0;
  if (v < 0.55) return 1;
  if (v < 0.75) return 2;
  if (v < 0.9) return 3;
  return 4;
};

/**
 * Illustrative activity heatmap whose week columns stretch to fill the width.
 * `todayLevel` (0-4) overrides the last cell, so the map can react to live state.
 */
export function HeatmapPreview({ weeks = 30, todayLevel }: { weeks?: number; todayLevel?: number }) {
  return (
    <div className="grid grid-rows-7 grid-flow-col gap-[3px]" style={{ gridAutoColumns: "minmax(0, 1fr)" }}>
      {Array.from({ length: weeks }, (_, w) =>
        Array.from({ length: 7 }, (_, d) => {
          const isToday = w === weeks - 1 && d === 6;
          const level = isToday && todayLevel !== undefined ? todayLevel : heatLevel(w, d, weeks);
          return (
            <div
              key={`${w}-${d}`}
              className={`aspect-square rounded-[2px] transition-colors duration-500 ${HEAT_COLORS[level]} ${
                isToday && todayLevel !== undefined ? "ring-1 ring-white/30" : ""
              }`}
            />
          );
        }),
      )}
    </div>
  );
}
