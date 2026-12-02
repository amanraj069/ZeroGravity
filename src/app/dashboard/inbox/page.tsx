"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCheck, Inbox as InboxIcon, Sparkles, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { StarField } from "@/components/space/SpaceScene";
import { notificationService, type Notification } from "@/services/notificationService";
import { isReward } from "@/components/inbox/notificationKinds";
import NotificationRow from "@/components/inbox/NotificationRow";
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

/** Remembered per browser once the agent banner is closed. */
const AGENT_BANNER_KEY = "inbox:agentBannerDismissed";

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
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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
  // Hidden until we know it wasn't dismissed, so it never flashes for people who closed it
  const [showAgentBanner, setShowAgentBanner] = useState(false);

  useEffect(() => {
    try {
      setShowAgentBanner(localStorage.getItem(AGENT_BANNER_KEY) !== "1");
    } catch {
      setShowAgentBanner(true);
    }
  }, []);

  const dismissAgentBanner = () => {
    setShowAgentBanner(false);
    try {
      localStorage.setItem(AGENT_BANNER_KEY, "1");
    } catch {
      /* private mode: it just comes back next visit */
    }
  };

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
            className="pointer-events-none fixed left-[calc(50%+var(--shell-left)/2)] top-20 z-[100] -translate-x-1/2"
          >
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-[#0c0d11] py-2.5 pl-5 pr-4 text-white shadow-[0_12px_32px_-10px_rgba(16,185,129,0.6)]">
              <span className="text-lg font-semibold tabular-nums">+{claimedToast.toLocaleString()}</span>
              <CurrencyIcon size={14} className="!ml-1" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-2 w-full sm:mt-4">
        <PageHeader
          title="Inbox"
          subtitle={loading ? "Loading…" : unread > 0 ? `${unread} unread` : "You're all caught up"}
          actions={
            unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50 active:scale-[0.98] dark:border-white/10 dark:bg-[#18181b] dark:text-gray-200 dark:hover:bg-[#1f1f23]"
              >
                <CheckCheck size={15} /> Mark all read
              </button>
            )
          }
        />

        {/* Where the agent's reminders and plans will land */}
        <AnimatePresence initial={false}>
          {showAgentBanner && (
            <motion.div
              key="agent-banner"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="relative mb-6 overflow-hidden rounded-2xl bg-[#07080c] py-4 pl-5 pr-12 text-white ring-1 ring-white/[0.06]">
                <StarField count={28} maxTop={100} seed={6} />
                <button
                  type="button"
                  onClick={dismissAgentBanner}
                  aria-label="Dismiss"
                  className="absolute right-3 top-3 z-10 rounded-md p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X size={15} />
                </button>
                <div className="relative flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-500/15 text-purple-300">
                    <Sparkles size={17} strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="text-sm font-medium">Reminders from your agent will land here</p>
                    <p className="mt-0.5 text-sm text-white/55">
                      Soon you&apos;ll be able to say &ldquo;I have an exam on Friday&rdquo; or &ldquo;remind me at
                      6pm&rdquo;, and ZeroGravity will plan it and check in with you right here.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Filters: the same gliding switcher as the Goals page */}
        <SlidingTabs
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
                        <NotificationRow
                          key={n._id}
                          n={n}
                          time={timeLabel(n.createdAt, now)}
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
