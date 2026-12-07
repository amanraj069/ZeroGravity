"use client";

import { useEffect, useState } from "react";
import { CurrencyIcon } from "@/components/CurrencyIcon";

/**
 * The one "+N points" popup for the whole app (the pill shown when a task is completed).
 * Call showPointsPopup() from anywhere that awards or deducts points; <PointsPopup /> lives in
 * the app shell and renders it.
 */

const EVENT = "zg:points";
const DURATION_MS = 2000; // matches .animate-fade-in-down

type Detail = { points: number; deduction?: boolean };

export function showPointsPopup(points: number, options: { deduction?: boolean } = {}) {
  if (typeof window === "undefined" || !points || points <= 0) return;
  window.dispatchEvent(new CustomEvent<Detail>(EVENT, { detail: { points, deduction: options.deduction } }));
}

export default function PointsPopup() {
  const [popup, setPopup] = useState<(Detail & { key: number }) | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onPoints = (e: Event) => {
      const { points, deduction } = (e as CustomEvent<Detail>).detail;
      clearTimeout(timer);
      // New key restarts the animation if another award lands while one is showing
      setPopup({ points, deduction, key: Date.now() });
      timer = setTimeout(() => setPopup(null), DURATION_MS);
    };
    window.addEventListener(EVENT, onPoints);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, onPoints);
    };
  }, []);

  if (!popup) return null;
  return (
    <div
      key={popup.key}
      role="status"
      className="pointer-events-none fixed left-[calc(50%+var(--shell-left)/2)] top-20 z-[100] -translate-x-1/2 animate-fade-in-down"
    >
      {/* Dark in both themes (like the home page's cards) so the gem's glow reads well */}
      <div
        className={`rounded-full border bg-[#0c0c0c] py-2.5 pl-5 pr-4 text-white ${
          popup.deduction
            ? "border-red-500/40 shadow-[0_12px_32px_-10px_rgba(239,68,68,0.5)]"
            : "border-emerald-400/40 shadow-[0_12px_32px_-10px_rgba(16,185,129,0.6)]"
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className={`text-lg font-semibold tabular-nums ${popup.deduction ? "text-red-400" : "text-white"}`}>
            {popup.deduction ? "-" : "+"}
            {popup.points.toLocaleString()}
          </span>
          <CurrencyIcon size={14} className="shrink-0 !ml-1" />
        </div>
      </div>
    </div>
  );
}
