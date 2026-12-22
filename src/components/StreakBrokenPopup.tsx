"use client";

import React, { useState } from "react";
import { X, AlertCircle, ShoppingBag, Check, ChevronDown, CalendarDays, Loader2, Ticket } from "lucide-react";
import Link from "next/link";
import { showPointsPopup } from "@/components/PointsPopup";
import { consumeTimeTravelTicket, StreakStatus } from "@/services/shopService";
import { motion, AnimatePresence } from "framer-motion";
import { StarField } from "@/components/space/SpaceScene";
import { useHoldOverlay } from "@/lib/overlayLock";

interface StreakBrokenPopupProps {
  streakStatus: StreakStatus;
  ticketCount: number;
  onClose: () => void;
  onRestoreSuccess: () => void;
}

// Missed dates arrive as YYYY-MM-DD; parse them as local days so they don't shift by a day
const formatDate = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

export default function StreakBrokenPopup({
  streakStatus,
  ticketCount,
  onClose,
  onRestoreSuccess,
}: StreakBrokenPopupProps) {
  // One auto pop-up at a time
  useHoldOverlay("streak-broken");
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const missedDates = streakStatus.missedDates ?? [];
  const [selectedDate, setSelectedDate] = useState(missedDates[0] || "");

  if (!streakStatus.canUse) return null;

  const { missedDays, previousStreak } = streakStatus;
  const hasTickets = ticketCount > 0;

  const handleUseTicket = async () => {
    if (isRestoring || !selectedDate) return;
    setIsRestoring(true);
    setError(null);
    try {
      const result = await consumeTimeTravelTicket(selectedDate);
      if (result?.success) {
        await onRestoreSuccess();
        showPointsPopup(result.data?.pointsAwarded);
        // Notify StreakIcon in navbar to refresh
        window.dispatchEvent(new Event("streak-updated"));
        if (result.data?.remainingGap === 0) {
          // Fully restored: show the success state, then close
          setRestored(true);
          setTimeout(() => onClose(), 2500);
        } else {
          // Partially bridged: close; the parent re-checks and shows the popup again if needed
          onClose();
        }
      } else setError(result?.message || "Failed to restore streak");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsRestoring(false);
    }
  };

  const missedText =
    missedDays === 1 ? "You missed yesterday" : `You missed the last ${missedDays} days`;

  return (
    <div className="fixed top-14 sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm px-[10vw] py-4 sm:p-4">
      {/* Backdrop click closes */}
      <div className="absolute inset-0" onClick={onClose} aria-hidden />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="streak-risk-title"
        className="relative w-full max-w-md max-h-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0c0c0c]"
      >
        {/* Header: the same night sky as the daily bonus popup */}
        <div className="relative overflow-hidden bg-[#07080c] px-6 pt-7 pb-6 text-white dark:border-b dark:border-white/10">
          <StarField count={30} maxTop={90} seed={7} />

          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-10 text-white/50 transition-colors hover:text-white"
            aria-label="Close"
          >
            <X size={20} />
          </button>

          <div className="relative z-10 pr-8">
            <p className="text-sm text-white/50">{restored ? "Time Travel" : "Streak at risk"}</p>
            <h2 id="streak-risk-title" className="mt-1 text-2xl font-light tracking-tight md:text-3xl">
              {restored ? "Streak restored" : `Save your ${previousStreak}-day streak`}
            </h2>
            <p className="mt-2 text-sm text-white/60">
              {restored
                ? `Your ${previousStreak}-day streak is back on track.`
                : `${missedText}. A Time Travel ticket fills the gap before it resets.`}
            </p>
          </div>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait" initial={false}>
            {restored ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Check size={18} strokeWidth={2.25} />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {formatDate(selectedDate)} is filled in. Keep going today to grow it.
                </p>
              </motion.div>
            ) : (
              <motion.div key="main" exit={{ opacity: 0 }}>
                {hasTickets ? (
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <label htmlFor="streak-bridge-date" className="text-sm font-medium text-gray-900 dark:text-white">
                        Day to fix
                      </label>
                      <span className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                        <Ticket size={13} />
                        {ticketCount} ticket{ticketCount !== 1 ? "s" : ""} left
                      </span>
                    </div>

                    {missedDates.length > 1 ? (
                      <div className="relative">
                        <select
                          id="streak-bridge-date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-gray-200 bg-white pl-10 pr-10 text-sm text-gray-900 outline-none transition-colors focus:border-gray-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-white dark:focus:border-white/30"
                        >
                          {missedDates.map((date) => (
                            <option key={date} value={date} className="bg-white dark:bg-[#0c0c0c]">
                              {formatDate(date)}
                            </option>
                          ))}
                        </select>
                        <CalendarDays
                          size={16}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <ChevronDown
                          size={16}
                          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                      </div>
                    ) : (
                      <div
                        id="streak-bridge-date"
                        className="flex h-10 items-center gap-2.5 rounded-lg border border-gray-200 bg-gray-50 px-3.5 text-sm text-gray-900 dark:border-white/10 dark:bg-white/[0.03] dark:text-white"
                      >
                        <CalendarDays size={16} className="shrink-0 text-gray-400" />
                        {selectedDate ? formatDate(selectedDate) : "No day to fix"}
                      </div>
                    )}

                    {missedDays > 1 && (
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                        Each ticket fills one day. Fix all {missedDays} to keep the streak.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Ticket size={17} strokeWidth={1.75} />
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      You don&apos;t have any tickets left. Buy one in the shop, then come back to fix the missed day.
                    </p>
                  </div>
                )}

                {error && (
                  <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                    <AlertCircle size={15} className="shrink-0" />
                    {error}
                  </div>
                )}

                {/* Actions */}
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    onClick={onClose}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-gray-200 px-5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]"
                  >
                    Not now
                  </button>

                  {hasTickets ? (
                    <button
                      onClick={handleUseTicket}
                      disabled={isRestoring || !selectedDate}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 text-sm font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                    >
                      {isRestoring ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Restoring...
                        </>
                      ) : (
                        <>
                          <Ticket size={16} />
                          Use 1 ticket
                        </>
                      )}
                    </button>
                  ) : (
                    <Link
                      href="/shop"
                      onClick={onClose}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 text-sm font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                    >
                      <ShoppingBag size={16} />
                      Go to Shop
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
