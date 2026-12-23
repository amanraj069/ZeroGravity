"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/contexts/AuthContext";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { Trophy } from "lucide-react";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { CreditIcon } from "@/components/credits/CreditIcon";
import LeaderboardSkeleton from "./LeaderboardSkeleton";
import { leaderboardService, LeaderboardEntry } from "@/services/leaderboardService";
import { getBorderStyle, getAnimationClass } from "@/services/shopService";
import { framedPicture } from "@/components/borders";
import AvatarPlaceholder from "@/components/AvatarPlaceholder";

/** Weekly prizes for the top 10: coins and AI credits, by place (matches config/credits.js on the server) */
const REWARDS: Record<number, { coins: number; credits: number }> = {
  1: { coins: 1000, credits: 30 },
  2: { coins: 500, credits: 25 },
  3: { coins: 250, credits: 20 },
  4: { coins: 200, credits: 15 },
  5: { coins: 175, credits: 12 },
  6: { coins: 150, credits: 10 },
  7: { coins: 125, credits: 8 },
  8: { coins: 100, credits: 6 },
  9: { coins: 75, credits: 5 },
  10: { coins: 50, credits: 4 },
};
const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

const card =
  "overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface dark:shadow-none";
const th = "px-3 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 sm:px-5";

function formatWeek(start: string, end: string) {
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "Asia/Kolkata" });
  return `${fmt(start)} – ${fmt(end)}`;
}

function Avatar({ user }: { user: NonNullable<LeaderboardEntry["user"]> }) {
  return (
    <div
      className={`h-9 w-9 shrink-0 overflow-hidden rounded-xl sm:h-11 sm:w-11 ${getAnimationClass(user.equippedBorder || "")}`}
      style={getBorderStyle(user.equippedBorder || "default", 44)}
    >
      <div className={`relative z-20 flex h-full w-full items-center justify-center overflow-hidden ${framedPicture} bg-gray-100 dark:bg-white/10`}>
        {user.profilePicture ? (
          <Image src={user.profilePicture} alt="" width={44} height={44} className="h-full w-full object-cover" />
        ) : (
          <AvatarPlaceholder />
        )}
      </div>
    </div>
  );
}

function Table({
  entries,
  ranked,
  emptyText,
}: {
  entries: LeaderboardEntry[];
  /** false for "Not eligible": no rank, no reward */
  ranked: boolean;
  emptyText?: string;
}) {
  const router = useRouter();
  return (
    <div className={card}>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50/70 dark:border-white/[0.06] dark:bg-white/[0.02]">
              <th className={`${th} w-16 text-center sm:w-24`}>Rank</th>
              <th className={`${th} text-left`}>Member</th>
              <th className={`${th} hidden w-28 text-right sm:table-cell`}>Streak</th>
              <th className={`${th} w-20 text-right sm:w-28`}>Points</th>
              <th className={`${th} hidden w-44 text-right sm:table-cell`}>Reward</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState compact icon={Trophy} title={emptyText} />
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const user = entry.user!;
                const rank = ranked ? entry.rank ?? 0 : 0;
                const reward = REWARDS[rank];
                const streak = user.currentStreak || 0;
                return (
                  <tr
                    key={entry.userId}
                    onClick={() => router.push(`/profile/${user.userId}`)}
                    className="cursor-pointer transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-3 py-2.5 text-center sm:px-5 sm:py-3">
                      {MEDALS[rank] ? (
                        <span className="inline-block text-[28px] leading-none sm:text-[32px]" aria-label={`Rank ${rank}`}>
                          {MEDALS[rank]}
                        </span>
                      ) : (
                        <span className="text-sm tabular-nums text-gray-500 dark:text-gray-400">
                          {rank || "–"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 sm:px-5 sm:py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar user={user} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="truncate text-xs text-gray-500 dark:text-gray-400">@{user.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-gray-600 dark:text-gray-300 sm:table-cell sm:px-5">
                      {streak} {streak === 1 ? "day" : "days"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-sm font-medium tabular-nums text-gray-900 dark:text-white sm:px-5">
                      {(entry.points || 0).toLocaleString()}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3 text-right text-sm sm:table-cell sm:px-5">
                      {reward ? (
                        <span className="inline-flex items-center gap-2 font-medium tabular-nums">
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            +{reward.coins.toLocaleString()}
                            <CurrencyIcon size={13} />
                          </span>
                          {/* Wide enough for two digits, so the gems line up down the column */}
                          <span className="inline-flex min-w-[42px] items-center justify-end gap-1 text-gray-700 dark:text-gray-300">
                            +{reward.credits}
                            <CreditIcon size={14} />
                          </span>
                        </span>
                      ) : (
                        <span className="text-gray-300 dark:text-gray-600">–</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Leaderboard() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [leaderboard, setLeaderboard] = useState<{
    weekStart: string;
    weekEnd: string;
    entries: LeaderboardEntry[];
    notEligibleEntries: LeaderboardEntry[];
    notEligibleCount?: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      setLeaderboard(await leaderboardService.getWeeklyLeaderboard());
    } catch (err) {
      console.error("Failed to fetch leaderboard:", err);
      setError(err instanceof Error ? err.message : "Failed to load leaderboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !isLoggedIn) router.push("/login");
    else if (isLoggedIn) fetchLeaderboard();
  }, [isLoggedIn, authLoading, router]);

  if (authLoading || loading) return <LeaderboardSkeleton />;

  if (!isLoggedIn) {
    return <ZeroGravityLoading title="Redirecting" subtitle="Redirecting to login..." showNavigation={false} />;
  }

  if (error || !leaderboard) {
    return (
      <DashboardLayout>
        <div className="mt-2 sm:mt-4">
          <PageHeader title="Leaderboard" />
          <div className={`${card} p-4 text-center sm:p-5`}>
            <p className="text-sm font-medium text-gray-900 dark:text-white">Couldn&apos;t load the leaderboard</p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{error || "Please try again."}</p>
            <button
              onClick={fetchLeaderboard}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-gray-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
            >
              Try again
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const ranked = leaderboard.entries.filter((e) => e.user !== null);
  const notEligible = (leaderboard.notEligibleEntries || []).filter((e) => e.user !== null);
  const notEligibleCount = leaderboard.notEligibleCount ?? notEligible.length;

  return (
    <DashboardLayout>
      <div className="mt-2 mb-12 sm:mt-4">
        <PageHeader
          title="Leaderboard"
          subtitle={`This week · ${formatWeek(leaderboard.weekStart, leaderboard.weekEnd)}`}
        />

        <Table entries={ranked} ranked emptyText="No one has earned points this week yet." />
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          The top 10 each week win coins and AI credits, from 1,000 coins and 30 credits for 1st down to 50 and 4
          for 10th. Rewards arrive in your inbox and expire after 5 days. Resets every Monday.
        </p>

        {notEligible.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-1 text-base font-medium text-gray-900 dark:text-white">
              Not eligible <span className="font-normal text-gray-400 dark:text-gray-500">({notEligibleCount})</span>
            </h2>
            <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
              Members who haven&apos;t earned points this week.
            </p>
            <Table entries={notEligible} ranked={false} />
            {notEligibleCount > notEligible.length && (
              <p className="mt-3 text-center text-xs text-gray-400 dark:text-gray-500">
                Showing the {notEligible.length} newest of {notEligibleCount} members
              </p>
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
