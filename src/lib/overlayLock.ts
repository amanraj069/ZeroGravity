"use client";

import { useEffect, useState } from "react";

/**
 * Pop-ups that open on their own (badge moments, the daily login bonus, the broken-streak
 * notice) must never stack. Each one claims the lock while it is on screen; the others wait
 * until it is released and then take their turn.
 */

const holders = new Set<string>();
const EVENT = "zg:overlay-change";

const notify = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
};

export function claimOverlay(id: string) {
  if (holders.has(id)) return;
  holders.add(id);
  notify();
}

export function releaseOverlay(id: string) {
  if (!holders.delete(id)) return;
  notify();
}

/** True if a pop-up other than `id` is on screen */
export function overlayBusy(id?: string) {
  for (const h of holders) if (h !== id) return true;
  return false;
}

/** Re-renders when the lock changes; true while no other pop-up is showing */
export function useOverlayFree(id: string) {
  const [free, setFree] = useState(() => !overlayBusy(id));
  useEffect(() => {
    const update = () => setFree(!overlayBusy(id));
    update();
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, [id]);
  return free;
}

/** Holds the lock for as long as the calling component is mounted (exit animations included) */
export function useHoldOverlay(id: string, active = true) {
  useEffect(() => {
    if (!active) return;
    claimOverlay(id);
    return () => releaseOverlay(id);
  }, [id, active]);
}
