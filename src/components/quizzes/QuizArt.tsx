"use client";

import { useId, type CSSProperties, type ReactNode, type SVGProps } from "react";

/**
 * Quiz props in the badges' material (see components/shop/PowerUpArt): dark enamel plates in a
 * brushed-metal rim, details embossed in soft metal over an engraved shadow, a soft ground shadow.
 * They stay dark in both themes, like the badges.
 *
 * <QuizProps layout="start" | "result" /> scatters a few of them around a lone card (the quiz's
 * start card, its result card) on wide screens, so the card isn't floating in an empty page.
 * globals.css `.zg-prop`: each settles in once, one after another, then stays still; hovering one
 * lifts it a few pixels. Nothing loops and there are no filters.
 */

const METAL = { light: "#fafafa", mid: "#8b8b93", dark: "#3f3f46", soft: "#d4d4d8" };
const LABEL = "#9a9aa3";

type Ids = (name: string) => string;
const useIds = (): Ids => {
  const base = useId();
  return (name) => `${base}${name}`;
};

/**
 * Gradients in the piece's own units (userSpaceOnUse), so a straight horizontal or vertical stroke
 * still gets its metal: a bounding-box gradient on a zero-height line draws nothing.
 */
function Defs({ id, w, h }: { id: Ids; w: number; h: number }) {
  return (
    <defs>
      <linearGradient id={id("rim")} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={w} y2={h}>
        <stop offset="0" stopColor={METAL.light} />
        <stop offset="0.28" stopColor={METAL.mid} />
        <stop offset="0.52" stopColor={METAL.dark} />
        <stop offset="0.78" stopColor={METAL.soft} />
        <stop offset="1" stopColor={METAL.mid} />
      </linearGradient>
      <radialGradient id={id("enamel")} cx="0.3" cy="0.15" r="1">
        <stop offset="0" stopColor="#34343a" />
        <stop offset="0.55" stopColor="#121212" />
        <stop offset="1" stopColor="#070707" />
      </radialGradient>
      <linearGradient id={id("glyph")} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}>
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#a1a1aa" />
      </linearGradient>
      <radialGradient id={id("shadow")}>
        <stop offset="0" stopColor="#000000" stopOpacity="0.45" />
        <stop offset="1" stopColor="#000000" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

const rimFill = (id: Ids) => ({ fill: `url(#${id("rim")})`, stroke: "#000000", strokeOpacity: 0.45, strokeWidth: 0.6 });
const enamelFill = (id: Ids) => ({
  fill: `url(#${id("enamel")})`,
  stroke: "#000000",
  strokeOpacity: 0.7,
  strokeWidth: 1,
});
/** The faint light catching the lower lip of an enamel inset */
const lip = { fill: "none", stroke: "#ffffff", strokeOpacity: 0.09, strokeWidth: 0.5, transform: "translate(0 0.8)" };

/** Strokes drawn twice: an engraved shadow just below, then soft metal on top */
function Emboss({ id, width, children }: { id: Ids; width: number; children: ReactNode }) {
  const common = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <>
      <g {...common} transform="translate(0 0.9)" stroke="#000000" strokeOpacity={0.6} strokeWidth={width + 1.1}>
        {children}
      </g>
      <g {...common} stroke={`url(#${id("glyph")})`} strokeWidth={width}>
        {children}
      </g>
    </>
  );
}

/** Soft-metal lettering on its own engraved shadow */
function Stamp({ id, fill, children, ...text }: Omit<SVGProps<SVGTextElement>, "id"> & { id: Ids }) {
  return (
    <>
      <text {...text} fill="#000000" fillOpacity={0.7} transform="translate(0 0.9)">
        {children}
      </text>
      <text {...text} fill={fill ?? `url(#${id("glyph")})`}>
        {children}
      </text>
    </>
  );
}

const svg = (w: number, h: number) =>
  ({ viewBox: `0 0 ${w} ${h}`, width: "100%", fontFamily: "inherit", "aria-hidden": true }) as const;

// ─── Pieces ──────────────────────────────────────────────────────────────────

/** A stopwatch whose face carries the same countdown ring as the quiz timer */
export function StopwatchArt() {
  const id = useIds();
  const cx = 60;
  const cy = 76;
  const at = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    // Rounded: the server and the browser print the last digits of sin/cos differently (hydration)
    return [+(cx + r * Math.sin(a)).toFixed(2), +(cy - r * Math.cos(a)).toFixed(2)] as const;
  };
  const [ax, ay] = at(120, 22);
  const [hx, hy] = at(120, 27);
  return (
    <svg {...svg(120, 136)}>
      <Defs id={id} w={120} h={136} />
      <ellipse cx="60" cy="128" rx="40" ry="5" fill={`url(#${id("shadow")})`} />
      <rect x="55" y="20" width="10" height="13" rx="2.5" transform={`rotate(42 ${cx} ${cy})`} {...rimFill(id)} />
      <rect x="54" y="17" width="12" height="12" rx="2" {...rimFill(id)} />
      <rect x="45" y="7" width="30" height="11" rx="4" {...rimFill(id)} />
      <circle cx={cx} cy={cy} r="46" {...rimFill(id)} />
      <circle cx={cx} cy={cy} r="39" {...enamelFill(id)} />
      <circle cx={cx} cy={cy} r="39" {...lip} />
      <Emboss id={id} width={1.8}>
        {Array.from({ length: 12 }, (_, i) => {
          const major = i % 3 === 0;
          const [x1, y1] = at(i * 30, major ? 27.5 : 30.5);
          const [x2, y2] = at(i * 30, 33.5);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </Emboss>
      <Emboss id={id} width={3}>
        <path d={`M${cx} ${cy - 22}A22 22 0 0 1 ${ax} ${ay}`} />
      </Emboss>
      <Emboss id={id} width={2.4}>
        <path d={`M${cx} ${cy}L${hx} ${hy}`} />
      </Emboss>
      <circle cx={cx} cy={cy + 0.9} r="3.6" fill="#000000" fillOpacity="0.6" />
      <circle cx={cx} cy={cy} r="3.2" fill={METAL.light} />
    </svg>
  );
}

/** An answer key: a rounded tile with a letter, or ticked */
export function AnswerTileArt({ letter, checked = false }: { letter?: string; checked?: boolean }) {
  const id = useIds();
  return (
    <svg {...svg(96, 104)}>
      <Defs id={id} w={96} h={104} />
      <ellipse cx="48" cy="98" rx="34" ry="4.5" fill={`url(#${id("shadow")})`} />
      <rect x="6" y="6" width="84" height="84" rx="20" {...rimFill(id)} />
      <rect x="12.5" y="12.5" width="71" height="71" rx="14.5" {...enamelFill(id)} />
      <rect x="12.5" y="12.5" width="71" height="71" rx="14.5" {...lip} />
      {checked ? (
        <Emboss id={id} width={6}>
          <path d="M31 49L43 61L66 37" />
        </Emboss>
      ) : (
        <Stamp id={id} x="48" y="60.5" textAnchor="middle" fontSize="34" fontWeight="700">
          {letter}
        </Stamp>
      )}
    </svg>
  );
}

/** A coin with a question mark, an engraved ring inside the rim */
export function QuestionCoinArt() {
  const id = useIds();
  return (
    <svg {...svg(96, 104)}>
      <Defs id={id} w={96} h={104} />
      <ellipse cx="48" cy="98" rx="32" ry="4.5" fill={`url(#${id("shadow")})`} />
      <circle cx="48" cy="48" r="42" {...rimFill(id)} />
      <circle cx="48" cy="48" r="35" {...enamelFill(id)} />
      <circle cx="48" cy="48" r="35" {...lip} />
      <circle cx="48" cy="48" r="29" fill="none" stroke="#000000" strokeOpacity="0.6" strokeWidth="1.2" />
      <circle cx="48" cy="48.7" r="29" fill="none" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="0.5" />
      <Stamp id={id} x="48" y="61" textAnchor="middle" fontSize="36" fontWeight="700">
        ?
      </Stamp>
    </svg>
  );
}

/** An enamel pencil: metal tip, faceted body stamped like a pencil brand, metal ferrule */
export function PencilArt() {
  const id = useIds();
  return (
    <svg {...svg(200, 54)}>
      <Defs id={id} w={200} h={54} />
      <ellipse cx="106" cy="47" rx="88" ry="4.5" fill={`url(#${id("shadow")})`} />
      <path d="M41 12L15 21.6Q11 23 15 24.4L41 34Z" {...rimFill(id)} />
      <path d="M22 19L12.6 22.3Q11 23 12.6 23.7L22 27Z" fill="#27272a" />
      <rect x="40" y="11.5" width="125" height="23" rx="2" {...enamelFill(id)} />
      <rect
        x="40"
        y="11.5"
        width="125"
        height="23"
        rx="2"
        fill="none"
        stroke={`url(#${id("rim")})`}
        strokeWidth="1.4"
      />
      <line x1="42" y1="19.3" x2="163" y2="19.3" stroke="#000000" strokeOpacity="0.55" strokeWidth="1" />
      <line x1="42" y1="20" x2="163" y2="20" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="0.5" />
      <line x1="42" y1="26.7" x2="163" y2="26.7" stroke="#000000" strokeOpacity="0.55" strokeWidth="1" />
      <line x1="42" y1="27.4" x2="163" y2="27.4" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="0.5" />
      <Stamp id={id} x="66" y="25.4" fontSize="6.5" fontWeight="600" letterSpacing="1.8" fill={LABEL}>
        ZEROGRAVITY · HB
      </Stamp>
      <rect x="163" y="10" width="20" height="26" rx="2" {...rimFill(id)} />
      <line x1="169" y1="10.5" x2="169" y2="35.5" stroke="#000000" strokeOpacity="0.35" strokeWidth="1" />
      <line x1="177" y1="10.5" x2="177" y2="35.5" stroke="#000000" strokeOpacity="0.35" strokeWidth="1" />
      <rect x="182" y="11.5" width="14" height="23" rx="6" {...enamelFill(id)} />
      <rect
        x="182"
        y="11.5"
        width="14"
        height="23"
        rx="6"
        fill="none"
        stroke={`url(#${id("rim")})`}
        strokeWidth="1.2"
      />
    </svg>
  );
}

/** A medal on crossed ribbon tails, ticked in the middle */
export function MedalArt() {
  const id = useIds();
  return (
    <svg {...svg(112, 156)}>
      <Defs id={id} w={112} h={156} />
      <ellipse cx="56" cy="148" rx="36" ry="5" fill={`url(#${id("shadow")})`} />
      <path d="M88 4H64L46 66H70Z" {...enamelFill(id)} />
      <path d="M88 4H64L46 66H70Z" fill="none" stroke={`url(#${id("rim")})`} strokeWidth="1.4" strokeLinejoin="round" />
      <Emboss id={id} width={1.6}>
        <path d="M76 8L58 62" />
      </Emboss>
      <path d="M24 4H48L66 66H42Z" {...enamelFill(id)} />
      <path d="M24 4H48L66 66H42Z" fill="none" stroke={`url(#${id("rim")})`} strokeWidth="1.4" strokeLinejoin="round" />
      <Emboss id={id} width={1.6}>
        <path d="M36 8L54 62" />
      </Emboss>
      <rect x="47" y="57" width="18" height="9" rx="3.5" {...rimFill(id)} />
      <circle cx="56" cy="102" r="40" {...rimFill(id)} />
      <circle cx="56" cy="102" r="33" {...enamelFill(id)} />
      <circle cx="56" cy="102" r="33" {...lip} />
      <circle cx="56" cy="102" r="27.5" fill="none" stroke="#000000" strokeOpacity="0.6" strokeWidth="1.2" />
      <circle cx="56" cy="102.7" r="27.5" fill="none" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="0.5" />
      <Emboss id={id} width={5.5}>
        <path d="M42 102L52 112L71 92" />
      </Emboss>
    </svg>
  );
}

/** A padlock: metal shackle over an enamel body with an embossed keyhole (locked answers) */
export function PadlockArt() {
  const id = useIds();
  return (
    <svg {...svg(96, 112)}>
      <Defs id={id} w={96} h={112} />
      <ellipse cx="48" cy="106" rx="32" ry="4.5" fill={`url(#${id("shadow")})`} />
      <path d="M29 50V35a19 19 0 0 1 38 0v15" fill="none" stroke="#000000" strokeOpacity="0.45" strokeWidth="10.2" />
      <path d="M29 50V35a19 19 0 0 1 38 0v15" fill="none" stroke={`url(#${id("rim")})`} strokeWidth="9" />
      <rect x="14" y="46" width="68" height="56" rx="12" {...rimFill(id)} />
      <rect x="20" y="52" width="56" height="44" rx="8" {...enamelFill(id)} />
      <rect x="20" y="52" width="56" height="44" rx="8" {...lip} />
      <Emboss id={id} width={4}>
        <path d="M48 73V84" />
      </Emboss>
      <circle cx="48" cy="71.9" r="5.6" fill="#000000" fillOpacity="0.6" />
      <circle cx="48" cy="71" r="5.2" fill={`url(#${id("glyph")})`} />
    </svg>
  );
}

// ─── Arrangements ────────────────────────────────────────────────────────────

type Piece = { art: ReactNode; className: string; r: number; delay: number };

// Positions are measured from the card's edges. Pieces with a negative inset tuck behind it.
const LAYOUTS: Record<"start" | "result", Piece[]> = {
  start: [
    { art: <StopwatchArt />, className: "-left-[158px] top-2 w-[112px]", r: -12, delay: 120 },
    { art: <AnswerTileArt letter="A" />, className: "-left-[116px] bottom-[104px] w-[76px]", r: 10, delay: 200 },
    { art: <QuestionCoinArt />, className: "-right-[56px] -top-[26px] w-[84px]", r: 12, delay: 160 },
    { art: <AnswerTileArt checked />, className: "-right-[150px] top-[200px] w-[76px]", r: -8, delay: 240 },
    { art: <PencilArt />, className: "-right-[190px] bottom-[36px] w-[176px]", r: -24, delay: 280 },
  ],
  result: [
    { art: <MedalArt />, className: "-left-[152px] top-0 w-[104px]", r: -10, delay: 300 },
    { art: <PencilArt />, className: "-left-[196px] bottom-[44px] w-[170px]", r: 18, delay: 380 },
    { art: <AnswerTileArt checked />, className: "-right-[54px] -top-[24px] w-[80px]", r: 10, delay: 340 },
    { art: <StopwatchArt />, className: "-right-[150px] bottom-[56px] w-[104px]", r: 12, delay: 420 },
  ],
};

/** Place inside a `relative` wrapper around the card; give the card `relative z-10` */
export function QuizProps({ layout }: { layout: "start" | "result" }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
      {LAYOUTS[layout].map((piece, i) => (
        <div
          key={i}
          className={`zg-prop pointer-events-auto absolute ${piece.className}`}
          style={{ "--r": `${piece.r}deg`, animationDelay: `${piece.delay}ms` } as CSSProperties}
        >
          {piece.art}
        </div>
      ))}
    </div>
  );
}
