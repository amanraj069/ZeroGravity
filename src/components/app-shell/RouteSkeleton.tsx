"use client";

import { DashboardLayout } from "@/components/dashboard";
import DashboardSkeleton from "@/app/dashboard/DashboardSkeleton";
import GoalsSkeleton from "@/components/goals/GoalsSkeleton";
import NotesSkeleton from "@/app/dashboard/notes/NotesSkeleton";
import QuizzesSkeleton from "@/components/quizzes/QuizzesSkeleton";
import AcademiaSkeleton from "@/components/academia/AcademiaSkeleton";
import LeaderboardSkeleton from "@/app/leaderboard/LeaderboardSkeleton";
import ProfileSkeleton from "@/app/profile/ProfileSkeleton";
import BadgesSkeleton from "@/app/badges/BadgesSkeleton";
import ShopSkeleton from "@/app/shop/ShopSkeleton";
import SettingsSkeleton from "@/app/settings/SettingsSkeleton";
import HelpSkeleton, { GuideSkeleton } from "@/components/help/HelpSkeleton";
import { usePreferences } from "@/lib/preferences";

/** Plain blocks for pages without a skeleton of their own */
function GenericSkeleton() {
  const block = "rounded-xl bg-gray-200/70 dark:bg-white/[0.05]";
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-4 py-6 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading page">
      <div className={`h-8 w-48 ${block}`} />
      <div className={`mt-3 h-4 w-72 max-w-full ${block}`} />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`h-36 ${block}`} />
        ))}
      </div>
    </div>
  );
}

/**
 * What the shell shows the moment a link is clicked, until that page arrives: the page's own
 * loading skeleton, wrapped the same way the page wraps it, so nothing jumps when it loads.
 */
export default function RouteSkeleton({ path }: { path: string }) {
  const { tasksDefaultView } = usePreferences();

  // Someone else's profile
  if (path.startsWith("/profile/")) {
    return (
      <DashboardLayout>
        <ProfileSkeleton own={false} />
      </DashboardLayout>
    );
  }

  if (path.startsWith("/help/")) return <GuideSkeleton />;

  switch (path) {
    case "/dashboard":
      return (
        <DashboardLayout>
          <DashboardSkeleton />
        </DashboardLayout>
      );
    case "/dashboard/goals":
      return (
        <div className="bg-transparent flex-1 pb-12">
          <GoalsSkeleton mode={tasksDefaultView === "goals" ? "goals" : "daily"} />
        </div>
      );
    case "/dashboard/notes":
      return <NotesSkeleton />;
    case "/dashboard/quizzes":
      return <QuizzesSkeleton />;
    case "/dashboard/academia":
      return <AcademiaSkeleton />;
    case "/leaderboard":
      return <LeaderboardSkeleton />;
    case "/profile":
      return (
        <DashboardLayout>
          <ProfileSkeleton />
        </DashboardLayout>
      );
    case "/badges":
      return <BadgesSkeleton />;
    case "/shop":
      return <ShopSkeleton />;
    case "/settings":
      return (
        <DashboardLayout>
          <SettingsSkeleton />
        </DashboardLayout>
      );
    case "/help":
      return <HelpSkeleton />;
    default:
      return <GenericSkeleton />;
  }
}
