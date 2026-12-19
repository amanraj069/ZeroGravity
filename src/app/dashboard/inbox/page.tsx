"use client";

import LoadMore from "@/components/ui/LoadMore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCheck, Inbox as InboxIcon, Sparkles, X } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import { useClaimReward } from "@/hooks/useClaimReward";
import { StarField } from "@/components/space/SpaceScene";
import { notificationService, type InboxFilter, type Notification } from "@/services/notificationService";
import { isReward } from "@/components/inbox/notificationKinds";
import NotificationRow from "@/components/inbox/NotificationRow";
import SlidingTabs from "@/components/ui/SlidingTabs";

type Filter = InboxFilter;

/** Notifications fetched per request. Older ones come in with "Load more". */
const PAGE_SIZE = 20;

// The server filters each tab; `test` is the same rule, used to keep the list right after a
// local change (reading something in the Unread tab takes it out of that tab).
const FILTERS: { id: Filter; label: string; test: (n: Notification) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "unread", label: "Unread", test: (n) => !n.isRead },
  { id: "rewards", label: "Rewards", test: (n) => isReward(n) },
  { id: "updates", label: "Updates", test: (n) => !isReward(n) },
];

const EMPTY_COPY: Record<Filter, { title: string; body: string }> = {
  all: { title: "Nothing here yet", body: "Rewards, updates and reminders will show up here." },
  unread: { title: "You're all caught up", body: "No unread notifications." },
  rewards: { title: "No rewards yet", body: "Coins and AI credits from the leaderboard, badges and streaks appear here to claim." },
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
    ...(typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches
      ? { hour: "numeric", minute: "2-digit" }
      : {}),
  });
}

// ── page ────────────────────────────────────────────────────────────────────
export default function InboxPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const router = useRouter();
  // The pages loaded so far for the open tab, newest first
  const [items, setItems] = useState<Notification[]>([]);
  // Where the next page starts; null when everything is loaded
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  // Totals for every tab over the whole inbox, from the server
  const [serverCounts, setServerCounts] = useState<Record<Filter, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [claiming, setClaiming] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  // Hidden until we know it wasn't dismissed, so it never flashes for people who closed it
  const [showAgentBanner, setShowAgentBanner] = useState(false);
  // The newest list request. An answer to any earlier one is dropped, so a slow page for a tab
  // the user has already left can't land in the tab they are looking at.
  const latestRequest = useRef(0);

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

  // First page of a tab. Replaces whatever is on screen. `keepError` leaves a message about a
  // failed action in place while the list is brought back in line with the server.
  const load = useCallback(async (tab: Filter, { keepError = false } = {}) => {
    const request = ++latestRequest.current;
    if (!keepError) setError(null);
    setMoreError(null);
    try {
      const data = await notificationService.getNotifications({ filter: tab, limit: PAGE_SIZE });
      if (request !== latestRequest.current) return;
      const test = FILTERS.find((f) => f.id === tab)!.test;
      setItems(data.notifications.filter(test));
      setNextCursor(data.hasMore ? data.nextCursor : null);
      setServerCounts(data.counts ?? null);
      setNow(new Date());
    } catch (e) {
      if (request !== latestRequest.current) return;
      setItems([]);
      setNextCursor(null);
      setError(e instanceof Error ? e.message : "Couldn't load your inbox.");
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn) load(filter);
  }, [isLoggedIn, filter, load]);

  const changeFilter = (tab: Filter) => {
    if (tab === filter) return;
    setFilter(tab);
    setLoading(true);
    setItems([]);
    setNextCursor(null);
  };

  // The next page of the open tab, added below what is already there
  const loadMore = useCallback(async () => {
    if (!nextCursor) return;
    const request = ++latestRequest.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const data = await notificationService.getNotifications({
        filter,
        limit: PAGE_SIZE,
        cursor: nextCursor,
      });
      if (request !== latestRequest.current) return;
      const test = FILTERS.find((f) => f.id === filter)!.test;
      setItems((prev) => {
        // A row can only repeat if the same page was answered twice; keep the first copy
        const seen = new Set(prev.map((n) => n._id));
        return [...prev, ...data.notifications.filter((n) => !seen.has(n._id) && test(n))];
      });
      setNextCursor(data.hasMore ? data.nextCursor : null);
      if (data.counts) setServerCounts(data.counts);
    } catch (e) {
      if (request !== latestRequest.current) return;
      setMoreError(e instanceof Error ? e.message : "Couldn't load more.");
    } finally {
      if (request === latestRequest.current) setLoadingMore(false);
    }
  }, [filter, nextCursor]);

  // Reading or clearing rows can empty the Unread tab while older unread ones are still on the
  // server. Fetch them, so "nothing here" is only ever shown when it is true.
  useEffect(() => {
    if (!loading && !loadingMore && !error && !moreError && items.length === 0 && nextCursor) {
      loadMore();
    }
  }, [loading, loadingMore, error, moreError, items.length, nextCursor, loadMore]);

  // One notification became read, here, before the server confirms it
  const applyRead = (id: string, patch: Partial<Notification> = {}) => {
    const wasUnread = items.find((n) => n._id === id)?.isRead === false;
    setItems((prev) =>
      filter === "unread"
        ? prev.filter((n) => n._id !== id)
        : prev.map((n) => (n._id === id ? { ...n, ...patch, isRead: true } : n)),
    );
    if (wasUnread) {
      setServerCounts((c) => (c ? { ...c, unread: Math.max(0, c.unread - 1) } : c));
    }
  };

  const markRead = async (id: string) => {
    applyRead(id);
    try {
      await notificationService.markAsRead(id);
    } catch {
      load(filter); // resync if it failed
    }
  };

  const markAllRead = async () => {
    setItems((prev) => (filter === "unread" ? [] : prev.map((n) => ({ ...n, isRead: true }))));
    if (filter === "unread") {
      // Nothing is unread any more, including a page that may be on its way
      latestRequest.current++;
      setLoadingMore(false);
      setNextCursor(null);
    }
    setServerCounts((c) => (c ? { ...c, unread: 0 } : c));
    try {
      await notificationService.markAllAsRead();
    } catch {
      load(filter);
    }
  };

  const claimReward = useClaimReward();
  const claim = async (id: string) => {
    const n = items.find((x) => x._id === id);
    if (claiming || !n) return;
    setClaiming(id);
    try {
      const outcome = await claimReward(n);
      // Claiming also marks it read, on the server and here
      if (outcome === "claimed") applyRead(id, { isClaimed: true });
      // Expired, or claimed in another tab: show what the server has
      else if (outcome !== "cancelled") load(filter);
    } finally {
      setClaiming(null);
    }
  };

  // Totals come from the server, because the list on screen is only part of the inbox. An older
  // server sends none; then the list is the whole inbox and can be counted directly.
  const counts = useMemo(
    () =>
      serverCounts ??
      (filter === "all" && !loading
        ? (Object.fromEntries(FILTERS.map((f) => [f.id, items.filter(f.test).length])) as Record<Filter, number>)
        : null),
    [serverCounts, filter, loading, items],
  );

  const groups = useMemo(() => {
    const out: { label: string; items: Notification[] }[] = [];
    for (const n of items) {
      const label = groupLabel(n.createdAt, now);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(n);
      else out.push({ label, items: [n] });
    }
    return out;
  }, [items, now]);

  const unread = counts?.unread ?? items.filter((n) => !n.isRead).length;
  // Never fewer than what is on screen (a notification can arrive between two requests)
  const total = Math.max(counts?.[filter] ?? 0, items.length);

  let subtitle: string;
  if (loading && !counts) subtitle = "Loading…";
  else if (unread > 0) subtitle = `${unread.toLocaleString()} unread`;
  else subtitle = "You're all caught up";

  // Exactly one of these is shown in the list area
  const showSkeleton = Boolean(loading || (items.length === 0 && (loadingMore || (nextCursor && !moreError))));
  const showError = !showSkeleton && Boolean(error && items.length === 0);
  const showEmpty = !showSkeleton && !showError && groups.length === 0 && !moreError;
  const showList = !showSkeleton && !showError && !showEmpty;

  return (
    <DashboardLayout>
      <div className="mt-2 w-full sm:mt-4">
        <PageHeader
          title="Inbox"
          subtitle={subtitle}
          actions={
            unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-[13px] font-medium sm:h-9 sm:px-3.5 sm:text-sm text-gray-700 transition-all hover:bg-gray-50 active:scale-[0.98] dark:border-white/10 dark:bg-[#131313] dark:text-gray-200 dark:hover:bg-[#1a1a1a]"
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
              <div className="relative mb-6 overflow-hidden rounded-xl bg-[#07080c] py-4 pl-5 pr-12 text-white ring-1 ring-white/[0.06]">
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
          dense
          active={filter}
          onChange={changeFilter}
          tabs={FILTERS.map((f) => ({
            id: f.id,
            label: f.label,
            badge:
              counts && counts[f.id] > 0 ? (
                <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">
                  {counts[f.id] > 999 ? "999+" : counts[f.id]}
                </span>
              ) : undefined,
          }))}
        />

        {/* List */}
        <div className="mt-4">
          {showSkeleton && (
            <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-[#131313]">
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
          )}
          {showError && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white px-6 py-16 text-center dark:border-white/[0.07] dark:bg-[#131313]">
              <AlertCircle className="h-7 w-7 text-red-500 dark:text-red-400" />
              <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  load(filter);
                }}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-gray-900 px-3.5 text-sm font-medium text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
              >
                Try again
              </button>
            </div>
          )}
          {showEmpty && (
            <EmptyState icon={InboxIcon} title={EMPTY_COPY[filter].title} description={EMPTY_COPY[filter].body} />
          )}
          {showList && (
            <div className="space-y-6">
              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                  {error}
                </p>
              )}
              {groups.map((g) => (
                <section key={g.label}>
                  <h2 className="mb-2 px-1 text-xs font-medium text-gray-500 dark:text-gray-400">{g.label}</h2>
                  <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-[#131313]">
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

              {/* Older notifications, a page at a time */}
              <LoadMore
                className="pb-2"
                shown={items.length}
                total={total}
                hasMore={Boolean(nextCursor)}
                loading={loadingMore}
                error={moreError}
                onLoadMore={loadMore}
                pageSize={PAGE_SIZE}
              />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
