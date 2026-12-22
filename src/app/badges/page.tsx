"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import { btnPrimary } from "@/lib/ui";
import { withNext } from "@/lib/nextPath";
import Link from "next/link";
import {
  fetchBadgeProgress,
  fetchBadgePreview,
  BADGE_VISUALS,
  BadgeProgress,
  BadgeData,
  isBadgeHidden,
  MYSTERY_HINT,
  REVEAL_AT,
} from "@/services/badgeService";
import { Award, Lock, Check, ChevronDown } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import SlidingTabs from "@/components/ui/SlidingTabs";
import BadgeArt, { badgeRarity } from "@/components/badges/BadgeArt";
import BadgeSparkles from "@/components/badges/BadgeSparkles";
import { probeBadgeSmoothness, useBadgeLite } from "@/lib/badgeMotion";
import MysteryBadge from "@/components/badges/MysteryBadge";
import BadgesSkeleton from "./BadgesSkeleton";
import BadgeDetailModal from "@/components/badges/BadgeDetailModal";

// Hidden badges arrive without their real id, so they're ranked by the tier the server sends
// (roughly where that tier's badges sit in prestigeRank)
const HIDDEN_RANK = { cosmic: 0, diamond: 2, gold: 5, silver: 9, bronze: 12 } as const;
const rankOf = (b: BadgeProgress) =>
  BADGE_VISUALS[b.id]?.prestigeRank ?? HIDDEN_RANK[b.tier ?? badgeRarity(b.id)] ?? 999;

/** "r,g,b" from a badge's glow colour */
const badgeRgb = (glow?: string) =>
  glow?.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)?.slice(1, 4).join(",") ?? "148,163,184";

/** Stable key for a badge in the list; hidden badges have no id, so their position stands in */
const badgeKey = (badge: BadgeProgress, index: number) => badge.id ?? `hidden-${index}`;

function MysteryCard({ badge, onOpen, guest }: { badge: BadgeProgress; onOpen?: () => void; guest?: boolean }) {
  // Real progress on the badge (always below REVEAL_AT here); the bar marks the reveal point
  const pct = Math.min(Math.floor((badge.progress ?? 0) * 100), Math.round(REVEAL_AT * 100) - 1);
  const revealPct = Math.round(REVEAL_AT * 100);
  const lite = useBadgeLite();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group relative flex w-full flex-col items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200/80 px-3 pb-4 pt-5 text-center dark:shadow-none dark:ring-0 [contain-intrinsic-size:auto_300px] [content-visibility:auto] transition-colors duration-300 ease-out hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 dark:bg-white/[0.025] dark:hover:bg-white/[0.045] sm:px-5 sm:pb-5 sm:pt-6`}
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute left-1/2 top-2 h-44 w-44 -translate-x-1/2 rounded-full opacity-50 ${lite ? "" : "blur-2xl"} transition-opacity duration-500 group-hover:opacity-80 sm:h-56 sm:w-56`}
        style={{ background: "radial-gradient(circle, rgba(129,140,248,0.22) 0%, rgba(129,140,248,0) 70%)" }}
      />
      <div className="relative">
        <BadgeSparkles badgeId={badge.id} color="rgba(203,213,225,1)" dim />
        <MysteryBadge
          badgeId={badge.id}
          className="h-28 w-28 transition-transform duration-300 ease-out group-hover:scale-[1.04] sm:h-40 sm:w-40"
        />
        <div aria-hidden className="mx-auto -mt-1 h-2 w-16 rounded-full bg-black/20 blur-md dark:bg-black/60 sm:w-20" />
      </div>

      <div className="relative mt-2 w-full sm:mt-3">
        <div className="text-sm font-medium leading-tight tracking-[0.2em] text-gray-400 dark:text-gray-500 sm:text-base">? ? ?</div>
        <p className="mx-auto mt-1 line-clamp-2 max-w-[220px] text-[11px] italic leading-snug text-gray-500 dark:text-gray-400 sm:text-xs">
          {MYSTERY_HINT[badge.category] ?? "Keep going to uncover this badge"}
        </p>
      </div>

      {guest ? (
        <GuestLockRow />
      ) : (
      <div className="relative mt-auto w-full pt-3 sm:pt-4">
        <div className="relative">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200/80 dark:bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-slate-400 via-indigo-300 to-slate-300 transition-all duration-700"
              style={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%`, boxShadow: pct > 0 ? "0 0 10px rgba(165,180,252,0.5)" : undefined }}
            />
          </div>
          {/* Reveal point */}
          <div
            aria-hidden
            className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-indigo-400 shadow-[0_0_6px_rgba(129,140,248,0.8)] dark:bg-indigo-300"
            style={{ left: `${revealPct}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums sm:text-xs">
          <span className="text-gray-500 dark:text-gray-400">Reveals at {revealPct}%</span>
          <span className="text-gray-900 dark:text-white">{pct}%</span>
        </div>
      </div>
      )}
    </button>
  );
}

/** Guest cards: in place of progress, the one thing between them and the badge */
function GuestLockRow() {
  return (
    <div className="relative mt-auto w-full pt-3 sm:pt-4">
      <div className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-200 py-1.5 text-[11px] font-medium text-gray-500 transition-colors group-hover:border-gray-300 group-hover:text-gray-700 dark:border-white/10 dark:text-gray-400 dark:group-hover:border-white/20 dark:group-hover:text-gray-200 sm:text-xs">
        <Lock className="h-3 w-3" />
        <span>
          Log in to <span className="max-sm:hidden">start earning</span>
          <span className="sm:hidden">earn</span>
        </span>
      </div>
    </div>
  );
}

function BadgeCard({ badge, onOpen, guest }: { badge: BadgeProgress; onOpen?: () => void; guest?: boolean }) {
  // Lite mode: the radial glow is already soft, so skip its blur and the emblem's drop shadow
  const lite = useBadgeLite();
  if (isBadgeHidden(badge)) return <MysteryCard badge={badge} onOpen={onOpen} guest={guest} />;
  const visual = BADGE_VISUALS[badge.id];
  const pct = Math.round(badge.progress * 100);
  const rgb = badgeRgb(visual?.glow);
  const tint = (alpha: number) => `rgba(${rgb},${alpha})`;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group relative flex w-full flex-col items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-200/80 px-3 pb-4 pt-5 text-center dark:shadow-none dark:ring-0 [contain-intrinsic-size:auto_300px] [content-visibility:auto] transition-colors duration-300 ease-out hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 dark:bg-white/[0.025] dark:hover:bg-white/[0.045] sm:px-5 sm:pb-5 sm:pt-6`}
      title={badge.description}
    >
      {/* Spotlight in the badge's colour so the emblem pops */}
      <div
        aria-hidden
        className={`pointer-events-none absolute left-1/2 top-2 h-44 w-44 -translate-x-1/2 rounded-full ${lite ? "" : "blur-2xl"} transition-opacity duration-500 sm:h-56 sm:w-56 ${
          badge.unlocked ? "opacity-100" : "opacity-40 group-hover:opacity-70"
        }`}
        style={{ background: `radial-gradient(circle, ${tint(badge.unlocked ? 0.45 : 0.3)} 0%, ${tint(0)} 70%)` }}
      />

      {/* Emblem with drifting sparkles */}
      <div className="relative">
        <BadgeSparkles badgeId={badge.id} color={tint(1)} dim={!badge.unlocked} />
        <BadgeArt
          badgeId={badge.id}
          className={`relative h-28 w-28 transition-[transform,filter,opacity] duration-300 ease-out group-hover:scale-[1.04] sm:h-40 sm:w-40 ${
            badge.unlocked
              ? ""
              : // Locked: a hint of the badge's colour, full colour on hover
                "opacity-80 [filter:saturate(0.4)_brightness(0.85)] group-hover:opacity-100 group-hover:[filter:none]"
          }`}
          style={badge.unlocked && !lite ? { filter: `drop-shadow(0 6px 18px ${tint(0.6)})` } : undefined}
        />
        {/* Soft floor shadow under the emblem */}
        <div aria-hidden className="mx-auto -mt-1 h-2 w-16 rounded-full bg-black/20 blur-md dark:bg-black/60 sm:w-20" />
      </div>

      {/* Name + how to earn it */}
      <div className="relative mt-2 w-full sm:mt-3">
        <div className="text-sm font-medium leading-tight text-gray-900 dark:text-white sm:text-base">{badge.name}</div>
        <p className="mx-auto mt-1 line-clamp-2 max-w-[220px] text-[11px] leading-snug text-gray-500 dark:text-gray-400 sm:text-xs">
          {badge.description}
        </p>
      </div>

      {/* Progress */}
      {guest ? (
        <GuestLockRow />
      ) : (
      <div className="relative mt-auto w-full pt-3 sm:pt-4">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200/80 dark:bg-white/[0.06]">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${visual?.gradient || "from-gray-400 to-gray-500"} transition-all duration-700`}
            style={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%`, boxShadow: pct > 0 ? `0 0 10px ${tint(0.6)}` : undefined }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums sm:text-xs">
          <span className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
            {!badge.unlocked && <Lock className="h-3 w-3" aria-label="Locked" />}
            {(badge.category === "start" ? Math.min(badge.current, badge.requirement) : badge.current).toLocaleString()} /{" "}
            {badge.requirement.toLocaleString()}
          </span>
          {badge.unlocked ? (
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Check className="h-3 w-3" strokeWidth={3} />
              Earned
            </span>
          ) : (
            <span className="text-gray-900 dark:text-white">{pct}%</span>
          )}
        </div>
      </div>
      )}
    </button>
  );
}

const categories = [
  { id: "all", label: "All" },
  { id: "streak", label: "Streak" },
  { id: "tasks", label: "Tasks" },
  { id: "time", label: "Time" },
  { id: "goals", label: "Goals" },
  { id: "practice", label: "Practice" },
];


export default function BadgesPage() {
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  // Signed out: the whole collection, locked, as a taste of what's inside
  const guest = !authLoading && !isLoggedIn;

  const [badgeData, setBadgeData] = useState<BadgeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  // Badge opened up close (3D view, earned date…)
  // Keyed by position too: hidden badges come without an id
  const [openKey, setOpenKey] = useState<string | null>(null);
  const closeBadge = useCallback(() => setOpenKey(null), []);
  const [sortBy, setSortBy] = useState<"prestige" | "progress" | "name">(
    "prestige",
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const [attempt, setAttempt] = useState(0);
  const viewerId = user?.userId;

  useEffect(() => {
    if (authLoading) return;
    if (isLoggedIn && !viewerId) return;
    setLoading(true);
    void (isLoggedIn ? fetchBadgeProgress() : fetchBadgePreview()).then((data) => {
      setBadgeData(data);
      setLoading(false);
    });
  }, [authLoading, isLoggedIn, viewerId, attempt]);

  // Once the grid shows, check the device keeps up with the badge effects; if not, lite mode kicks in
  const hasBadges = !!badgeData;
  useEffect(() => {
    if (hasBadges) return probeBadgeSmoothness();
  }, [hasBadges]);

  if (authLoading || (!badgeData && loading)) return <BadgesSkeleton />;

  if (guest && !badgeData) return <GuestBadgesFallback />;
  if (!guest && !user) return null;
  if (!badgeData) {
    return (
      <DashboardLayout>
        <EmptyState
          icon={Award}
          title="Couldn't load your badges"
          description="They're all still yours. Check your connection and try again."
          action={
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className={btnPrimary}>
              Try again
            </button>
          }
        />
      </DashboardLayout>
    );
  }

  const { badges } = badgeData;


  const filteredBadges = [
    ...(activeCategory === "all"
      ? badges
      : badges.filter((b) => b.category === activeCategory)),
  ].sort((a, b) => {
    // Top-level sort: unlocked mostly come first (or progress-based)
    // Wait, let's sort strictly by unlocked status first, so users can see what they have
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;

    let result = 0;
    // Secondary sort based on user selection
    if (sortBy === "prestige") {
      const rankA = rankOf(a);
      const rankB = rankOf(b);
      // ascending prestige means lower rank number (so better prestige) at bottom
      // wait, lower rank number = rarer.
      // So if asc, we want rarer at bottom -> larger rank number at top
      result = rankB - rankA;
    } else if (sortBy === "progress") {
      const progA = a.progress ?? 0;
      const progB = b.progress ?? 0;
      if (progB !== progA) {
        result = progA - progB; // ascending progress = 0% to 100%
      } else {
        // fallback to prestige if progress is tied
        const rankA = rankOf(a);
        const rankB = rankOf(b);
        result = rankB - rankA;
      }
    } else if (sortBy === "name") {
      const ha = isBadgeHidden(a), hb = isBadgeHidden(b);
      // Hidden badges always go last, so their real names give nothing away
      if (ha !== hb) return ha ? 1 : -1;
      result = ha ? 0 : a.name.localeCompare(b.name);
    }

    return sortOrder === "asc" ? result : -result;
  });

  return (
    <DashboardLayout>
      <div className="mt-2 pb-12 sm:mt-4">
        {/* Header */}
        <PageHeader
          title="Badges"
          actions={!guest && (
            <div className="relative">
              <select
                title="Sort badges"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const [newSortBy, newSortOrder] = e.target.value.split(
                    "-",
                  ) as ["prestige" | "progress" | "name", "asc" | "desc"];
                  setSortBy(newSortBy);
                  setSortOrder(newSortOrder);
                }}
                className="h-8 w-[84px] cursor-pointer appearance-none rounded-lg border border-gray-200 bg-white pl-3 pr-8 text-[13px] font-medium sm:h-9 sm:w-[88px] sm:text-sm text-gray-700 outline-none transition-colors hover:bg-gray-50 dark:border-white/10 dark:bg-surface dark:text-gray-200 dark:hover:bg-raised/60"
              >
                <option value="" disabled hidden>
                  Sort
                </option>
                <option className="bg-transparent" value="prestige-asc">
                  {sortBy === "prestige" && sortOrder === "asc" ? "✓ " : ""}
                  Prestige (Asc)
                </option>
                <option className="bg-transparent" value="prestige-desc">
                  {sortBy === "prestige" && sortOrder === "desc" ? "✓ " : ""}
                  Prestige (Desc)
                </option>
                <option className="bg-transparent" value="progress-desc">
                  {sortBy === "progress" && sortOrder === "desc" ? "✓ " : ""}
                  Progress (High to Low)
                </option>
                <option className="bg-transparent" value="progress-asc">
                  {sortBy === "progress" && sortOrder === "asc" ? "✓ " : ""}
                  Progress (Low to High)
                </option>
                <option className="bg-transparent" value="name-asc">
                  {sortBy === "name" && sortOrder === "asc" ? "✓ " : ""}Name
                  (A-Z)
                </option>
                <option className="bg-transparent" value="name-desc">
                  {sortBy === "name" && sortOrder === "desc" ? "✓ " : ""}Name
                  (Z-A)
                </option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400">
                <ChevronDown className="h-4 w-4" />
              </div>
            </div>
          )}
        />

        <div className="space-y-4">
        {guest && (
          <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-surface sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="text-base font-medium text-gray-900 dark:text-white">
                {badges.length} badges to earn
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {badges.filter(isBadgeHidden).length} of them stay hidden until you&apos;re halfway there. Log in to start uncovering them.
              </p>
            </div>
            <Link href={withNext("/signup", "/badges")} className={`${btnPrimary} max-sm:self-start`}>
              Create a free account
            </Link>
          </div>
        )}

        {/* Category filter: the platform's gliding switcher */}
        <div>
          <SlidingTabs
            dense
            layoutId="badge-category-tabs"
            active={activeCategory}
            onChange={setActiveCategory}
            tabs={categories.map((cat) => ({ id: cat.id, label: cat.label }))}
          />
        </div>

        {/* Badge grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {filteredBadges.map((badge) => (
            <BadgeCard
              key={badgeKey(badge, badges.indexOf(badge))}
              badge={badge}
              guest={guest}
              onOpen={() => setOpenKey(badgeKey(badge, badges.indexOf(badge)))}
            />
          ))}
        </div>
        </div>
      </div>

      <BadgeDetailModal
        badge={badges.find((b, i) => badgeKey(b, i) === openKey) ?? null}
        allBadges={badges}
        onClose={closeBadge}
        guest={guest}
      />
    </DashboardLayout>
  );
}

/** Guest, and the collection couldn't be loaded: still a way in */
function GuestBadgesFallback() {
  return (
    <DashboardLayout>
      <div className="mt-2 pb-12 sm:mt-4">
        <PageHeader title="Badges" />
        <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white px-6 py-12 text-center dark:border-white/10 dark:bg-surface">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/[0.04]">
            <Lock className="h-5 w-5 text-gray-600 dark:text-gray-300" />
          </div>
          <h2 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">Badges are earned, not given</h2>
          <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
            Most of them stay hidden until you&apos;re halfway there. Log in to start uncovering them.
          </p>
          <Link href={withNext("/signup", "/badges")} className={`${btnPrimary} mt-5`}>
            Create a free account
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
