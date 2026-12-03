"use client";

import { useEffect, useRef } from "react";
import BadgeArt from "./BadgeArt";
import { probeBadgeSmoothness, useBadgeLite, useLowEndDevice } from "@/lib/badgeMotion";

/**
 * A badge as a solid 3D medal: the artwork on the front, a plain metal back, and milled metal slices
 * between them for thickness. A glint moves over the metal as it turns. It turns slowly while the front faces you and passes quickly
 * through the back; it can also be dragged to spin.
 * Plain CSS 3D (no WebGL), so it stays light. Put any glow/drop-shadow on a sibling, not on an
 * ancestor of the rotating element's 3D context.
 * In lite mode (weaker devices, or frames seen dropping while it spins) it's a flat, still badge.
 */

const LAYERS = 14; // edge slices between the faces
const LAYERS_LOW_END = 6; // fewer on weaker devices
// Auto-spin speed: slow while the front faces the viewer, quick through the plain back
const FRONT_DEG_PER_SEC = 26;
const BACK_DEG_PER_SEC = 260;

/** Spin speed for the current angle (smooth, no sudden jumps) */
const autoSpeed = (angle: number) => {
  const facing = Math.cos((angle * Math.PI) / 180); // 1 = front to the viewer, -1 = back
  const away = Math.pow((1 - facing) / 2, 1.6); // 0 on the front … 1 on the back
  return FRONT_DEG_PER_SEC + (BACK_DEG_PER_SEC - FRONT_DEG_PER_SEC) * away;
};

export default function Badge3D({
  badgeId,
  className = "",
  thickness = 12,
  glow,
}: {
  badgeId: string;
  className?: string;
  /** Medal thickness in px */
  thickness?: number;
  /** Colour of the soft drop shadow on the front face */
  glow?: string;
}) {
  const spinRef = useRef<HTMLDivElement>(null);
  const layers = useLowEndDevice() ? LAYERS_LOW_END : LAYERS;
  const lite = useBadgeLite();

  useEffect(() => {
    const el = spinRef.current;
    if (lite || !el) return;
    // If this device can't spin it smoothly, lite mode takes over (and this effect stops)
    const stopProbe = probeBadgeSmoothness();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let angle = -25; // start slightly turned so the depth is visible at once
    let velocity = reduceMotion ? 0 : autoSpeed(angle);
    let dragging = false;
    let lastX = 0;
    let lastT = 0;
    let raf = 0;
    let prev = performance.now();

    // Where the glint sits on each face (badge units): crosses the face as it turns toward the light
    const facingAngle = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180; // -180…180, 0 = facing
    const render = () => {
      // A gentle constant tilt so the top edge shows too
      el.style.transform = `rotateX(8deg) rotateY(${angle}deg)`;
      el.style.setProperty("--glint-front", String(48 - facingAngle(angle) * 1.5));
      el.style.setProperty("--glint-back", String(48 - facingAngle(angle + 180) * 1.5));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (!dragging) {
        const target = reduceMotion ? 0 : autoSpeed(angle);
        // Ease any flick back toward the steady auto-spin
        velocity += (target - velocity) * Math.min(1, dt * 4);
        angle += velocity * dt;
      }
      render();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastT = performance.now();
      el.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      angle += dx * 0.6;
      velocity = (dx * 0.6) / Math.max(0.016, (now - lastT) / 1000);
      lastX = e.clientX;
      lastT = now;
    };
    const onUp = () => {
      dragging = false;
      velocity = Math.max(-900, Math.min(900, velocity));
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      stopProbe();
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [lite]);

  if (lite) {
    return (
      <div className={`relative ${className}`} aria-hidden>
        <BadgeArt
          badgeId={badgeId}
          className="h-full w-full"
          style={{ filter: glow ? `drop-shadow(0 8px 22px ${glow})` : undefined }}
        />
      </div>
    );
  }

  const half = thickness / 2;
  const face = "absolute inset-0 h-full w-full [backface-visibility:hidden]";

  return (
    <div className={`relative [perspective:900px] ${className}`}>
      <div
        ref={spinRef}
        className="relative h-full w-full cursor-grab touch-none select-none [transform-style:preserve-3d] active:cursor-grabbing"
        aria-hidden
      >
        {/* Edge: milled metal slices between the faces, a little lighter toward each face (rounded rim) */}
        {Array.from({ length: layers }, (_, i) => {
          const t = (i + 1) / (layers + 1);
          const z = -half + t * thickness;
          const light = 0.42 + 0.2 * Math.abs(2 * t - 1);
          return (
            <BadgeArt
              key={i}
              badgeId={badgeId}
              edge
              className="absolute inset-0 h-full w-full"
              style={{
                transform: `translateZ(${z}px)`,
                filter: `brightness(${light.toFixed(2)}) saturate(0.9)`,
              }}
            />
          );
        })}
        {/* Back face: plain metal, no symbol (turned around to face outward) */}
        <BadgeArt
          badgeId={badgeId}
          blank
          className={face}
          style={{ transform: `rotateY(180deg) translateZ(${half}px)`, filter: "brightness(0.82)" }}
        />
        {/* Glint on the back, as a thin separate layer so the face itself never redraws */}
        <BadgeArt
          badgeId={badgeId}
          blank
          glintOnly="--glint-back"
          className={face}
          style={{ transform: `rotateY(180deg) translateZ(${half + 0.2}px)` }}
        />
        {/* Front face */}
        <BadgeArt
          badgeId={badgeId}
          sweep={false}
          className={face}
          style={{
            transform: `translateZ(${half}px)`,
            filter: glow ? `drop-shadow(0 8px 22px ${glow})` : undefined,
          }}
        />
        <BadgeArt
          badgeId={badgeId}
          glintOnly="--glint-front"
          className={face}
          style={{ transform: `translateZ(${half + 0.2}px)` }}
        />
      </div>
    </div>
  );
}
