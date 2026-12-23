"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCredits } from "@/hooks/useCredits";
import { usePreferences } from "@/lib/preferences";
import { CreditIcon } from "./CreditIcon";
import { BankBar, BankLimitNote, bankLimitOf } from "./BankMeter";
import { announcePopover, topbarPopoverArrow, topbarPopoverPlacement, useClosesWithOtherPopovers } from "@/lib/topbarPopover";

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
  // Where the number in the top bar comes from, in words
  let breakdown: string;
  if (!settings.useBank) breakdown = "Today's credits only. Bank use is turned off.";
  else if (bank.balance === 0) breakdown = "From today's credits. Your bank is empty.";
  else breakdown = `${daily.remaining} from today + ${bank.availableToday} from the bank`;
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
  // Under a daily limit the limit's own line says enough, unless the bank is full
  let bankHint: string | null = null;
  if (bank.balance >= bank.cap) bankHint = "Full: new rewards past the cap are lost";
  else if (bankLimitOf(data) === null) bankHint = "Fills from rewards you claim";

  return (
    <div ref={ref} onPointerEnter={show} onPointerLeave={hide}>
      <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`${spendable} AI credits available`}
        data-tour="credits"
        className="flex items-center gap-1.5 rounded-lg p-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.04]"
      >
        <CreditIcon size={18} title="" />
        <span className="text-[13px] font-bold tabular-nums leading-none text-gray-700 dark:text-gray-200 sm:text-xs">
          {spendable}
        </span>
      </button>

      {open && <div aria-hidden className={`streak-tooltip-enter ${topbarPopoverArrow}`} />}
      </div>
      {open && (
        <div
          role="dialog"
          aria-label="AI credits"
          className={`streak-tooltip-enter w-64 max-sm:w-[min(20rem,70vw)] rounded-xl border border-gray-200 bg-white p-3.5 shadow-xl dark:border-white/10 dark:bg-surface ${topbarPopoverPlacement}`}
          onPointerEnter={show}
          onPointerLeave={hide}
        >
          <div className="mb-3 flex items-center gap-2">
            <CreditIcon size={18} title="" />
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
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-gray-200/70 dark:bg-white/[0.08]">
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
              <div className="mt-1.5">
                <BankBar data={data} />
              </div>
              <BankLimitNote data={data} className="mt-1.5 text-[11px]" />
              {bankHint && <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">{bankHint}</p>}
            </div>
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
