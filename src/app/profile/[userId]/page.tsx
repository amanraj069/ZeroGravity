"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { DashboardLayout } from "@/components/dashboard";
import { InteractiveLink } from "@/components/InteractiveLink";
import { ShoppingBag, Settings } from "lucide-react";
import BadgeArt from "@/components/badges/BadgeArt";
import { BackButton } from "@/components/BackButton";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import ActivityGraph from "@/components/ActivityGraph";
import ProfileSkeleton from "../ProfileSkeleton";
import {
  profileService,
  PublicProfileResponse,
} from "@/services/profileService";
import {
  fetchBadgeProgress,
  BADGE_VISUALS,
  BadgeData,
} from "@/services/badgeService";
import { ProfileHero, BadgeShowcase, useAvatarSize } from "@/components/profile/ProfileCards";
import { btnPrimary } from "@/lib/ui";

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
  const avatarSize = useAvatarSize();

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
        <div className="mt-2 space-y-3 sm:mt-4 md:space-y-4">
          <div className="border border-gray-200 dark:border-white/10 p-4 sm:p-5 bg-white dark:bg-[#131313] rounded-xl">
            <h1 className="text-lg font-medium text-black dark:text-white mb-2">
              {error && error !== "User not found" ? "Couldn't load this profile" : "Profile not found"}
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {error && error !== "User not found"
                ? "Check your connection and try again."
                : "This account doesn't exist, or it was deleted."}
            </p>
            {error && error !== "User not found" && (
              <button type="button" onClick={fetchProfile} className={`${btnPrimary} mt-4`}>
                Try again
              </button>
            )}
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const { user, streakInfo } = profileData;
  // Private: the server leaves the streaks and badges out for everyone but the owner
  const locked = user.isProfilePublic === false && currentUser?.userId !== user.userId;

  // Names come from the badge list when it has loaded, else from the id ("the-guardian" → "The Guardian")
  const badgeName = (id: string) =>
    badgeData?.badges.find((b) => b.id === id)?.name ||
    id.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  // The title they picked, else their rarest badge
  const titleBadgeId = locked
    ? null
    : [user.displayBadge, user.highestBadgeId].find((id) => id && BADGE_VISUALS[id]) || null;

  return (
    <DashboardLayout>
      <div className="space-y-3 md:space-y-4 pb-12 pt-2 sm:pt-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-1 sm:mb-4">
          <div className="flex items-center gap-3">
            <BackButton className="text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors" />
            <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white">
              Profile
            </h1>
            {currentUser?.userId === user.userId && (
              <div className="flex items-center gap-2">
                <div className="flex h-8 items-center gap-1.5 px-3 border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-[#131313] rounded-lg">
                  <span className="text-sm font-semibold text-black dark:text-white">
                    {(user.points || 0).toLocaleString()}
                  </span>
                  <CurrencyIcon size={12} className="ml-0.5" />
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 sm:gap-2 w-full sm:w-auto">
            {currentUser?.userId === user.userId && (
              <InteractiveLink
                href="/shop"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 h-9 px-3.5 text-sm font-medium whitespace-nowrap text-white bg-black dark:bg-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors rounded-lg"
              >
                <ShoppingBag className="w-4 h-4 flex-shrink-0" />
                Shop
              </InteractiveLink>
            )}
            {currentUser?.userId === user.userId && (
              <InteractiveLink
                href="/settings"
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 h-9 px-3.5 text-sm font-medium whitespace-nowrap text-gray-600 dark:text-gray-300 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/[0.04] transition-colors rounded-lg"
              >
                <Settings className="w-4 h-4 flex-shrink-0" />
                Settings
              </InteractiveLink>
            )}
          </div>
        </div>

        {/* Profile card + badge showcase */}
        <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-5">
          <div className="flex lg:col-span-3 [&>section]:flex-1">
            <ProfileHero
              user={user}
              avatarSize={avatarSize}
              glowBadgeId={titleBadgeId}
              stats={
                locked
                  ? null
                  : {
                      currentStreak: streakInfo?.currentStreak ?? 0,
                      longestStreak: streakInfo?.longestStreak ?? 0,
                    }
              }
              onShare={handleShareProfile}
              copied={copied}
              title={
                titleBadgeId ? (
                  <div
                    className={`inline-flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r px-3 py-1 ${BADGE_VISUALS[titleBadgeId].bgLight} ${BADGE_VISUALS[titleBadgeId].bgDark}`}
                  >
                    <BadgeArt badgeId={titleBadgeId} className="h-4 w-4 shrink-0" />
                    <span className={`text-xs font-semibold ${BADGE_VISUALS[titleBadgeId].textColor}`}>
                      {badgeName(titleBadgeId)}
                    </span>
                  </div>
                ) : null
              }
            />
          </div>
          <div className="flex lg:col-span-2 [&>section]:flex-1">
            <BadgeShowcase
              isPrivate={locked}
              slots={[0, 1, 2].map((slot) => {
                const id = user.selectedBadges?.[slot];
                return id && BADGE_VISUALS[id] ? { id, name: badgeName(id) } : null;
              })}
            />
          </div>
        </div>

        {/* Activity Graph */}
        <ActivityGraph
          joinedDate={user.createdAt}
          userId={user.userId}
          isPrivate={locked}
          yearPicker
        />
      </div>
    </DashboardLayout>
  );
}
