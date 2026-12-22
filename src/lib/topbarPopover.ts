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
 * Placement for a top bar popover. The three icons share one positioned wrapper (AppShell), so every
 * popover hangs under the bar and ends on the same line, the bell's right edge, on any screen. Each
 * sets its own width; on phones that is 60 to 80% of the screen, so the page stays in view beside it.
 */
export const topbarPopoverPlacement = "absolute right-0 top-full z-50 mt-2 max-sm:mt-4";

/**
 * The arrow is drawn by the icon, not the popover, so it points at the right one. Its middle sits on
 * the popover's top edge. The icon needs a `relative` wrapper of its own that leaves the popover out.
 */
export const topbarPopoverArrow =
  "pointer-events-none absolute left-1/2 top-[calc(50%+20px)] z-[51] h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-gray-200 bg-white dark:border-white/10 dark:bg-[#131313] max-sm:top-[calc(50%+28px)]";
