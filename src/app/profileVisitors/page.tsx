"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { DashboardLayout } from "@/components/dashboard";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Eye, Lock, RotateCw } from "lucide-react";
import {
  profileVisitorsService,
  ProfileVisitor,
} from "@/services/profileVisitorsService";
import { BackButton } from "@/components/BackButton";
import { getBorderStyle, getAnimationClass } from "@/services/shopService";

export default function ProfileVisitors() {
  const { isLoggedIn, isLoading: authLoading, user } = useAuth();
  const router = useRouter();
  const [visitors, setVisitors] = useState<ProfileVisitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn && user?.subscription === "pro") {
      fetchVisitors();
    } else if (isLoggedIn && user?.subscription !== "pro") {
      setError("Pro subscription required");
      setLoading(false);
    }
  }, [isLoggedIn, authLoading, user, router]);

  const fetchVisitors = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await profileVisitorsService.getProfileVisitors();
      setVisitors(data.visitors);
    } catch (err) {
      console.error("Failed to fetch profile visitors:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load profile visitors",
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) {
      return "Just now";
    } else if (diffMins < 60) {
      return `${diffMins} ${diffMins === 1 ? "minute" : "minutes"} ago`;
    } else if (diffHours < 24) {
      return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
    } else if (diffDays < 7) {
      return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
      });
    }
  };

  if (authLoading || loading) {
    return (
      <ZeroGravityLoading
        title="Loading Profile Visitors"
        subtitle="Fetching profile visitors..."
        showNavigation={false}
      />
    );
  }

  if (!isLoggedIn) {
    return (
      <ZeroGravityLoading
        title="Redirecting"
        subtitle="Redirecting to login..."
        showNavigation={false}
      />
    );
  }

  const header = (
    <div className="mb-6 flex items-center gap-3">
      <BackButton />
      <div>
        <h1 className="text-xl font-light leading-none text-black dark:text-white sm:text-3xl">Profile visitors</h1>
        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">People who viewed your profile</p>
      </div>
    </div>
  );

  const notice = (icon: React.ReactNode, title: string, text: string, action?: React.ReactNode) => (
    <DashboardLayout>
      <div className="mt-4">
        {header}
        <div className="flex flex-col items-center rounded-2xl border border-gray-200 bg-white px-6 py-14 text-center dark:border-white/10 dark:bg-[#18181b]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-300">
            {icon}
          </div>
          <h2 className="mt-4 text-sm font-semibold text-gray-900 dark:text-white">{title}</h2>
          <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">{text}</p>
          {action}
        </div>
      </div>
    </DashboardLayout>
  );

  if (user?.subscription !== "pro") {
    return notice(
      <Lock className="h-4 w-4" />,
      "Pro feature",
      "Upgrade to Pro to see who viewed your profile.",
    );
  }

  if (error && visitors.length === 0) {
    return notice(
      <Eye className="h-4 w-4" />,
      "Couldn't load visitors",
      error,
      <button
        onClick={fetchVisitors}
        className="mt-5 flex h-9 items-center gap-2 rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
      >
        <RotateCw className="h-3.5 w-3.5" />
        Try again
      </button>,
    );
  }

  // Skip entries whose visitor account no longer exists
  const rows = visitors.filter((v) => v.visitor);
  const totalVisits = rows.reduce((n, v) => n + (v.visitCount || 0), 0);

  return (
    <DashboardLayout>
      <div className="mt-4">
        {header}

        {rows.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-gray-200 bg-white px-6 py-14 text-center dark:border-white/10 dark:bg-[#18181b]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-300">
              <Eye className="h-4 w-4" />
            </div>
            <h2 className="mt-4 text-sm font-semibold text-gray-900 dark:text-white">No visitors yet</h2>
            <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
              When someone opens your profile, they&apos;ll show up here.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between px-1 text-xs text-gray-500 dark:text-gray-400">
              <span>
                {rows.length} {rows.length === 1 ? "person" : "people"}
              </span>
              <span className="tabular-nums">
                {totalVisits} {totalVisits === 1 ? "visit" : "visits"}
              </span>
            </div>
            <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white dark:divide-white/[0.06] dark:border-white/10 dark:bg-[#18181b]">
              {rows.map((item) => {
                const visitor = item.visitor;
                return (
                  <li key={visitor.userId}>
                    <Link
                      href={`/profile/${visitor.userId}`}
                      className="group flex items-center gap-3 px-3 py-3 transition-colors first:rounded-t-2xl hover:bg-gray-50 dark:hover:bg-white/[0.03] sm:gap-4 sm:px-5 sm:py-4"
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl sm:h-12 sm:w-12 ${getAnimationClass(
                          visitor.equippedBorder || "",
                        )}`}
                        style={getBorderStyle(visitor.equippedBorder || "default", 48)}
                      >
                        <div className="relative z-20 flex h-full w-full items-center justify-center overflow-hidden rounded-lg bg-gray-200 dark:bg-gray-700">
                          {visitor.profilePicture ? (
                            <Image
                              src={visitor.profilePicture}
                              alt={`${visitor.firstName} ${visitor.lastName}`}
                              width={48}
                              height={48}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                              {visitor.firstName?.charAt(0).toUpperCase()}
                              {visitor.lastName?.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-gray-900 dark:text-white">
                          {visitor.firstName} {visitor.lastName}
                        </div>
                        <div className="truncate text-xs text-gray-500 dark:text-gray-400">@{visitor.username}</div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="text-sm font-medium tabular-nums text-gray-900 dark:text-white">
                          {item.visitCount} {item.visitCount === 1 ? "visit" : "visits"}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{formatDate(item.lastVisited)}</div>
                      </div>

                      <ChevronRight className="hidden h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500 dark:text-gray-600 dark:group-hover:text-gray-400 sm:block" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
