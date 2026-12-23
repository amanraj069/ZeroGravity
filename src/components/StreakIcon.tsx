"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Flame } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  dailyTasksService,
  DailyTasksAnalytics,
} from "@/services/dailyTasksService";
import Link from "next/link";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import StreakFlame from "@/components/StreakFlame";
import { announcePopover, topbarPopoverArrow, topbarPopoverPlacement, useClosesWithOtherPopovers } from "@/lib/topbarPopover";

export default function StreakIcon() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const [analytics, setAnalytics] = useState<DailyTasksAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchStreakInfo = useCallback(async () => {
    try {
      const data = await dailyTasksService.getStreakInfo();
      setAnalytics(data);
    } catch (error) {
      if (error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests"))) {
        // Silently ignore rate limit errors during background polling
      } else {
        console.error("Error fetching streak info:", error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isLoggedIn) {
      fetchStreakInfo();
      // The streak only changes when the user acts, and those components fire
      // streak-updated (e.g. DailyTasks, Shop), so no tight polling is needed
      const handleStreakUpdated = () => fetchStreakInfo();
      window.addEventListener("streak-updated", handleStreakUpdated);
      return () => {
        window.removeEventListener("streak-updated", handleStreakUpdated);
      };
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isLoggedIn, fetchStreakInfo]);

  // Safety net for changes no event covers (e.g. the day rolling over)
  useVisibleInterval(
    fetchStreakInfo,
    !authLoading && isLoggedIn ? 10 * 60 * 1000 : null,
  );

  // Close tooltip on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        tooltipRef.current &&
        !tooltipRef.current.contains(event.target as Node)
      ) {
        setShowTooltip(false);
      }
    };

    if (showTooltip) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showTooltip]);

  // Opening this closes the other top bar popovers, and theirs close this
  useEffect(() => {
    if (showTooltip) announcePopover("streak");
  }, [showTooltip]);
  const closeNow = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setShowTooltip(false);
  }, []);
  useClosesWithOtherPopovers("streak", showTooltip, closeNow);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (loading || !analytics) return null;

  const currentStreak = analytics.currentStreak;
  const allCompletedToday =
    (analytics.totalActiveTasks > 0 || !!analytics.coveredToday) &&
    analytics.completedToday >= analytics.totalActiveTasks;
  const hasActiveTasks = analytics.totalActiveTasks > 0;
  const someCompletedToday = analytics.completedToday > 0;

  // Determine fire state:
  // 1. All tasks completed today, or a Future Voyager covers it → full fire (filled with gradient)
  // 2. Some tasks completed but not all → partial fire (warm outline)
  // 3. No tasks completed today → cold fire (gray outline)
  // 4. No active tasks → neutral fire (gray outline, no urgency)
  const isFireActive = allCompletedToday;
  const isPartiallyActive = someCompletedToday && !allCompletedToday && hasActiveTasks;

  let flameState: "active" | "partial" | "inactive" = "inactive";
  let countColorClass = "text-gray-500 dark:text-gray-400";
  let headerFlameColorClass = "text-gray-400";
  if (isFireActive) {
    flameState = "active";
    countColorClass = "text-orange-500 dark:text-orange-400";
    headerFlameColorClass = "text-orange-500";
  } else if (isPartiallyActive) {
    flameState = "partial";
    countColorClass = "text-amber-600 dark:text-amber-500";
    headerFlameColorClass = "text-amber-500";
  }

  let todayColorClass = "text-gray-400 dark:text-gray-500";
  if (allCompletedToday) {
    todayColorClass = "text-green-600 dark:text-green-400";
  } else if (hasActiveTasks) {
    todayColorClass = "text-gray-700 dark:text-gray-300";
  }

  let todayLabel = "No tasks set";
  if (hasActiveTasks) {
    todayLabel = `${analytics.completedToday}/${analytics.totalActiveTasks} tasks`;
  } else if (allCompletedToday) {
    todayLabel = "Covered";
  }

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setShowTooltip(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setShowTooltip(false);
    }, 200);
  };

  return (
    <div
      ref={tooltipRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="relative">
      <Link
        href="/dashboard/goals"
        data-tour="streak"
        className="streak-icon-btn relative flex items-center gap-1 p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.04]"
        aria-label={`${currentStreak} day streak`}
        onClick={() => setShowTooltip(false)}
      >
        {/* Fire Icon */}
        <div className="relative">
          {isFireActive && (
            <div className="absolute inset-0 streak-glow rounded-full" />
          )}
          <StreakFlame
            state={flameState}
            className="h-5 w-5"
          />
        </div>

        {/* Streak Count */}
        <span
          className={`text-[13px] font-bold tabular-nums leading-none transition-colors duration-300 sm:text-xs ${countColorClass}`}
        >
          {currentStreak}
        </span>
      </Link>

      {showTooltip && <div aria-hidden className={`streak-tooltip-enter ${topbarPopoverArrow}`} />}
      </div>

      {/* Tooltip */}
      {showTooltip && (
        <div
          className={`w-52 max-sm:w-[min(18rem,60vw)] bg-white dark:bg-surface border border-gray-200 dark:border-white/10 shadow-xl p-3 rounded-xl streak-tooltip-enter ${topbarPopoverPlacement}`}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="relative">
            {/* Streak Header */}
            <div className="flex items-center gap-2 mb-2.5">
              <Flame
                className={`w-4 h-4 ${headerFlameColorClass}`}
                fill={isFireActive ? "currentColor" : "none"}
              />
              <span className="text-sm font-semibold text-black dark:text-white">
                {currentStreak} Day Streak
              </span>
            </div>

            {/* Stats */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">Today</span>
                <span
                  className={`font-medium ${todayColorClass}`}
                >
                  {todayLabel}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 dark:text-gray-400">
                  Best streak
                </span>
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  {analytics.longestStreak} days
                </span>
              </div>
            </div>

            {/* Progress bar for today */}
            {hasActiveTasks && (
              <div className="mt-2.5">
                <div className="w-full h-1 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 rounded-full ${allCompletedToday
                      ? "bg-green-500"
                      : "bg-amber-500"
                      }`}
                    style={{
                      width: `${Math.min(
                        (analytics.completedToday / analytics.totalActiveTasks) *
                        100,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
