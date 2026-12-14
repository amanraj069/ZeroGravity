"use client";

import { useEffect } from "react";

// The top bar's popovers (streak, AI credits, notifications) sit side by side. Opening one closes
// the others, so moving from one to the next never leaves two on screen.
const EVENT = "zg:topbar-popover";

/** Say this popover just opened */
export function announcePopover(id: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
}

/** Run `close` whenever a different top bar popover opens */
export function useClosesWithOtherPopovers(id: string, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) close();
    };
    window.addEventListener(EVENT, onOther);
    return () => window.removeEventListener(EVENT, onOther);
  }, [id, open, close]);
}

/**
 * Placement for a top bar popover. Phones: pinned under the bar with a margin on both sides, so
 * it can never run off the screen whatever icon opened it. Wider screens: under its icon.
 */
export const topbarPopoverPlacement =
  "max-sm:fixed max-sm:inset-x-3 max-sm:top-[80px] max-sm:mt-0 max-sm:w-auto";
