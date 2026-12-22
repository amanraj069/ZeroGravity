"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrainCircuit, Flame, ListChecks, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCredits } from "@/hooks/useCredits";
import { useSetPreference } from "@/lib/preferences";
import { useHoldOverlay, useOverlayFree } from "@/lib/overlayLock";
import { useNavigateTo } from "@/lib/useNavigateTo";
import { btnPrimary, btnSecondary } from "@/lib/ui";

/*
 * A new member's first minute, on the dashboard: a welcome, then a tour that lights up the real
 * things on the page one at a time. It opens by itself once per account (the server marks new
 * accounts, see `preferences.intro`), and again from "Take the tour" on the Help page.
 */

/** The dashboard, starting the tour straight away */
export const TOUR_PATH = "/dashboard?tour=1";

interface Stop {
  /** What to light up: the first of these that is on screen (the sidebar on desktop, the menu button on phones) */
  targets: string[];
  title: string;
  text: string;
}

const stopsFor = (dailyCredits: number): Stop[] => [
  {
    targets: ["#goals-card"],
    title: "Plan your day",
    text: "Daily tasks and bigger goals live here. Not sure where to begin? AI Planner can write the list for you.",
  },
  {
    targets: ["#academia-card"],
    title: "Keep your grades together",
    text: "Add a semester and its courses, and your SGPA and CGPA are worked out for you.",
  },
  {
    targets: ["#quizzes-card"],
    title: "Test yourself",
    text: "Turn any topic into a practice quiz, or host a live one for your friends.",
  },
  {
    targets: ["#notes-card"],
    title: "Write it down",
    text: "Notes save as you type, and you can share one with a link.",
  },
  {
    targets: ['[data-tour="streak"]'],
    title: "Your streak",
    text: "Finish every task you set for a day and this goes up by one.",
  },
  {
    targets: ['[data-tour="credits"]'],
    title: "Your AI credits",
    text: `AI features use these. You get ${dailyCredits} new ones every day, and this is what you have left.`,
  },
  {
    targets: ['[data-tour="bell"]'],
    title: "Rewards arrive here",
    text: "Badges and the weekly leaderboard send you coins and AI credits. Open the bell to claim them.",
  },
  {
    targets: ['[data-tour="help"]'],
    title: "Help is always here",
    text: "There is a short guide for every section. Your first steps are there too, and each one earns a badge.",
  },
  {
    targets: ['[data-tour="menu"]'],
    title: "Everything is in this menu",
    text: "Help is at the bottom of it, with a short guide for every section and your first steps.",
  },
];

/** The element a stop points at, if it's showing at this screen size */
const findTarget = (stop: Stop) => {
  for (const selector of stop.targets) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) return el;
    }
  }
  return null;
};

const seenKey = (userId: string) => `zg_intro_done_${userId}`;
const seenHere = (userId: string) => {
  try {
    return localStorage.getItem(seenKey(userId)) === "1";
  } catch {
    return false;
  }
};

// Lets the page finish arriving, so the welcome doesn't pop up over a half-drawn dashboard
const SETTLE_MS = 700;

export default function WelcomeTour() {
  const { user, isLoggedIn } = useAuth();
  const { data: credits } = useCredits();
  const setPreference = useSetPreference();
  const { navigate } = useNavigateTo();
  // "leaving": the tour ended by opening another page. Still holds the pop-up lock, or the login bonus
  // would open for a moment on the page being left and count as seen
  const [phase, setPhase] = useState<"idle" | "welcome" | "tour" | "leaving">("idle");
  const [replay, setReplay] = useState(false);
  const [over, setOver] = useState(false);
  const [stops, setStops] = useState<Stop[]>([]);

  const userId = user?.userId ?? "";
  const pending = isLoggedIn && user?.preferences?.intro === "pending";
  const due = (pending && !over && !!userId && !seenHere(userId)) || replay;
  const free = useOverlayFree("intro");
  // Held from the moment it's due, so the login bonus and badge pop-ups wait for it to finish
  useHoldOverlay("intro", phase !== "idle" || (due && free));

  // "Take the tour": started by the address, which goes back to normal so a refresh doesn't restart it
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tour") !== "1") return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    setReplay(true);
  }, []);

  const startTour = useCallback(() => {
    // Only what's on screen now: the streak or credits may be hidden or still loading
    setStops(stopsFor(credits?.daily.allowance ?? 30).filter((stop) => findTarget(stop)));
    setPhase("tour");
  }, [credits]);

  const startRef = useRef(startTour);
  startRef.current = startTour;
  useEffect(() => {
    if (!due || !free || phase !== "idle") return;
    const timer = setTimeout(() => (replay ? startRef.current() : setPhase("welcome")), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [due, free, phase, replay]);

  const finish = (goTo?: string) => {
    setPhase(goTo ? "leaving" : "idle");
    setReplay(false);
    setOver(true);
    if (pending) {
      // Kept here as well, so a save that fails doesn't bring the welcome back on the next visit
      try {
        localStorage.setItem(seenKey(userId), "1");
      } catch {}
      void setPreference("intro", "done");
    }
    if (goTo) navigate(goTo);
  };

  if (phase === "welcome") return <Welcome name={user?.firstName || ""} onStart={startTour} onSkip={() => finish()} />;
  if (phase === "tour" && stops.length > 0) return <Tour stops={stops} onEnd={finish} />;
  return null;
}

/** Tab goes round the card's own buttons: the page behind can't be used right now */
function keepTabInside(e: React.KeyboardEvent, card: HTMLElement | null) {
  if (e.key !== "Tab" || !card) return;
  const buttons = [...card.querySelectorAll<HTMLElement>("button")];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  e.preventDefault();
  const to = at < 0 ? (e.shiftKey ? buttons.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
  buttons[to]?.focus();
}

// ── The welcome ─────────────────────────────────────────────────────────────

const CAN_DO = [
  { Icon: ListChecks, title: "Plan your days", text: "Tasks, goals and an AI planner" },
  { Icon: BrainCircuit, title: "Learn and remember", text: "Notes, quizzes and your grades" },
  { Icon: Flame, title: "Keep going", text: "Streaks, badges and a weekly leaderboard" },
];

function Welcome({ name, onStart, onSkip }: { name: string; onStart: () => void; onSkip: () => void }) {
  // The dialog takes the focus, not a button: it opened by itself, so no button should look chosen
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => dialogRef.current?.focus({ preventScroll: true }), []);
  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Escape") onSkip();
        else if (e.key === "Enter" && e.target === dialogRef.current) onStart();
        else keepTabInside(e, dialogRef.current);
      }}
      className="zg-dialog-backdrop fixed bottom-0 left-[var(--shell-left)] right-0 top-14 z-50 flex items-center justify-center bg-black/60 px-[10vw] py-4 backdrop-blur-sm sm:top-[64px] sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        aria-describedby="welcome-text"
        className="zg-dialog flex outline-none max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131313]"
      >
        <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
          <h2 id="welcome-title" className="text-xl font-light text-gray-900 dark:text-white sm:text-2xl">
            Welcome{name ? `, ${name}` : ""}
          </h2>
          <p id="welcome-text" className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            Here is what ZeroGravity helps you with. A quick look around takes about a minute.
          </p>
          <ul className="mt-5 space-y-4">
            {CAN_DO.map(({ Icon, title, text }) => (
              <li key={title} className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-200">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900 dark:text-white">{title}</span>
                  <span className="block text-[13px] leading-snug text-gray-500 dark:text-gray-400">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
          <button type="button" onClick={onSkip} className={btnSecondary}>
            Skip
          </button>
          <button type="button" onClick={onStart} className={btnPrimary}>
            Show me around
          </button>
        </div>
      </div>
    </div>
  );
}

// ── The tour ────────────────────────────────────────────────────────────────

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
  // A sidebar item: beside it, so the menu it belongs to stays readable
  if (lit.x + lit.w < vw * 0.3 && lit.y > vh / 2 && lit.x + lit.w + GAP + w + EDGE <= vw) return { x: lit.x + lit.w + GAP, y };
  if (lit.y + lit.h + GAP + h + EDGE <= vh) return { x, y: lit.y + lit.h + GAP };
  if (lit.y - GAP - h >= EDGE) return { x, y: lit.y - GAP - h };
  if (lit.x + lit.w + GAP + w + EDGE <= vw) return { x: lit.x + lit.w + GAP, y };
  return { x, y: vh - h - EDGE };
}

function Tour({ stops, onEnd }: { stops: Stop[]; onEnd: (goTo?: string) => void }) {
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState<Box | null>(null);
  const [cardAt, setCardAt] = useState<{ x: number; y: number } | null>(null);
  // Glides from stop to stop. The first stop just fades in where it belongs, and while the page is
  // scrolled or resized the light sticks to its element
  const [glide, setGlide] = useState(false);
  const litNow = useRef<Box | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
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

  // A new stop: bring it into view, then move the light and the card there
  useEffect(() => {
    const el = findTarget(stop);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const room = (cardRef.current?.offsetHeight ?? 0) + GAP + EDGE;
    const fixed = !!el.closest("[data-app-chrome]"); // the sidebar and top bar never scroll
    if (!fixed && (r.top < 80 || r.bottom + room > window.innerHeight)) el.scrollIntoView({ block: "center", behavior: "instant" });
    measure();
    nextRef.current?.focus({ preventScroll: true });
  }, [stop, measure]);

  useEffect(() => {
    const follow = () => {
      if (measure()) setGlide(false);
    };
    window.addEventListener("resize", follow);
    window.addEventListener("scroll", follow, { passive: true });
    return () => {
      window.removeEventListener("resize", follow);
      window.removeEventListener("scroll", follow);
    };
  }, [measure]);

  const go = (to: number) => {
    setGlide(true);
    setIndex(clamp(to, 0, stops.length - 1));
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
    // Fades in once the first stop has its place. Opacity, not `invisible`: Next takes the focus before that
    <div
      className={`fixed inset-0 z-[90] transition-opacity duration-200 motion-reduce:transition-none ${shown ? "opacity-100" : "opacity-0"}`}
      onKeyDown={onKeyDown}
    >
      {/* The page goes dark around the lit element: one very wide shadow with a hole in it */}
      {lit && (
        <div
          aria-hidden
          data-tour-light
          className={`pointer-events-none fixed left-0 top-0 rounded-xl shadow-[0_0_0_1.5px_rgba(255,255,255,0.55),0_0_0_200vmax_rgba(0,0,0,0.62)] transition-[transform,width,height] ${ease}`}
          style={{ width: lit.w, height: lit.h, transform: `translate3d(${lit.x}px, ${lit.y}px, 0)` }}
        />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        className={`fixed left-0 top-0 w-[min(20rem,78vw)] rounded-xl border border-gray-200 bg-white p-4 shadow-2xl transition-transform dark:border-white/10 dark:bg-[#161616] ${ease}`}
        style={cardAt ? { transform: `translate3d(${cardAt.x}px, ${cardAt.y}px, 0)` } : undefined}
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
        <p id="tour-text" aria-live="polite" className="mt-1 text-[13px] leading-relaxed text-gray-600 dark:text-gray-400">{stop.text}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
            {index + 1} of {stops.length}
          </span>
          <span className="flex gap-2">
            {index > 0 && (
              <button type="button" onClick={() => (last ? onEnd() : go(index - 1))} className={btnSecondary}>
                {last ? "Done" : "Back"}
              </button>
            )}
            <button ref={nextRef} type="button" onClick={() => (last ? onEnd("/help#first-steps") : go(index + 1))} className={btnPrimary}>
              {last ? "First steps" : "Next"}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
