"use client";

import { useEffect, useState } from "react";
import { notificationService } from "@/services/notificationService";
import { unreadStore } from "@/lib/unreadStore";

// One poller shared by every consumer (the bell, the Inbox nav dot, ...) so they can never
// disagree and a second one doesn't double the requests. The value itself lives in unreadStore,
// which notificationService updates on every read / claim / mark-all, so the dots also clear
// the moment that happens instead of waiting for the next poll.
let pollId: ReturnType<typeof setInterval> | null = null;
let refCount = 0;

function refresh() {
  notificationService.getNotificationCount().catch((error) => {
    // Ignore rate limit errors to prevent dev overlay spam
    if (error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests"))) {
      return;
    }
    console.error("Error fetching notification count:", error);
  });
}

function subscribe(listener: () => void) {
  const unsubscribe = unreadStore.subscribe(listener);
  if (refCount === 0) {
    refresh();
    pollId = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 60000);
  }
  refCount++;
  return () => {
    unsubscribe();
    refCount--;
    if (refCount === 0 && pollId) {
      clearInterval(pollId);
      pollId = null;
    }
  };
}

/**
 * Whether there's an unread notification, kept in sync everywhere it's shown (bell, Inbox nav
 * item). Pass `enabled: false` while signed out so guests never poll an authenticated endpoint.
 */
export function useHasUnreadNotifications(enabled = true) {
  const [value, setValue] = useState(enabled && unreadStore.hasUnread());

  useEffect(() => {
    if (!enabled) return;
    setValue(unreadStore.hasUnread());
    const listener = () => setValue(unreadStore.hasUnread());
    return subscribe(listener);
  }, [enabled]);

  return enabled && value;
}
