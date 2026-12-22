"use client";

import { useEffect, useState } from "react";

/**
 * Pop-ups that open on their own (the tours, badge moments, the daily login bonus, the
 * broken-streak notice) must never stack. They queue here for a turn: one at a time is let through,
 * and it keeps its turn until it is done.
 */

// Who goes first when several are waiting: what the user asked for, then the rest
const ORDER = ["intro", "section-tour", "streak-broken", "badge"] as const;
type Queued = (typeof ORDER)[number];

const holders = new Set<string>();
const waiting = new Map<Queued, () => void>();
const EVENT = "zg:overlay-change";

const notify = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
};

/** Lets one of the waiting pop-ups through, if nothing is on screen */
function callNext() {
  // A moment later, not right away: when a page change closes one pop-up and asks for another,
  // both are known by then, and ORDER decides instead of whichever happened to run first
  queueMicrotask(() => {
    if (holders.size > 0) return;
    const id = ORDER.find((w) => waiting.has(w));
    if (!id) return;
    const start = waiting.get(id)!;
    waiting.delete(id);
    claimOverlay(id);
    start();
  });
}

export function claimOverlay(id: string) {
  if (holders.has(id)) return;
  holders.add(id);
  notify();
}

export function releaseOverlay(id: string) {
  if (!holders.delete(id)) return;
  notify();
  callNext();
}

/** True if a pop-up other than `id` is on screen */
export function overlayBusy(id?: string) {
  for (const h of holders) if (h !== id) return true;
  return false;
}

/**
 * For a pop-up that opens on its own: queues while `wants` is true, and returns true from the
 * moment it may show until it stops wanting to (or unmounts). Never show one on "nothing else is
 * open" alone: two that were waiting would both open, both see the other, and both close, forever.
 */
export function useOverlayTurn(id: Queued, wants: boolean) {
  const [turn, setTurn] = useState(false);
  useEffect(() => {
    if (!wants) return;
    waiting.set(id, () => setTurn(true));
    callNext();
    return () => {
      waiting.delete(id);
      releaseOverlay(id);
      setTurn(false);
    };
  }, [id, wants]);
  return wants && turn;
}

/**
 * For a dialog that is open already (the user opened it, or it checked overlayBusy itself): holds
 * the lock for as long as the calling component is mounted, exit animations included
 */
export function useHoldOverlay(id: string, active = true) {
  useEffect(() => {
    if (!active) return;
    claimOverlay(id);
    return () => releaseOverlay(id);
  }, [id, active]);
}
