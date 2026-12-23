"use client";

import { useEffect, useRef } from "react";
import { wantsStillness } from "./Stardust";

// The drawing is W wide and stretched to the strip, so one shape serves every screen width.
// H is the strip's height on a desktop; on phones the strip is shorter and the curve flattens.
const W = 1000;
const H = 72;
// The line rests a little higher in the middle than at the ends, like a horizon seen from far off
const EDGE_Y = 48;
const RISE = 11;
const STEP = 10;

const restY = (x: number) => EDGE_Y - RISE * (1 - ((x - W / 2) / (W / 2)) ** 2);
const bell = (x: number) => Math.exp(-x * x);

function pathFor(offset?: (x: number) => number) {
  let d = "";
  for (let x = 0; x <= W; x += STEP) {
    d += `${x ? "L" : "M"}${x} ${(restY(x) + (offset ? offset(x) : 0)).toFixed(2)}`;
  }
  return d;
}
const REST_PATH = pathFor();
// The same curve closed down to the footer: everything under the horizon is footer
const ground = (d: string) => `${d}L${W} ${H + 1}L0 ${H + 1}Z`;

// Small seeded generator: the dust is the same on the server and in every browser
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// A few specks of dust hanging just above the line, the same dots as the stars
const SPECKS = (() => {
  const r = rng(29);
  const n = 16;
  return Array.from({ length: n }, (_, i) => {
    // One per stretch of the line, so they never bunch up
    const x = 90 + ((i + 0.15 + r() * 0.7) / n) * (W - 180);
    const y = restY(x) - (5 + r() * r() * 24);
    return {
      left: `${(x / W) * 100}%`,
      top: `${(y / H) * 100}%`,
      size: r() < 0.35 ? 2 : 1.5,
      opacity: 0.3 + r() * 0.4,
      // Phones keep every third speck
      phone: i % 3 === 1,
    };
  });
})();

// How far the pointer's pull reaches, in screen pixels
const BOW = 9;
const BOW_WIDTH = 120;
const BOW_REACH = 42;
const PUSH_REACH = 90;
const PUSH = 1500;
const MAX_DRIFT = 16;

type Speck = { el: HTMLElement; hx: number; hy: number; x: number; y: number; vx: number; vy: number };

/**
 * The footer's top edge: one fine horizon line, nearly flat, with a soft light rising behind it
 * and a few specks of dust above. It is the planet from the hero and the closing card (a
 * hairline, a glow and dots) now seen from right above its surface: far, nearer, arrived.
 * Chosen by a five-judge design review in place of an illustrated strip of ground; nothing
 * here may be filled, shaded or brighter than the hero's rim. `tone` is "green" for visitors and "plain"
 * (white on dark, grey on light) once you are signed in.
 *
 * With a mouse the line bends towards the pointer and springs back, a light follows the pointer
 * along it, and the dust drifts out of the way. A click or tap sends a ripple along the line.
 * Nothing runs while it is left alone, only transforms and one path are written while it moves,
 * and it stays still when reduced motion is on.
 */
export function HorizonLine({ tone = "green" }: { tone?: "green" | "plain" }) {
  const strip = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const fill = useRef<SVGPathElement>(null);
  const spot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = strip.current;
    const path = line.current;
    const under = fill.current;
    const light = spot.current;
    const zone = el?.closest("footer");
    if (!el || !path || !under || !light || !zone) return;
    const dots = Array.from(el.querySelectorAll<HTMLElement>("[data-speck]"));

    let rect = el.getBoundingClientRect();
    let specks: Speck[] = [];
    let pointer: { x: number; y: number } | null = null;
    let movedAt = 0;
    // The bend under the pointer: where it is (screen px from the strip's left) and how deep
    let bowX = 0;
    let bow = 0;
    let bowV = 0;
    let glow = 0;
    let ripples: { x: number; born: number }[] = [];
    let frame = 0;
    let last = 0;

    // The line's own height at a screen x, in screen pixels from the strip's top
    const lineAt = (px: number) => restY((px / rect.width) * W) * (rect.height / H);

    const measure = () => {
      rect = el.getBoundingClientRect();
      const known = new Map(specks.map((s) => [s.el, s]));
      specks = [];
      for (const dot of dots) {
        if (!dot.offsetParent) continue; // hidden at this width
        const was = known.get(dot);
        specks.push({ el: dot, hx: dot.offsetLeft, hy: dot.offsetTop, x: was?.x ?? 0, y: was?.y ?? 0, vx: was?.vx ?? 0, vy: was?.vy ?? 0 });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      rect = el.getBoundingClientRect();
      const px = pointer ? pointer.x - rect.left : 0;
      const py = pointer ? pointer.y - rect.top : 0;

      // The line leans towards the pointer: most when the pointer is a little way off, not at
      // all when it is right on the line, so crossing it is smooth.
      let target = 0;
      if (pointer) {
        const off = (py - lineAt(px)) / BOW_REACH;
        target = BOW * off * Math.exp(1 - Math.abs(off));
        // Catch up with the pointer; start under it when the line was at rest
        if (Math.abs(bow) < 0.05 && Math.abs(bowV) < 0.5) bowX = px;
        else bowX += (px - bowX) * (1 - Math.exp(-dt * 14));
      }
      bowV += ((target - bow) * 130 - bowV * 11) * dt;
      bow += bowV * dt;

      ripples = ripples.filter((r) => now - r.born < 900);
      const offsetPx = (x: number) => {
        let y = bow * bell((x - bowX) / BOW_WIDTH);
        for (const r of ripples) {
          const age = (now - r.born) / 900;
          const reach = age * 1300;
          y -= 6 * (1 - age) ** 2 * (bell((x - r.x - reach) / 36) + bell((x - r.x + reach) / 36));
        }
        return y;
      };
      const still = Math.abs(bow) < 0.03 && Math.abs(bowV) < 0.3 && !ripples.length;
      const toDrawing = H / rect.height;
      const d = still ? REST_PATH : pathFor((x) => offsetPx((x / W) * rect.width) * toDrawing);
      path.setAttribute("d", d);
      under.setAttribute("d", ground(d));

      // A light follows the pointer along the line while it is near
      const near = pointer ? Math.max(0, 1 - Math.abs(py - lineAt(px)) / 130) : 0;
      glow += (near - glow) * (1 - Math.exp(-dt * 7));
      light.style.opacity = glow.toFixed(3);
      if (pointer) light.style.transform = `translate3d(${(px - light.offsetWidth / 2).toFixed(1)}px, ${(lineAt(px) - light.offsetHeight / 2).toFixed(1)}px, 0)`;

      let moving = !still || Math.abs(near - glow) > 0.01;
      for (const s of specks) {
        let ax = -70 * s.x;
        let ay = -70 * s.y;
        if (pointer) {
          const dx = s.hx + s.x - px;
          const dy = s.hy + s.y - py;
          const d = Math.hypot(dx, dy);
          if (d < PUSH_REACH) {
            const push = (1 - d / PUSH_REACH) ** 2 * PUSH;
            ax += (d > 0.5 ? dx / d : 0) * push;
            ay += (d > 0.5 ? dy / d : -1) * push;
          }
        }
        s.vx += (ax - 9 * s.vx) * dt;
        s.vy += (ay - 9 * s.vy) * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const far = Math.hypot(s.x, s.y);
        if (far > MAX_DRIFT) {
          s.x *= MAX_DRIFT / far;
          s.y *= MAX_DRIFT / far;
        }
        // Dust close to the line rides its bends
        const ride = still ? 0 : offsetPx(s.hx) * Math.exp(-Math.abs(s.hy - lineAt(s.hx)) / 16);
        s.el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${(s.y + ride).toFixed(2)}px, 0)`;
        if (Math.abs(s.vx) > 1 || Math.abs(s.vy) > 1 || far > 0.3) moving = true;
      }

      if (moving || now - movedAt < 250) frame = requestAnimationFrame(tick);
      else frame = 0;
    };

    const wake = () => {
      if (frame || wantsStillness()) return;
      measure();
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      // Only the part of the footer near the line matters
      const close = e.clientY > r.top - 140 && e.clientY < r.bottom + 160;
      if (!close && !pointer) return;
      pointer = close ? { x: e.clientX, y: e.clientY } : null;
      movedAt = performance.now();
      wake();
    };
    const onLeave = () => {
      if (!pointer) return;
      pointer = null;
      movedAt = performance.now();
      wake();
    };
    // A click or tap near the line sends a ripple along it and scatters the dust around it
    const onClick = (e: MouseEvent) => {
      if (wantsStillness()) return;
      const r = el.getBoundingClientRect();
      if (e.clientY < r.top - 60 || e.clientY > r.bottom + 60) return;
      if (!frame) measure();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      ripples.push({ x, born: performance.now() });
      for (const s of specks) {
        const dx = s.hx + s.x - x;
        const dy = s.hy + s.y - y;
        const d = Math.hypot(dx, dy);
        if (d > 170) continue;
        const kick = (1 - d / 170) * 280;
        s.vx += (d > 0.5 ? dx / d : 0) * kick;
        s.vy += (d > 0.5 ? dy / d : -1) * kick;
      }
      movedAt = performance.now();
      wake();
    };

    zone.addEventListener("pointermove", onMove as EventListener, { passive: true });
    zone.addEventListener("pointerleave", onLeave);
    zone.addEventListener("click", onClick as EventListener);
    return () => {
      cancelAnimationFrame(frame);
      zone.removeEventListener("pointermove", onMove as EventListener);
      zone.removeEventListener("pointerleave", onLeave);
      zone.removeEventListener("click", onClick as EventListener);
    };
  }, []);

  return (
    <div
      ref={strip}
      aria-hidden
      className={`horizon ${tone === "plain" ? "horizon-plain" : ""} pointer-events-none absolute inset-x-0 bottom-full h-12 select-none sm:h-[72px]`}
    >
      {/* The lights stay inside the strip, so none of their glow can spill onto the footer
          below or end in a hard edge above; the ground drawn after them covers their lower half,
          as the planet does in the hero. */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Light rising from behind the horizon, brightest in the middle. Centred on the top of
            the curve and faded out by the time it reaches the strip's edges. */}
        <div className="horizon-glow absolute left-1/2 top-[3%] h-[97%] w-[58%] -translate-x-1/2" />
        {/* The light that follows the pointer along the line, also from behind */}
        <div ref={spot} className="horizon-spot absolute left-0 top-0 h-14 w-64 opacity-0 will-change-transform" />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          {/* Brightest in the middle and gone before the edges, like the planet's rim above */}
          <linearGradient id="horizon-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
            <stop offset="0.03" className="horizon-stop" stopOpacity="0" />
            <stop offset="0.3" className="horizon-stop" stopOpacity="0.7" />
            <stop offset="0.5" className="horizon-stop" stopOpacity="1" />
            <stop offset="0.7" className="horizon-stop" stopOpacity="0.7" />
            <stop offset="0.97" className="horizon-stop" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path ref={fill} d={ground(REST_PATH)} className="horizon-ground" />
        <path ref={line} d={REST_PATH} fill="none" stroke="url(#horizon-fade)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      {SPECKS.map((s, i) => (
        <span
          key={i}
          data-speck
          className={`horizon-speck absolute rounded-full ${s.phone ? "" : "max-sm:hidden"}`}
          style={{ left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity }}
        />
      ))}
    </div>
  );
}
