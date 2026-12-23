"use client";

import { useEffect, useRef } from "react";

/** True when the visitor (system setting) or the account (Settings > Reduce motion) wants stillness */
export const wantsStillness = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.classList.contains("reduce-motion");

/**
 * Dust with no weight: specks that rise slowly, sway a little and fade out on the way up. The
 * far ones are small and faint; a few near ones are four-point glints that turn. Drawn on one
 * canvas at 30 frames a second, paused when off screen or in a hidden tab. With reduced motion
 * it draws a single still frame. A mouse moving through it eases nearby specks aside, and a
 * click or tap sends them outwards. Takes its colour from CSS (`.stardust-ink`), so it follows
 * the theme.
 */
export function Stardust({ count = 45 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let w = 0;
    let h = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Depth runs from 0 (far) to 1 (near): near specks are larger, brighter and quicker.
    // A phone gets about a third of them, and smaller ones.
    const phone = innerWidth < 640;
    const n = Math.round(count * (phone ? 0.35 : 1));
    const k = phone ? 0.65 : 1;
    const specks = Array.from({ length: n }, () => {
      const z = Math.random();
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        z,
        r: (0.5 + z * 1.3) * k,
        vy: 0.14 + z * 0.42,
        phase: Math.random() * Math.PI * 2,
        a: 0.14 + z * 0.5,
        // About one near speck in four is a glint
        glint: z > 0.75 && Math.random() < 0.25,
        size: (3.5 + z * 4) * k,
        spin: (Math.random() - 0.5) * 0.02,
        rot: Math.random() * Math.PI,
        // Left over from a push by the pointer; fades out
        px: 0,
        py: 0,
      };
    });

    // A mouse moving through the footer parts the dust. The canvas sits behind the footer's
    // content and takes no pointer events itself, so this listens on the footer around it.
    const REACH = 90;
    let pointer: { x: number; y: number } | null = null;
    const band = canvas.closest("footer") ?? canvas.parentElement;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = canvas.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onLeave = () => {
      pointer = null;
    };
    // A click or tap sends the dust around it outwards
    const onClick = (e: MouseEvent) => {
      if (wantsStillness()) return;
      const r = canvas.getBoundingClientRect();
      const cx = e.clientX - r.left;
      const cy = e.clientY - r.top;
      for (const s of specks) {
        const dx = s.x - cx;
        const dy = s.y - cy;
        const d = Math.hypot(dx, dy);
        if (d > 200 || d < 0.01) continue;
        const kick = (1 - d / 200) * 7;
        s.px += (dx / d) * kick;
        s.py += (dy / d) * kick;
      }
    };
    band?.addEventListener("click", onClick);
    band?.addEventListener("pointermove", onMove, { passive: true });
    band?.addEventListener("pointerleave", onLeave);

    let ink = getComputedStyle(canvas).color;
    let t = 0;
    const draw = (move: boolean) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ink;
      for (const s of specks) {
        if (move) {
          if (pointer) {
            // Specks near the pointer are eased aside, nearer ones more
            const dx = s.x - pointer.x;
            const dy = s.y - pointer.y;
            const d = Math.hypot(dx, dy);
            if (d < REACH && d > 0.01) {
              const push = (1 - d / REACH) * 0.5;
              s.px += (dx / d) * push;
              s.py += (dy / d) * push;
            }
          }
          s.px *= 0.93;
          s.py *= 0.93;
          s.y += s.py - s.vy;
          s.x += s.px + Math.sin(t * 0.012 + s.phase) * (0.12 + s.z * 0.2);
          s.rot += s.spin;
          if (s.y < -6) {
            s.y = h + 6;
            s.x = Math.random() * w;
          }
        }
        // Fades out over the upper half, as if drifting out of reach: thick around the name at
        // the bottom, faint behind the links, gone before the horizon
        const fade = Math.min(1, Math.max(0, (s.y - h * 0.06) / (h * 0.5)));
        // The glints go sooner than the specks: none of them cross the links at full strength
        ctx.globalAlpha = s.a * (s.glint ? fade * fade : fade);
        if (s.glint) glint(ctx, s.x, s.y, s.size, s.rot);
        else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    let raf = 0;
    let visible = false;
    let half = false;
    const frame = () => {
      // Every other screen frame: slow drift looks the same at 30 a second, for half the work
      half = !half;
      if (half) {
        t += 1;
        draw(true);
      }
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (wantsStillness()) draw(false);
      else if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      sync();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    const ro = new ResizeObserver(() => {
      resize();
      if (!raf) draw(false);
    });
    ro.observe(canvas);
    // The theme and the Reduce motion setting are both classes on <html>
    const mo = new MutationObserver(() => {
      ink = getComputedStyle(canvas).color;
      sync();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", sync);
      band?.removeEventListener("click", onClick);
      band?.removeEventListener("pointermove", onMove);
      band?.removeEventListener("pointerleave", onLeave);
    };
  }, [count]);

  return <canvas ref={ref} aria-hidden="true" className="stardust-ink pointer-events-none absolute inset-0 h-full w-full" />;
}

// A four-point glint: long thin points up, down, left and right
function glint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  const waist = r * 0.15;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.lineTo(0, -r);
    ctx.lineTo(waist, -waist);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
