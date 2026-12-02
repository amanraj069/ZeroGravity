"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { X, Check, Loader2 } from "lucide-react";
import { API_ENDPOINTS, apiCallWithAuth } from "@/config/api";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { PlanetHorizon, StarField } from "@/components/space/SpaceScene";

interface StreakInfo {
  currentDay: number;
  completed: boolean;
  claimed: boolean;
  isWelcomeBack?: boolean;
}

interface LoginStreakBonusProps {
  streakInfo: StreakInfo | null;
  userName: string;
  onClose: () => void;
  onClaimSuccess: (pointsAwarded?: number) => void;
}

// Progressive points: 50, 70, 95, 130, 170, 220, 265 = 1000 total
const STREAK_POINTS_BY_DAY = [50, 70, 95, 130, 170, 220, 265];
const TOTAL_POINTS = STREAK_POINTS_BY_DAY.reduce((a, b) => a + b, 0);

export default function LoginStreakBonus({
  streakInfo,
  userName,
  onClose,
  onClaimSuccess,
}: LoginStreakBonusProps) {
  const [isClaiming, setIsClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Don't show if no streak info or already claimed
  if (!streakInfo || streakInfo.currentDay === 0 || streakInfo.claimed) {
    return null;
  }

  const handleClaim = async () => {
    if (isClaiming) return; // Prevent double-clicking

    setIsClaiming(true);
    setError(null);

    try {
      const response = await apiCallWithAuth(API_ENDPOINTS.AUTH.CLAIM_STREAK_BONUS, {
        method: "POST",
      });

      const data = await response.json();

      if (data.success) {
        // Calculate points to award for animation
        const currentDayIndex = streakInfo.currentDay - 1;
        const pointsToAward = STREAK_POINTS_BY_DAY[currentDayIndex] || 0;

        // Trigger animation in parent component
        onClaimSuccess(pointsToAward);

        // Close after a short delay to show success
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setError(data.message || "Failed to claim bonus");
      }
    } catch (err) {
      console.error("Error claiming streak bonus:", err);
      setError("Network error. Please try again.");
    } finally {
      setIsClaiming(false);
    }
  };

  const currentDayIndex = streakInfo.currentDay - 1; // Convert to 0-indexed
  const pointsToAward = STREAK_POINTS_BY_DAY[currentDayIndex] || 0;
  const isWelcomeBack = streakInfo.isWelcomeBack || false;
  const isCurrentDay = streakInfo.currentDay > 0 && !streakInfo.claimed;
  const collected = STREAK_POINTS_BY_DAY.reduce((sum, p, i) => (i < streakInfo.currentDay ? sum + p : sum), 0);

  // Get welcome message based on day
  const getWelcomeMessage = () => {
    if (isWelcomeBack) {
      return `Welcome back, ${userName}! Here's a small gift for you.`;
    }
    if (streakInfo.currentDay === 1) {
      return `Hey ${userName}, thanks for signing up to ZeroGravity.`;
    }
    return `Glad you're back for day ${streakInfo.currentDay}. Keep the streak going.`;
  };

  return (
    <div className="fixed top-[53px] sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="streak-bonus-title"
        className="relative w-full max-w-3xl max-h-full overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0c0d11]"
      >
        {/* Header: the same night sky and planet as the home page */}
        <div className="relative overflow-hidden bg-[#07080c] px-6 pt-8 pb-20 text-white md:px-8">
          <StarField count={45} maxTop={75} seed={4} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24" aria-hidden>
            <PlanetHorizon />
          </div>

          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-10 text-white/50 transition-colors hover:text-white"
            aria-label="Close"
          >
            <X size={20} />
          </button>

          <div className="relative z-10">
            <p className="text-sm text-white/50">Daily login bonus</p>
            <h2 id="streak-bonus-title" className="mt-1 text-3xl font-light tracking-tight md:text-4xl">
              {streakInfo.completed ? "7-day streak complete 🎉" : `Day ${streakInfo.currentDay} of 7`}
            </h2>
            <p className="mt-2 text-sm text-white/60">{getWelcomeMessage()}</p>
          </div>
        </div>

        <div className="p-6 md:p-8">
          {/* 7 days: rows on mobile, a strip on desktop */}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-7 md:gap-3">
            {STREAK_POINTS_BY_DAY.map((points, index) => {
              const dayNumber = index + 1;
              const isPastDay = dayNumber < streakInfo.currentDay;
              const isToday = dayNumber === streakInfo.currentDay && !streakInfo.claimed;

              return (
                <motion.div
                  key={dayNumber}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 + index * 0.04 }}
                  whileHover={isToday ? { y: -3 } : undefined}
                  whileTap={isToday ? { scale: 0.97 } : undefined}
                  onClick={isToday ? handleClaim : undefined}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors md:min-h-[140px] md:flex-col md:items-stretch md:justify-between md:p-4 ${
                    isToday
                      ? "cursor-pointer border-gray-900 bg-gray-900 text-white shadow-lg dark:border-white dark:bg-white dark:text-gray-900"
                      : isPastDay
                        ? "border-emerald-500/40 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-400/[0.06]"
                        : "border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isPastDay && (
                      <Check size={14} strokeWidth={3} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span
                      className={`text-xs font-medium md:text-sm ${
                        isToday ? "opacity-80" : isPastDay ? "text-emerald-700 dark:text-emerald-300" : "text-gray-500 dark:text-gray-400"
                      }`}
                    >
                      {isToday ? "Today" : `Day ${dayNumber}`}
                    </span>
                  </div>

                  <span
                    className={`text-2xl font-semibold tabular-nums tracking-tight md:text-3xl ${
                      isToday
                        ? ""
                        : isPastDay
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-gray-400 dark:text-gray-500"
                    }`}
                  >
                    +{points}
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Error Message */}
          {error && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Today's reward, progress to 1,000, and the claim button */}
          <div className="mt-6 flex flex-col gap-5 border-t border-gray-200 pt-6 dark:border-white/10 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-4 md:justify-start">
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{isCurrentDay ? "Available now" : "Next reward"}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">
                    +{pointsToAward.toLocaleString()}
                    <CurrencyIcon size={14} className="shrink-0 !ml-1" />
                  </p>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 md:ml-8">
                  <span className="font-medium text-gray-900 dark:text-white">{collected.toLocaleString()}</span> /{" "}
                  {TOTAL_POINTS.toLocaleString()} this week
                </p>
              </div>
              <div className="mt-3 h-1.5 max-w-sm overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-emerald-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${(collected / TOTAL_POINTS) * 100}%` }}
                  transition={{ duration: 0.8, ease: "easeOut", delay: 0.3 }}
                />
              </div>
            </div>

            <button
              onClick={handleClaim}
              disabled={isClaiming}
              className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-6 text-sm font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100 md:w-auto"
            >
              {isClaiming ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Claiming...
                </>
              ) : (
                <>
                  Claim {pointsToAward.toLocaleString()}
                  <CurrencyIcon size={14} className="shrink-0" />
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
