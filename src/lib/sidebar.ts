"use client";

import { useSyncExternalStore } from "react";

/**
 * The desktop sidebar's width and whether it is collapsed to icons. Both live on <html> (the
 * `--sidebar-width` variable and `data-sidebar`), where globals.css turns them into the sidebar's
 * width, the page's left edge and `--shell-left`. So a drag moves everything without re-rendering
 * React, and SIDEBAR_BOOT_SCRIPT can restore both before the first paint.
 */

export const SIDEBAR_DEFAULT = 264; // also the fallback in globals.css
export const SIDEBAR_MIN = 208; // the longest section names still fit
export const SIDEBAR_MAX = 360;
export const SIDEBAR_RAIL = 68; // collapsed: icons only
const PAGE_MIN = 720; // the page never gets narrower than this; same number in globals.css

const WIDTH_KEY = "zg-sidebar-width"; // per browser: it depends on the screen, not the account
const START_KEY = "zg-sidebar-start"; // how it was last seen here, for the first paint only

const root = () => document.documentElement;
const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};

// ── width ───────────────────────────────────────────────────────────────────

/** The widest it can be in this window */
export const sidebarMax = () => Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, window.innerWidth - PAGE_MIN));
export const clampSidebar = (width: number) => Math.round(Math.max(SIDEBAR_MIN, Math.min(sidebarMax(), width)));

/** The width that was chosen. A small window may show it narrower (globals.css). */
export const sidebarWidth = () => parseInt(root().style.getPropertyValue("--sidebar-width"), 10) || SIDEBAR_DEFAULT;

export function setSidebarWidth(width: number, { save = true } = {}) {
  root().style.setProperty("--sidebar-width", `${width}px`);
  if (save) store(WIDTH_KEY, width === SIDEBAR_DEFAULT ? null : String(width));
}

// ── collapsed ───────────────────────────────────────────────────────────────

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const isSidebarCollapsed = () => root().dataset.sidebar === "collapsed";

export function setSidebarCollapsed(collapsed: boolean) {
  store(START_KEY, collapsed ? "1" : null);
  if (collapsed === isSidebarCollapsed()) return;
  root().dataset.sidebar = collapsed ? "collapsed" : "open";
  listeners.forEach((l) => l());
}

export const useSidebarCollapsed = () => useSyncExternalStore(subscribe, isSidebarCollapsed, () => false);
