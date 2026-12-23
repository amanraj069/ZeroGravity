"use client";

import { useEffect, useRef } from "react";
import { hash } from "@/components/space/SpaceScene";
import { wantsStillness } from "./Stardust";

const NAME = "ZeroGravity";

// Wheel distance that builds up at the end of the page. Normal scrolling stays under DEAD, so
// about 80% of the name shows. A hard scroll builds past FULL and shows all of it.
const DEAD = 260;
const FULL = 1100;
// How quickly that built-up effort fades, in milliseconds
const FADE_MS = 420;
// The spring that carries a letter up and back. Soft and slightly under-damped, so the name
// floats and settles instead of snapping; each letter gets its own stiffness, so they don't
// move as one block.
const STIFFNESS = 90;
const DAMPING = 15;
// How high the letter right under the pointer rises, as a share of the letter size
const WAVE = 0.06;

/**
 * The name at the very end of the page, cut off by the page's bottom edge so about 80% of its
 * height shows. Scrolling hard past the end lifts the rest into view, the letters rising a
 * little out of step as if they had no weight. When the scrolling stops they drift back down.
 * A mouse moving across the name raises the letters under it in a soft wave.
 */
export function FooterMark() {
  const mark = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = mark.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const letters = Array.from(el.children) as HTMLElement[];
    const springs = letters.map((_, i) => ({ pos: 0, vel: 0, k: STIFFNESS * (0.7 + hash(i, 7) * 0.6), cx: 0 }));

    let effort = 0;
    let last = 0;
    let frame = 0;
    // The hidden part of the name, which a hard scroll lifts into view
    let max = 0;
    // The pointer over the name, in page coordinates
    let pointer: { x: number; y: number } | null = null;
    let top = 0;
    let size = 0;

    const rest = () => {
      effort = 0;
      frame = 0;
      springs.forEach((s, i) => {
        s.pos = 0;
        s.vel = 0;
        letters[i].style.transform = "";
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      effort *= Math.exp(-(dt * 1000) / FADE_MS);
      const t = Math.min(1, Math.max(0, (effort - DEAD) / (FULL - DEAD)));
      const pull = max * (t * t * (3 - 2 * t));
      // Under the pointer the letters rise in a soft wave: most right under it, less either side.
      // It fades out as the pointer climbs into the sky above the name.
      const depth = pointer ? Math.min(1, Math.max(0, (pointer.y - top) / (size * 0.3) + 1)) : 0;
      let moving = effort > 0.5;
      springs.forEach((s, i) => {
        const wave = pointer ? WAVE * size * depth * Math.exp(-(((pointer.x - s.cx) / (size * 0.5)) ** 2)) : 0;
        const target = pull + wave;
        s.vel += ((target - s.pos) * s.k - s.vel * DAMPING) * dt;
        s.pos = Math.min(max * 1.1 + WAVE * size, Math.max(0, s.pos + s.vel * dt));
        // A slight lean into the movement, at most a degree
        const lean = Math.max(-1, Math.min(1, s.vel * 0.012)) * (i % 2 ? 1 : -1);
        letters[i].style.transform = `translate3d(0,${-s.pos.toFixed(2)}px,0) rotate(${lean.toFixed(2)}deg)`;
        if (Math.abs(target - s.pos) > 0.05 || Math.abs(s.vel) > 0.05) moving = true;
      });
      if (moving) frame = requestAnimationFrame(tick);
      else if (pointer) frame = 0; // held up by the pointer: nothing to do until it moves
      else rest();
    };

    const start = () => {
      if (frame) return;
      size = parseFloat(getComputedStyle(el).fontSize);
      // The hidden part of the name is 0.16em tall
      max = size * 0.16;
      const r = el.getBoundingClientRect();
      // The letters begin below the paragraph's top padding
      top = r.top + scrollY + parseFloat(getComputedStyle(el).paddingTop);
      letters.forEach((l, i) => {
        const b = l.getBoundingClientRect();
        springs[i].cx = b.left + b.width / 2 + scrollX;
      });
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      // offsetParent is null while the footer is hidden (pages that fill the window)
      if (!atEnd || !el.offsetParent || wantsStillness()) {
        effort = 0;
        return;
      }
      if (e.deltaY > 0) effort += e.deltaY;
      else effort *= 0.5;
      start();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || wantsStillness()) return;
      pointer = { x: e.pageX, y: e.pageY };
      start();
    };
    const onLeave = () => {
      if (!pointer) return;
      pointer = null;
      start();
    };
    addEventListener("wheel", onWheel, { passive: true });
    box.addEventListener("pointermove", onMove, { passive: true });
    box.addEventListener("pointerleave", onLeave);
    return () => {
      removeEventListener("wheel", onWheel);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      data-footer-mark
      className="relative h-[calc(0.64em+clamp(48px,9vw,128px))] overflow-hidden text-[clamp(48px,17.5vw,218px)]"
    >
      <p
        ref={mark}
        className="footer-mark flex justify-center whitespace-nowrap pt-[clamp(48px,9vw,128px)] font-semibold leading-[0.8]"
      >
        {NAME.split("").map((ch, i) => (
          <span key={i} className="-mx-[0.012em] inline-block will-change-transform">
            {ch}
          </span>
        ))}
      </p>
      {/* The name sinks into the page: a still fade over its lower part */}
      <div className="footer-mark-fade pointer-events-none absolute inset-x-0 bottom-0 h-[0.5em]" />
    </div>
  );
}
