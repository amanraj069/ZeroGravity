"use client";

import { useEffect, useState } from "react";
import { notificationService } from "@/services/notificationService";

// One poller shared by every consumer (the bell, the Inbox nav dot, ...) so they can
// never disagree with each other and so opening a second one doesn't double the requests.
let hasUnread = false;
const listeners = new Set<() => void>();
let pollId: ReturnType<typeof setInterval> | null = null;
let refCount = 0;

function emit() {
  listeners.forEach((listener) => listener());
}

async function refresh() {
  try {
    const data = await notificationService.getNotificationCount();
    hasUnread = data.unreadCount > 0;
    emit();
  } catch (error) {
    // Ignore rate limit errors to prevent dev overlay spam
    if (error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests"))) {
      return;
    }
    console.error("Error fetching notification count:", error);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (refCount === 0) {
    refresh();
    pollId = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 60000);
  }
  refCount++;
  return () => {
    listeners.delete(listener);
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
  const [value, setValue] = useState(enabled && hasUnread);

  useEffect(() => {
    if (!enabled) return;
    setValue(hasUnread);
    const listener = () => setValue(hasUnread);
    return subscribe(listener);
  }, [enabled]);

  return enabled && value;
}

/** Re-checks right away, e.g. right after marking something read or claiming it. */
export function refreshUnreadNotifications() {
  refresh();
}
