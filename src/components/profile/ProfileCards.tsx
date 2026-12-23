"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import {
  CalendarDays,
  UserRound,
  Flame,
  Mail,
  Pencil,
  Plus,
  Share2,
  Trophy,
  LockKeyhole,
} from "lucide-react";
import { InteractiveLink } from "@/components/InteractiveLink";
import AvatarPlaceholder from "@/components/AvatarPlaceholder";
import { ShowcaseBadge, badgeTint } from "@/components/badges/BadgeSparkles";
import BadgeArt, { badgeTier, tierAccent, TIER_LABEL, type Tier } from "@/components/badges/BadgeArt";
import type { BadgeProgress } from "@/services/badgeService";
import { getBorderStyle, getAnimationClass } from "@/services/shopService";
import { framedPicture } from "@/components/borders";
import { chip, chipTone } from "@/lib/ui";

/** Avatar edge in px for the current width, matching the hero's w-24 / md:w-40 / lg:w-52 */
export function useAvatarSize() {
  const [size, setSize] = useState(128);
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768) setSize(96);
      else if (window.innerWidth < 1024) setSize(160);
      else setSize(208);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

const formatJoined = (dateString: string) =>
  new Date(dateString).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

export interface ProfileStatValues {
  currentStreak: number;
  longestStreak: number;
}

/** The surface shared by the profile's floating pills: raised a little off the card */
export const island =
  "rounded-2xl border border-gray-200 bg-white/80 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.25)] backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.04] dark:shadow-[0_10px_30px_-12px_rgba(0,0,0,0.9)]";

/** Current and highest streak in one floating pill, each with its flame */
function StreakIsland({ values, loading }: { values: ProfileStatValues; loading?: boolean }) {
  const streaks = [
    { label: "Current streak", value: values.currentStreak, fill: "url(#zgFireOrange)", tone: "text-orange-500" },
    { label: "Highest streak", value: values.longestStreak, fill: "url(#zgFirePurple)", tone: "text-purple-500" },
  ];
  return (
    <dl className={`${island} relative grid w-full grid-cols-2`}>
      {/* Gradients for the streak flames */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <linearGradient id="zgFireOrange" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
          <linearGradient id="zgFirePurple" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#9333ea" />
            <stop offset="50%" stopColor="#d946ef" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>
      </svg>
      {streaks.map((s, i) => (
        <div key={s.label} className={`flex items-center ${i > 0 ? "border-l border-gray-200 dark:border-white/10" : ""}`}>
          <div className="flex items-center gap-3 px-4 py-3 max-[345px]:gap-2 max-[345px]:px-2.5 sm:px-5 sm:py-3.5">
            <Flame className={`h-6 w-6 shrink-0 ${s.tone}`} fill={s.fill} strokeWidth={1.5} />
            {/* Label after the number in the markup order a <dl> wants, number on top on screen */}
            <div className="flex flex-col-reverse">
              <dt className="mt-1 whitespace-nowrap text-[11px] font-medium text-gray-500 dark:text-gray-400">
                {s.label}
              </dt>
              <dd className="flex items-baseline gap-1 leading-none">
                {loading ? (
                  <span className="inline-block h-5 w-10 rounded skeleton" />
                ) : (
                  <>
                    <span className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900 dark:text-white">
                      {s.value.toLocaleString()}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{s.value === 1 ? "day" : "days"}</span>
                  </>
                )}
              </dd>
            </div>
          </div>
        </div>
      ))}
    </dl>
  );
}

interface ProfileHeroProps {
  user: {
    firstName: string;
    lastName?: string;
    username: string;
    profilePicture?: string | null;
    equippedBorder?: string | null;
    subscription?: string;
    isActive?: boolean;
    role?: string;
    createdAt: string;
    /** Only on your own profile */
    email?: string;
  };
  avatarSize: number;
  /** The badge whose colour tints the card's corner glow */
  glowBadgeId?: string | null;
  /** The title chip under the name (a picker on your own profile) */
  title?: ReactNode;
  /** Set into the photo's corner (change photo) */
  avatarAction?: ReactNode;
  /** null on a private profile: the streaks are left out */
  stats: ProfileStatValues | null;
  statsLoading?: boolean;
  onShare: () => void;
  copied: boolean;
}

/** Profile card: photo, name and title, account details, and the numbers along its foot */
export function ProfileHero({
  user,
  avatarSize,
  glowBadgeId,
  title,
  avatarAction,
  stats,
  statsLoading,
  onShare,
  copied,
}: ProfileHeroProps) {
  const fullName = `${user.firstName} ${user.lastName ?? ""}`.trim();
  // Below md the photo is small: details and streaks move under it (rendered once, for unique gradient ids)
  const compact = avatarSize < 128;
  const details = (
    <>
      {user.role && (
        <span className="inline-flex items-center gap-1.5 capitalize" title="Role">
          <UserRound className="h-3.5 w-3.5 shrink-0" />
          {user.role}
        </span>
      )}
      {user.email && (
        <span className="inline-flex min-w-0 items-center gap-1.5" title="Email">
          <Mail className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{user.email}</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1.5" title="Member since">
        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
        Joined {formatJoined(user.createdAt)}
      </span>
    </>
  );

  return (
    <section
      aria-label="Profile"
      className="relative flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-surface"
    >
      {/* A faint glow in the colour of the badge on show */}
      {glowBadgeId && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: `radial-gradient(620px circle at 0% 0%, ${badgeTint(glowBadgeId, 0.12)}, transparent 62%)` }}
        />
      )}

      <button
        onClick={onShare}
        className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white/70 p-0 text-gray-600 backdrop-blur-sm transition-colors hover:bg-gray-100 hover:text-black dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300 dark:hover:bg-white/[0.06] dark:hover:text-white sm:right-5 sm:top-5"
        title="Share profile link"
        aria-label="Share profile link"
      >
        <Share2 className="m-0 h-4 w-4" />
        {copied && (
          <span className="absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-[11px] text-white dark:bg-white dark:text-black">
            Copied!
          </span>
        )}
      </button>

      {/* Photo on the left at full card height; name, details and streaks fill the column beside it */}
      <div className="relative flex flex-1 items-stretch gap-4 p-4 sm:p-5 md:gap-6">
        <div
          className={`flex h-24 w-24 shrink-0 items-center justify-center self-center overflow-hidden rounded-xl bg-transparent md:h-40 md:w-40 lg:h-52 lg:w-52 ${getAnimationClass(
            user.equippedBorder || "",
          )}`}
          style={getBorderStyle(user.equippedBorder || "default", avatarSize)}
        >
          <div className={`relative z-20 flex h-full w-full items-center justify-center overflow-hidden ${framedPicture} bg-gray-200 dark:bg-white/10`}>
            {user.profilePicture ? (
              <Image src={user.profilePicture} alt={fullName} width={208} height={208} className="h-full w-full object-cover" />
            ) : (
              <AvatarPlaceholder />
            )}
            {avatarAction}
          </div>
        </div>

        <div className={`flex min-w-0 flex-1 flex-col ${compact ? "justify-center" : "justify-between gap-4 py-1"}`}>
          <div className="min-w-0 pr-10">
            <div className="flex min-w-0 items-center gap-2.5">
              <h2 className="min-w-0 truncate text-xl font-semibold tracking-tight text-black dark:text-white md:text-2xl lg:text-[28px] lg:leading-tight">
                {fullName}
              </h2>
              {user.subscription === "pro" && (
                <span
                  className="shrink-0 rounded-[5px] bg-gray-900 px-1.5 py-[3px] text-[10px] font-bold leading-none tracking-[0.08em] text-white dark:bg-white dark:text-black"
                  title="Pro member"
                >
                  PRO
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="truncate text-sm text-gray-500 dark:text-gray-400">@{user.username}</p>
              {title}
            </div>
            {user.isActive === false && (
              <div className="mt-3 flex">
                <span className={`${chip} ${chipTone.red}`}>Inactive account</span>
              </div>
            )}
            {!compact && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-gray-500 dark:text-gray-400">
                {details}
              </div>
            )}
          </div>
          {!compact && stats && <StreakIsland values={stats} loading={statsLoading} />}
        </div>
      </div>

      {/* Below md the photo is small: details and streaks go under it, full width */}
      {compact && (
        <div className="relative flex flex-col gap-1.5 px-4 pb-4 text-[13px] text-gray-500 dark:text-gray-400">
          {details}
          {stats && (
            <div className="mt-3">
              <StreakIsland values={stats} loading={statsLoading} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export interface ShowcaseSlot {
  id: string;
  name: string;
  description?: string;
}

/**
 * The three badges picked for show. With `onEdit` (your own profile) every slot is a button that
 * opens the picker; without it the slots are for looking at only.
 */
export function BadgeShowcase({
  slots,
  loading,
  onEdit,
  viewAllHref,
  isPrivate,
}: {
  slots: (ShowcaseSlot | null)[];
  loading?: boolean;
  onEdit?: (slot: number) => void;
  viewAllHref?: string;
  /** Someone else's private profile: a lock instead of the slots */
  isPrivate?: boolean;
}) {
  const tile = "min-h-[150px] sm:min-h-[180px] rounded-xl";

  return (
    <section
      aria-label="Badges"
      className="flex flex-col rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-surface sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Badges</h3>
        {viewAllHref && (
          <InteractiveLink
            href={viewAllHref}
            className="text-xs text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
          >
            View all →
          </InteractiveLink>
        )}
      </div>

      {isPrivate ? (
        <div className="flex min-h-32 flex-1 select-none flex-col items-center justify-center gap-2">
          <LockKeyhole className="h-5 w-5 text-gray-400 dark:text-gray-500" strokeWidth={1.5} />
          <p className="text-xs text-gray-400 dark:text-gray-500">Badges are private</p>
        </div>
      ) : (
      <div className="grid flex-1 grid-cols-3 gap-2 sm:gap-3">
        {[0, 1, 2].map((slot) => {
          if (loading) return <div key={slot} className={`${tile} skeleton`} />;

          const badge = slots[slot] ?? null;
          if (!badge) {
            const inner = (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-colors group-hover/badge:bg-gray-100 dark:border-white/10 dark:bg-white/[0.03] dark:group-hover/badge:bg-white/[0.06] sm:h-16 sm:w-16">
                  {onEdit ? (
                    <Plus className="h-5 w-5 text-gray-400 transition-colors group-hover/badge:text-gray-600 dark:text-gray-500 dark:group-hover/badge:text-gray-300" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-gray-300 dark:bg-white/10" />
                  )}
                </span>
                <span className="text-xs font-medium text-gray-400 transition-colors group-hover/badge:text-gray-600 dark:text-gray-500 dark:group-hover/badge:text-gray-300">
                  {onEdit ? "Add a badge" : "Empty"}
                </span>
              </>
            );
            const emptyClass = `${tile} group/badge flex flex-col items-center justify-center gap-2.5 border border-dashed border-gray-300 p-3 dark:border-white/10`;
            return onEdit ? (
              <button
                key={slot}
                type="button"
                onClick={() => onEdit(slot)}
                className={`${emptyClass} transition-colors hover:border-gray-400 hover:bg-gray-50 dark:hover:border-white/20 dark:hover:bg-white/[0.03]`}
                aria-label={`Empty slot ${slot + 1}. Add a badge`}
              >
                {inner}
              </button>
            ) : (
              <div key={slot} className={`${emptyClass} opacity-60`}>
                {inner}
              </div>
            );
          }

          const body = (
            <>
              {onEdit && (
                <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition-all group-hover/badge:bg-black/5 group-hover/badge:text-gray-700 dark:text-gray-500 dark:group-hover/badge:bg-white/10 dark:group-hover/badge:text-white sm:opacity-0 sm:group-hover/badge:opacity-100">
                  <Pencil className="h-3 w-3" />
                </span>
              )}
              <ShowcaseBadge
                badgeId={badge.id}
                className="h-16 w-16 transition-transform duration-300 group-hover/badge:scale-105 sm:h-20 sm:w-20 xl:h-24 xl:w-24"
              />
              <span className="flex w-full min-w-0 flex-col items-center gap-1 text-center">
                <span className="w-full truncate text-xs font-semibold text-gray-900 dark:text-white sm:text-sm">
                  {badge.name}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: tierAccent(badge.id) }} />
                  {TIER_LABEL[badgeTier(badge.id)]}
                </span>
              </span>
            </>
          );
          const filledClass = `${tile} group/badge relative flex min-w-0 flex-col items-center justify-center gap-3 overflow-hidden border border-gray-200 p-3 dark:border-white/10`;
          const glow = { background: `radial-gradient(120% 80% at 50% 0%, ${badgeTint(badge.id, 0.14)}, transparent 70%)` };
          const hint = badge.description ? `${badge.name}\n${badge.description}` : badge.name;
          return onEdit ? (
            <button
              key={slot}
              type="button"
              onClick={() => onEdit(slot)}
              className={`${filledClass} transition-all hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md dark:hover:border-white/20 dark:hover:shadow-none`}
              style={glow}
              title={hint}
              aria-label={`${badge.name}, slot ${slot + 1}. Change badge`}
            >
              {body}
            </button>
          ) : (
            <div key={slot} className={filledClass} style={glow} title={hint}>
              {body}
            </div>
          );
        })}
      </div>
      )}
    </section>
  );
}

// The art tier is the rarity people see; a hidden badge brings its tier along as its only clue
const tierOf = (b: BadgeProgress): Tier => (b.hidden && b.tier ? b.tier : badgeTier(b.id));
const cardShell = "flex flex-col rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-surface sm:p-5";

/** The three locked badges you're closest to, each with how far along you are */
export function NextBadges({ badges, loading }: { badges?: BadgeProgress[]; loading?: boolean }) {
  const secretLeft = (badges ?? []).filter((b) => !b.unlocked && b.hidden).length;
  const next = (badges ?? [])
    .filter((b) => !b.unlocked && !b.hidden)
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 3);

  return (
    <section aria-label="Next badges" className={cardShell}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Next badges</h3>
        <InteractiveLink
          href="/badges"
          className="text-xs text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
        >
          All badges →
        </InteractiveLink>
      </div>

      {loading && (
        <div className="flex flex-1 flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[60px] rounded-lg skeleton" />
          ))}
        </div>
      )}
      {!loading && next.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
          {secretLeft > 0 ? (
            <>
              <LockKeyhole className="h-6 w-6 text-gray-400 dark:text-gray-500" />
              <p className="text-sm font-medium text-gray-900 dark:text-white">Only secret badges left</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {secretLeft} hidden {secretLeft === 1 ? "badge" : "badges"} to discover. Keep going.
              </p>
            </>
          ) : (
            <>
              <Trophy className="h-6 w-6 text-gray-400 dark:text-gray-500" />
              <p className="text-sm font-medium text-gray-900 dark:text-white">Every badge unlocked</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Nothing left to chase. For now.</p>
            </>
          )}
        </div>
      )}
      {!loading && next.length > 0 && (
        <ul className="flex flex-1 flex-col justify-between gap-2">
          {next.map((b) => {
            const pct = Math.round(Math.min(Math.max(b.progress, 0), 1) * 100);
            return (
              <li key={b.id}>
                <InteractiveLink
                  href="/badges"
                  variant="card"
                  className="group !flex items-center gap-3 rounded-lg border border-gray-100 px-3 py-2.5 transition-colors hover:border-gray-200 hover:bg-gray-50 dark:border-white/[0.06] dark:hover:border-white/10 dark:hover:bg-white/[0.03]"
                  title={b.description}
                >
                  <BadgeArt
                    badgeId={b.id}
                    className="h-10 w-10 shrink-0 opacity-50 grayscale-[60%] transition group-hover:opacity-90 group-hover:grayscale-0"
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium text-gray-900 dark:text-white">{b.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                        {Math.min(b.current, b.requirement).toLocaleString()} / {b.requirement.toLocaleString()}
                      </span>
                    </span>
                    <span
                      className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${b.name} progress`}
                    >
                      <span
                        className="block h-full rounded-full transition-[width] duration-700"
                        style={{ width: `${pct}%`, background: tierAccent(b.id) }}
                      />
                    </span>
                  </span>
                </InteractiveLink>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const TIERS: Tier[] = ["bronze", "silver", "gold", "diamond", "cosmic"];

/** How much of the badge collection is unlocked, overall and tier by tier */
export function BadgeCollection({ badges, loading }: { badges?: BadgeProgress[]; loading?: boolean }) {
  const all = badges ?? [];
  const unlocked = all.filter((b) => b.unlocked).length;
  const pct = all.length ? Math.round((unlocked / all.length) * 100) : 0;
  const rows = TIERS.map((tier) => {
    const inTier = all.filter((b) => tierOf(b) === tier);
    return { tier, total: inTier.length, got: inTier.filter((b) => b.unlocked).length };
  }).filter((r) => r.total > 0);

  return (
    <section aria-label="Badge collection" className={cardShell}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Collection</h3>
        {!loading && (
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{pct}% complete</span>
        )}
      </div>

      {loading ? (
        <div className="flex-1 space-y-3">
          <div className="h-8 w-24 rounded skeleton" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-3 rounded skeleton" />
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-5">
          <div>
            <p className="flex items-baseline gap-1.5">
              <span className="text-3xl font-semibold tabular-nums tracking-tight text-gray-900 dark:text-white">
                {unlocked}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">of {all.length} unlocked</span>
            </p>
            <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
              {/* One segment per tier, each in its colour, sized by what's unlocked there */}
              {rows.map((r) =>
                r.got ? (
                  <span
                    key={r.tier}
                    className="h-full"
                    style={{ width: `${(r.got / all.length) * 100}%`, background: tierAccent(`hidden-${r.tier}-0`) }}
                  />
                ) : null,
              )}
            </div>
          </div>
          <ul className="mt-auto space-y-2.5">
            {rows.map((r) => (
              <li key={r.tier} className="flex items-center gap-3 text-xs">
                <span className="flex w-16 shrink-0 items-center gap-1.5 text-gray-600 dark:text-gray-300">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: tierAccent(`hidden-${r.tier}-0`) }} />
                  {TIER_LABEL[r.tier]}
                </span>
                <span className="h-1 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${(r.got / r.total) * 100}%`, background: tierAccent(`hidden-${r.tier}-0`) }}
                  />
                </span>
                <span className="w-9 shrink-0 text-right tabular-nums text-gray-500 dark:text-gray-400">
                  {r.got}/{r.total}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
