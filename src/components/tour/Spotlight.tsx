"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { btnPrimary, btnSecondary } from "@/lib/ui";
import type { Onward, Stop } from "./tours";

/*
 * The tour itself: the page goes dark except for one thing on it, with a card beside that says what
 * it does. Used on the dashboard (WelcomeTour) and in every other section (SectionTour).
 */

const onScreen = (el: HTMLElement) => {
  const { width, height } = el.getBoundingClientRect();
  return width > 0 && height > 0;
};

/** The element a stop points at, if it's showing at this screen size */
export const findTarget = (stop: Stop) => {
  let tall: HTMLElement | null = null;
  for (const selector of stop.targets) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (!onScreen(el)) continue;
      // Too tall to have the card beside it: only if nothing smaller stands in for it
      if (el.getBoundingClientRect().height <= window.innerHeight / 2) return el;
      tall ??= el;
      break;
    }
  }
  return tall;
};

/** Tab goes round the card's own buttons: the page behind can't be used right now */
export function keepTabInside(e: React.KeyboardEvent, card: HTMLElement | null) {
  if (e.key !== "Tab" || !card) return;
  const buttons = [...card.querySelectorAll<HTMLElement>("button")];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  e.preventDefault();
  let to: number;
  if (at < 0) to = e.shiftKey ? buttons.length - 1 : 0;
  else {
    const step = e.shiftKey ? -1 : 1;
    to = (at + step + buttons.length) % buttons.length;
  }
  buttons[to]?.focus();
}

type Box = { x: number; y: number; w: number; h: number };
const EDGE = 12; // the card's distance from the window's edge
const GAP = 14; // between the lit element and the card
const PAD = 6; // light around the element
const PAD_CHROME = 3; // less in the top bar and sidebar, where the next icon is close by

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, Math.max(min, max)));

/** Beside the lit element, on the first side with room: below, above, right, left */
function placeCard(lit: Box, w: number, h: number) {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const x = clamp(lit.x + lit.w / 2 - w / 2, EDGE, vw - w - EDGE);
  const y = clamp(lit.y + lit.h / 2 - h / 2, EDGE, vh - h - EDGE);
  const right = { x: lit.x + lit.w + GAP, y };
  const left = { x: lit.x - GAP - w, y };
  const roomRight = right.x + w + EDGE <= vw;
  // A sidebar item: beside it, so the menu it belongs to stays readable
  if (lit.x + lit.w < vw * 0.36 && lit.y > vh / 2 && roomRight) return right;
  if (lit.y + lit.h + GAP + h + EDGE <= vh) return { x, y: lit.y + lit.h + GAP };
  if (lit.y - GAP - h >= EDGE) return { x, y: lit.y - GAP - h };
  if (roomRight) return right;
  if (left.x >= EDGE) return left;
  return { x, y: vh - h - EDGE };
}

const LOOK_MS = 60; // between looks for a stop's element after its tab was opened
const LOOK_TIMES = 50; // then the stop is passed over

export default function Spotlight({
  stops,
  onward,
  onEnd,
}: {
  stops: Stop[];
  /** Where the last stop's main button leads */
  onward: Onward;
  onEnd: (goTo?: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState<Box | null>(null);
  const [cardAt, setCardAt] = useState<{ x: number; y: number } | null>(null);
  // Glides from stop to stop. The first stop just appears where it belongs, and while the page is
  // scrolled or resized the light sticks to its element
  const [glide, setGlide] = useState(false);
  const litNow = useRef<Box | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const direction = useRef<1 | -1>(1);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const stop = stops[index];
  const last = index === stops.length - 1;

  /** Lights up the stop's element and puts the card beside it. False when nothing had moved. */
  const measure = useCallback(() => {
    const el = findTarget(stop);
    const card = cardRef.current;
    if (!el || !card) return false;
    const r = el.getBoundingClientRect();
    const pad = el.closest("[data-app-chrome]") ? PAD_CHROME : PAD;
    const box = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
    const was = litNow.current;
    const at = placeCard(box, card.offsetWidth, card.offsetHeight);
    setCardAt((prev) => (prev && prev.x === at.x && prev.y === at.y ? prev : at));
    if (was && was.x === box.x && was.y === box.y && was.w === box.w && was.h === box.h) return false;
    litNow.current = box;
    setLit(box);
    return true;
  }, [stop]);

  // A new stop: open its tab, bring it into view, then move the light and the card there
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arrive = (look: number) => {
      const pageTab = stop.tab ? document.querySelector<HTMLElement>(stop.tab) : null;
      const opened = !pageTab || pageTab.getAttribute("aria-selected") === "true";
      if (!opened && look === 0) pageTab.click();
      const el = opened ? findTarget(stop) : null;
      if (!el) {
        if (look < LOOK_TIMES) timer = setTimeout(() => arrive(look + 1), LOOK_MS);
        else if (stops[index + direction.current]) setIndex(index + direction.current);
        else onEndRef.current();
        return;
      }
      const r = el.getBoundingClientRect();
      const room = (cardRef.current?.offsetHeight ?? 0) + GAP + EDGE;
      const fixed = !!el.closest("[data-app-chrome]"); // the sidebar and top bar never scroll
      if (!fixed && (r.top < 80 || r.bottom + room > window.innerHeight)) el.scrollIntoView({ block: "center", behavior: "instant" });
      measure();
      nextRef.current?.focus({ preventScroll: true });
    };
    arrive(0);
    return () => clearTimeout(timer);
  }, [stop, stops, index, measure]);

  useEffect(() => {
    const follow = () => {
      if (measure()) setGlide(false);
    };
    window.addEventListener("resize", follow);
    // Capture: some pages (Notes) scroll inside themselves, and that doesn't reach the window
    window.addEventListener("scroll", follow, { passive: true, capture: true });
    // Something above it finished loading and pushed it down
    const page = new ResizeObserver(follow);
    page.observe(document.body);
    return () => {
      window.removeEventListener("resize", follow);
      window.removeEventListener("scroll", follow, { capture: true });
      page.disconnect();
    };
  }, [measure]);

  const go = (to: number) => {
    if (to < 0 || to >= stops.length) return;
    direction.current = to > index ? 1 : -1;
    setGlide(true);
    setIndex(to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return onEnd();
    if (e.key === "ArrowRight" && !last) return go(index + 1);
    if (e.key === "ArrowLeft") return go(index - 1);
    keepTabInside(e, cardRef.current);
  };

  const ease = glide ? "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" : "!transition-none";
  const shown = cardAt !== null;

  return (
    <div className="fixed inset-0 z-[90]" onKeyDown={onKeyDown}>
      {/* The page goes dark around the lit element: one very wide shadow with a hole in it */}
      {lit && (
        <div
          aria-hidden
          data-tour-light
          className={`tour-dim pointer-events-none fixed left-0 top-0 rounded-xl shadow-[0_0_0_1.5px_rgba(255,255,255,0.6),0_0_0_200vmax_var(--scrim)] transition-[transform,width,height] ${ease}`}
          style={{ width: lit.w, height: lit.h, transform: `translate3d(${lit.x}px, ${lit.y}px, 0)` }}
        />
      )}
      {/* Solid from its first frame: it rises into place, but the page never shows through it.
          `opacity-0`, not `invisible`, until it has a place: Next takes the focus before that */}
      <div
        className={`fixed left-0 top-0 w-[min(20rem,80vw)] transition-transform ${ease} ${shown ? "" : "opacity-0"}`}
        style={cardAt ? { transform: `translate3d(${cardAt.x}px, ${cardAt.y}px, 0)` } : undefined}
      >
        <div
          ref={cardRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
          aria-describedby="tour-text"
          className={`rounded-xl border border-gray-200 bg-white p-4 shadow-2xl dark:border-white/[0.14] dark:bg-raised ${shown ? "tour-card" : ""}`}
        >
          <div className="flex items-start justify-between gap-3">
            <h2 id="tour-title" className="text-[15px] font-medium leading-6 text-gray-900 dark:text-white">{stop.title}</h2>
            <button
              type="button"
              onClick={() => onEnd()}
              aria-label="Close the tour"
              className="-mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
          <p id="tour-text" aria-live="polite" className="mt-1 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">{stop.text}</p>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <span className="mr-auto text-xs tabular-nums text-gray-500 dark:text-gray-400">
              {stops.length > 1 && `${index + 1} of ${stops.length}`}
            </span>
            {(index > 0 || last) && (
              <button type="button" onClick={() => (last ? onEnd() : go(index - 1))} className={btnSecondary}>
                {last ? "Done" : "Back"}
              </button>
            )}
            <button ref={nextRef} type="button" onClick={() => (last ? onEnd(onward.href) : go(index + 1))} className={btnPrimary}>
              {last ? onward.label : "Next"}
              {last && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
