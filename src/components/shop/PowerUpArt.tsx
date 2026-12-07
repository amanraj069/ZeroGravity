import { useId, type ReactNode, type SVGProps } from "react";

/**
 * Power-up artwork in the badges' material: a dark enamel plate in a brushed-metal rim, with the
 * details embossed in soft metal. Each is shaped like the thing it is named after (an admit-one
 * ticket, a boarding pass). globals.css (`.powerup-art`) fades them in, lifts them slightly on
 * hover, runs a light round the rim when one is bought, and tears the stub off when one is used.
 */

const METAL = { light: "#fafafa", mid: "#8b8b93", dark: "#3f3f46", soft: "#d4d4d8" };
const LABEL = "#9a9aa3";

type Ids = (name: string) => string;

function Defs({ id }: { id: Ids }) {
  return (
    <>
      <linearGradient id={id("rim")} x1="0" y1="0" x2="1" y2="1">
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
      <linearGradient id={id("glyph")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#a1a1aa" />
      </linearGradient>
      <radialGradient id={id("shadow")}>
        <stop offset="0" stopColor="#000000" stopOpacity="0.5" />
        <stop offset="1" stopColor="#000000" stopOpacity="0" />
      </radialGradient>
    </>
  );
}

/**
 * The plate: rim, enamel inset, and the rim light shown on purchase and on use. With `tearAt`
 * (the x of the perforation) it is drawn as two pieces, so the stub (`.pu-stub`) can tear off.
 */
function Plate({ outer, inner, id, tearAt, children }: { outer: string; inner: string; id: Ids; tearAt?: number; children: ReactNode }) {
  const body = (
    <>
      <path d={outer} fill={`url(#${id("rim")})`} stroke="#000000" strokeOpacity="0.45" strokeWidth="0.6" />
      <path d={inner} fill={`url(#${id("enamel")})`} stroke="#000000" strokeOpacity="0.7" strokeWidth="1" />
      <path d={inner} fill="none" stroke="#ffffff" strokeOpacity="0.09" strokeWidth="0.5" transform="translate(0 0.8)" />
      {children}
    </>
  );
  return (
    <>
      <ellipse className="pu-shadow" cx="120" cy="121" rx="104" ry="9" fill={`url(#${id("shadow")})`} />
      {tearAt === undefined ? (
        body
      ) : (
        <>
          <defs>
            <clipPath id={id("main")}>
              <rect x="-10" y="-4" width={tearAt + 10} height="140" />
            </clipPath>
            <clipPath id={id("stub")}>
              <rect x={tearAt} y="-4" width={250 - tearAt} height="140" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${id("main")})`}>{body}</g>
          {/* Hinged at the foot of the perforation, so it peels away from the top */}
          <g className="pu-stub" style={{ transformOrigin: `${tearAt}px 110px` }}>
            <g clipPath={`url(#${id("stub")})`}>{body}</g>
          </g>
        </>
      )}
      <path className="pu-rim-glow" d={outer} fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="5" strokeLinejoin="round" />
      <path className="pu-rim-light" d={outer} pathLength={1} fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    </>
  );
}

/** Soft-metal lettering sitting on its own engraved shadow */
function Stamp({ children, ...text }: SVGProps<SVGTextElement>) {
  return (
    <>
      <text {...text} fill="#000000" fillOpacity="0.7" transform="translate(0 0.9)">
        {children}
      </text>
      <text {...text}>{children}</text>
    </>
  );
}

const BARS = [2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1];
function Barcode({ x, y, height, unit, fill }: { x: number; y: number; height: number; unit: number; fill: string }) {
  let offset = 0;
  return (
    <g fill={fill}>
      {BARS.map((w, i) => {
        const bar = i % 2 === 0 ? <rect key={i} x={x + offset} y={y} width={w * unit} height={height} /> : null;
        offset += w * unit;
        return bar;
      })}
    </g>
  );
}

const svgProps = { viewBox: "-10 -4 260 140", role: "img", fontFamily: "inherit" } as const;
const useIds = (): Ids => {
  const base = useId();
  return (name) => `${base}${name}`;
};

// Engraving below, metal above
const embossLayers = (metal: string) => [
  { stroke: "#000000", strokeOpacity: 0.6, extra: 1.1, dy: 0.9, shadow: true },
  { stroke: metal, strokeOpacity: 1, extra: 0, dy: 0, shadow: false },
];

// Admit-one: scooped corners, a punched notch between ticket and stub
const TICKET =
  "M15 10H175A4 4 0 0 0 183 10H225A9 9 0 0 0 234 19V101A9 9 0 0 0 225 110H183A4 4 0 0 0 175 110H15A9 9 0 0 0 6 101V19A9 9 0 0 0 15 10Z";
const TICKET_INNER =
  "M19.08 15H171.52A9 9 0 0 0 186.48 15H220.92A14 14 0 0 0 229 23.08V96.92A14 14 0 0 0 220.92 105H186.48A9 9 0 0 0 171.52 105H19.08A14 14 0 0 0 11 96.92V23.08A14 14 0 0 0 19.08 15Z";

/** Time Travel Ticket: an admit-one plate with a clock running backwards */
export function TimeTravelTicketArt({ className = "", tearable = false }: { className?: string; tearable?: boolean }) {
  const id = useIds();
  const metal = `url(#${id("glyph")})`;
  return (
    <svg {...svgProps} aria-label="Time Travel Ticket" className={`powerup-art ${className}`}>
      <defs>
        <Defs id={id} />
      </defs>
      <Plate outer={TICKET} inner={TICKET_INNER} id={id} tearAt={tearable ? 179 : undefined}>
        {/* Tear line, engraved */}
        <line x1="179" y1="24" x2="179" y2="96" stroke="#000000" strokeOpacity="0.8" strokeWidth="1.2" strokeDasharray="2.5 3.2" />
        <line x1="179.8" y1="24.6" x2="179.8" y2="96.6" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="0.5" strokeDasharray="2.5 3.2" />

        {/* Clock with its rewind arrow */}
        {embossLayers(metal).map((layer) => (
          <g key={layer.dy} transform={`translate(0 ${layer.dy})`} stroke={layer.stroke} strokeOpacity={layer.strokeOpacity} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="50" cy="62" r="21" strokeWidth={2.4 + layer.extra} />
            {[0, 90, 180, 270].map((a) => (
              <line key={a} x1="50" y1="45" x2="50" y2="48.5" strokeWidth={1.6 + layer.extra} transform={`rotate(${a} 50 62)`} />
            ))}
            <path d="M50 62L41.5 67M50 62V50.5" strokeWidth={2.4 + layer.extra} />
            <path d="M74.2 48A28 28 0 0 0 27.6 45.2" strokeWidth={1.8 + layer.extra} />
            <path d="M24 49.9L31.8 47L24.6 41.6Z" fill={layer.shadow ? "#000000" : METAL.soft} fillOpacity={layer.shadow ? 0.6 : 1} stroke="none" />
            <circle cx="50" cy="62" r="2.2" fill={layer.shadow ? "#000000" : METAL.light} fillOpacity={layer.shadow ? 0.6 : 1} stroke="none" />
          </g>
        ))}

        <Stamp x="88" y="44" fontSize="7.5" fontWeight="600" letterSpacing="2.2" fill={LABEL}>
          TIME TRAVEL
        </Stamp>
        <Stamp x="87" y="72" fontSize="24" fontWeight="700" letterSpacing="-0.5" fill={metal}>
          −1 DAY
        </Stamp>
        <Stamp x="88" y="88" fontSize="7" fontWeight="600" letterSpacing="2.2" fill={LABEL}>
          ADMIT ONE
        </Stamp>

        <Barcode x={190} y={32} height={42} unit={1.15} fill={METAL.soft} />
        <Stamp x="207.5" y="88" fontSize="6.5" fontWeight="600" letterSpacing="1.4" textAnchor="middle" fill={LABEL}>
          ZG·0001
        </Stamp>
      </Plate>
    </svg>
  );
}

// Boarding pass: rounded corners, a tear-off stub
const PASS =
  "M16 10H172A5 5 0 0 0 182 10H224A10 10 0 0 1 234 20V100A10 10 0 0 1 224 110H182A5 5 0 0 0 172 110H16A10 10 0 0 1 6 100V20A10 10 0 0 1 16 10Z";
const PASS_INNER =
  "M16 15H168.34A10 10 0 0 0 185.66 15H224A5 5 0 0 1 229 20V100A5 5 0 0 1 224 105H185.66A10 10 0 0 0 168.34 105H16A5 5 0 0 1 11 100V20A5 5 0 0 1 16 15Z";

/** Future Voyager: a boarding pass for the day ahead, laid out like the ticket */
export function FutureVoyagerArt({ className = "", tearable = false }: { className?: string; tearable?: boolean }) {
  const id = useIds();
  const metal = `url(#${id("glyph")})`;
  return (
    <svg {...svgProps} aria-label="Future Voyager pass" className={`powerup-art ${className}`}>
      <defs>
        <Defs id={id} />
      </defs>
      <Plate outer={PASS} inner={PASS_INNER} id={id} tearAt={tearable ? 177 : undefined}>
        {/* Tear line, engraved */}
        <line x1="177" y1="24" x2="177" y2="96" stroke="#000000" strokeOpacity="0.8" strokeWidth="1.2" strokeDasharray="2.5 3.2" />
        <line x1="177.8" y1="24.6" x2="177.8" y2="96.6" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="0.5" strokeDasharray="2.5 3.2" />

        {/* A ticked-off calendar day with a forward arrow: the clock's counterpart */}
        {embossLayers(metal).map((layer) => (
          <g key={layer.dy} transform={`translate(0 ${layer.dy})`} stroke={layer.stroke} strokeOpacity={layer.strokeOpacity} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <rect x="34" y="48" width="32" height="30" rx="5" strokeWidth={2.4 + layer.extra} />
            <path d="M34 57.5H66M42.5 44.5V51M57.5 44.5V51" strokeWidth={2.2 + layer.extra} />
            <path d="M43.5 67.5L48 72L57 62.5" strokeWidth={2.4 + layer.extra} />
            <path d="M25.8 48A28 28 0 0 1 72.4 45.2" strokeWidth={1.8 + layer.extra} />
            <path d="M76 49.9L68.2 47L75.4 41.6Z" fill={layer.shadow ? "#000000" : METAL.soft} fillOpacity={layer.shadow ? 0.6 : 1} stroke="none" />
          </g>
        ))}

        <Stamp x="88" y="44" fontSize="6.8" fontWeight="600" letterSpacing="1.1" fill={LABEL}>
          FUTURE VOYAGER
        </Stamp>
        <Stamp x="87" y="72" fontSize="24" fontWeight="700" letterSpacing="-0.5" fill={metal}>
          +1 DAY
        </Stamp>
        <Stamp x="88" y="88" fontSize="7" fontWeight="600" letterSpacing="2.2" fill={LABEL}>
          TASKS DONE
        </Stamp>

        <Barcode x={188} y={32} height={42} unit={1.15} fill={METAL.soft} />
        <Stamp x="205.5" y="88" fontSize="6.5" fontWeight="600" letterSpacing="1.4" textAnchor="middle" fill={LABEL}>
          ZG·0002
        </Stamp>
      </Plate>
    </svg>
  );
}
