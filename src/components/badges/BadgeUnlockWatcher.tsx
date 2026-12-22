"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { badgeRarity, TIER_LABEL } from "@/components/badges/BadgeArt";
import BadgeSparkles from "@/components/badges/BadgeSparkles";
import Badge3D from "@/components/badges/Badge3D";
import BadgeSlotPicker, { profileSlots } from "@/components/badges/BadgeSlotPicker";
import MysteryBadge from "@/components/badges/MysteryBadge";
import { useOverlayTurn } from "@/lib/overlayLock";
import {
  BADGE_VISUALS,
  BadgeProgress,
  fetchBadgeProgress,
  PRESTIGE_ORDER,
  REVEAL_AT,
} from "@/services/badgeService";

/**
 * Celebrates badge moments. Badges are computed on the server on every read, so this browser
 * remembers what it has already shown and pops up anything new:
 *  - "reveal": a hidden badge reached REVEAL_AT progress, so its name and artwork are uncovered
 *  - "unlock": a badge was earned (with the option to put it on the profile)
 * The very first check on a browser only records the current state (no flood of old moments).
 */

type Moment = { kind: "reveal" | "unlock"; badge: BadgeProgress };

const SEEN_KEY = (userId: string) => `zg_seen_badges_${userId}`;
const REVEALED_KEY = (userId: string) => `zg_revealed_badges_${userId}`;
const BRONZE_KEY = (userId: string) => `zg_bronze_seeded_${userId}`;
const WELCOME_KEY = (userId: string) => `zg_welcome_shown_${userId}`;
const WELCOME_ID = "welcome-aboard";
const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;
const RECHECK_MS = 30_000;

const rgbOf = (id: string) =>
  BADGE_VISUALS[id]?.glow.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)?.slice(1, 4).join(",") ?? "148,163,184";


// Particles that burst out of the emblem when the dialog opens
const BURST = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 2) * 0.17;
  const dist = 90 + (i % 3) * 32;
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, size: 3 + (i % 3) * 1.5, delay: (i % 4) * 0.03 };
});

const readIds = (key: string): string[] | null => {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
};
const removeId = (key: string, id: string) => {
  const ids = readIds(key);
  if (!ids?.includes(id)) return;
  try {
    localStorage.setItem(key, JSON.stringify(ids.filter((x) => x !== id)));
  } catch {}
};
const addId = (key: string, id: string) => {
  const ids = readIds(key) ?? [];
  if (!ids.includes(id)) ids.push(id);
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {}
};

export default function BadgeUnlockWatcher() {
  const { user, isLoggedIn } = useAuth();
  const pathname = usePathname();
  const [queue, setQueue] = useState<Moment[]>([]);
  const [allBadges, setAllBadges] = useState<BadgeProgress[]>([]);
  const [picking, setPicking] = useState(false);
  const lastCheck = useRef(0);
  const inFlight = useRef(false);
  const userId = user?.userId;
  const userCreatedAt = user?.createdAt;

  const check = useCallback(
    async (force = false) => {
      if (!userId || inFlight.current) return;
      if (!force && Date.now() - lastCheck.current < RECHECK_MS) return;
      inFlight.current = true;
      lastCheck.current = Date.now();
      try {
        const data = await fetchBadgeProgress();
        if (!data?.badges) return;
        setAllBadges(data.badges);
        const unlocked = data.badges.filter((b) => b.unlocked);
        const revealed = data.badges.filter((b) => !b.unlocked && b.progress >= REVEAL_AT);

        // Accounts under a day old get every badge moment (Welcome Aboard, first task…)
        const createdAt = userCreatedAt ? new Date(userCreatedAt).getTime() : 0;
        const isNewAccount = createdAt > 0 && Date.now() - createdAt < NEW_ACCOUNT_MS;

        // Read before the bronze seeding below writes to it: a browser that has never stored
        // revealed badges gets them recorded quietly, not a pop-up for each one
        const firstRevealVisit = !readIds(REVEALED_KEY(userId));
        // First visit on this browser: remember the current state quietly (unless brand new)
        if (!readIds(SEEN_KEY(userId))) {
          localStorage.setItem(SEEN_KEY(userId), JSON.stringify(isNewAccount ? [] : unlocked.map((b) => b.id)));
        }
        // The bronze "getting started" badges came later: existing users who already did those
        // things get them quietly instead of six pop-ups in a row
        if (!localStorage.getItem(BRONZE_KEY(userId))) {
          if (!isNewAccount) {
            unlocked.filter((b) => b.category === "start").forEach((b) => {
              addId(SEEN_KEY(userId), b.id);
              addId(REVEALED_KEY(userId), b.id);
            });
          }
          localStorage.setItem(BRONZE_KEY(userId), "1");
        }
        // Every account gets the Welcome Aboard moment once, older ones included (the quiet
        // seeding above used to swallow it for accounts that existed before the badge)
        if (!localStorage.getItem(WELCOME_KEY(userId)) && unlocked.some((b) => b.id === WELCOME_ID)) {
          removeId(SEEN_KEY(userId), WELCOME_ID);
          localStorage.setItem(WELCOME_KEY(userId), "1");
        }
        const seen = readIds(SEEN_KEY(userId));
        if (firstRevealVisit) {
          localStorage.setItem(
            REVEALED_KEY(userId),
            JSON.stringify([...new Set([...(readIds(REVEALED_KEY(userId)) || []), ...[...unlocked, ...revealed].map((b) => b.id)])]),
          );
        }
        const seenRevealed = firstRevealVisit ? null : readIds(REVEALED_KEY(userId));

        const byPrestige = (a: BadgeProgress, b: BadgeProgress) =>
          PRESTIGE_ORDER.indexOf(b.id) - PRESTIGE_ORDER.indexOf(a.id);
        const reveals: Moment[] = seenRevealed
          ? revealed.filter((b) => !seenRevealed.includes(b.id)).sort(byPrestige).map((badge) => ({ kind: "reveal", badge }))
          : [];
        // Most prestigious last, so it's the final (and biggest) moment
        const unlocks: Moment[] = seen
          ? unlocked.filter((b) => !seen.includes(b.id)).sort(byPrestige).map((badge) => ({ kind: "unlock", badge }))
          : [];

        const fresh = [...reveals, ...unlocks];
        if (fresh.length) {
          setQueue((q) => [
            ...q,
            ...fresh.filter((f) => !q.some((x) => x.kind === f.kind && x.badge.id === f.badge.id)),
          ]);
        }
      } finally {
        inFlight.current = false;
      }
    },
    [userId, userCreatedAt],
  );

  // On load, on page changes and when the tab regains focus (throttled)
  useEffect(() => {
    if (isLoggedIn && userId) check();
  }, [isLoggedIn, userId, pathname, check]);

  useEffect(() => {
    const onFocus = () => check();
    // Fired after points refresh (tasks, quizzes, goals…): check right away
    const onAction = () => setTimeout(() => check(true), 400);
    window.addEventListener("focus", onFocus);
    window.addEventListener("zg:check-badges", onAction);
    window.addEventListener("streak-updated", onAction);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("zg:check-badges", onAction);
      window.removeEventListener("streak-updated", onAction);
    };
  }, [check]);

  // Never on top of another auto pop-up (a tour, login bonus, broken streak): waits for its turn
  const turn = useOverlayTurn("badge", queue.length > 0);
  const moment = turn ? queue[0] : undefined;
  const current = moment?.badge;
  const isReveal = moment?.kind === "reveal";

  const dismiss = useCallback(() => {
    if (!moment || !userId) return;
    // An earned badge is also no longer a mystery
    addId(REVEALED_KEY(userId), moment.badge.id);
    if (moment.kind === "unlock") addId(SEEN_KEY(userId), moment.badge.id);
    setPicking(false);
    setQueue((q) => q.slice(1));
  }, [moment, userId]);

  useEffect(() => {
    if (!moment) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moment, dismiss]);

  const alreadyEquipped = !!current && profileSlots(user, allBadges, current.id).includes(current.id);

  const rgb = current ? rgbOf(current.id) : "148,163,184";
  const tint = (a: number) => `rgba(${rgb},${a})`;
  const tier = current ? badgeRarity(current.id) : "silver";
  const pct = current ? Math.round(current.progress * 100) : 0;
  const categoryLabel =
    current?.category === "start" ? "Getting started" : <span className="capitalize">{current?.category}</span>;

  return (
    <AnimatePresence>
      {moment && current && (
        <motion.div
          key={`${moment.kind}-${current.id}`}
          className="fixed bottom-0 left-[var(--shell-left)] right-0 top-14 z-[120] flex items-center justify-center bg-scrim px-[10vw] py-4 sm:p-4 backdrop-blur-sm sm:top-[64px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismiss}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="badge-moment-title"
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white px-6 pb-7 pt-10 sm:px-8 text-center shadow-2xl dark:border-white/10 dark:bg-surface"
            initial={{ y: 24, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 12, scale: 0.98, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={dismiss}
              aria-label="Close"
              className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Spotlight: starts as a cold mystery glow on a reveal, then warms to the badge's colour */}
            <motion.div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 -translate-y-1/4 rounded-full blur-3xl"
              initial={{
                background: isReveal
                  ? "radial-gradient(circle, rgba(129,140,248,0.3) 0%, rgba(129,140,248,0) 70%)"
                  : `radial-gradient(circle, ${tint(0.45)} 0%, ${tint(0)} 70%)`,
              }}
              animate={{ background: `radial-gradient(circle, ${tint(isReveal ? 0.35 : 0.45)} 0%, ${tint(0)} 70%)` }}
              transition={{ duration: 0.8, delay: isReveal ? 0.9 : 0 }}
            />

            <div className="relative mx-auto h-48 w-48 sm:h-56 sm:w-56">
              {/* Burst: right away for an unlock, at the moment the outline breaks for a reveal */}
              {BURST.map((p, i) => (
                <motion.span
                  key={i}
                  aria-hidden
                  className="absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    width: p.size,
                    height: p.size,
                    background: i % 3 === 0 ? "#ffffff" : tint(1),
                    boxShadow: `0 0 6px ${tint(0.9)}`,
                  }}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                  animate={{ x: p.x, y: p.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
                  transition={{ duration: 1.1, delay: (isReveal ? 0.95 : 0.25) + p.delay, ease: "easeOut" }}
                />
              ))}

              {isReveal ? (
                <>
                  {/* The mystery outline trembles, then breaks apart… */}
                  <motion.div
                    className="absolute inset-0"
                    initial={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    animate={{
                      x: [0, -2, 2, -2, 2, 0, 0],
                      opacity: [1, 1, 1, 1, 1, 1, 0],
                      scale: [1, 1, 1, 1, 1, 1.02, 1.35],
                      filter: ["blur(0px)", "blur(0px)", "blur(0px)", "blur(0px)", "blur(0px)", "blur(0px)", "blur(6px)"],
                    }}
                    transition={{ duration: 1.25, times: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], ease: "easeOut" }}
                  >
                    <MysteryBadge badgeId={current.id} className="h-full w-full" />
                  </motion.div>
                  {/* …and the badge forms out of it */}
                  <motion.div
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 0.7, filter: "blur(8px) brightness(2)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px) brightness(1)" }}
                    transition={{ duration: 0.7, delay: 0.95, ease: [0.2, 0.8, 0.2, 1] }}
                  >
                    <BadgeSparkles badgeId={current.id} color={tint(1)} />
                    <Badge3D badgeId={current.id} className="h-full w-full" glow={tint(0.55)} />
                  </motion.div>
                </>
              ) : (
                <>
                  <BadgeSparkles badgeId={current.id} color={tint(1)} />
                  <motion.div
                    className="h-full w-full"
                    initial={{ scale: 0.5, rotate: -10, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
                  >
                    <Badge3D badgeId={current.id} className="h-full w-full" glow={tint(0.65)} />
                  </motion.div>
                </>
              )}
            </div>

            {/* Text: for a reveal it fades in once the badge has formed */}
            <motion.div
              className="relative mt-3"
              initial={isReveal ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: isReveal ? 1.3 : 0 }}
            >
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {isReveal ? "Badge revealed" : `${TIER_LABEL[tier]} badge`} ·{" "}
                {isReveal ? TIER_LABEL[tier] : categoryLabel}
              </p>
              <h2 id="badge-moment-title" className="mt-1.5 text-xl font-semibold tracking-tight sm:text-2xl text-gray-900 dark:text-white">
                {isReveal ? current.name : `You earned ${current.name}`}
              </h2>
              <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400 sm:text-base">{current.description}</p>

              {isReveal && (
                <div className="mx-auto mt-5 max-w-[300px]">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200/80 dark:bg-white/[0.06]">
                    <motion.div
                      className={`h-full rounded-full bg-gradient-to-r ${BADGE_VISUALS[current.id]?.gradient || "from-gray-400 to-gray-500"}`}
                      style={{ boxShadow: `0 0 10px ${tint(0.6)}` }}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.9, delay: 1.5, ease: "easeOut" }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] font-medium tabular-nums text-gray-500 dark:text-gray-400">
                    <span>
                      {current.current.toLocaleString()} / {current.requirement.toLocaleString()}
                    </span>
                    <span className="text-gray-900 dark:text-white">{pct}%</span>
                  </div>
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">You&apos;re over halfway. Finish it to earn it.</p>
                </div>
              )}
            </motion.div>

            {isReveal && (
              <motion.div
                className="relative mt-6 flex gap-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.4 }}
              >
                <Link
                  href="/badges"
                  onClick={dismiss}
                  className="flex h-10 flex-auto whitespace-nowrap px-3 max-[345px]:px-2 sm:h-11 items-center justify-center rounded-lg border border-gray-200 text-[13px] max-[345px]:text-xs font-medium sm:text-sm text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]"
                >
                  View badges
                </Link>
                <button
                  onClick={dismiss}
                  className="flex h-10 flex-auto whitespace-nowrap px-3 max-[345px]:px-2 sm:h-11 items-center justify-center rounded-lg bg-gray-900 text-[13px] max-[345px]:text-xs font-medium sm:text-sm text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                >
                  Keep going
                </button>
              </motion.div>
            )}
            {!isReveal && !picking && (
              <div className="relative mt-6 flex gap-2">
                <Link
                  href="/badges"
                  onClick={dismiss}
                  className="flex h-10 flex-auto whitespace-nowrap px-3 max-[345px]:px-2 sm:h-11 items-center justify-center rounded-lg border border-gray-200 text-[13px] max-[345px]:text-xs font-medium sm:text-sm text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]"
                >
                  View badges
                </Link>
                <button
                  onClick={() => (alreadyEquipped ? dismiss() : setPicking(true))}
                  className="flex h-10 flex-auto whitespace-nowrap px-3 max-[345px]:px-2 sm:h-11 items-center justify-center rounded-lg bg-gray-900 text-[13px] max-[345px]:text-xs font-medium sm:text-sm text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                >
                  {alreadyEquipped ? "Done" : "Show on profile"}
                </button>
              </div>
            )}
            {!isReveal && picking && (
              <div className="relative mt-5">
                <BadgeSlotPicker badgeId={current.id} allBadges={allBadges} onPlaced={() => setTimeout(dismiss, 1100)} />
              </div>
            )}

            {queue.length > 1 && (
              <p className="relative mt-4 text-xs text-gray-400 dark:text-gray-500">
                {queue.length - 1} more {queue.length - 1 === 1 ? "badge moment" : "badge moments"} waiting
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
