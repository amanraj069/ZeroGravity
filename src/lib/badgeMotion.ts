"use client";

import { RefObject, useEffect, useState } from "react";
import { overlayBusy } from "@/lib/overlayLock";

/**
 * Keeps badge animations cheap:
 * - badges off screen stand still,
 * - while a dialog or pop-up is open, only badges inside it move (the page behind is blurred anyway),
 * - "reduce motion" stops them altogether,
 * - weaker devices get fewer extras (see `isLowEndDevice`).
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
