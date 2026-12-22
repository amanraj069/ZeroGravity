"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface SlidingTab<T extends string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  /** Small trailing text, e.g. a count */
  badge?: React.ReactNode;
}

// useLayoutEffect warns during server rendering; the pill is only placed in the browser anyway
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Segmented tabs whose active pill glides between options (the Goals page switcher).
 * The pill is placed from the selected tab's position inside this bar, so whatever else on the
 * page changes at the same moment (content swapping below, header buttons) can't throw it off.
 * One height everywhere: 40px, the toolbar height in lib/ui.ts, so a tab bar lines up with the
 * h-10 search fields and selects beside it on every page.
 * `dense` tightens each option's padding so many short options (e.g. 7 days) fit on a phone.
 * `size="md"` is 44px, for a page whose toolbar row is one step taller (Quizzes; pair with `toolbarTall`).
 * `size="lg"` is the taller bar for a page's main switcher that spans the full width (Tasks & goals).
 * `layoutId` and `size="sm"` are accepted for older callers but no longer change anything.
 */
export default function SlidingTabs<T extends string>({
  tabs,
  active,
  onChange,
  className = "",
  size,
  dense = false,
}: {
  tabs: SlidingTab<T>[];
  active: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
  size?: "lg" | "md" | "sm";
  dense?: boolean;
}) {
  const lg = size === "lg";
  const barHeight = size === "md" ? "h-10 sm:h-11" : "h-9 sm:h-10";
  let tabShape: string;
  if (lg) tabShape = "rounded-xl px-5 py-1.5 text-xs sm:px-8 sm:py-2.5 sm:text-sm";
  else if (dense) tabShape = "rounded-md px-1.5 text-xs sm:px-3 sm:text-sm";
  else tabShape = "rounded-md px-3 text-[13px] sm:px-5 sm:text-sm";
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  // Glide only when the selection changes. First placement and resizes (the bar settling as the
  // page loads) snap into place; animating those made the pill grow in from the wrong size.
  const [glide, setGlide] = useState(false);
  const shownActive = useRef<T | null>(null);
  const placed = useRef("");

  useIsoLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = (animate: boolean) => {
      const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      const next = tab ? { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight } : null;
      const key = next ? `${next.x},${next.y},${next.w},${next.h}` : "";
      // Unchanged reports are ignored, so the observer's report on attach can't cut a glide short
      if (key === placed.current) return;
      placed.current = key;
      setGlide(animate);
      setPill(next);
    };
    measure(shownActive.current !== null && shownActive.current !== active);
    shownActive.current = active;
    // A page can mount while the shell still hides it (everything measures 0); this catches it appearing
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(list);
    list.querySelectorAll('[role="tab"]').forEach((t) => ro.observe(t));
    return () => ro.disconnect();
  }, [active, tabs.length]);

  return (
    <div
      ref={listRef}
      role="tablist"
      className={`relative z-0 flex w-full overflow-x-auto border border-gray-200/50 bg-gray-200/60 backdrop-blur-xl dark:border-white/5 dark:bg-surface/80 ${
        lg ? "rounded-xl p-1 sm:p-1.5" : `${barHeight} shrink-0 rounded-lg p-1`
      } ${className}`}
    >
      {pill && (
        <div
          aria-hidden
          className={`pointer-events-none absolute left-0 top-0 ${lg ? "rounded-xl" : "rounded-md"} border border-gray-200/50 bg-white shadow-[0_4px_12px_rgba(0,0,0,0.05)] dark:border-white/10 dark:bg-raised dark:shadow-[0_4px_12px_rgba(0,0,0,0.2)] ${
            glide ? "transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" : ""
          }`}
          // Behind every label, so text stays visible mid-glide
          style={{ zIndex: -1, width: pill.w, height: pill.h, transform: `translate3d(${pill.x}px, ${pill.y}px, 0)` }}
        />
      )}
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            data-tab={tab.id}
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`press-none relative flex flex-1 items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors ${tabShape} ${
              isActive
                ? "text-black dark:text-white"
                : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge}
          </button>
        );
      })}
    </div>
  );
}
