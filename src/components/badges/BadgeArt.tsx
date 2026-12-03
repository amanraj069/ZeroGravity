"use client";

import { useEffect, useId, useRef } from "react";
import { useBadgeLite, useBadgeLive } from "@/lib/badgeMotion";
import { PRESTIGE_ORDER } from "@/services/badgeService";

/**
 * Badge artwork: a layered insignia whose ornaments grow with the tier.
 *  - bronze:  round medallion on ribbon tails (the "getting started" badges)
 *  - silver:  heater shield, ribbon, star
 *  - gold:    slim laurel, studded hexagon crest, ribbon, star
 *  - diamond: spread wings, faceted gem crest, ribbon, gem
 *  - cosmic:  starburst, orbit ring, wings, star crest, ribbon, crown, sparkles
 * The badge's own symbol sits embossed in the middle. Unknown ids fall back to a plain silver crest,
 * so retired or new backend badges never break rendering.
 */

export type Tier = "bronze" | "silver" | "gold" | "diamond" | "cosmic";

const TIER_OF: Record<string, Tier> = {
  "early-bird": "silver",
  "night-owl": "silver",
  "goal-crusher": "silver",
  "the-keeper": "silver",
  "the-novice": "silver",
  centurion: "gold",
  "full-house": "gold",
  "the-perfectionist": "gold",
  "the-scholar": "gold",
  millennial: "diamond",
  "the-guardian": "diamond",
  "the-mastermind": "diamond",
  "the-immortal": "diamond",
  "the-infinite": "cosmic",
  "the-omniscient": "cosmic",
  "zero-gravity": "cosmic",
  spark: "silver",
  // Earned on joining, but treated as a keepsake: Diamond crest with a prismatic finish
  "welcome-aboard": "diamond",
  liftoff: "bronze",
  "first-step": "bronze",
  "north-star": "bronze",
  "first-draft": "bronze",
  "warm-up": "bronze",
  "first-light": "silver",
  trailblazer: "silver",
  "curious-mind": "silver",
  "clean-sweep": "silver",
  unbreakable: "gold",
  relentless: "gold",
  visionary: "diamond",
  flawless: "diamond",
};

export const TIER_LABEL: Record<Tier, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  diamond: "Diamond",
  cosmic: "Cosmic",
};

/** Rarity tier of a badge (unknown ids count as silver) */
export const badgeTier = (badgeId: string): Tier => {
  // Hidden badges arrive from the API as "hidden-<tier>-<n>": only the tier is known
  if (badgeId.startsWith("hidden-")) {
    const t = badgeId.split("-")[1] as Tier;
    if (t in TIER_LABEL) return t;
  }
  return TIER_OF[badgeId] ?? "silver";
};

/** Rarity shown to people and used for sorting (the same as the art tier) */
export const badgeRarity = (badgeId: string): Tier => badgeTier(badgeId);

/** Vertical centre of the crest (in the 96-unit canvas), where the symbol sits */
export const badgeCrestCy = (badgeId: string) => ({ bronze: 42, silver: 41, gold: 45, diamond: 44, cosmic: 46 })[badgeTier(badgeId)];

/** The tier's accent colour (used to hint rarity on hidden badges) */
export const tierAccent = (badgeId: string) =>
  ({ bronze: "#f0a46c", silver: "#cbd5e1", gold: "#facc15", diamond: "#7dd3fc", cosmic: "#e879f9" })[badgeTier(badgeId)];

const TIER_RANK: Record<Tier, number> = { cosmic: 0, diamond: 1, gold: 2, silver: 3, bronze: 4 };

/** Sort comparator: rarest tier first, then by prestige within a tier */
export const compareRarity = (a: string, b: string) => {
  const t = TIER_RANK[badgeRarity(a)] - TIER_RANK[badgeRarity(b)];
  if (t) return t;
  const rank = (id: string) => {
    const i = PRESTIGE_ORDER.indexOf(id);
    return i === -1 ? PRESTIGE_ORDER.length : i;
  };
  return rank(a) - rank(b);
};

const PALETTE: Record<
  Tier,
  { rim: [string, string, string]; enamel: [string, string]; glyph: [string, string]; accent: string; deep: string }
> = {
  bronze: {
    rim: ["#fde4cf", "#b0643a", "#f3b783"],
    enamel: ["#3b2417", "#120904"],
    glyph: ["#fff7ed", "#fdba74"],
    accent: "#f0a46c",
    deep: "#6e3518",
  },
  silver: {
    rim: ["#f8fafc", "#94a3b8", "#e2e8f0"],
    enamel: ["#2b3546", "#0d121a"],
    glyph: ["#ffffff", "#cbd5e1"],
    accent: "#cbd5e1",
    deep: "#475569",
  },
  gold: {
    rim: ["#fff8db", "#d4a017", "#fde68a"],
    enamel: ["#3d2c07", "#140e02"],
    glyph: ["#fffbeb", "#facc15"],
    accent: "#facc15",
    deep: "#8a6206",
  },
  diamond: {
    rim: ["#e0f2fe", "#6366f1", "#67e8f9"],
    enamel: ["#172a55", "#060b18"],
    glyph: ["#f0f9ff", "#7dd3fc"],
    accent: "#7dd3fc",
    deep: "#3730a3",
  },
  cosmic: {
    rim: ["#fae8ff", "#a855f7", "#f472b6"],
    enamel: ["#45125f", "#12051c"],
    glyph: ["#fdf4ff", "#f0abfc"],
    accent: "#e879f9",
    deep: "#6b21a8",
  },
};

// Welcome Aboard is a special diamond: silver chrome with a prismatic ("bling") rainbow finish
const PRISMATIC = new Set(["welcome-aboard"]);
const PRISM_PALETTE = {
  rim: ["#ffffff", "#9aa6b8", "#f1f5f9"] as [string, string, string],
  enamel: ["#1e2638", "#080b12"] as [string, string],
  glyph: ["#ffffff", "#dbe4f0"] as [string, string],
  accent: "#e2e8f0",
  deep: "#475569",
};
// Middle of the diamond crest's rim (halfway between its outer and inner outline): the prismatic band runs here
const GEM_RIM: [number, number][] = [
  [48, 15],
  [71.25, 28.5],
  [65.75, 61.5],
  [48, 75.75],
  [30.25, 61.5],
  [24.75, 28.5],
];
const GEM_RIM_PATH = "M" + GEM_RIM.map(([x, y]) => `${x} ${y}`).join(" ") + "Z";

/** `n` points spaced evenly along a closed outline */
const alongOutline = (pts: [number, number][], n: number): [number, number][] => {
  const segs = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  });
  const total = segs.reduce((t, sg) => t + sg.len, 0);
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    let d = (k * total) / n;
    const sg = segs.find((x) => (d <= x.len ? true : ((d -= x.len), false))) ?? segs[segs.length - 1];
    const t = sg.len ? d / sg.len : 0;
    out.push([sg.a[0] + (sg.b[0] - sg.a[0]) * t, sg.a[1] + (sg.b[1] - sg.a[1]) * t]);
  }
  return out;
};
const GEM_BEADS = alongOutline(GEM_RIM, 30);

const RAINBOW = ["#ff5f6d", "#ffb347", "#fff275", "#6dffa8", "#5ee7ff", "#7f8cff", "#d77bff", "#ff5f6d"];

// Symbols on a 24-unit grid
const GLYPHS: Record<string, React.ReactNode> = {
  // Bronze: getting started
  "welcome-aboard": (
    <>
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </>
  ),
  liftoff: (
    <>
      <path d="M11 12H3" />
      <path d="M16 6H3" />
      <path d="M16 18H3" />
      <path d="M18 9v6" />
      <path d="M21 12h-6" />
    </>
  ),
  "first-step": (
    <>
      <path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z" />
      <path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z" />
      <path d="M16 17h4" />
      <path d="M4 13h4" />
    </>
  ),
  "north-star": (
    <>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <path d="M4 22v-7" />
    </>
  ),
  "first-draft": (
    <>
      <path d="M12 20h9" />
      <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
    </>
  ),
  "warm-up": (
    <>
      <path d="M15 4V2" />
      <path d="M15 16v-2" />
      <path d="M8 9h2" />
      <path d="M20 9h2" />
      <path d="M17.8 11.8 19 13" />
      <path d="M17.8 6.2 19 5" />
      <path d="m3 21 9-9" />
      <path d="M12.2 6.2 11 5" />
    </>
  ),
  "early-bird": (
    <>
      <path d="M12 2v6" />
      <path d="m4.93 10.93 1.41 1.41" />
      <path d="M2 18h2" />
      <path d="M20 18h2" />
      <path d="m19.07 10.93-1.41 1.41" />
      <path d="M22 22H2" />
      <path d="m8 5 4-3 4 3" />
      <path d="M16 18a4 4 0 0 0-8 0" />
    </>
  ),
  "night-owl": (
    <>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      <path d="M19 2v4" />
      <path d="M21 4h-4" />
    </>
  ),
  "goal-crusher": (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
      <path d="m15 9 6-6" />
      <path d="M18 3h3v3" />
    </>
  ),
  "the-keeper": (
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  ),
  "the-novice": (
    <>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </>
  ),
  // A trophy for the first hundred tasks
  centurion: (
    <>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </>
  ),
  "full-house": (
    <>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M3 10h18" />
      <path d="m9 16 2 2 4-4" />
    </>
  ),
  "the-perfectionist": (
    <>
      <path d="M6 3h12l4 6-10 13L2 9Z" />
      <path d="M11 3 8 9l4 13 4-13-3-6" />
      <path d="M2 9h20" />
    </>
  ),
  "the-scholar": (
    <>
      <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
      <path d="M22 10v6" />
      <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
    </>
  ),
  // A columned temple: a monument of a thousand tasks
  millennial: (
    <>
      <path d="M2.5 8.5 12 3l9.5 5.5Z" />
      <path d="M4 10.5h16" />
      <path d="M6 12.5v6M10 12.5v6M14 12.5v6M18 12.5v6" />
      <path d="M4 20.5h16" />
      <path d="M2.5 22.5h19" />
    </>
  ),
  "the-guardian": (
    <>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="m13 19 6-6" />
      <path d="m16 16 4 4" />
      <path d="m19 21 2-2" />
      <path d="M14.5 6.5 18 3h3v3l-3.5 3.5" />
      <path d="m5 14 4 4" />
      <path d="m7 17-3 3" />
      <path d="m3 19 2 2" />
    </>
  ),
  "the-mastermind": (
    <>
      <circle cx="12" cy="12" r="1.2" />
      <path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.52-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.52 4.52 9.87 6.54 11.9 4.5Z" />
      <path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z" />
    </>
  ),
  "the-immortal": (
    <>
      <path d="M5 22h14" />
      <path d="M5 2h14" />
      <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" />
      <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
    </>
  ),
  "the-infinite": (
    <path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z" />
  ),
  "the-omniscient": (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="12" cy="12" r="0.8" />
    </>
  ),
  "zero-gravity": (
    <>
      <circle cx="12" cy="12" r="5.5" />
      <ellipse cx="12" cy="12" rx="11" ry="3.6" transform="rotate(-22 12 12)" />
      <path d="M20 2.5v3M18.5 4h3" />
    </>
  ),
  // Added badges
  spark: (
    <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
  ),
  "first-light": (
    <>
      <path d="M21.801 10A10 10 0 1 1 17 3.335" />
      <path d="m9 11 3 3L22 4" />
    </>
  ),
  trailblazer: (
    <>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <path d="M4 22v-7" />
    </>
  ),
  "curious-mind": (
    <>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </>
  ),
  "clean-sweep": (
    <>
      <path d="m3 17 2 2 4-4" />
      <path d="m3 7 2 2 4-4" />
      <path d="M13 6h8" />
      <path d="M13 12h8" />
      <path d="M13 18h8" />
    </>
  ),
  unbreakable: (
    <>
      <circle cx="12" cy="5" r="3" />
      <path d="M12 22V8" />
      <path d="M5 12H2a10 10 0 0 0 20 0h-3" />
    </>
  ),
  relentless: (
    <>
      <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
      <path d="m6.5 8 2 1.5L10 7" />
    </>
  ),
  visionary: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
    </>
  ),
  flawless: (
    <>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4" />
      <path d="M22 5h-4" />
    </>
  ),
};

// ---- Geometry helpers (96-unit canvas, centre 48,48) ----
const C = 48;
const polar = (r: number, deg: number, cx = C, cy = C) => {
  const a = (deg * Math.PI) / 180;
  return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
};

/** A starburst of alternating long and short rays */
function rayPath(count: number, inner: number, outer: number, cy: number) {
  let d = "";
  for (let i = 0; i < count; i++) {
    const angle = (i * 360) / count - 90;
    const half = (360 / count) * 0.28;
    const r = i % 2 ? outer * 0.8 : outer;
    const [x1, y1] = polar(inner, angle - half, C, cy);
    const [x2, y2] = polar(r, angle, C, cy);
    const [x3, y3] = polar(inner, angle + half, C, cy);
    d += `M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}Z`;
  }
  return d;
}

/** Left laurel branch: leaves along an arc from the bottom up the left side */
function LaurelBranch({ fill }: { fill: string }) {
  const leaves = [];
  for (let i = 0; i < 6; i++) {
    const theta = 118 + i * 15;
    const [x, y] = polar(33, theta, C, 46);
    leaves.push(
      <ellipse key={i} cx={x} cy={y} rx="4" ry="1.6" transform={`rotate(${theta + 90 + 32} ${x} ${y})`} fill={fill} />,
    );
  }
  const [sx, sy] = polar(33, 112, C, 46);
  const [ex, ey] = polar(33, 200, C, 46);
  return (
    <>
      <path d={`M${sx} ${sy}A33 33 0 0 1 ${ex} ${ey}`} fill="none" stroke={fill} strokeWidth="0.9" />
      {leaves}
    </>
  );
}

/** Left wing: fanned feathers from a root beside the crest */
function Wing({
  fill,
  edge,
  rootX = 30,
  rootY = 44,
  span = 28,
}: {
  fill: string;
  edge: string;
  rootX?: number;
  rootY?: number;
  span?: number;
}) {
  const feathers = [];
  for (let i = 0; i < 5; i++) {
    const angle = 226 - i * 16; // up-left → down-left
    const len = span - i * 3.5;
    const [cx, cy] = polar(len / 2, angle, rootX, rootY);
    feathers.push(
      <ellipse
        key={i}
        cx={cx}
        cy={cy}
        rx={len / 2}
        ry="3.4"
        transform={`rotate(${angle} ${cx} ${cy})`}
        fill={fill}
        stroke={edge}
        strokeWidth="0.6"
      />,
    );
  }
  return <>{feathers}</>;
}

const mirror = "translate(96 0) scale(-1 1)";

const star5 = (cx: number, cy: number, r: number) => {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const [x, y] = polar(i % 2 ? r * 0.45 : r, i * 36 - 90, cx, cy);
    d += `${i ? "L" : "M"}${x} ${y}`;
  }
  return d + "Z";
};

export default function BadgeArt({
  badgeId,
  className = "",
  style,
  blank = false,
  edge = false,
  sweep = true,
  still = false,
  glintOnly,
}: {
  badgeId: string;
  className?: string;
  style?: React.CSSProperties;
  /** The reverse side: same metal and silhouette, but no enamel, symbol or decoration */
  blank?: boolean;
  /** A slice of the 3D medal's side: plain metal with milled ridges round the rim */
  edge?: boolean;
  /** The occasional light sweep over the metal (off for the 3D medal, which has its own glint) */
  sweep?: boolean;
  /** No animation at all: no sweep, no turning rainbow (e.g. silhouettes, where it wouldn't show) */
  still?: boolean;
  /**
   * 3D medal: draw only a light glint on the metal, placed by this CSS variable (a number, in badge
   * units), so the shine follows the turning medal.
   */
  glintOnly?: string;
}) {
  if (edge) blank = true;
  const svgRef = useRef<SVGSVGElement>(null);
  // Lite mode (weaker devices) draws every badge still: SVG animations repaint on the main thread
  const lite = useBadgeLite();
  const motion = !still && !lite;
  const animated = motion && !blank && !glintOnly && (sweep || PRISMATIC.has(badgeId));
  // SVG animations (sweeps, the prismatic rainbow) stop off screen, behind dialogs and for reduced motion
  const live = useBadgeLive(svgRef);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (live) svg.unpauseAnimations();
    else svg.pauseAnimations();
  }, [live]);
  const uid = useId().replace(/:/g, "");
  const tier: Tier = badgeTier(badgeId);
  const prismatic = PRISMATIC.has(badgeId);
  const p = prismatic ? PRISM_PALETTE : PALETTE[tier];
  const id = (name: string) => `${name}-${uid}`;
  const url = (name: string) => `url(#${id(name)})`;

  // Crest outline (rim) and inner enamel face per tier, plus where the symbol sits
  const crest = {
    bronze: {
      outer: <circle cx="48" cy="42" r="26" />,
      inner: <circle cx="48" cy="42" r="20.5" />,
      cy: 42,
      scale: 1.05,
    },
    silver: {
      outer: <path d="M48 13 73 21v21c0 17-10 28-25 36C33 70 23 59 23 42V21Z" />,
      inner: <path d="M48 18.5 68 25v17c0 14-8 23.5-20 30.5C36 65.5 28 56 28 42V25Z" />,
      cy: 41,
      scale: 1.12,
    },
    gold: {
      outer: <polygon points="48,14 76,30 76,62 48,78 20,62 20,30" strokeLinejoin="round" strokeWidth="3" />,
      inner: (
        <polygon points="48,20.5 70.5,33.5 70.5,58.5 48,71.5 25.5,58.5 25.5,33.5" strokeLinejoin="round" strokeWidth="1.5" />
      ),
      cy: 45,
      scale: 1.12,
    },
    diamond: {
      outer: <path d="M48 12 74 27 68 63 48 79 28 63 22 27Z" strokeLinejoin="round" strokeWidth="2.5" />,
      inner: <path d="M48 18 68.5 30 63.5 60 48 72.5 32.5 60 27.5 30Z" strokeLinejoin="round" />,
      cy: 44,
      scale: 1.08,
    },
    cosmic: {
      outer: (
        <>
          <rect x="25" y="23" width="46" height="46" rx="8" />
          <rect x="25" y="23" width="46" height="46" rx="8" transform="rotate(45 48 46)" />
        </>
      ),
      inner: <circle cx="48" cy="46" r="21" />,
      cy: 46,
      scale: 1.05,
    },
  }[tier];

  const size = 24 * crest.scale;
  const glyphTransform = `translate(${C - size / 2} ${crest.cy - size / 2}) scale(${crest.scale})`;
  const glyph = GLYPHS[badgeId] ?? <circle cx="12" cy="12" r="5" />;
  // Light colour for shines: the metal's brightest tone
  const sheen = prismatic ? "#ffffff" : p.rim[0];
  // Spread the sweeps out so a grid of badges doesn't flash in step
  const sweepDelay = ([...badgeId].reduce((n, c) => n + c.charCodeAt(0), 0) % 60) / 10;

  // The metal parts: rim (front: not the enamel face; back: the whole face), ribbon tails, wings and laurels
  const metalMask = (
    <mask id={id("metal")} maskUnits="userSpaceOnUse" x="0" y="0" width="96" height="96">
      <g fill="#ffffff" stroke="#ffffff">{crest.outer}</g>
      {tier === "bronze" && (
        <path d="M35 56 45 59 39.5 86 35 81.5 29.5 84.5Z M61 56 51 59 56.5 86 61 81.5 66.5 84.5Z" fill="#ffffff" />
      )}
      {tier === "gold" && (
        <g>
          <LaurelBranch fill="#ffffff" />
          <g transform={mirror}>
            <LaurelBranch fill="#ffffff" />
          </g>
        </g>
      )}
      {(tier === "diamond" || tier === "cosmic") && (
        <g>
          <Wing fill="#ffffff" edge="#ffffff" span={tier === "cosmic" ? 27 : 29} />
          <g transform={mirror}>
            <Wing fill="#ffffff" edge="#ffffff" span={tier === "cosmic" ? 27 : 29} />
          </g>
        </g>
      )}
      {/* Cut out, last, everything drawn in front of the metal: the enamel face and the ribbon banner.
          Otherwise light on parts behind them (tails, wing roots, the crest under the banner) shows through. */}
      {!blank && <g fill="#000000">{crest.inner}</g>}
      {tier !== "bronze" && (
        <path d="M17 68h13v11H17l4.5-5.5Z M79 68H66v11h13l-4.5-5.5Z M25 65q23 6 46 0v11q-23 6-46 0Z" fill="#000000" stroke="#000000" strokeWidth="1.2" />
      )}
    </mask>
  );
  const shineGradient = (
    <linearGradient id={id("shine")} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor={sheen} stopOpacity="0" />
      <stop offset="0.5" stopColor={sheen} stopOpacity="1" />
      <stop offset="1" stopColor={sheen} stopOpacity="0" />
    </linearGradient>
  );

  // 3D medal: just the glint, as its own thin layer above the face. It moves every frame, so keeping it
  // separate means the detailed face underneath never has to be redrawn while the medal turns.
  if (glintOnly) {
    return (
      <svg viewBox="0 0 96 96" className={className} style={style} aria-hidden>
        <defs>
          {metalMask}
          {shineGradient}
        </defs>
        <g mask={url("metal")}>
          <rect
            x="-11"
            y="-10"
            width="22"
            height="116"
            fill={url("shine")}
            opacity={blank ? 0.45 : 0.65}
            style={{ transform: `translateX(calc(var(${glintOnly}, -200) * 1px)) skewX(-16deg)` }}
          />
        </g>
      </svg>
    );
  }

  return (
    <svg ref={animated ? svgRef : undefined} viewBox="0 0 96 96" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id("rim")} gradientUnits="userSpaceOnUse" x1="14" y1="10" x2="82" y2="84">
          <stop offset="0" stopColor={p.rim[0]} />
          <stop offset="0.5" stopColor={p.rim[1]} />
          <stop offset="1" stopColor={p.rim[2]} />
        </linearGradient>
        <linearGradient id={id("ribbon")} gradientUnits="userSpaceOnUse" x1="0" y1="62" x2="0" y2="82">
          <stop offset="0" stopColor={p.rim[1]} />
          <stop offset="1" stopColor={p.deep} />
        </linearGradient>
        <radialGradient id={id("enamel")} gradientUnits="userSpaceOnUse" cx="48" cy="30" r="42">
          <stop offset="0" stopColor={p.enamel[0]} />
          <stop offset="1" stopColor={p.enamel[1]} />
        </radialGradient>
        <radialGradient id={id("halo")} gradientUnits="userSpaceOnUse" cx="48" cy="46" r="46">
          <stop offset="0" stopColor={p.accent} stopOpacity="0.55" />
          <stop offset="1" stopColor={p.accent} stopOpacity="0" />
        </radialGradient>
        {/* Bevel: light from the top-left, shade to the bottom-right */}
        <linearGradient id={id("bevel")} gradientUnits="userSpaceOnUse" x1="20" y1="12" x2="76" y2="80">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.6" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={id("gloss")} gradientUnits="userSpaceOnUse" x1="24" y1="14" x2="64" y2="62">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id("core")} gradientUnits="userSpaceOnUse" cx="48" cy={crest.cy} r="15">
          <stop offset="0" stopColor={p.accent} stopOpacity="0.4" />
          <stop offset="1" stopColor={p.accent} stopOpacity="0" />
        </radialGradient>
        {metalMask}
        {shineGradient}
        <clipPath id={id("inner")}>{crest.inner}</clipPath>
        <clipPath id={id("outer")}>{crest.outer}</clipPath>
        {prismatic && (
          // Rainbow that slowly turns around the medal
          <linearGradient id={id("rainbow")} gradientUnits="userSpaceOnUse" x1="22" y1="16" x2="74" y2="68">
            {RAINBOW.map((c, i) => (
              <stop key={i} offset={i / (RAINBOW.length - 1)} stopColor={c} />
            ))}
            {motion && <animateTransform
              attributeName="gradientTransform"
              type="rotate"
              from={`0 48 ${crest.cy}`}
              to={`360 48 ${crest.cy}`}
              dur="8s"
              repeatCount="indefinite"
            />}
          </linearGradient>
        )}
        {/* Fixed coordinates so straight strokes (zero-height boxes) still get painted */}
        <linearGradient id={id("glyph")} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="24">
          <stop offset="0" stopColor={p.glyph[0]} />
          <stop offset="1" stopColor={p.glyph[1]} />
        </linearGradient>
      </defs>

      {/* ---- Back ornaments ---- */}
      {/* Bronze: the medal hangs over two ribbon tails */}
      {tier === "bronze" && (
        <g stroke={url("rim")} strokeWidth="0.8" strokeLinejoin="round">
          <path d="M35 56 45 59 39.5 86 35 81.5 29.5 84.5Z" fill={url(prismatic ? "rainbow" : "ribbon")} />
          <path d="M61 56 51 59 56.5 86 61 81.5 66.5 84.5Z" fill={url(prismatic ? "rainbow" : "ribbon")} />
          {prismatic && (
            // Darken the rainbow tails a little so the medal stays the focus
            <path d="M35 56 45 59 39.5 86 35 81.5 29.5 84.5Z M61 56 51 59 56.5 86 61 81.5 66.5 84.5Z" fill="#000000" opacity="0.22" stroke="none" />
          )}
        </g>
      )}
      {tier === "cosmic" && <path d={rayPath(24, 22, 47, 46)} fill={url("halo")} />}
      {tier === "cosmic" && (
        <ellipse
          cx="48"
          cy="46"
          rx="45"
          ry="12"
          transform="rotate(-18 48 46)"
          fill="none"
          stroke={p.accent}
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
      )}
      {tier === "gold" && (
        <g>
          <LaurelBranch fill={url("rim")} />
          <g transform={mirror}>
            <LaurelBranch fill={url("rim")} />
          </g>
        </g>
      )}
      {(tier === "diamond" || tier === "cosmic") && (
        <g>
          <Wing fill={url(prismatic && !blank ? "rainbow" : "rim")} edge={p.deep} span={tier === "cosmic" ? 27 : 29} />
          <g transform={mirror}>
            <Wing fill={url(prismatic && !blank ? "rainbow" : "rim")} edge={p.deep} span={tier === "cosmic" ? 27 : 29} />
          </g>
          {prismatic && !blank && (
            // Darken the rainbow wings a little so the crest stays the focus
            <g opacity="0.22">
              <Wing fill="#000000" edge="#000000" span={29} />
              <g transform={mirror}>
                <Wing fill="#000000" edge="#000000" span={29} />
              </g>
            </g>
          )}
        </g>
      )}

      {/* ---- Crest ---- */}
      <g fill={url("rim")} stroke={url("rim")}>
        {crest.outer}
      </g>
      <g fill="none" stroke={url("bevel")} strokeWidth="1.2">
        {crest.outer}
      </g>
      {blank ? (
        // Plain struck metal with a faint engraved line where the face would be
        <g fill={url("rim")} stroke="#000000" strokeOpacity="0.18" strokeWidth="0.8">
          {crest.inner}
        </g>
      ) : (
        <g fill={url("enamel")} stroke="rgba(255,255,255,0.16)" strokeWidth="1">
          {crest.inner}
        </g>
      )}
      {/* Brushed grain on the metal */}
      {!edge && (
        <image
          href="/textures/brushed-metal.png"
          x="0"
          y="0"
          width="96"
          height="96"
          preserveAspectRatio="none"
          mask={url("metal")}
          opacity={blank ? 0.22 : 0.3}
          style={{ mixBlendMode: "overlay" }}
        />
      )}
      {/* Milled ridges round the side of the 3D medal */}
      {edge && (
        <g fill="none" strokeWidth="1.6" strokeDasharray="0.6 0.6">
          <g stroke="#000000" strokeOpacity="0.5">{crest.outer}</g>
          <g stroke="#ffffff" strokeOpacity="0.22" strokeDashoffset="0.6">
            {crest.outer}
          </g>
        </g>
      )}

      {/* Engraved guilloche rings and a soft glow behind the symbol */}
      {!blank && (
      <g clipPath={url("inner")}>
        <g fill="none" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="0.5">
          {[8, 12, 16, 20, 24, 28].map((r) => (
            <circle key={r} cx="48" cy={crest.cy} r={r} />
          ))}
        </g>
        <g stroke={p.accent} strokeOpacity="0.12" strokeWidth="0.5">
          {Array.from({ length: 24 }, (_, i) => {
            const [x1, y1] = polar(18, i * 15, 48, crest.cy);
            const [x2, y2] = polar(34, i * 15, 48, crest.cy);
            return <path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} />;
          })}
        </g>
        <circle cx="48" cy={crest.cy} r="15" fill={url("core")} />
        {/* Inner shadow along the bottom of the enamel */}
        <g fill="none" stroke="#000000" strokeOpacity="0.35" strokeWidth="3" transform="translate(0 1.5)">
          {crest.inner}
        </g>
      </g>
      )}

      {/* Gem facets on the diamond crest */}
      {!blank && tier === "diamond" && (
        <path d="M48 18v54.5M27.5 30H68.5M32.5 60H63.5" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="0.8" />
      )}
      {/* Studs on the gold crest's corners */}
      {!blank && tier === "gold" && (
        <g fill={p.rim[0]}>
          {[
            [48, 17],
            [73, 31.5],
            [73, 60.5],
            [48, 75],
            [23, 60.5],
            [23, 31.5],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />
          ))}
        </g>
      )}
      {/* Prismatic band in the rim, under the beads */}
      {!blank && prismatic && (
        <path d={GEM_RIM_PATH} fill="none" stroke={url("rainbow")} strokeWidth="3.2" strokeLinejoin="round" opacity="0.9" />
      )}
      {/* White beads along the prismatic band */}
      {!blank && prismatic && (
        <g fill="#ffffff" opacity="0.8">
          {GEM_BEADS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="0.7" />
          ))}
        </g>
      )}
      {/* Beaded edge on the bronze medallion */}
      {!blank && tier === "bronze" && (
        <g fill={prismatic ? "#ffffff" : p.rim[0]} opacity={prismatic ? 0.8 : 0.55}>
          {Array.from({ length: 28 }, (_, i) => {
            const [x, y] = polar(23.3, i * (360 / 28), 48, 42);
            return <circle key={i} cx={x} cy={y} r="0.75" />;
          })}
        </g>
      )}
      {/* Rivets on the silver shield */}
      {!blank && tier === "silver" && (
        <g fill={p.rim[0]} stroke={p.deep} strokeWidth="0.4">
          <circle cx="27" cy="24.5" r="1.1" />
          <circle cx="69" cy="24.5" r="1.1" />
        </g>
      )}
      {/* Stars in the cosmic enamel */}
      {!blank && tier === "cosmic" && (
        <g fill="#ffffff">
          <circle cx="37" cy="37" r="0.8" opacity="0.8" />
          <circle cx="60" cy="35" r="0.6" opacity="0.6" />
          <circle cx="61" cy="56" r="0.8" opacity="0.5" />
          <circle cx="35" cy="56" r="0.6" opacity="0.7" />
        </g>
      )}

      {/* ---- Embossed symbol: dark engraving under the metal ---- */}
      {!blank && (
      <g transform={glyphTransform} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="#000000" strokeOpacity="0.55" strokeWidth="3" transform="translate(0 0.6)">
          {glyph}
        </g>
        <g stroke={url("glyph")} strokeWidth="1.9">
          {glyph}
        </g>
      </g>
      )}

      {/* Gloss across the top of the crest */}
      {!blank && (
        <g clipPath={url("inner")}>
          <rect x="0" y="0" width="96" height="96" fill={url("gloss")} />
        </g>
      )}

      {/* Every other badge: a soft light passing over the metal now and then (staggered per badge) */}
      {!blank && !prismatic && sweep && animated && (
        <g mask={url("metal")}>
          <rect x="-40" y="0" width="14" height="96" fill={url("shine")} opacity="0.4" transform="skewX(-20)">
            <animate
              attributeName="x"
              values="-40;-40;130"
              keyTimes="0;0.72;1"
              dur="6s"
              begin={`-${sweepDelay}s`}
              repeatCount="indefinite"
            />
          </rect>
        </g>
      )}
      {/* Light sweeping across the chrome every few seconds */}
      {!blank && prismatic && sweep && animated && (
        <g clipPath={url("outer")}>
          <rect x="-40" y="0" width="12" height="96" fill="#ffffff" opacity="0.4" transform="skewX(-20)">
            <animate attributeName="x" values="-40;-40;130" keyTimes="0;0.55;1" dur="4s" repeatCount="indefinite" />
          </rect>
        </g>
      )}

      {/* ---- Ribbon banner (bronze medals hang on tails instead) ---- */}
      {tier !== "bronze" && (
        <>
          <path d="M17 68h13v11H17l4.5-5.5Z" fill={p.deep} />
          <path d="M79 68H66v11h13l-4.5-5.5Z" fill={p.deep} />
          <path d="M25 65q23 6 46 0v11q-23 6-46 0Z" fill={url("ribbon")} stroke={url("rim")} strokeWidth="1" />
          {!blank && (
            <path d="M27 67.6q21 5.4 42 0M27 73.4q21 5.4 42 0" fill="none" stroke={p.rim[0]} strokeOpacity="0.45" strokeWidth="0.5" strokeDasharray="1.4 1.1" />
          )}
          <path d="M25 65v11l5 .8V66Z M71 65v11l-5 .8V66Z" fill="#000000" opacity="0.18" />
        </>
      )}

      {/* ---- Top ornament ---- */}
      {(tier === "silver" || tier === "gold") && (
        <path
          d={star5(48, 9, tier === "gold" ? 6 : 5)}
          fill={url("rim")}
          stroke={p.deep}
          strokeWidth="0.6"
        />
      )}
      {tier === "diamond" && (
        <g>
          <path d="M48 2 54 8.5 48 15 42 8.5Z" fill={url("rim")} stroke={p.deep} strokeWidth="0.6" />
          <path d="M48 2v13M42 8.5h12" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="0.6" />
        </g>
      )}
      {tier === "cosmic" && (
        <g>
          <path
            d="M36 16 38 6l5 5 5-8 5 8 5-5 2 10Z"
            fill={url("rim")}
            stroke={p.deep}
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="12" r="1.3" fill="#ffffff" opacity="0.9" />
          <path d={star5(12, 20, 2.6)} fill="#ffffff" opacity="0.8" />
          <path d={star5(84, 72, 2.2)} fill="#ffffff" opacity="0.7" />
          <path d={star5(86, 24, 1.8)} fill="#ffffff" opacity="0.6" />
        </g>
      )}
    </svg>
  );
}
