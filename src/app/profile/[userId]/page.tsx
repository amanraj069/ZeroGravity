"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { DashboardLayout } from "@/components/dashboard";
import { InteractiveLink } from "@/components/InteractiveLink";
import Image from "next/image";
import { Flame, ShoppingBag, Share2, Settings } from "lucide-react";
import BadgeArt from "@/components/badges/BadgeArt";
import { ShowcaseBadge } from "@/components/badges/BadgeSparkles";
import { BackButton } from "@/components/BackButton";
import ActivityGraph from "@/components/ActivityGraph";
import ProfileSkeleton from "../ProfileSkeleton";
import {
  profileService,
  PublicProfileResponse,
} from "@/services/profileService";
import { getBorderStyle, getAnimationClass } from "@/services/shopService";
import {
  fetchBadgeProgress,
  BADGE_VISUALS,
  BadgeData,
} from "@/services/badgeService";

export default function PublicProfile() {
  const { user: currentUser, isLoggedIn, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const userId = params?.userId as string;

  const [profileData, setProfileData] = useState<PublicProfileResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [badgeData, setBadgeData] = useState<BadgeData | null>(null);
  const [copied, setCopied] = useState(false);
  const [avatarSize, setAvatarSize] = useState(128);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setAvatarSize(96); // mobile: w-24
      } else if (window.innerWidth < 1024) {
        setAvatarSize(144); // tablet: md:w-36
      } else {
        setAvatarSize(208); // desktop: lg:w-52
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const fetchProfile = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);
    try {
      const data = await profileService.getPublicProfile(userId);
      setProfileData(data);
    } catch (err) {
      console.error("Failed to fetch profile:", err);
      setError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn && userId) {
      fetchProfile();
      fetchBadgeProgress().then(setBadgeData);
    }
  }, [isLoggedIn, authLoading, userId, router, fetchProfile]);

  const handleShareProfile = async () => {
    if (!userId) return;
    const profileUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy profile link:", err);
    }
  };

  if (authLoading || loading) {
    return (
      <DashboardLayout>
        <ProfileSkeleton own={false} />
      </DashboardLayout>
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

  if (error || !profileData) {
    return (
      <DashboardLayout>
        <div className="mt-2 space-y-3 md:space-y-4">
          <div className="border border-gray-200 dark:border-white/10 p-4 md:p-6 bg-white dark:bg-[#18181b] rounded-xl">
            <h1 className="text-xl md:text-2xl font-semibold text-black dark:text-white mb-2">
              Profile Not Found
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {error || "The user profile you're looking for doesn't exist."}
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const { user, streakInfo } = profileData;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };


  const activeCount = streakInfo?.totalActiveTasks ?? 0;
  const doneToday = streakInfo?.completedToday ?? 0;

  return (
    <DashboardLayout>
      <div className="space-y-3 md:space-y-4 pb-12 pt-2 lg:pt-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2 lg:mb-6">
          <div className="flex items-center gap-3">
            <BackButton className="text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors" />
            <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white">
              Profile
            </h1>
            {currentUser?.userId === user.userId && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1 border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-[#18181b] rounded-lg">
                  <span className="text-sm font-semibold text-black dark:text-white">
                    {(user.points || 0).toLocaleString()}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    points
                  </span>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 sm:gap-2 w-full sm:w-auto">
            {currentUser?.userId === user.userId && (
              <InteractiveLink
                href="/shop"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-black dark:bg-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors rounded-lg"
              >
                <ShoppingBag className="w-3 h-3 flex-shrink-0" />
                Shop
              </InteractiveLink>
            )}
            {currentUser?.userId === user.userId && (
              <InteractiveLink
                href="/settings"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/[0.04] transition-colors rounded-lg"
              >
                <Settings className="w-3 h-3 flex-shrink-0" />
                Settings
              </InteractiveLink>
            )}
          </div>
        </div>

        {/* Top Sections: 60% / 40% Split */}
        <div className="flex flex-col lg:flex-row gap-3 md:gap-4 mb-4">
          {/* Left Section (60%) */}
          <div className="w-full lg:w-[60%] border border-gray-200 dark:border-white/10 p-4 md:p-6 bg-white dark:bg-[#18181b] relative flex flex-col justify-center rounded-xl">
            <button
              onClick={handleShareProfile}
              className="absolute top-4 right-4 md:top-6 md:right-6 w-8 h-8 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:text-black dark:hover:text-white border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors rounded-lg z-10 group p-0"
              title="Share profile link"
            >
              <Share2 className="w-3.5 h-3.5 m-0" />
              {copied && (
                <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black text-[10px] px-2 py-1 rounded whitespace-nowrap z-20">
                  Copied!
                </span>
              )}
            </button>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 md:gap-4 w-full h-full relative">
              <div className="flex flex-row items-center gap-4 md:gap-6 lg:gap-8 w-full">
                {/* Profile Picture */}
                <div className="relative group flex-shrink-0">
                  <div
                    className={`w-24 h-24 md:w-36 md:h-36 lg:w-52 lg:h-52 overflow-hidden bg-transparent flex items-center justify-center shrink-0 rounded-xl ${getAnimationClass(
                      user.equippedBorder || "",
                    )}`}
                    style={getBorderStyle(user.equippedBorder || "default", avatarSize)}
                  >
                    <div className="relative z-20 w-full h-full flex items-center justify-center overflow-hidden rounded-lg bg-gray-200 dark:bg-white/10">
                      {user.profilePicture ? (
                        <Image
                          src={user.profilePicture}
                          alt={`${user.firstName} ${user.lastName}`}
                          width={208}
                          height={208}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-3xl md:text-5xl font-light text-gray-400 dark:text-gray-500">
                          {user.firstName.charAt(0).toUpperCase()}
                          {user.lastName.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Name and Username */}
                <div className="flex-1 min-w-0 pr-10 text-left flex flex-col justify-center h-full">
                  <div className="flex flex-col gap-2.5 items-start">
                    <h2 className="max-w-full text-lg md:text-2xl lg:text-3xl font-bold text-black dark:text-white truncate">
                      {user.firstName} {user.lastName}
                    </h2>
                    {user.highestBadgeId && BADGE_VISUALS[user.highestBadgeId] && (
                      <div className="flex">
                        <div
                          className={`inline-flex flex-shrink-0 items-center gap-2 px-3 py-1 bg-gradient-to-r ${BADGE_VISUALS[user.highestBadgeId].bgLight} ${BADGE_VISUALS[user.highestBadgeId].bgDark} rounded-full whitespace-nowrap`}
                          title={`Highest Badge: ${user.highestBadgeId}`}
                        >
                          <BadgeArt badgeId={user.highestBadgeId} className="h-4 w-4 shrink-0" />
                          <span
                            className={`text-xs font-semibold ${BADGE_VISUALS[user.highestBadgeId].textColor}`}
                          >
                            {badgeData?.badges.find(
                              (b) => b.id === user.highestBadgeId,
                            )?.name ||
                              user.highestBadgeId
                                .replace(/-/g, " ")
                                .replace(/\b\w/g, (l) => l.toUpperCase())}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                    @{user.username}
                  </p>

                  {/* Task counts below username, one quiet line (hidden on mobile) */}
                  <div className="mt-5 hidden items-center gap-3 text-sm text-gray-500 dark:text-gray-400 sm:flex">
                    <span>
                      <span className="font-semibold tabular-nums text-gray-900 dark:text-white">{activeCount}</span> active {activeCount === 1 ? "task" : "tasks"}
                    </span>
                    <span className="h-3.5 w-px bg-gray-200 dark:bg-white/10" aria-hidden />
                    <span>
                      <span className="font-semibold tabular-nums text-gray-900 dark:text-white">{doneToday}</span> done today
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Section (40%) - Badges & Streak */}
          <div className="w-full lg:w-[40%] flex flex-col gap-3 md:gap-4 justify-between">
            {/* Badges Strip */}
            <div className="flex-1 relative border border-gray-200 dark:border-white/10 p-3 bg-white dark:bg-white/[0.03] overflow-hidden hover:border-gray-400 dark:hover:border-white/20 transition-all group flex flex-col justify-center rounded-xl">
              <div className="flex items-center justify-between mb-2 w-full">
                <div className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  Badges
                </div>
              </div>
              <div className="flex items-stretch gap-2 h-full">
                {[0, 1, 2].map((slot) => {
                  const badgeId = user.selectedBadges?.[slot];
                  const badgeVisual = badgeId ? BADGE_VISUALS[badgeId] : null;

                  // Fallback name if badgeData is still loading
                  const badgeName =
                    badgeData?.badges.find((b) => b.id === badgeId)?.name ||
                    (badgeId
                      ? badgeId
                        .replace(/-/g, " ")
                        .replace(/\b\w/g, (l) => l.toUpperCase())
                      : "");

                  return (
                    <div
                      key={slot}
                      className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-1.5 sm:gap-2 p-2 sm:p-3 md:p-4 border transition-all bg-white dark:bg-[#18181b] shadow-sm rounded-xl relative min-h-[90px] sm:min-h-[110px] md:min-h-[120px]
                        ${badgeId ? "border-gray-200 dark:border-white/10" : "border-dashed border-gray-300 dark:border-white/10 opacity-40"}`}
                    >
                      {badgeId && badgeVisual ? (
                        <>
                          <ShowcaseBadge badgeId={badgeId} className="h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16" />
                          <div className="text-center w-full overflow-hidden">
                            <div className="text-[11px] sm:text-xs font-medium text-gray-900 dark:text-white truncate">
                              {badgeName}
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1.5 sm:gap-2 w-full h-full">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-lg bg-gray-50 dark:bg-[#050b14]/50 flex items-center justify-center border border-gray-200 dark:border-white/10 shrink-0">
                            <div className="w-2 h-2 rounded-full bg-gray-300 dark:bg-white/10" />
                          </div>
                          <div className="text-[11px] sm:text-xs font-medium text-gray-400 dark:text-gray-500">
                            Empty
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Streak Grid 2 Columns */}
            <div className="grid grid-cols-2 gap-3 h-auto">
              {/* Current Streak */}
              <div className="relative flex flex-col justify-center overflow-hidden rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm dark:border-white/10 dark:bg-[#18181b] dark:shadow-none md:p-3">
                <div className="relative z-10 flex items-center justify-between w-full">
                  <div className="text-xs md:text-sm font-medium text-gray-500 dark:text-gray-400">
                    <span className="md:hidden">Current<br />Streak</span>
                    <span className="hidden md:inline">Current Streak</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="text-xl md:text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">
                      {streakInfo?.currentStreak ?? 0}
                    </div>
                    <div className="relative flex items-center justify-center">
                      <Flame className="w-5 h-5 md:w-6 md:h-6 text-orange-500" fill="url(#orangeFirePublic)" strokeWidth={1.5} />
                      <svg width="0" height="0" className="absolute">
                        <defs>
                          <linearGradient id="orangeFirePublic" x1="0%" y1="100%" x2="0%" y2="0%">
                            <stop offset="0%" stopColor="#f97316" />
                            <stop offset="50%" stopColor="#ef4444" />
                            <stop offset="100%" stopColor="#fbbf24" />
                          </linearGradient>
                        </defs>
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
              {/* Highest Streak */}
              <div className="relative flex flex-col justify-center overflow-hidden rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm dark:border-white/10 dark:bg-[#18181b] dark:shadow-none md:p-3">
                <div className="relative z-10 flex items-center justify-between w-full">
                  <div className="text-xs md:text-sm font-medium text-gray-500 dark:text-gray-400">
                    <span className="md:hidden">Highest<br />Streak</span>
                    <span className="hidden md:inline">Highest Streak</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="text-xl md:text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">
                      {streakInfo?.longestStreak ?? 0}
                    </div>
                    <div className="relative flex items-center justify-center">
                      <Flame className="w-5 h-5 md:w-6 md:h-6 text-purple-500" fill="url(#purpleFirePublic)" strokeWidth={1.5} />
                      <svg width="0" height="0" className="absolute">
                        <defs>
                          <linearGradient id="purpleFirePublic" x1="0%" y1="100%" x2="0%" y2="0%">
                            <stop offset="0%" stopColor="#9333ea" />
                            <stop offset="50%" stopColor="#d946ef" />
                            <stop offset="100%" stopColor="#ec4899" />
                          </linearGradient>
                        </defs>
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Activity Graph */}
        <ActivityGraph
          joinedDate={user.createdAt}
          userId={user.userId}
          isPrivate={!user.isProfilePublic && currentUser?.userId !== user.userId}
        />

        {/* Profile Details Card */}
        <div className="border border-gray-200 dark:border-white/10 p-4 md:p-6 bg-white dark:bg-[#18181b] rounded-xl">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Role
                </label>
                <div className="text-sm text-black dark:text-white capitalize">
                  {user.role}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Subscription
                </label>
                <span
                  className={`inline-block px-2.5 py-0.5 text-xs rounded-full font-semibold capitalize ${user.subscription === "pro"
                    ? "bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 shadow-[0_0_8px_rgba(245,158,11,0.1)]"
                    : "bg-gray-100 dark:bg-white/10 text-gray-800 dark:text-gray-300"
                    }`}
                >
                  {user.subscription}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Member Since
                </label>
                <div className="text-sm text-black dark:text-white">
                  {formatDate(user.createdAt)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Account Status
                </label>
                <span
                  className={`inline-block px-2 py-0.5 text-xs rounded-full ${user.isActive
                    ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400"
                    : "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400"
                    }`}
                >
                  {user.isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
