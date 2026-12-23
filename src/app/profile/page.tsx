"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { API_ENDPOINTS, apiCallWithAuth } from "@/config/api";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { DashboardLayout } from "@/components/dashboard";
import { InteractiveLink } from "@/components/InteractiveLink";
import ProfileSkeleton from "./ProfileSkeleton";
import {
  Camera,
  ShoppingBag,
  Palette,
  Eye,
  X,
  Settings,
  Loader2,
  Check,
} from "lucide-react";
import ActivityGraph from "@/components/ActivityGraph";
import EmptyState from "@/components/ui/EmptyState";
import {
  getUserBorders,
  equipBorder,
  Border,
} from "@/services/shopService";
import { BorderPreview } from "@/components/borders";
import PhotoEditor from "@/components/PhotoEditor";
import BadgeArt, { compareRarity } from "@/components/badges/BadgeArt";
import {
  fetchBadgeProgress,
  getDefaultSelectedBadges,
  getHighestBadge,
  getSelectedBadges,
  saveSelectedBadges,
  getDisplayBadge,
  saveDisplayBadge,
  BADGE_VISUALS,
  BadgeData,
} from "@/services/badgeService";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import {
  ProfileHero,
  BadgeShowcase,
  NextBadges,
  BadgeCollection,
  useAvatarSize,
} from "@/components/profile/ProfileCards";

interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  totalActiveTasks: number;
  completedToday: number;
}

export default function Profile() {
  const { showToast } = useToast();
  const {
    user,
    isLoggedIn,
    isLoading: authLoading,
    setUser,
    refreshPoints,
  } = useAuth();
  const router = useRouter();
  const [streakInfo, setStreakInfo] = useState<StreakInfo | null>(null);
  const [streakLoading, setStreakLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showBorderPicker, setShowBorderPicker] = useState(false);
  const [userBorders, setUserBorders] = useState<Border[]>([]);
  const [equipping, setEquipping] = useState(false);
  const [showPhotoEditor, setShowPhotoEditor] = useState(false);
  const [isLoadingBorders, setIsLoadingBorders] = useState(false);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const [badgeData, setBadgeData] = useState<BadgeData | null>(null);
  const [selectedBadgeIds, setSelectedBadgeIds] = useState<string[]>([]);
  const [editingBadgeSlot, setEditingBadgeSlot] = useState<number | null>(null);
  const [displayBadgeId, setDisplayBadgeId] = useState<string | null>(null);
  const [showDisplayBadgePicker, setShowDisplayBadgePicker] = useState(false);
  const displayBadgePickerRef = useRef<HTMLDivElement>(null);
  const avatarSize = useAvatarSize();

  // Lock background scroll when border picker is open
  useEffect(() => {
    if (showBorderPicker) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showBorderPicker]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn && user) {
      fetchStreakInfo();
      fetchBadgeProgress().then((data) => {
        if (data) {
          setBadgeData(data);
          const saved = getSelectedBadges(user.userId, user.selectedBadges);
          if (saved && saved.length > 0) {
            setSelectedBadgeIds(saved);
          } else {
            setSelectedBadgeIds(getDefaultSelectedBadges(data.badges));
          }
          // Initialize display badge
          const savedDisplay = getDisplayBadge(user.userId, user.displayBadge);
          if (savedDisplay) {
            setDisplayBadgeId(savedDisplay);
          } else {
            // Default to highest badge
            const highest = getHighestBadge(data.badges);
            if (highest) setDisplayBadgeId(highest.id);
          }
        }
      });
    }
    // Once per person: `user` is a new object on every session check, points change and badge pick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, authLoading, user?.userId, router]);

  // Close display badge picker on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        displayBadgePickerRef.current &&
        !displayBadgePickerRef.current.contains(e.target as Node)
      ) {
        setShowDisplayBadgePicker(false);
      }
    };
    if (showDisplayBadgePicker) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showDisplayBadgePicker]);

  const fetchStreakInfo = async () => {
    setStreakLoading(true);
    try {
      const response = await apiCallWithAuth(
        API_ENDPOINTS.DAILY_TASKS.STREAK_INFO,
      );
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setStreakInfo(data.data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch streak info:", err);
    } finally {
      setStreakLoading(false);
    }
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      showToast("Pick an image file.", "error");
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      showToast("That image is over 5 MB. Pick a smaller one.", "error");
      return;
    }

    // Show photo editor
    setSelectedImageFile(file);
    setShowPhotoEditor(true);

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleBadgeSelect = (badgeId: string | null) => {
    if (editingBadgeSlot === null || !user) return;

    // Create new array to avoid mutating state directly
    const current = [...selectedBadgeIds];

    // Ensure array has exactly 3 elements initially
    while (current.length < 3) current.push("");

    // If removing, just clear the string for this slot
    if (!badgeId) {
      current[editingBadgeSlot] = "";
    } else {
      // Find if badge is already equipped in a DIFFERENT slot
      const existingIndex = current.findIndex(
        (id, idx) => id === badgeId && idx !== editingBadgeSlot,
      );

      // If equipped elsewhere, swap them or clear the other slot
      // Let's just clear the other slot and assign to new slot
      if (existingIndex !== -1) {
        current[existingIndex] = "";
      }

      // Assign to target slot
      current[editingBadgeSlot] = badgeId;
    }

    const before = selectedBadgeIds;
    setSelectedBadgeIds(current);
    setEditingBadgeSlot(null);
    saveSelectedBadges(user.userId, current).then((saved) => {
      if (saved) return setUser((now) => now && { ...now, selectedBadges: current });
      setSelectedBadgeIds(before);
      showToast("Couldn't save your badges. Try again.", "error");
    });
  };

  const handlePhotoEditorSave = async (croppedFile: File) => {
    setShowPhotoEditor(false);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("profilePicture", croppedFile);

      const token = localStorage.getItem("authToken");
      const response = await fetch(API_ENDPOINTS.AUTH.UPLOAD_PROFILE_PICTURE, {
        method: "POST",
        credentials: "include",
        headers: token
          ? {
            Authorization: `Bearer ${token}`,
          }
          : {},
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.user) {
          setUser(data.user);
        }
      } else {
        const error = await response.json();
        showToast(error.message || "Couldn't upload your picture.", "error");
      }
    } catch (err) {
      console.error("Error uploading profile picture:", err);
      showToast("Couldn't upload your picture.", "error");
    } finally {
      setUploading(false);
      setSelectedImageFile(null);
    }
  };

  const handlePhotoEditorCancel = () => {
    setShowPhotoEditor(false);
    setSelectedImageFile(null);
  };

  const handleOpenBorderPicker = async () => {
    setIsLoadingBorders(true);
    try {
      const data = await getUserBorders();
      if (!data?.success) throw new Error();
      setUserBorders(data.data.borders);
      setShowBorderPicker(true);
    } catch {
      showToast("Couldn't load your borders. Try again.", "error");
    } finally {
      setIsLoadingBorders(false);
    }
  };

  const handleEquipBorder = async (borderId: string) => {
    setEquipping(true);
    try {
      const result = await equipBorder(borderId);
      if (result?.success) {
        setUserBorders((prev) =>
          prev.map((b) => ({
            ...b,
            equipped: b.id === borderId,
          })),
        );
        // Refresh user data to get updated equippedBorder
        await refreshPoints();
        setShowBorderPicker(false);
      } else {
        showToast(result?.message || "Couldn't change your border. Try again.", "error");
      }
    } catch {
      showToast("Couldn't change your border. Try again.", "error");
    } finally {
      setEquipping(false);
    }
  };

  const handleShareProfile = async () => {
    if (!user) return;

    const profileUrl = `${window.location.origin}/profile/${user.userId}`;

    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy profile link:", err);
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = profileUrl;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (fallbackErr) {
        console.error("Fallback copy failed:", fallbackErr);
        showToast(`Couldn't copy. Your link: ${profileUrl}`, "info");
      }
      document.body.removeChild(textArea);
    }
  };

  if (authLoading) {
    return (
      <DashboardLayout>
        <ProfileSkeleton />
      </DashboardLayout>
    );
  }

  if (!isLoggedIn || !user) {
    return (
      <ZeroGravityLoading
        title="Redirecting"
        subtitle="Redirecting to login..."
        showNavigation={false}
      />
    );
  }


  // The badge shown under the name: the one picked, else the most prestigious unlocked
  const pickedBadge =
    badgeData && displayBadgeId
      ? badgeData.badges.find((b) => b.id === displayBadgeId && b.unlocked)
      : null;
  const shownBadge = badgeData
    ? pickedBadge || getHighestBadge(badgeData.badges)
    : null;
  const shownBadgeVisual = shownBadge ? BADGE_VISUALS[shownBadge.id] : undefined;

  return (
    <DashboardLayout>
      <div className="space-y-3 md:space-y-4 pb-12 pt-2 sm:pt-4">
        {/* Header */}
        {/* Mobile: Stacked layout with points on right, buttons full width */}
        {/* Desktop: Original horizontal layout preserved */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-1 sm:mb-4">
          {/* Mobile: Profile and Points in separate row, Desktop: Together on left */}
          <div className="flex items-center justify-between md:justify-start md:gap-3">
            <h1 className="text-[22px] sm:text-3xl font-light text-black dark:text-white">
              Profile
            </h1>
            {/* Points Display & Actions - Right on mobile, next to Profile on desktop */}
            <div className="flex items-center gap-2">
              <div className="flex h-8 items-center gap-1.5 px-3 border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-surface rounded-lg">
                <span className="text-sm font-semibold text-black dark:text-white">
                  {(user.points || 0).toLocaleString()}
                </span>
                <CurrencyIcon size={12} className="ml-0.5" />
              </div>
              <InteractiveLink
                href="/shop"
                className="flex md:hidden h-8 w-8 items-center justify-center bg-black dark:bg-white text-white dark:text-black transition-colors rounded-lg"
                title="Shop"
                showSpinner={true}
              >
                <ShoppingBag className="w-4 h-4 flex-shrink-0" />
              </InteractiveLink>
            </div>
          </div>
          {/* History, Shop, Edit card, Edit Profile - Full width on mobile, original on desktop */}
          <div className="flex items-center gap-1.5 sm:gap-2 w-full md:w-auto">
            {user?.subscription === "pro" && (
              <InteractiveLink
                href="/profileVisitors"
                className="flex-1 md:flex-none flex items-center justify-center gap-1.5 h-9 px-2 sm:px-3.5 text-[13px] sm:text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-surface border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-raised/60 transition-colors whitespace-nowrap min-w-0 rounded-lg"
              >
                <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                History
              </InteractiveLink>
            )}
            <InteractiveLink
              href="/shop"
              className="hidden md:flex flex-none items-center justify-center gap-1.5 h-9 px-3.5 text-sm font-medium text-white bg-black dark:bg-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors whitespace-nowrap min-w-0 rounded-lg"
            >
              <ShoppingBag className="w-4 h-4 flex-shrink-0" />
              Shop
            </InteractiveLink>
            <button
              onClick={handleOpenBorderPicker}
              disabled={isLoadingBorders}
              className={`relative flex-1 md:flex-none flex items-center justify-center gap-1.5 h-9 px-2 sm:px-3.5 text-[13px] sm:text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-surface border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-raised/60 transition-all active:scale-95 whitespace-nowrap min-w-0 rounded-lg ${isLoadingBorders ? 'pointer-events-none' : ''}`}
            >
              <div className={`flex items-center justify-center gap-1.5 transition-opacity duration-200 ${isLoadingBorders ? 'opacity-0' : 'opacity-100'}`}>
                <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                Edit card
              </div>
              {isLoadingBorders && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
              )}
            </button>
            <InteractiveLink
              href="/settings"
              className="flex-1 md:flex-none flex items-center justify-center gap-1.5 h-9 px-2 sm:px-3.5 text-[13px] sm:text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-surface border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-raised/60 transition-colors whitespace-nowrap min-w-0 rounded-lg"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
              Settings
            </InteractiveLink>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          className="hidden"
        />

        {/* Profile card (who you are, your account, your numbers) + badge showcase */}
        <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-5">
          <div className="flex lg:col-span-3 [&>section]:flex-1">
            <ProfileHero
              user={user}
              avatarSize={avatarSize}
              glowBadgeId={shownBadge?.id}
              stats={{
                currentStreak: streakInfo?.currentStreak ?? 0,
                longestStreak: streakInfo?.longestStreak ?? 0,
              }}
              statsLoading={streakLoading}
              onShare={handleShareProfile}
              copied={copied}
              // Change photo: a small tile set into the photo's corner
              avatarAction={
                <button
                  onClick={handleImageClick}
                  disabled={uploading}
                  className="absolute bottom-1 right-1 z-30 flex h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-black/60 text-white transition-colors hover:bg-black/80 disabled:cursor-wait md:bottom-2 md:right-2 md:h-8 md:w-8 md:rounded-lg"
                  title="Change profile picture"
                  aria-label="Change profile picture"
                >
                  {uploading ? (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent md:h-3.5 md:w-3.5" />
                  ) : (
                    <Camera className="h-3 w-3 md:h-4 md:w-4" />
                  )}
                </button>
              }
              title={
                shownBadge && shownBadgeVisual ? (
                  <div className="relative flex" ref={displayBadgePickerRef}>
                    <button
                      onClick={() => setShowDisplayBadgePicker(!showDisplayBadgePicker)}
                      className={`group/title inline-flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r px-3 py-1 transition-all hover:ring-1 hover:ring-gray-400/30 dark:hover:ring-white/20 ${shownBadgeVisual.bgLight} ${shownBadgeVisual.bgDark}`}
                      title="Change the title you show"
                      aria-haspopup="menu"
                      aria-expanded={showDisplayBadgePicker}
                    >
                      <BadgeArt badgeId={shownBadge.id} className="h-4 w-4 shrink-0" />
                      <span className={`text-xs font-semibold ${shownBadgeVisual.textColor}`}>
                        {shownBadge.name}
                      </span>
                      <svg
                        className={`h-2.5 w-2.5 ${shownBadgeVisual.textColor} opacity-50 transition-all group-hover/title:opacity-100 ${showDisplayBadgePicker ? "rotate-180" : ""}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Display badge Picker Dropdown */}
                    {showDisplayBadgePicker && badgeData && (
                      <div className="absolute left-0 top-full z-50 mt-1.5 min-w-[200px] max-w-[260px] overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl animate-in fade-in slide-in-from-top-1 duration-150 dark:border-white/10 dark:bg-surface">
                        <div className="border-b border-gray-100 px-3 py-2 dark:border-white/10">
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Display badge</p>
                        </div>
                        <div className="max-h-[240px] overflow-y-auto py-1">
                          {badgeData.badges
                            .filter((b) => b.unlocked)
                            .sort(
                              (a, b) =>
                                (BADGE_VISUALS[a.id]?.prestigeRank ?? 99) - (BADGE_VISUALS[b.id]?.prestigeRank ?? 99),
                            )
                            .map((b) => {
                              const isSelected = shownBadge.id === b.id;
                              return (
                                <button
                                  key={b.id}
                                  onClick={() => {
                                    const before = displayBadgeId;
                                    setDisplayBadgeId(b.id);
                                    setShowDisplayBadgePicker(false);
                                    saveDisplayBadge(user.userId, b.id).then((saved) => {
                                      if (saved) return setUser((now) => now && { ...now, displayBadge: b.id });
                                      setDisplayBadgeId(before);
                                      showToast("Couldn't change your title. Try again.", "error");
                                    });
                                  }}
                                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                                    isSelected ? "bg-gray-100 dark:bg-surface" : "hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                                  }`}
                                >
                                  <BadgeArt badgeId={b.id} className="h-5 w-5 shrink-0" />
                                  <span
                                    className={`truncate text-xs font-medium ${isSelected ? "text-black dark:text-white" : "text-gray-600 dark:text-gray-400"}`}
                                  >
                                    {b.name}
                                  </span>
                                  {isSelected && <Check className="ml-auto h-3.5 w-3.5 flex-shrink-0 text-green-500" />}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : null
              }
            />
          </div>
          <div className="flex lg:col-span-2 [&>section]:flex-1">
            <BadgeShowcase
              loading={!badgeData}
              viewAllHref="/badges"
              onEdit={setEditingBadgeSlot}
              slots={[0, 1, 2].map((slot) => {
                const id = selectedBadgeIds[slot];
                const b = id ? badgeData?.badges.find((x) => x.id === id) : undefined;
                return b ? { id: b.id, name: b.name, description: b.description } : null;
              })}
            />
          </div>
        </div>

        {/* Activity Graph */}
        <ActivityGraph joinedDate={user.createdAt} yearPicker />

        {/* What's next: the closest badges, and how much of the collection is yours */}
        <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-5">
          <div className="flex lg:col-span-3 [&>section]:flex-1">
            <NextBadges badges={badgeData?.badges} loading={!badgeData} />
          </div>
          <div className="flex lg:col-span-2 [&>section]:flex-1">
            <BadgeCollection badges={badgeData?.badges} loading={!badgeData} />
          </div>
        </div>
      </div>

      {/* Photo Editor Modal */}
      {showPhotoEditor && selectedImageFile && (
        <PhotoEditor
          imageFile={selectedImageFile}
          onSave={handlePhotoEditorSave}
          onCancel={handlePhotoEditorCancel}
        />
      )}

      {/* Border Picker Modal — locks body scroll, closes on backdrop click */}
      {showBorderPicker && (
        <div
          className="zg-dialog-backdrop fixed top-14 sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-50 flex items-center justify-center bg-scrim backdrop-blur-sm px-6 py-4 sm:p-4"
          role="presentation"
          onClick={() => setShowBorderPicker(false)}
        >
          <div
            role="presentation"
            className="zg-dialog bg-white dark:bg-surface border border-gray-200 dark:border-white/10 w-full max-w-4xl max-h-[75dvh] overflow-hidden rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 sm:px-6 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
              <h2 className="text-lg font-medium text-black dark:text-white">
                Choose border
              </h2>
              <button
                onClick={() => setShowBorderPicker(false)}
                className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto max-h-[52dvh]">
              {userBorders.length === 0 ? (
                <EmptyState
                  compact
                  icon={Palette}
                  title="No borders yet"
                  description="Borders you buy in the shop show up here."
                  action={
                    <InteractiveLink
                      href="/shop"
                      className="inline-flex h-9 items-center justify-center gap-1.5 px-3.5 text-sm font-medium whitespace-nowrap bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors rounded-lg"
                    >
                      Visit Shop
                    </InteractiveLink>
                  }
                />
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                  {userBorders.map((border) => (
                    <button
                      key={border.id}
                      onClick={() => handleEquipBorder(border.id)}
                      disabled={equipping || border.equipped}
                      className={`p-3 md:p-5 border transition-all rounded-xl ${border.equipped
                        ? "border-black dark:border-white bg-gray-50 dark:bg-surface"
                        : "border-gray-200 dark:border-white/10 hover:border-gray-400 dark:hover:border-white/20"
                        }`}
                    >
                      <div className="flex flex-col items-center gap-2 md:gap-4">
                        <BorderPreview
                          border={border}
                          profilePicture={user.profilePicture}
                          firstName={user.firstName}
                          lastName={user.lastName || ""}
                          size="sm"
                        />
                        <span className="text-xs md:text-sm text-gray-600 dark:text-gray-400">
                          {border.name}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="px-5 py-3 sm:px-6 border-t border-gray-200 dark:border-white/10">
              <InteractiveLink
                href="/shop"
                onClick={() => setShowBorderPicker(false)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
              >
                Get more borders
              </InteractiveLink>
            </div>
          </div>
        </div>
      )}

      {/* Badge Picker Modal */}
      {editingBadgeSlot !== null && badgeData && (
        <div
          className="zg-dialog-backdrop fixed top-14 sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-50 flex items-center justify-center bg-scrim backdrop-blur-sm px-6 py-4 sm:p-4"
          role="presentation"
          onClick={() => setEditingBadgeSlot(null)}
        >
          <div
            role="presentation"
            className="zg-dialog flex w-full max-w-4xl max-h-[75dvh] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 sm:px-6 border-b border-gray-200 dark:border-white/10 flex shrink-0 items-center justify-between shadow-sm">
              <h2 className="text-lg font-medium text-black dark:text-white">
                Choose a badge for slot {editingBadgeSlot + 1}
              </h2>
              <button
                onClick={() => setEditingBadgeSlot(null)}
                className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center text-gray-500 hover:text-black dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/[0.04] transition-colors rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* The list scrolls inside the dialog (header stays put) */}
            <div className="scrollbar-panel min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-4">
                Select a badge
              </h3>

              {badgeData.badges.filter((b) => b.unlocked).length === 0 ? (
                <div className="text-center p-8 border border-dashed border-gray-300 dark:border-white/10 rounded-xl">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    You haven&apos;t unlocked any badges yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  <button
                    onClick={() => handleBadgeSelect(null)}
                    className="relative p-3 flex flex-col items-center justify-center gap-2 transition-all group overflow-hidden border border-dashed border-gray-300 dark:border-white/10 hover:bg-red-50 dark:hover:bg-red-900/10 hover:border-red-300 dark:hover:border-red-700 bg-white dark:bg-surface shadow-sm rounded-lg text-center min-w-0"
                  >
                    <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-lg bg-gray-100 dark:bg-white/[0.03] flex items-center justify-center border border-gray-200 dark:border-white/10 group-hover:bg-red-100 dark:group-hover:bg-red-900/30 group-hover:border-red-200 dark:group-hover:border-red-800 transition-colors">
                      <X className="w-5 h-5 text-gray-400 dark:text-gray-500 group-hover:text-red-500 dark:group-hover:text-red-400" />
                    </div>
                    <div className="text-[11px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 group-hover:text-red-600 dark:group-hover:text-red-400 mt-1 truncate">
                      Clear slot
                    </div>
                  </button>

                  {badgeData.badges
                    .filter((b) => b.unlocked)
                    // Rarest first
                    .sort((a, b) => compareRarity(a.id, b.id))
                    .map((badge) => {
                      // Check if already equipped anywhere
                      const isEquippedElsewhere =
                        selectedBadgeIds.findIndex(
                          (id) =>
                            id === badge.id &&
                            id !== selectedBadgeIds[editingBadgeSlot],
                        ) !== -1;
                      const isCurrentSlot =
                        selectedBadgeIds[editingBadgeSlot] === badge.id;

                      return (
                        <button
                          key={badge.id}
                          onClick={() => handleBadgeSelect(badge.id)}
                          className={`relative p-3 flex flex-col items-center justify-between gap-1 sm:gap-2 transition-all group overflow-hidden border bg-white dark:bg-surface shadow-sm rounded-lg text-center min-w-0
                            ${isCurrentSlot ? "border-green-500/50 ring-1 ring-green-500/50 dark:bg-green-900/10" : "border-gray-200 dark:border-white/10 hover:border-gray-400 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-white/[0.04]"}
                          `}
                          title={badge.description}
                        >
                          <BadgeArt badgeId={badge.id} className="h-12 w-12 shrink-0 sm:h-14 sm:w-14 md:h-16 md:w-16" />

                          <div className="w-full mt-auto">
                            <div className="text-[11px] sm:text-xs font-medium text-gray-900 dark:text-white truncate">
                              {badge.name}
                            </div>
                            {isCurrentSlot && (
                              <div className="text-[11px] text-green-600 dark:text-green-400 font-bold tracking-wide mt-1 truncate">
                                EQUIPPED
                              </div>
                            )}
                            {!isCurrentSlot && isEquippedElsewhere && (
                              <div className="text-[11px] text-orange-500 dark:text-orange-400 font-bold tracking-wide mt-1 truncate">
                                IN SLOT {selectedBadgeIds.indexOf(badge.id) + 1}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="px-5 py-3 sm:px-6 border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.03]">
              <InteractiveLink
                href="/badges"
                onClick={() => setEditingBadgeSlot(null)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
              >
                Go to Badges
              </InteractiveLink>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
