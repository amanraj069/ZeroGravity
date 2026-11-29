"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, CheckCheck, Inbox as InboxIcon, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { StarField } from "@/components/space/SpaceScene";
import { notificationService, type Notification } from "@/services/notificationService";
import { isReward, kindOf } from "@/components/inbox/notificationKinds";
import SlidingTabs from "@/components/ui/SlidingTabs";

type Filter = "all" | "unread" | "rewards" | "updates";

const FILTERS: { id: Filter; label: string; test: (n: Notification) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "unread", label: "Unread", test: (n) => !n.isRead },
  { id: "rewards", label: "Rewards", test: (n) => isReward(n) },
  { id: "updates", label: "Updates", test: (n) => !isReward(n) },
];

const EMPTY_COPY: Record<Filter, { title: string; body: string }> = {
  all: { title: "Nothing here yet", body: "Rewards, updates and reminders will show up here." },
  unread: { title: "You're all caught up", body: "No unread notifications." },
  rewards: { title: "No rewards yet", body: "Leaderboard rewards you can claim will appear here." },
  updates: { title: "No updates", body: "Messages and updates from ZeroGravity will appear here." },
};

// ── date helpers ────────────────────────────────────────────────────────────
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function groupLabel(iso: string, now: Date) {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "This week";
  return "Earlier";
}

function timeLabel(iso: string, now: Date) {
  const d = new Date(iso);
  const mins = Math.round((now.getTime() - d.getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (startOfDay(d) === startOfDay(now)) return `${Math.floor(mins / 60)}h ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// ── row ─────────────────────────────────────────────────────────────────────
function InboxRow({
  n,
  now,
  claiming,
  onRead,
  onClaim,
}: {
  n: Notification;
  now: Date;
  claiming: boolean;
  onRead: (id: string) => void;
  onClaim: (id: string) => void;
}) {
  const kind = kindOf(n);
  const Icon = kind.icon;
  const canClaim = n.points > 0 && !n.isClaimed;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={() => !n.isRead && onRead(n._id)}
      className={`group relative flex gap-3.5 px-4 py-4 transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03] sm:px-5 ${
        n.isRead ? "" : "cursor-pointer"
      }`}
    >
      {!n.isRead && (
        <span className="absolute left-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-emerald-500" aria-label="Unread" />
      )}

      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${kind.tile}`}>
        <Icon size={17} strokeWidth={1.75} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p
            className={`text-sm ${
              n.isRead ? "text-gray-600 dark:text-gray-400" : "font-medium text-gray-900 dark:text-white"
            }`}
          >
            {n.title}
          </p>
          <span className="shrink-0 text-xs text-gray-400 dark:text-gray-500">{timeLabel(n.createdAt, now)}</span>
        </div>
        <p className="mt-0.5 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{n.message}</p>

        {(n.points > 0 || !n.isRead) && (
          <div className="mt-3 flex items-center gap-3">
            {canClaim && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClaim(n._id);
                }}
                disabled={claiming}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gray-900 px-3 text-xs font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
              >
                {claiming ? <Loader2 size={13} className="animate-spin" /> : null}
                Claim {n.points.toLocaleString()}
                <CurrencyIcon size={9} className="!ml-0.5" />
              </button>
            )}
            {n.points > 0 && n.isClaimed && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check size={13} strokeWidth={2.5} /> Claimed {n.points.toLocaleString()}
              </span>
            )}
            {!n.isRead && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRead(n._id);
                }}
                className="text-xs text-gray-500 opacity-100 transition-opacity hover:text-gray-900 dark:text-gray-400 dark:hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
              >
                Mark as read
              </button>
            )}
          </div>
        )}
      </div>
    </motion.li>
  );
}

// ── page ────────────────────────────────────────────────────────────────────
export default function InboxPage() {
  const { isLoggedIn, isLoading: authLoading, refreshPoints } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimedToast, setClaimedToast] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!authLoading && !isLoggedIn) router.push("/login");
  }, [authLoading, isLoggedIn, router]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await notificationService.getNotifications();
      setItems(data.notifications);
      setNow(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your inbox.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn) load();
  }, [isLoggedIn, load]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    try {
      await notificationService.markAsRead(id);
    } catch {
      load(); // resync if it failed
    }
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationService.markAllAsRead();
    } catch {
      load();
    }
  };

  const claim = async (id: string) => {
    setClaiming(id);
    try {
      const res = await notificationService.claimPoints(id);
      const wasUnread = items.find((n) => n._id === id)?.isRead === false;
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isClaimed: true, isRead: true } : n)));
      if (wasUnread) notificationService.markAsRead(id).catch(() => {});
      setClaimedToast(res.pointsAdded);
      setTimeout(() => setClaimedToast(null), 2000);
      await refreshPoints();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't claim those points.");
    } finally {
      setClaiming(null);
    }
  };

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, items.filter(f.test).length])) as Record<Filter, number>,
    [items],
  );

  const groups = useMemo(() => {
    const visible = items.filter(FILTERS.find((f) => f.id === filter)!.test);
    const out: { label: string; items: Notification[] }[] = [];
    for (const n of visible) {
      const label = groupLabel(n.createdAt, now);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(n);
      else out.push({ label, items: [n] });
    }
    return out;
  }, [items, filter, now]);

  const unread = counts.unread ?? 0;

  return (
    <DashboardLayout>
      {/* Points claimed */}
      <AnimatePresence>
        {claimedToast !== null && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="pointer-events-none fixed left-1/2 top-20 z-[100] -translate-x-1/2"
          >
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-[#0c0d11] py-2.5 pl-5 pr-4 text-white shadow-[0_12px_32px_-10px_rgba(16,185,129,0.6)]">
              <span className="text-lg font-semibold tabular-nums">+{claimedToast.toLocaleString()}</span>
              <CurrencyIcon size={14} className="!ml-1" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Same width as every other app page (DashboardLayout sets it) */}
      <div className="w-full py-4 sm:py-6">
        {/* Header */}
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-white sm:text-3xl">Inbox</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {loading ? "Loading…" : unread > 0 ? `${unread} unread` : "You're all caught up"}
            </p>
          </div>
          {unread > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50 active:scale-[0.98] dark:border-white/10 dark:bg-[#18181b] dark:text-gray-200 dark:hover:bg-[#1f1f23]"
            >
              <CheckCheck size={15} /> Mark all read
            </button>
          )}
        </div>

        {/* Where the agent's reminders and plans will land */}
        <div className="relative mt-6 overflow-hidden rounded-2xl bg-[#07080c] px-5 py-4 text-white ring-1 ring-white/[0.06]">
          <StarField count={28} maxTop={100} seed={6} />
          <div className="relative flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-500/15 text-purple-300">
              <Sparkles size={17} strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-sm font-medium">Reminders from your agent will land here</p>
              <p className="mt-0.5 text-sm text-white/55">
                Soon you&apos;ll be able to say &ldquo;I have an exam on Friday&rdquo; or &ldquo;remind me at 6pm&rdquo;, and
                ZeroGravity will plan it and check in with you right here.
              </p>
            </div>
          </div>
        </div>

        {/* Filters: the same gliding switcher as the Goals page */}
        <SlidingTabs
          className="mt-6"
          layoutId="inbox-filter"
          active={filter}
          onChange={setFilter}
          tabs={FILTERS.map((f) => ({
            id: f.id,
            label: f.label,
            badge:
              !loading && counts[f.id] > 0 ? (
                <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{counts[f.id]}</span>
              ) : undefined,
          }))}
        />

        {/* List */}
        <div className="mt-4">
          {loading ? (
            <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-[#18181b]">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3.5 px-5 py-4">
                  <div className="h-9 w-9 rounded-lg skeleton" />
                  <div className="flex-1 space-y-2 py-0.5">
                    <div className="h-3.5 w-1/3 rounded skeleton" />
                    <div className="h-3 w-2/3 rounded skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center dark:border-white/[0.07] dark:bg-[#18181b]">
              <AlertCircle className="h-7 w-7 text-red-500 dark:text-red-400" />
              <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  load();
                }}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
              >
                Try again
              </button>
            </div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 px-6 py-16 text-center dark:border-white/10">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-gray-400 dark:bg-white/[0.05] dark:text-gray-500">
                <InboxIcon size={20} strokeWidth={1.75} />
              </span>
              <p className="mt-4 text-sm font-medium text-gray-900 dark:text-white">{EMPTY_COPY[filter].title}</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{EMPTY_COPY[filter].body}</p>
            </div>
          ) : (
            <div className="space-y-6">
              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                  {error}
                </p>
              )}
              {groups.map((g) => (
                <section key={g.label}>
                  <h2 className="mb-2 px-1 text-xs font-medium text-gray-500 dark:text-gray-400">{g.label}</h2>
                  <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-[#18181b]">
                    <AnimatePresence initial={false}>
                      {g.items.map((n) => (
                        <InboxRow
                          key={n._id}
                          n={n}
                          now={now}
                          claiming={claiming === n._id}
                          onRead={markRead}
                          onClaim={claim}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
