"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  notificationService,
  Notification,
} from "@/services/notificationService";
import { useClaimReward } from "@/hooks/useClaimReward";
import { announcePopover, topbarPopoverArrow, topbarPopoverPlacement, useClosesWithOtherPopovers } from "@/lib/topbarPopover";
import NotificationRow from "@/components/inbox/NotificationRow";
import { useHasUnreadNotifications } from "@/hooks/useUnreadNotifications";

/** The bell shows the newest few; the Inbox pages through the rest. */
const BELL_LIMIT = 10;

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  // Unread in the whole inbox, not only among the few shown here
  const [unreadTotal, setUnreadTotal] = useState(0);
  // Shared with the Inbox nav item's dot, so they never show different answers
  const hasNewNotifications = useHasUnreadNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Brings the open list up to date after a change, without a loading state
  const fetchNotifications = async () => {
    try {
      const fullData = await notificationService.getNotifications({ limit: BELL_LIMIT });
      setNotifications(fullData.notifications);
      setUnreadTotal(fullData.unreadCount ?? 0);
    } catch {
      // What's shown stays; opening the bell again loads it afresh
    }
  };

  // Opening this closes the other top bar popovers (streak, credits), and theirs close this
  useEffect(() => {
    if (isOpen) announcePopover("notifications");
  }, [isOpen]);
  const closeBell = useCallback(() => setIsOpen(false), []);
  useClosesWithOtherPopovers("notifications", isOpen, closeBell);

  const { claim: claimReward, claiming } = useClaimReward((id) =>
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isClaimed: true, isRead: true } : n))),
  );

  // Close on a click outside or Escape. Not while a reward is being claimed: it stays until the
  // points are in, and a click may be answering the "bank is almost full" question on top of it.
  useEffect(() => {
    if (!isOpen || claiming) return;
    const onDown = (e: MouseEvent) => {
      if (!dropdownRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, claiming]);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const data = await notificationService.getNotifications({ limit: BELL_LIMIT });
      setNotifications(data.notifications);
      setUnreadTotal(data.unreadCount ?? 0);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    if (!isOpen) load();
    setIsOpen(!isOpen);
  };

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await notificationService.markAsRead(notificationId);
      setNotifications((prev) => prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n)));
      fetchNotifications(); // Fetch in background to sync state without blocking
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const handleClaimPoints = async (notificationId: string) => {
    const notification = notifications.find((n) => n._id === notificationId);
    if (!notification || claiming) return;
    const outcome = await claimReward(notification);
    if (outcome === "claimed") setIsOpen(false);
    if (outcome !== "cancelled") await fetchNotifications();
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadTotal(0);
      fetchNotifications(); // Fetch in background
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const failedMessage = failed ? (
    <div className="px-4 py-9 text-center text-sm text-gray-500 dark:text-gray-400">
      <p>Couldn&apos;t load your notifications.</p>
      <button
        type="button"
        onClick={load}
        className="mt-2 font-medium text-gray-900 underline-offset-4 hover:underline dark:text-white"
      >
        Try again
      </button>
    </div>
  ) : null;
  const emptyMessage =
    notifications.length === 0 ? (
      <p className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">You&apos;re all caught up</p>
    ) : null;

  return (
    <>
      <div ref={dropdownRef}>
        <div className="relative">
        <button
          onClick={handleToggle}
          className={`relative rounded-lg p-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.06] ${
            isOpen ? "bg-gray-100 text-gray-900 dark:bg-white/[0.06] dark:text-white" : "text-gray-700 dark:text-gray-200"
          }`}
          aria-label="Notifications"
          aria-expanded={isOpen}
          data-tour="bell"
        >
          <Bell className="h-5 w-5" />
          {hasNewNotifications && (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[#fafafa] dark:ring-[#0c0c0c]" aria-label="Unread notifications" />
          )}
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="arrow"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              aria-hidden
              className={topbarPopoverArrow}
            />
          )}
        </AnimatePresence>
        </div>

        {/* Popover: ends at the bell's right edge, grows from that corner */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="popover"
              initial={{ opacity: 0, scale: 0.96, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              style={{ transformOrigin: "top right" }}
              className={`w-[min(22rem,80vw)] ${topbarPopoverPlacement}`}
            >
              <div className="flex max-h-[min(28rem,calc(100dvh-6rem))] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#131313]">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2 dark:border-white/[0.06]">
                <h3 className="text-[15px] font-medium text-gray-900 dark:text-white">Notifications</h3>
                <div className="flex items-center gap-1.5">
                  {(unreadTotal > 0 || notifications.some((n) => !n.isRead)) && (
                    <button
                      onClick={handleMarkAllAsRead}
                      className="text-xs text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    >
                      Mark all read
                    </button>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    aria-label="Close"
                    className="-mr-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:text-gray-700 dark:hover:text-gray-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {loading ? (
                  <div className="space-y-3 p-4">
                    {[0, 1].map((i) => (
                      <div key={i} className="space-y-2">
                        <div className="h-3.5 w-2/3 rounded skeleton" />
                        <div className="h-3 w-full rounded skeleton" />
                      </div>
                    ))}
                  </div>
                ) : (
                  failedMessage ?? emptyMessage ?? (
                  <ul className="divide-y divide-gray-100 dark:divide-white/[0.06]">
                    <AnimatePresence initial={false}>
                      {notifications.map((notification) => (
                        <NotificationRow
                          key={notification._id}
                          n={notification}
                          compact
                          time={new Date(notification.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          claiming={claiming}
                          onRead={handleMarkAsRead}
                          onClaim={handleClaimPoints}
                          onOpen={closeBell}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                  )
                )}
              </div>

              {/* The full history lives in the Inbox */}
              <Link
                href="/dashboard/inbox"
                onClick={() => setIsOpen(false)}
                className="block border-t border-gray-100 px-4 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/[0.06] dark:text-gray-200 dark:hover:bg-white/[0.04]"
              >
                View all in Inbox
              </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
