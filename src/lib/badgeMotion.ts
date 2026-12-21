"use client";

import { RefObject, useEffect, useState, useSyncExternalStore } from "react";
import { overlayBusy } from "@/lib/overlayLock";

/**
 * Keeps badge animations cheap:
 * - badges off screen stand still,
 * - while a dialog or pop-up is open, only badges inside it move (the page behind is blurred anyway),
 * - "reduce motion" stops them altogether,
 * - weaker devices get fewer extras (see `isLowEndDevice`),
 * - "lite" mode (weak device, or frames measurably dropping) shows flat, still badges: no 3D medal,
 *   no light sweeps, no costly glows (see `useBadgeLite`).
 */

let lowEnd: boolean | null = null;

/** Few CPU cores, little memory or data saver on: trim the heavier extras */
export function isLowEndDevice(): boolean {
  if (lowEnd !== null) return lowEnd;
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  lowEnd =
    (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4 || nav.connection?.saveData === true;
  return lowEnd;
}

/** Same as `isLowEndDevice`, but safe for the first render (server and client agree on `false`) */
export function useLowEndDevice(): boolean {
  const [low, setLow] = useState(false);
  useEffect(() => setLow(isLowEndDevice()), []);
  return low;
}

// ---- Lite mode: flat 2D badges for devices that can't keep the effects smooth ----

const LITE_KEY = "zg:badge-lite";
const LITE_EVENT = "zg:badge-lite-change";
let measuredSlow: boolean | null = null;
// "1" / "0" when the user picked in Settings; "auto" (the probe's own mark) otherwise
let stored: string | null | undefined;

function readStored(): string | null {
  if (stored === undefined) {
    try {
      stored = localStorage.getItem(LITE_KEY);
    } catch {
      stored = null;
    }
  }
  return stored;
}

/** The user's choice in Settings, or detection: weak device / frames seen dropping on badges */
export function isBadgeLite(): boolean {
  if (typeof window === "undefined") return false;
  // Settings > Reduce motion: badges stand still and flat
  if (document.documentElement.classList.contains("reduce-motion")) return true;
  const pick = readStored();
  if (pick === "on") return true;
  if (pick === "off") return false;
  if (measuredSlow === null) measuredSlow = pick === "1";
  return measuredSlow || isLowEndDevice();
}

/** Settings: force flat badges on or off on this device, or `null` to go back to automatic */
export function setBadgeLite(choice: boolean | null) {
  if (choice === null) stored = null;
  else stored = choice ? "on" : "off";
  measuredSlow = false;
  try {
    if (stored === null) localStorage.removeItem(LITE_KEY);
    else localStorage.setItem(LITE_KEY, stored);
  } catch {}
  window.dispatchEvent(new Event(LITE_EVENT));
}

/** Whether the user picked a badge style in Settings (so the probe leaves it alone) */
export function badgeLiteChosen(): boolean {
  const pick = readStored();
  return pick === "on" || pick === "off";
}

function markBadgesSlow() {
  if (measuredSlow || badgeLiteChosen()) return;
  measuredSlow = true;
  try {
    localStorage.setItem(LITE_KEY, "1");
    stored = "1";
  } catch {}
  window.dispatchEvent(new Event(LITE_EVENT));
}

const subscribeLite = (cb: () => void) => {
  window.addEventListener(LITE_EVENT, cb);
  return () => window.removeEventListener(LITE_EVENT, cb);
};

/** Whether badges should be drawn flat and still. `false` on the server and first render. */
export function useBadgeLite(): boolean {
  return useSyncExternalStore(subscribeLite, isBadgeLite, () => false);
}

let probing = false;

/**
 * Watches real frame times for about a second while badge effects run. If the device can't hold
 * ~40fps, badges switch to lite mode right away (and stay that way on this device).
 * Returns a cleanup that stops the probe.
 */
export function probeBadgeSmoothness(): () => void {
  if (typeof window === "undefined" || probing || isBadgeLite() || badgeLiteChosen()) return () => {};
  probing = true;
  let raf = 0;
  let start = 0;
  let last = 0;
  const gaps: number[] = [];
  const tick = (now: number) => {
    if (!start) start = now;
    // Skip the first half second (page/dialog entrance), and ignore pauses like a tab switch
    else if (now - start > 500 && now - last < 250) gaps.push(now - last);
    last = now;
    if (gaps.length >= 60) {
      probing = false;
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      if (avg > 24) markBadgesSlow();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    probing = false;
  };
}

// One shared observer for every badge on the page
const visible = new WeakMap<Element, (v: boolean) => void>();
let observer: IntersectionObserver | null = null;
const observe = (el: Element, cb: (v: boolean) => void) => {
  if (typeof IntersectionObserver === "undefined") {
    cb(true);
    return () => {};
  }
  observer ??= new IntersectionObserver(
    (entries) => entries.forEach((e) => visible.get(e.target)?.(e.isIntersecting)),
    { rootMargin: "100px" },
  );
  visible.set(el, cb);
  observer.observe(el);
  return () => {
    visible.delete(el);
    observer?.unobserve(el);
  };
};

/** Whether the element's animations should run right now */
export function useBadgeLive(ref: RefObject<Element | null>): boolean {
  const [onScreen, setOnScreen] = useState(true);
  const [covered, setCovered] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stopObserving = observe(el, setOnScreen);

    // Something open on top (and this badge isn't part of it)?
    const inDialog = !!el.closest('[role="dialog"]');
    const update = () => setCovered(!inDialog && overlayBusy());
    update();
    window.addEventListener("zg:overlay-change", update);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setReduced(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);

    return () => {
      stopObserving();
      window.removeEventListener("zg:overlay-change", update);
      mq.removeEventListener("change", onMq);
    };
  }, [ref]);

  return onScreen && !covered && !reduced;
}
