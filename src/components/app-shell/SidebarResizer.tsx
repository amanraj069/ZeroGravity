"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clampSidebar,
  isSidebarCollapsed,
  setSidebarWidth,
  SIDEBAR_DEFAULT,
  SIDEBAR_MIN,
  SIDEBAR_RAIL,
  sidebarMax,
  sidebarWidth,
} from "@/lib/sidebar";

/*
 * The sidebar's right edge. Drag it to resize; pull it well past the narrowest width and the sidebar
 * closes to icons, pull it back out and it opens. Double-click puts the normal width back, Esc
 * during a drag undoes it. With the keyboard: arrows resize, Home and End go to the limits, Enter
 * opens and closes it.
 */

const CLOSE_AT = 130; // dragged in this far: close it
const OPEN_AT = 150; // dragged out this far: open it. Further out than CLOSE_AT, so it can't flicker
const SLOP = 3; // a click with a slightly shaky hand is not a drag
const STEP = 16;
const SETTLE_MS = 220; // the open/close animation

export default function SidebarResizer({
  collapsed,
  onCollapse,
}: {
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; from: number; width: number; collapsed: boolean; moved: boolean } | null>(null);
  // Only for screen readers: what is on screen comes from the CSS variable
  const [announced, setAnnounced] = useState({ now: SIDEBAR_DEFAULT, max: SIDEBAR_DEFAULT });

  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** After any change: some parts of a page only measure themselves again when the window resizes */
  const settled = useCallback(() => {
    setAnnounced({ now: clampSidebar(sidebarWidth()), max: sidebarMax() });
    clearTimeout(settle.current);
    settle.current = setTimeout(() => window.dispatchEvent(new Event("resize")), SETTLE_MS);
  }, []);
  // The button in the top bar and ⌘B change it too
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      setAnnounced({ now: clampSidebar(sidebarWidth()), max: sidebarMax() });
    } else if (!drag.current) settled();
  }, [collapsed, settled]);

  const end = useCallback(
    (keep: boolean) => {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      delete document.documentElement.dataset.sidebarDrag;
      if (!d.moved) return;
      if (!keep) onCollapse(d.collapsed);
      // Closed by dragging, or undone: it opens again at the width it had before
      if (!keep || isSidebarCollapsed()) setSidebarWidth(d.width);
      else setSidebarWidth(sidebarWidth());
      settled();
    },
    [onCollapse, settled],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !drag.current) return;
      e.stopPropagation(); // not for whatever else Esc would close
      end(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      clearTimeout(settle.current);
      drag.current = null;
      delete document.documentElement.dataset.sidebarDrag;
    };
  }, [end]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary || !ref.current?.parentElement) return;
    // Captured: the drag goes on when the pointer leaves the edge, or the window
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      startX: e.clientX,
      from: ref.current.parentElement.getBoundingClientRect().width,
      width: sidebarWidth(),
      collapsed: isSidebarCollapsed(),
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const by = e.clientX - d.startX;
    if (!d.moved && Math.abs(by) < SLOP) return;
    d.moved = true;
    const to = d.from + by;
    const close = to < (isSidebarCollapsed() ? OPEN_AT : CLOSE_AT);
    // "follow": exactly under the pointer, without the open/close animation lagging behind it
    document.documentElement.dataset.sidebarDrag = !close && to >= SIDEBAR_MIN ? "follow" : "snap";
    if (!close) setSidebarWidth(clampSidebar(to), { save: false });
    if (close !== isSidebarCollapsed()) onCollapse(close);
  };

  const resize = (width: number) => {
    setSidebarWidth(clampSidebar(width));
    if (isSidebarCollapsed()) onCollapse(false);
    settled();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const now = clampSidebar(sidebarWidth());
    // Closed: any way of making it wider opens it, at the width it had
    const to = {
      ArrowRight: collapsed ? now : now + STEP,
      ArrowLeft: collapsed ? undefined : now - STEP,
      Home: SIDEBAR_MIN,
      End: sidebarMax(),
    }[e.key];
    if (e.key === "Enter") onCollapse(!collapsed);
    else if (to !== undefined) resize(to);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={ref}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-controls="app-sidebar"
      aria-valuemin={SIDEBAR_RAIL}
      aria-valuemax={announced.max}
      aria-valuenow={collapsed ? SIDEBAR_RAIL : announced.now}
      aria-valuetext={collapsed ? "Collapsed" : `${announced.now} pixels wide`}
      title="Drag to resize. Double-click to reset"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onLostPointerCapture={() => end(true)}
      onDoubleClick={() => resize(SIDEBAR_DEFAULT)}
      // Keeps the focus where it was (a note being written), and doesn't start selecting text
      onMouseDown={(e) => e.preventDefault()}
      onKeyDown={onKeyDown}
      className="group absolute inset-y-0 -right-1 z-10 w-[9px] cursor-col-resize touch-none outline-none"
    >
      {/* On the page panel's straight side, between its rounded corners */}
      <span
        aria-hidden
        className="sidebar-edge absolute bottom-6 left-1 top-6 w-0.5 rounded-full bg-gray-400 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-hover:delay-100 group-focus-visible:opacity-100 dark:bg-white/30"
      />
    </div>
  );
}
