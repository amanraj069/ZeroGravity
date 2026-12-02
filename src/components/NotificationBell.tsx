"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  notificationService,
  Notification,
} from "@/services/notificationService";
import { useAuth } from "@/contexts/AuthContext";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import NotificationRow from "@/components/inbox/NotificationRow";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";

interface PointsAnimation {
  points: number;
}

export default function NotificationBell() {
  const { refreshPoints } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [hasNewNotifications, setHasNewNotifications] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pointsAnimation, setPointsAnimation] =
    useState<PointsAnimation | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await notificationService.getNotificationCount();
      setHasNewNotifications(data.unreadCount > 0);

      if (isOpen) {
        const fullData = await notificationService.getNotifications();
        setNotifications(fullData.notifications);
        setHasNewNotifications(fullData.unreadCount > 0);
      }
    } catch (error) {
      // Ignore rate limit errors to prevent dev overlay spam
      if (error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests"))) {
        return;
      }
      console.error("Error fetching notifications:", error);
    }
  }, [isOpen]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Notifications are rare (weekly rewards): check every minute, and only while
  // the tab is visible. Opening the bell always fetches fresh data.
  useVisibleInterval(fetchNotifications, 60000);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = async () => {
    if (!isOpen) {
      setLoading(true);
      try {
        const data = await notificationService.getNotifications();
        setNotifications(data.notifications);
        setHasNewNotifications(data.unreadCount > 0);
    } catch (error) {
      // Ignore rate limit errors to prevent dev overlay spam
      if (error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests"))) {
        // Do nothing, just let it proceed to finally block
      } else {
        console.error("Error fetching notifications:", error);
      }
    } finally {
      setLoading(false);
    }
  }
  setIsOpen(!isOpen);
};

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await notificationService.markAsRead(notificationId);
      setNotifications((prev) => {
        const next = prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n));
        setHasNewNotifications(next.some(n => !n.isRead));
        return next;
      });
      fetchNotifications(); // Fetch in background to sync state without blocking
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const handleClaimPoints = async (notificationId: string) => {
    try {
      const notification = notifications.find((n) => n._id === notificationId);
      const pointsToClaim = notification?.points || 0;

      await notificationService.claimPoints(notificationId);

      // Mark as read when claiming
      if (!notification?.isRead) {
        await notificationService.markAsRead(notificationId);
      }

      setNotifications((prev) => {
        const next = prev.map((n) =>
          n._id === notificationId ? { ...n, isClaimed: true, isRead: true } : n
        );
        setHasNewNotifications(next.some(n => !n.isRead));
        return next;
      });

      // Show points animation
      if (pointsToClaim > 0) {
        setPointsAnimation({ points: pointsToClaim });
        setTimeout(() => setPointsAnimation(null), 2000);
      }

      await refreshPoints();
      await fetchNotifications();
      setIsOpen(false);
    } catch (error) {
      console.error("Error claiming points:", error);
      alert("Failed to claim points. Please try again.");
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setHasNewNotifications(false);
      fetchNotifications(); // Fetch in background
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  return (
    <>
      {/* Points claimed: the same dark pill as the rest of the app */}
      <AnimatePresence>
        {pointsAnimation && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="pointer-events-none fixed left-[calc(50%+var(--shell-left)/2)] top-20 z-[100] -translate-x-1/2"
          >
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-[#0c0d11] py-2.5 pl-5 pr-4 text-white shadow-[0_12px_32px_-10px_rgba(16,185,129,0.6)]">
              <span className="text-lg font-semibold tabular-nums">+{pointsAnimation.points}</span>
              <CurrencyIcon size={14} className="!ml-1" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative" ref={dropdownRef}>
        <button
          onClick={handleToggle}
          className={`relative rounded-lg p-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/[0.06] ${
            isOpen ? "bg-gray-100 text-gray-900 dark:bg-white/[0.06] dark:text-white" : "text-gray-700 dark:text-gray-200"
          }`}
          aria-label="Notifications"
          aria-expanded={isOpen}
        >
          <Bell className="h-5 w-5" />
          {hasNewNotifications && (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[#fafafa] dark:ring-[#111113]" aria-label="Unread notifications" />
          )}
        </button>

        {/* Popover: anchored to the bell's right edge, grows from that corner */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              style={{ transformOrigin: "top right" }}
              className="absolute right-0 top-full z-50 mt-2 flex max-h-[min(28rem,calc(100dvh-6rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#18181b]"
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-white/[0.06]">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Notifications</h3>
                <div className="flex items-center gap-3">
                  {notifications.some((n) => !n.isRead) && (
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
                    className="text-gray-400 transition-colors hover:text-gray-700 dark:hover:text-gray-200"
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
                ) : notifications.length === 0 ? (
                  <p className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">You&apos;re all caught up</p>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-white/[0.06]">
                    <AnimatePresence initial={false}>
                      {notifications.map((notification) => (
                        <NotificationRow
                          key={notification._id}
                          n={notification}
                          compact
                          time={new Date(notification.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          onRead={handleMarkAsRead}
                          onClaim={handleClaimPoints}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
