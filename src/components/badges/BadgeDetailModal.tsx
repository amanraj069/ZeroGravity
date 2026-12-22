"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { badgeRarity, TIER_LABEL } from "@/components/badges/BadgeArt";
import Badge3D from "@/components/badges/Badge3D";
import BadgeSparkles from "@/components/badges/BadgeSparkles";
import MysteryBadge from "@/components/badges/MysteryBadge";
import BadgeSlotPicker, { profileSlots } from "@/components/badges/BadgeSlotPicker";
import { useHoldOverlay } from "@/lib/overlayLock";
import { withNext } from "@/lib/nextPath";
import { useBadgeLite } from "@/lib/badgeMotion";
import {
  BADGE_VISUALS,
  BadgeProgress,
  CATEGORY_LABEL,
  isBadgeHidden,
  MYSTERY_HINT,
  REVEAL_AT,
} from "@/services/badgeService";

const rgbOf = (id: string) =>
  BADGE_VISUALS[id]?.glow.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)?.slice(1, 4).join(",") ?? "148,163,184";

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

/** How long it has been held: "Less than a day", "3 days", "2 months", "1 year" */
const heldFor = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "Less than a day";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.floor(days / 30.4);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? "" : "s"}`;
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="truncate text-right text-sm font-medium text-gray-900 dark:text-white">{children}</dd>
    </div>
  );
}

/** A badge up close: the 3D medal, when it was earned, progress and where it sits on the profile */
export default function BadgeDetailModal({
  badge,
  allBadges,
  onClose,
  guest = false,
}: {
  badge: BadgeProgress | null;
  allBadges: BadgeProgress[];
  onClose: () => void;
  /** Signed out: a look at the badge, with a way to start earning it in place of progress */
  guest?: boolean;
}) {
  const { user } = useAuth();
  const [picking, setPicking] = useState(false);
  // Auto pop-ups (badge moments, bonuses) wait while this is open
  useHoldOverlay("badge-detail", !!badge);

  useEffect(() => {
    setPicking(false);
    if (!badge) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [badge, onClose]);

  return (
    <AnimatePresence>
      {badge && (
        <motion.div
          key={badge.id ?? "hidden"}
          className="fixed bottom-0 left-[var(--shell-left)] right-0 top-14 z-[110] flex items-center justify-center bg-black/60 px-[10vw] py-4 sm:p-4 sm:top-[64px]"
          initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
          animate={{ opacity: 1, backdropFilter: "blur(8px)" }}
          exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <Content badge={badge} allBadges={allBadges} onClose={onClose} picking={picking} setPicking={setPicking} userSlots={profileSlots(user, allBadges, badge.id)} guest={guest} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Content({
  badge,
  allBadges,
  onClose,
  picking,
  setPicking,
  userSlots,
  guest,
}: {
  badge: BadgeProgress;
  allBadges: BadgeProgress[];
  onClose: () => void;
  picking: boolean;
  setPicking: (v: boolean) => void;
  userSlots: string[];
  guest: boolean;
}) {
  const hidden = isBadgeHidden(badge);
  const rgb = rgbOf(badge.id);
  const tint = (a: number) => `rgba(${rgb},${a})`;
  // Flat badge on weaker devices, so no "drag to turn" hint
  const lite = useBadgeLite();
  const tier = badgeRarity(badge.id);
  const pct = Math.round((badge.progress ?? 0) * 100);
  const slotIndex = userSlots.indexOf(badge.id);
  const shownCurrent = badge.category === "start" ? Math.min(badge.current, badge.requirement) : badge.current;
  const glowAlpha = badge.unlocked ? 0.32 : 0.16;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-detail-title"
      className="relative grid max-h-full w-full max-w-3xl overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131313] md:grid-cols-[1.05fr_1fr] md:overflow-hidden"
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={onClose}
        aria-label="Close"
        className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      {/* ---- Stage: the medal, lit in its own colour ---- */}
      <div className="relative flex items-center justify-center overflow-hidden border-b border-gray-200 bg-gray-50 px-6 pb-8 pt-10 dark:border-white/10 dark:bg-black/30 md:min-h-[440px] md:border-b-0 md:border-r md:py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: hidden
              ? "radial-gradient(circle at 50% 42%, rgba(129,140,248,0.2) 0%, rgba(129,140,248,0) 60%)"
              : `radial-gradient(circle at 50% 42%, ${tint(glowAlpha)} 0%, ${tint(0)} 62%)`,
          }}
        />
        {/* Soft floor shadow under the medal */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-[12%] left-1/2 h-6 w-40 -translate-x-1/2 rounded-[50%] bg-black/25 blur-xl dark:bg-black/60 md:w-48"
        />
        <div className="relative h-60 w-60 sm:h-72 sm:w-72 md:h-[21rem] md:w-[21rem]">
          {hidden ? (
            <>
              <BadgeSparkles badgeId={badge.id} color="rgba(203,213,225,1)" dim />
              <MysteryBadge badgeId={badge.id} className="h-full w-full" />
            </>
          ) : (
            <>
              <BadgeSparkles badgeId={badge.id} color={tint(1)} dim={!badge.unlocked} />
              <div className={badge.unlocked ? "h-full w-full" : "h-full w-full [filter:saturate(0.55)_brightness(0.9)]"}>
                <Badge3D badgeId={badge.id} className="h-full w-full" thickness={14} glow={badge.unlocked ? tint(0.5) : undefined} />
              </div>
            </>
          )}
        </div>
        {!hidden && !lite && (
          <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-[11px] text-gray-400 dark:text-gray-500">
            Drag to turn
          </p>
        )}
      </div>

      {/* ---- Details ---- */}
      <div className="relative flex flex-col px-6 pb-6 pt-6 sm:px-8 md:pt-10">
        <h2 id="badge-detail-title" className="pr-8 text-xl font-semibold tracking-tight text-gray-900 dark:text-white">
          {hidden ? "? ? ?" : badge.name}
        </h2>
        <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">
          {hidden ? MYSTERY_HINT[badge.category] : badge.description}
        </p>

        <dl className="mt-6 divide-y divide-gray-200 border-y border-gray-200 dark:divide-white/10 dark:border-white/10">
          {badge.unlocked ? (
            <>
              <Row label="Earned">
                {badge.earnedAt ? (
                  longDate(badge.earnedAt)
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} /> Yes
                  </span>
                )}
              </Row>
              {badge.earnedAt && <Row label="Held for">{heldFor(badge.earnedAt)}</Row>}
              <Row label="Rarity">{TIER_LABEL[tier]}</Row>
              <Row label="Category">{CATEGORY_LABEL[badge.category] ?? badge.category}</Row>
              <Row label="On your profile">{slotIndex >= 0 ? `Slot ${slotIndex + 1}` : "Not shown"}</Row>
            </>
          ) : (
            <>
              <Row label="Status">{hidden ? "Hidden" : "Locked"}</Row>
              {!hidden && guest && (
                <Row label="Goal">{badge.requirement.toLocaleString()}</Row>
              )}
              {!hidden && !guest && (
                <Row label="Progress">
                  {shownCurrent.toLocaleString()} / {badge.requirement.toLocaleString()}
                </Row>
              )}
              <Row label="Rarity">{TIER_LABEL[tier]}</Row>
              <Row label="Category">{CATEGORY_LABEL[badge.category] ?? badge.category}</Row>
            </>
          )}
        </dl>

        {/* Progress bar while it's still locked */}
        {!badge.unlocked && !guest && (
          <div className="mt-5">
            <div className="relative h-1.5 w-full rounded-full bg-gray-200/80 dark:bg-white/[0.06]">
              <motion.div
                className={`h-full rounded-full bg-gradient-to-r ${
                  hidden ? "from-slate-400 via-indigo-300 to-slate-300" : BADGE_VISUALS[badge.id]?.gradient || "from-gray-400 to-gray-500"
                }`}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%` }}
                transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
              />
              {hidden && (
                <span
                  aria-hidden
                  className="absolute -top-0.5 h-2.5 w-0.5 -translate-x-1/2 rounded-full bg-indigo-400"
                  style={{ left: `${REVEAL_AT * 100}%` }}
                />
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-gray-500 dark:text-gray-400">
              <span className="flex items-center gap-1">
                <Lock className="h-3 w-3" /> {hidden ? `Reveals at ${Math.round(REVEAL_AT * 100)}%` : "Locked"}
              </span>
              <span className="text-gray-900 dark:text-white">{hidden ? Math.min(pct, Math.round(REVEAL_AT * 100) - 1) : pct}%</span>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-auto pt-6">
          {badge.unlocked && picking ? (
            <BadgeSlotPicker badgeId={badge.id} allBadges={allBadges} onPlaced={() => setTimeout(() => setPicking(false), 900)} />
          ) : (
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="flex h-9 flex-1 items-center justify-center rounded-lg border border-gray-200 px-3.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]"
              >
                Close
              </button>
              {guest && (
                <Link
                  href={withNext("/signup", "/badges")}
                  className="flex h-9 flex-1 items-center justify-center rounded-lg bg-gray-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                >
                  Start earning it
                </Link>
              )}
              {badge.unlocked && (
                <button
                  onClick={() => setPicking(true)}
                  className="flex h-9 flex-1 items-center justify-center rounded-lg bg-gray-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                >
                  {slotIndex >= 0 ? "Move on profile" : "Show on profile"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
