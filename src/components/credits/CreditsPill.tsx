"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCredits } from "@/hooks/useCredits";
import { usePreferences } from "@/lib/preferences";
import { CreditIcon } from "./CreditIcon";
import { announcePopover, topbarPopoverPlacement, useClosesWithOtherPopovers } from "@/lib/topbarPopover";

/** "in 5h 12m" until the allowance resets */
export function resetsIn(iso: string, now = Date.now()) {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/**
 * The top bar's AI credits: what the next AI action can draw on, with today's allowance and the
 * bank on hover or tap. Hidden when the user turns it off in Settings.
 */
export default function CreditsPill() {
  const { creditsInTopBar } = usePreferences();
  const { data } = useCredits();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenedAt = useRef(0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );
  useEffect(() => {
    if (open) announcePopover("credits");
  }, [open]);
  const closeNow = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(false);
  }, []);
  useClosesWithOtherPopovers("credits", open, closeNow);

  if (!creditsInTopBar || !data) return null;
  const { daily, bank, spendable, settings } = data;
  // The user's own cap on bank spending per day (Settings, AI credits), when it is on
  const limit = settings.useBank ? settings.bankDailyLimit : null;
  const limitLeft = limit === null ? 0 : Math.max(0, limit - bank.spentToday);
  // Where the number in the top bar comes from, in words
  const breakdown = !settings.useBank
    ? "Today's credits only. Bank use is turned off."
    : bank.balance === 0
      ? "From today's credits. Your bank is empty."
      : `${daily.remaining} from today + ${bank.availableToday} from the bank`;
  // Hover opens it for a mouse; a tap (or click) toggles it. Touch screens fire a fake hover
  // just before the tap, so hover is only listened to for a real mouse.
  const show = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    hoverOpenedAt.current = Date.now();
    setOpen(true);
  };
  const hide = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    closeTimer.current = setTimeout(() => setOpen(false), 200);
  };
  const toggle = () => {
    // A click right after the hover opened it keeps it open instead of closing it again
    if (Date.now() - hoverOpenedAt.current < 600) return setOpen(true);
    setOpen((v) => !v);
  };
  const bankHint =
    bank.balance >= bank.cap ? "Full: new rewards past the cap are lost" : "Fills from rewards you claim";

  return (
    <div className="relative" ref={ref} onPointerEnter={show} onPointerLeave={hide}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`${spendable} AI credits available`}
        className="flex items-center gap-1.5 rounded-lg p-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.04]"
      >
        <CreditIcon size={18} />
        <span className="text-[13px] font-bold tabular-nums leading-none text-gray-700 dark:text-gray-200 sm:text-xs">
          {spendable}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="AI credits"
          className={`streak-tooltip-enter absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3.5 shadow-lg dark:border-white/10 dark:bg-[#131313] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 ${topbarPopoverPlacement}`}
          onPointerEnter={show}
          onPointerLeave={hide}
        >
          {/* Arrow pointing up at the pill (like the streak's); phones pin the popover under the bar instead */}
          <div aria-hidden className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white dark:bg-[#131313] border-l border-t border-gray-200 dark:border-white/10 max-sm:hidden" />
          <div className="mb-3 flex items-center gap-2">
            <CreditIcon size={18} />
            <span className="text-sm font-semibold text-gray-900 dark:text-white">AI credits</span>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div>
              <div className="flex items-baseline justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Today</dt>
                <dd className="font-medium tabular-nums text-gray-800 dark:text-gray-200">
                  {daily.remaining} / {daily.allowance}
                </dd>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gray-900 dark:bg-white"
                  style={{ width: `${(daily.remaining / Math.max(1, daily.allowance)) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">Resets in {resetsIn(daily.resetsAt)}</p>
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Bank</dt>
                <dd className="font-medium tabular-nums text-gray-800 dark:text-gray-200">
                  {bank.balance} / {bank.cap}
                </dd>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gray-900 dark:bg-white"
                  style={{ width: `${Math.min(100, (bank.balance / Math.max(1, bank.cap)) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">
                {bankHint}
              </p>
            </div>
            {limit !== null && (
              <div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-gray-500 dark:text-gray-400">Your daily bank limit</dt>
                  <dd className="font-medium tabular-nums text-gray-800 dark:text-gray-200">
                    {limitLeft} / {limit}
                  </dd>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gray-900 dark:bg-white"
                    style={{ width: `${(limitLeft / Math.max(1, limit)) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">
                  {limitLeft > 0 ? "Left to use from the bank today" : "Reached. Raise it in settings to use more."}
                </p>
              </div>
            )}
            <div className="border-t border-gray-100 pt-2.5 dark:border-white/[0.07]">
              <div className="flex items-baseline justify-between">
                <dt className="font-medium text-gray-900 dark:text-white">You can use now</dt>
                <dd className="text-sm font-semibold tabular-nums text-gray-900 dark:text-white">{spendable}</dd>
              </div>
              <p className="mt-0.5 text-[11px] text-gray-400 dark:text-gray-500">{breakdown}</p>
            </div>
          </dl>

          <Link
            href="/settings#credits"
            onClick={() => setOpen(false)}
            className="mt-3 block rounded-lg border border-gray-200 px-3 py-1.5 text-center text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/[0.04]"
          >
            Credit settings
          </Link>
        </div>
      )}
    </div>
  );
}
