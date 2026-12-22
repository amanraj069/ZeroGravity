"use client";

import { useEffect, useState } from "react";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { CreditIcon } from "@/components/credits/CreditIcon";

/**
 * The one "+N" / "-N" pop-up for the whole app, for both balances: Osmic Coins and AI credits.
 * Anything that changes a balance calls showPointsPopup() (or showCreditsPopup()) with what the
 * server says was added or taken; <PointsPopup /> is mounted once, in Providers, so it also shows
 * on pages without the app shell and stays up through a page change.
 */

const EVENT = "zg:points";
const DURATION_MS = 2000; // matches .animate-fade-in-down

type Detail = { points: number; credits: number; deduction: boolean };

export function showPointsPopup(
  points: number | undefined,
  { deduction = false, credits = 0 }: { deduction?: boolean; credits?: number } = {},
) {
  const detail: Detail = { points: Math.max(0, points || 0), credits: Math.max(0, credits || 0), deduction };
  if (typeof window === "undefined" || (!detail.points && !detail.credits)) return;
  window.dispatchEvent(new CustomEvent<Detail>(EVENT, { detail }));
}

/** AI credits only: "-5" after an AI feature ran */
export const showCreditsPopup = (credits: number | undefined, options: { deduction?: boolean } = {}) =>
  showPointsPopup(0, { ...options, credits });

export default function PointsPopup() {
  const [popup, setPopup] = useState<(Detail & { key: number }) | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onPoints = (e: Event) => {
      clearTimeout(timer);
      // New key restarts the animation if another award lands while one is showing
      setPopup({ ...(e as CustomEvent<Detail>).detail, key: Date.now() });
      timer = setTimeout(() => setPopup(null), DURATION_MS);
    };
    window.addEventListener(EVENT, onPoints);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, onPoints);
    };
  }, []);

  if (!popup) return null;
  const { points, credits, deduction } = popup;
  const sign = deduction ? "-" : "+";
  const said = [points && `${points.toLocaleString()} Osmic Coins`, credits && `${credits} AI credits`].filter(Boolean).join(" and ");
  return (
    <div
      key={popup.key}
      role="status"
      className="pointer-events-none fixed left-[calc(50%+var(--shell-left)/2)] top-20 z-[120] -translate-x-1/2 animate-fade-in-down"
    >
      <span className="sr-only">
        {said} {deduction ? "used" : "earned"}
      </span>
      {/* Dark in both themes (like the home page's cards) so the gem's glow reads well */}
      <div
        aria-hidden
        className={`rounded-full border bg-[#0c0c0c] py-2.5 pl-5 pr-4 ${
          deduction
            ? "border-red-500/40 text-red-400 shadow-[0_12px_32px_-10px_rgba(239,68,68,0.5)]"
            : "border-emerald-400/40 text-white shadow-[0_12px_32px_-10px_rgba(16,185,129,0.6)]"
        }`}
      >
        <div className="flex items-center gap-3 text-lg font-semibold tabular-nums">
          {points > 0 && (
            <span className="flex items-center gap-1.5">
              {sign}
              {points.toLocaleString()}
              <CurrencyIcon size={14} className="shrink-0 !ml-1" />
            </span>
          )}
          {credits > 0 && (
            <span className="flex items-center gap-1.5">
              {sign}
              {credits.toLocaleString()}
              {/* The token is drawn for the dark theme here, whatever the page's */}
              <span className="dark flex">
                <CreditIcon size={20} title="" />
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
