"use client";

import NextImage from "next/image";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  Award,
  Bell,
  BrainCircuit,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Timer,
  FileText,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  QrCode,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import "@theme-toggles/react/css/Classic.css";
import { Classic } from "@theme-toggles/react";
import type { ComponentType } from "react";
import BadgeArt, { badgeCrestCy, tierAccent } from "@/components/badges/BadgeArt";
import StreakFlame from "@/components/StreakFlame";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { CreditIcon } from "@/components/credits/CreditIcon";
import StreakMedal from "./StreakMedal";

/**
 * Small working copies of the app for the landing page's features: the real shell (icon rail,
 * top bar with streak, bell and a theme switch that only changes the preview) around a page
 * drawn with the platform's own cards, chips and buttons. Colours come from the --pv-* variables
 * in globals.css (.zg-pv), because the preview's theme is its own, not the site's. Every page does
 * one small thing by itself and reacts to clicks. Sample content only, never real data.
 */

export type PreviewTheme = "dark" | "light";
// Same switch as components/ThemeToggle (cast for the same React 19 typing gap)
const ClassicToggle = Classic as unknown as ComponentType<{
  duration: number;
  toggled: boolean;
  toggle: () => void;
  className?: string;
  /** Prefix for the toggle's clip-path id; without it two toggles on a page share one cutout */
  idPrefix?: string;
  "aria-label"?: string;
}>;
const ease = [0.22, 1, 0.36, 1] as const;

// The platform's pieces, in preview colours
const card = "rounded-xl border border-[var(--pv-line)] bg-[var(--pv-card)]";
const tx = "text-[var(--pv-text)]";
const tx2 = "text-[var(--pv-text-2)]";
const muted = "text-[var(--pv-muted)]";
const faint = "text-[var(--pv-faint)]";
const title = `text-[17px] font-light tracking-tight ${tx}`;
const inkBtn =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--pv-ink)] px-3 text-[12.5px] font-medium text-[var(--pv-on-ink)] transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.97] disabled:opacity-35 disabled:active:scale-100";
const lineBtn = `inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--pv-line)] bg-[var(--pv-card)] px-2.5 text-[12px] font-medium ${tx2} transition-colors hover:bg-[var(--pv-hover)]`;
const chipBase = "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium";
const chip = {
  red: `${chipBase} bg-[var(--pv-red-bg)] text-[var(--pv-red)]`,
  amber: `${chipBase} bg-[var(--pv-amber-bg)] text-[var(--pv-amber)]`,
  green: `${chipBase} bg-[var(--pv-green-bg)] text-[var(--pv-green)]`,
  neutral: `${chipBase} border border-[var(--pv-line)] ${muted}`,
};

const RAIL: { id: string; icon: LucideIcon }[] = [
  { id: "dashboard", icon: LayoutDashboard },
  { id: "inbox", icon: Inbox },
  { id: "goals", icon: Target },
  { id: "notes", icon: FileText },
  { id: "quizzes", icon: BrainCircuit },
  { id: "academia", icon: GraduationCap },
  { id: "leaderboard", icon: Trophy },
  { id: "badges", icon: Award },
];

// ─── The demo cursor ─────────────────────────────────────────────────────────

/**
 * A pointer that moves inside the preview like someone showing the product: it glides to a
 * button, clicks (a small press and a ring), and fades out after a moment of rest. Pages drive it
 * through useDemoCursor; the features section drives it to the sidebar to change page. It steps
 * aside while the visitor moves their own mouse inside the window (a resting mouse hands it back
 * after 2s), stops once they click inside, and never runs with reduced motion.
 */
export type CursorApi = {
  /** Page walkthroughs may run: no visitor mouse in the window, no page change under way */
  ok: () => boolean;
  /** The cursor may be shown at all (no visitor mouse in the window, motion allowed) */
  free: () => boolean;
  /**
   * Before each step of a walkthrough: waits while the visitor's mouse merely rests in the
   * window (the demo pauses, it doesn't end), then says whether to carry on. False once the
   * visitor has clicked inside (they've taken over) or a page change is under way.
   */
  gate: () => Promise<boolean>;
  /** Walk to an element and click it to change page; page walkthroughs stop meanwhile */
  navTo: (selector: string, duration?: number) => Promise<void>;
  moveTo: (el: Element | null | undefined, duration?: number) => Promise<void>;
  moveToNav: (nav: string, duration?: number) => Promise<void>;
  /** Any element inside the window, e.g. '[data-sub="live"]' */
  moveToSel: (selector: string, duration?: number) => Promise<void>;
  click: () => Promise<void>;
  hide: () => void;
  /** The page's walkthrough is over: the features section may start its countdown */
  finish: () => void;
};
const CursorContext = createContext<CursorApi | null>(null);
/** Tells the window that today is finished, so the streak in its top bar moves with the page */
const StreakContext = createContext<(done: boolean) => void>(() => {});
/** The sample streak before today is finished: one day short of the 30-day badge */
const STREAK = 29;
export const useDemoCursor = () => useContext(CursorContext);
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function DemoCursor({
  x,
  y,
  visible,
  pulse,
  press,
}: {
  x: ReturnType<typeof useMotionValue<number>>;
  y: ReturnType<typeof useMotionValue<number>>;
  visible: boolean;
  pulse: number;
  press: ReturnType<typeof useAnimationControls>;
}) {
  return (
    <motion.div
      className="pointer-events-none absolute left-0 top-0 z-30"
      style={{ x, y }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.25 }}
      aria-hidden
    >
      {/* The ring of a click, centred on the tip */}
      <AnimatePresence>
        {pulse > 0 && (
          <motion.span
            key={pulse}
            className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-[var(--pv-text)]"
            initial={{ scale: 0.3, opacity: 0.55 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{ duration: 0.5, ease }}
          />
        )}
      </AnimatePresence>
      <motion.svg
        animate={press}
        width="18"
        height="22"
        viewBox="0 0 18 22"
        className="-ml-[3px] -mt-[2px] origin-top-left"
      >
        <path
          d="M3 2.2v15.6l4.3-4.2 2.9 6.6 2.6-1.1-2.8-6.5h6.1z"
          fill="var(--pv-text)"
          stroke="var(--pv-panel)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </motion.svg>
    </motion.div>
  );
}

// ─── The window: rail, top bar, page ─────────────────────────────────────────

export function MockWindow({
  page,
  nav,
  theme,
  onToggleTheme,
  cursorRef,
  onDemoDone,
  children,
}: {
  page: string;
  nav: string;
  theme: PreviewTheme;
  onToggleTheme: () => void;
  /** Lets the features section drive the cursor (to the sidebar, between pages) */
  cursorRef?: MutableRefObject<CursorApi | null>;
  /** Called when the page inside has finished its walkthrough */
  onDemoDone?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const railId = useId();
  const reduce = useReducedMotion();
  useEffect(() => () => clearTimeout(timer.current), []);

  // Cursor state: position, shown, the visitor's own mouse
  const cx = useMotionValue(0);
  const cy = useMotionValue(0);
  const press = useAnimationControls();
  const [visible, setVisible] = useState(false);
  const [dayDone, setDayDone] = useState(false);
  const [pulse, setPulse] = useState(0);
  const shownRef = useRef(false);
  const userInside = useRef(false);
  const navDepth = useRef(0);
  const userActed = useRef(false);
  const navSeq = useRef(0);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The visitor counts as "inside" only while they actually move the mouse here. A mouse resting
  // over the window while the page scrolls under it (the pinned section) doesn't stop the demo.
  const stillTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(stillTimer.current), []);
  const demoDone = useRef(onDemoDone);
  demoDone.current = onDemoDone;
  useEffect(() => () => clearTimeout(rest.current), []);

  const api = useMemo<CursorApi>(() => {
    const show = (on: boolean) => {
      shownRef.current = on;
      setVisible(on);
    };
    // Fades out after a moment with nothing to do
    const restSoon = () => {
      clearTimeout(rest.current);
      rest.current = setTimeout(() => show(false), 1100);
    };
    const free = () => !reduce && !userInside.current;
    const ok = () => free() && navDepth.current === 0 && !userActed.current;
    // Every move and click settles within its own time, even when another one cuts it short
    const settle = (p: PromiseLike<unknown>, ms: number) =>
      Promise.race([
        Promise.resolve(p).then(
          () => undefined,
          () => undefined,
        ),
        wait(ms),
      ]);
    const moveTo = async (el: Element | null | undefined, duration = 0.6, force = false) => {
      const box = ref.current;
      if (!el || !box || !(force ? free() : ok())) return;
      clearTimeout(rest.current);
      const b = box.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // On phones the whole window is drawn scaled down (FitMock). Rects are measured on screen,
      // after that scale, but the cursor moves inside the window, before it: undo the scale.
      // The cursor starts from inside the window's border, hence clientLeft and clientTop.
      const k = b.width / box.offsetWidth || 1;
      const tx = (r.left - b.left + r.width * 0.55) / k - box.clientLeft;
      const ty = (r.top - b.top + r.height * 0.6) / k - box.clientTop;
      if (!shownRef.current) {
        // Enter from just below the window's lower right
        cx.set(Math.min(box.offsetWidth - 24, tx + 120));
        cy.set(box.offsetHeight - 18);
        show(true);
      }
      await settle(
        Promise.all([animate(cx, tx, { duration, ease }), animate(cy, ty, { duration, ease })]),
        duration * 1000 + 60,
      );
      restSoon();
    };
    const click = async (force = false) => {
      if (!(force ? free() : ok())) return;
      clearTimeout(rest.current);
      setPulse((p) => p + 1);
      await settle(press.start({ scale: [1, 0.82, 1], transition: { duration: 0.24, ease } }), 300);
      restSoon();
    };
    return {
      ok,
      free,
      gate: async () => {
        while (!reduce && userInside.current && !userActed.current && navDepth.current === 0) await wait(150);
        return ok();
      },
      navTo: async (selector, duration = 0.42) => {
        const seq = ++navSeq.current;
        userActed.current = false; // the new page gets its own walkthrough
        navDepth.current += 1;
        try {
          await moveTo(ref.current?.querySelector(selector), duration, true);
          if (seq === navSeq.current) await click(true);
        } finally {
          navDepth.current -= 1;
        }
      },
      moveTo: (el, duration) => moveTo(el, duration),
      moveToNav: (navId, duration) => moveTo(ref.current?.querySelector(`[data-nav="${navId}"]`), duration),
      moveToSel: (selector, duration) => moveTo(ref.current?.querySelector(selector), duration),
      click: () => click(),
      hide: () => {
        clearTimeout(rest.current);
        show(false);
      },
      finish: () => demoDone.current?.(),
    };
  }, [cx, cy, press, reduce]);

  useEffect(() => {
    if (cursorRef) cursorRef.current = api;
    return () => {
      if (cursorRef) cursorRef.current = null;
    };
  }, [api, cursorRef]);

  const toggle = () => {
    // Colours ease across only while switching (see .zg-pv-switching)
    const el = ref.current;
    el?.classList.add("zg-pv-switching");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => el?.classList.remove("zg-pv-switching"), 450);
    onToggleTheme();
  };

  return (
    <CursorContext.Provider value={api}>
      <div
        ref={ref}
        data-theme={theme}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || (e.movementX === 0 && e.movementY === 0)) return;
          if (!userInside.current) api.hide();
          userInside.current = true;
          // Resting for a moment hands the window back to the demo
          clearTimeout(stillTimer.current);
          stillTimer.current = setTimeout(() => {
            userInside.current = false;
          }, 2000);
        }}
        onPointerLeave={() => {
          clearTimeout(stillTimer.current);
          userInside.current = false;
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest(".theme-toggle")) return;
          if (userActed.current) return;
          userActed.current = true;
          api.hide();
          // Their turn now: the countdown may run once they leave the window
          demoDone.current?.();
        }}
        className="zg-pv relative overflow-hidden rounded-2xl border border-[var(--pv-line)] bg-[var(--pv-shell)] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.5)]"
      >
        <div className="flex h-[420px]">
          <aside className="hidden w-12 shrink-0 flex-col items-center gap-1 pt-3 sm:flex" aria-hidden>
            <span className={`mb-2 text-[15px] font-light ${tx}`}>Z</span>
            {RAIL.map((r) => {
              const on = r.id === nav;
              return (
                <span
                  key={r.id}
                  data-nav={r.id}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-300 ${on ? tx : faint}`}
                >
                  {on && (
                    <motion.span
                      layoutId={`${railId}-pill`}
                      className="absolute inset-0 rounded-lg bg-[var(--pv-pill)] shadow-[0_0_0_1px_var(--pv-line)]"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <r.icon className="relative h-4 w-4" strokeWidth={1.75} />
                </span>
              );
            })}
          </aside>
          <div className="m-1.5 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-[var(--pv-soft)] bg-[var(--pv-panel)] sm:ml-0">
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--pv-soft)] px-3.5">
              {page !== "Dashboard" && (
                <>
                  <span className={`hidden text-[12px] min-[420px]:inline ${muted}`}>Dashboard</span>
                  <ChevronRight className={`hidden h-3 w-3 min-[420px]:inline ${faint}`} />
                </>
              )}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={page}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className={`truncate text-[12px] font-medium ${tx}`}
                >
                  {page}
                </motion.span>
              </AnimatePresence>
              {/* The app's own top-bar pieces: StreakIcon's flame and count, NotificationBell's
                  bell, and ThemeToggle's Classic switch (here it only changes the preview) */}
              <div className="ml-auto flex items-center gap-1">
                <span className="flex h-7 items-center gap-1 px-1" aria-hidden>
                  <StreakFlame state={dayDone ? "active" : "partial"} className="h-4 w-4" />
                  <span
                    className={`text-[11px] font-bold tabular-nums leading-none transition-colors duration-300 ${
                      dayDone ? "text-orange-500" : "text-[var(--pv-amber)]"
                    }`}
                  >
                    {dayDone ? STREAK + 1 : STREAK}
                  </span>
                </span>
                <span className={`flex h-7 w-7 items-center justify-center ${tx2}`} aria-hidden>
                  <Bell className="h-4 w-4" />
                </span>
                <span
                  className="flex h-7 w-7 items-center justify-center text-[1.05rem] text-[var(--pv-text)]"
                  title="Switch the preview's theme"
                >
                  <ClassicToggle
                    duration={750}
                    toggled={theme === "dark"}
                    toggle={toggle}
                    idPrefix={`pv${railId.replace(/[^a-zA-Z0-9]/g, "")}`}
                    className="text-[1.05rem]"
                    aria-label={theme === "dark" ? "Show the preview in light" : "Show the preview in dark"}
                  />
                </span>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden p-4">
              <StreakContext.Provider value={setDayDone}>{children}</StreakContext.Provider>
            </div>
          </div>
        </div>
        <DemoCursor x={cx} y={cy} visible={visible} pulse={pulse} press={press} />
      </div>
    </CursorContext.Provider>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <motion.span
      key={String(on)}
      initial={{ scale: 0.7 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
        on ? "border-emerald-500 bg-emerald-500 text-white" : "border-[var(--pv-faint)]"
      }`}
    >
      {on && <Check size={11} strokeWidth={3} />}
    </motion.span>
  );
}

/** The platform's switcher (SlidingTabs), drawn with the preview's own colours; scrolls if narrow */
function Segmented({ items, active }: { items: string[]; active: number }) {
  // Keep the selected option in view when the bar has to scroll
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current?.children[active] as HTMLElement | undefined;
    if (bar.current && el) bar.current.scrollLeft = el.offsetLeft - (bar.current.clientWidth - el.offsetWidth) / 2;
  }, [active]);
  return (
    <div ref={bar} className="flex h-9 overflow-x-auto rounded-lg border border-[var(--pv-line)] bg-[var(--pv-fill)] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((it, i) => (
        <span
          key={it}
          className={`flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-1.5 text-[12px] font-medium sm:px-2.5 ${
            i === active ? `bg-[var(--pv-card)] ${tx} shadow-[0_0_0_1px_var(--pv-line),0_4px_12px_rgba(0,0,0,0.12)]` : muted
          }`}
        >
          {it}
        </span>
      ))}
    </div>
  );
}

// ─── Tasks & goals: the AI planner writes the day ───────────────────────────

const PROMPT = "System design for backend interviews by Friday";
const PLAN = [
  { title: "Revise caching and CDNs", when: "Today", p: "High", c: chip.red },
  { title: "Mock design round: URL shortener", when: "Today", p: "Medium", c: chip.amber },
  { title: "Queues and back-pressure, with notes", when: "Tomorrow", p: "Medium", c: chip.amber },
  { title: "Sharding: pick a key for a chat app", when: "Thu", p: "Low", c: chip.green },
];
const FOCUS = ["Balanced", "Exam cram", "Deep dive", "Practical"];

type PlannerPhase = "idle" | "dialog" | "planning" | "done";

/**
 * The real flow: AI Planner opens the planner dialog, the goal is typed in, Generate plan thinks
 * for a moment, the dialog closes and the plan lands in today's list. The demo cursor walks
 * through it once; without it (or once the visitor takes over) every step is clickable.
 */
export function PlannerMock() {
  const reduce = useReducedMotion();
  const cursor = useDemoCursor();
  const [phase, setPhase] = useState<PlannerPhase>(reduce ? "done" : "idle");
  const [typed, setTyped] = useState(reduce ? PROMPT.length : 0);
  const [done, setDone] = useState(() => PLAN.map(() => false));
  const aiBtn = useRef<HTMLButtonElement>(null);
  const genBtn = useRef<HTMLButtonElement>(null);
  const firstTask = useRef<HTMLButtonElement>(null);
  const typedRef = useRef(typed);
  typedRef.current = typed;
  const ready = typed >= PROMPT.length;

  // The goal types itself once the dialog is open
  useEffect(() => {
    if (phase !== "dialog" || typedRef.current >= PROMPT.length) return;
    let i = typedRef.current;
    const t = setInterval(() => {
      i += 1;
      setTyped(i);
      if (i >= PROMPT.length) clearInterval(t);
    }, 32);
    return () => clearInterval(t);
  }, [phase]);

  // Generating takes a moment, like the real thing
  useEffect(() => {
    if (phase !== "planning") return;
    const t = setTimeout(() => setPhase("done"), 1500);
    return () => clearTimeout(t);
  }, [phase]);

  // The walkthrough
  useEffect(() => {
    if (reduce || !cursor) return;
    let alive = true;
    const go = async () => alive && (await cursor.gate()) && alive;
    (async () => {
      await wait(450);
      if (!(await go())) return;
      await cursor.moveTo(aiBtn.current, 0.9);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      setPhase("dialog");
      await wait(300);
      if (!(await go())) return;
      await cursor.moveTo(genBtn.current, 0.8);
      while (alive && typedRef.current < PROMPT.length) await wait(60);
      await wait(250);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      setPhase("planning");
      cursor.hide();
      while (alive && phaseRef.current !== "done") await wait(80);
      await wait(1000);
      if (!(await go())) return;
      await cursor.moveTo(firstTask.current, 0.7);
      await wait(120);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      setDone((d) => d.map((v, j) => (j === 0 ? true : v)));
      await wait(450);
      cursor.hide();
      cursor.finish();
    })();
    return () => {
      alive = false;
    };
  }, [cursor, reduce]);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const open = phase === "dialog" || phase === "planning";
  const finished = done.filter(Boolean).length;

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex items-center justify-between gap-3">
        <p className={title}>Tasks & goals</p>
        <span className="relative">
          <span
            className="absolute -inset-0.5 rounded-[10px] bg-gradient-to-r from-violet-500 via-fuchsia-500 to-indigo-500 opacity-40 blur-md"
            aria-hidden
          />
          <button
            ref={aiBtn}
            type="button"
            onClick={() => phase === "idle" && setPhase("dialog")}
            className={`${inkBtn} relative`}
          >
            <Sparkles className="h-3.5 w-3.5" /> AI Planner
          </button>
        </span>
      </div>
      <div className="mt-3">
        <Segmented items={["Daily tasks", "Goals"]} active={0} />
      </div>

      <div className="mb-2 mt-4 flex items-center justify-between text-[11.5px]">
        <span className={muted}>Today and this week</span>
        {phase === "done" && <span className={faint}>{finished} of 4 done</span>}
      </div>
      {phase === "done" ? (
        <ul className="space-y-1.5">
          {PLAN.map((t, i) => (
            <motion.li
              key={t.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.32 + i * 0.1, ease }}
            >
              <button
                ref={i === 0 ? firstTask : undefined}
                type="button"
                onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
                className={`${card} press-none relative flex w-full items-center gap-3 px-3 py-2 text-left text-[12.5px] transition-[background-color,transform] duration-150 hover:bg-[var(--pv-hover)] active:scale-[0.99]`}
              >
                {done[i] && (
                  <motion.span
                    className="pointer-events-none absolute right-24 top-1.5 text-[11px] font-semibold text-emerald-500"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -12 }}
                    transition={{ duration: 1.1, ease }}
                    aria-hidden
                  >
                    +10
                  </motion.span>
                )}
                <Tick on={done[i]} />
                <span className={`min-w-0 flex-1 truncate transition-colors ${done[i] ? faint + " line-through" : tx}`}>
                  {t.title}
                </span>
                <span className={`hidden sm:inline-flex ${t.c}`}>{t.p}</span>
                <span className={`w-14 shrink-0 text-right text-[11px] ${faint}`}>{t.when}</span>
              </button>
            </motion.li>
          ))}
        </ul>
      ) : (
        <div className={`${card} flex flex-1 flex-col items-center justify-center border-dashed text-center`}>
          <Sparkles className={`h-4 w-4 ${faint}`} />
          <p className={`mt-2 text-[12.5px] ${tx2}`}>Nothing planned yet</p>
          <p className={`mt-0.5 text-[11.5px] ${faint}`}>Ask the AI Planner for a plan</p>
        </div>
      )}

      {/* The planner dialog, over the page */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="planner"
            className="absolute -bottom-4 -left-4 -right-4 top-11 z-10 rounded-b-xl bg-[var(--pv-panel)] px-2.5 pb-2.5 pt-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className={`${card} flex h-full w-full origin-top-right flex-col overflow-hidden shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]`}
              initial={{ opacity: 0, y: -8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
            >
              <div className="flex items-center justify-between border-b border-[var(--pv-line)] px-3.5 py-2.5">
                <p className={`flex items-center gap-1.5 text-[13px] font-semibold ${tx}`}>
                  <Sparkles className="h-3.5 w-3.5" /> AI Planner
                </p>
                <span className={`inline-flex items-center gap-1 rounded-md bg-[var(--pv-fill)] px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums ${muted}`}>
                  <CreditIcon size={11} />
                  30
                </span>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-3 p-3.5">
                <div>
                  <p className={`mb-1.5 text-[11.5px] font-medium ${tx2}`}>What do you want to study?</p>
                  <div
                    className={`h-[60px] rounded-lg border border-[var(--pv-line)] bg-[var(--pv-panel)] px-3 py-2 text-[13px] leading-relaxed ${tx}`}
                  >
                    {PROMPT.slice(0, typed)}
                    {!ready && (
                      <span className="ml-px inline-block h-3.5 w-px translate-y-[2px] animate-pulse bg-[var(--pv-text)]" />
                    )}
                  </div>
                </div>
                <div>
                  <p className={`mb-1.5 text-[11.5px] font-medium ${tx2}`}>Study focus</p>
                  <Segmented items={FOCUS} active={3} />
                </div>
                <button
                  ref={genBtn}
                  type="button"
                  disabled={!ready || phase === "planning"}
                  onClick={() => setPhase("planning")}
                  className={`${inkBtn} mt-auto !h-9 w-full disabled:!opacity-100`}
                  style={{ opacity: ready ? 1 : 0.4 }}
                >
                  {phase === "planning" ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Planning your week
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" /> Generate plan
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Quizzes: one page, two tabs ─────────────────────────────────────────────

/**
 * The Quizzes page's own switcher, as in the app. Practice and live are two tabs of the same
 * page, so moving between them clicks a tab here, not the sidebar; the frame stays put and the
 * highlight slides while only the page below it changes.
 */
export function QuizzesFrame({ tab, children }: { tab: "practice" | "live"; children: ReactNode }) {
  const id = useId();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 rounded-lg border border-[var(--pv-line)] bg-[var(--pv-fill)] p-1">
        {(
          [
            ["practice", "Practice quizzes"],
            ["live", "Live quizzes"],
          ] as const
        ).map(([k, label]) => (
          <span
            key={k}
            data-sub={k}
            className={`relative flex flex-1 items-center justify-center rounded-md text-[12px] font-medium transition-colors duration-300 ${
              tab === k ? tx : muted
            }`}
          >
            {tab === k && (
              <motion.span
                layoutId={`${id}-sub`}
                className="absolute inset-0 rounded-md bg-[var(--pv-card)] shadow-[0_0_0_1px_var(--pv-line)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{label}</span>
          </span>
        ))}
      </div>
      <div className="mt-3 min-h-0 flex-1">{children}</div>
    </div>
  );
}

type QuizId = "sd" | "dp" | "sql" | "os";
type Question = { q: string; options: string[]; answer: number };
const PRACTICE: { id: QuizId; name: string; d: string; c: string; meta: string }[] = [
  { id: "sd", name: "System design", d: "Medium", c: chip.amber, meta: "2 of 3 trials left" },
  { id: "dp", name: "Dynamic programming", d: "Hard", c: chip.red, meta: "Best 4 of 5" },
  { id: "sql", name: "SQL joins", d: "Easy", c: chip.green, meta: "Not started" },
  {
    id: "os",
    name: "OS scheduling",
    d: "GOD",
    c: `${chipBase} border border-[var(--pv-amber)] text-[var(--pv-amber)]`,
    meta: "Answers open",
  },
];
const QUESTIONS: Record<QuizId, Question[]> = {
  sd: [
    {
      q: "Which kind of store suits a URL shortener's lookups?",
      options: ["Key-value store", "Graph database", "Columnar warehouse", "Message queue"],
      answer: 0,
    },
    {
      q: "What keeps two writers from overwriting each other's row?",
      options: ["A bigger cache", "Optimistic locking", "Read replicas", "Gzip"],
      answer: 1,
    },
    {
      q: "Where should a CDN sit for a global image site?",
      options: [
        "Behind the database",
        "Close to users, in front of the origin",
        "Inside the app server",
        "Only on the client",
      ],
      answer: 1,
    },
    {
      q: "What does a message queue mainly buy you?",
      options: ["Stronger consistency", "Smaller payloads", "Absorbing spikes between services", "Fewer servers"],
      answer: 2,
    },
    {
      q: "Which fits rate limiting best?",
      options: ["Bubble sort", "Two-phase commit", "A bigger thread pool", "Token bucket"],
      answer: 3,
    },
  ],
  dp: [
    {
      q: "What makes a problem a good fit for dynamic programming?",
      options: ["Sorted input", "Overlapping subproblems", "A single loop", "Deep recursion"],
      answer: 1,
    },
    {
      q: "How much space does the classic 0/1 knapsack table take?",
      options: ["O(n·W)", "O(n)", "O(log n)", "O(1)"],
      answer: 0,
    },
    { q: "Fibonacci with memoisation runs in…", options: ["O(2ⁿ)", "O(n log n)", "O(n)", "O(1)"], answer: 2 },
    {
      q: "Longest common subsequence of lengths m and n takes…",
      options: ["O(m + n)", "O(m·n)", "O(mⁿ)", "O(log m)"],
      answer: 1,
    },
    {
      q: "Top-down dynamic programming is also called…",
      options: ["Tabulation", "Backtracking", "Greedy", "Memoisation"],
      answer: 3,
    },
  ],
  sql: [
    {
      q: "Which join keeps every row from the left table?",
      options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "SELF JOIN"],
      answer: 1,
    },
    { q: "A CROSS JOIN of 3 rows and 4 rows returns…", options: ["7 rows", "4 rows", "12 rows", "3 rows"], answer: 2 },
    { q: "Which clause filters after grouping?", options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"], answer: 1 },
    {
      q: "What does an INNER JOIN leave out?",
      options: ["Rows with no match", "Duplicate columns", "Only NULL columns", "Nothing"],
      answer: 0,
    },
    {
      q: "Which join pairs a table with itself?",
      options: ["FULL JOIN", "NATURAL JOIN", "UNION", "SELF JOIN"],
      answer: 3,
    },
  ],
  os: [
    {
      q: "Which scheduler can starve long jobs?",
      options: ["Round robin", "Shortest job first", "First come, first served", "Lottery"],
      answer: 1,
    },
    {
      q: "What does a context switch save?",
      options: ["The whole disk", "Open files' contents", "Registers and program counter", "Nothing"],
      answer: 2,
    },
    {
      q: "Round robin mainly improves…",
      options: ["Response time", "Disk space", "Memory safety", "Cache size"],
      answer: 0,
    },
    {
      q: "A deadlock needs mutual exclusion, hold and wait, no preemption and…",
      options: ["A full disk", "Circular wait", "Two CPUs", "Paging"],
      answer: 1,
    },
    {
      q: "Which policy is preemptive?",
      options: ["First come, first served", "Non-preemptive priority", "Shortest remaining time", "Batch"],
      answer: 2,
    },
  ],
};
const PER_QUESTION = 30;
const slide = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -16 },
  transition: { duration: 0.24, ease },
};

/** A quiz in a list: the platform's row, with a press and a hover */
function ListRow({
  id,
  icon: Icon,
  name,
  meta,
  badge,
  onOpen,
}: {
  id: string;
  icon: LucideIcon;
  name: string;
  meta: string;
  badge: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      data-quiz={id}
      onClick={onOpen}
      className={`${card} press-none group flex w-full items-center gap-3 px-3 py-2.5 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--pv-hover)] active:scale-[0.99]`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--pv-fill)]">
        <Icon className={`h-4 w-4 ${muted}`} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[12.5px] font-medium ${tx}`}>{name}</span>
        <span className={`block truncate text-[11px] ${faint}`}>{meta}</span>
      </span>
      {badge}
      <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 ${faint}`} />
    </button>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="All quizzes"
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--pv-line)] transition-colors hover:bg-[var(--pv-hover)] ${muted}`}
    >
      <ChevronLeft className="h-3.5 w-3.5" />
    </button>
  );
}

// ─── Practice quizzes: pick one, answer it (all of it, if you like), see your score ──

export function QuizMock() {
  const reduce = useReducedMotion();
  const cursor = useDemoCursor();
  const [open, setOpen] = useState<QuizId | null>(null);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [left, setLeft] = useState(PER_QUESTION);

  const questions = open ? QUESTIONS[open] : [];
  const total = questions.length;
  const finished = open !== null && step >= total;

  // Next records the pick (or a skip) and moves on; after the last question comes the score.
  // Once per question: a double click, or a click on a question already sliding away, is ignored.
  const stepRef = useRef(step);
  stepRef.current = step;
  const advancedAt = useRef(-1);
  const start = (id: QuizId) => {
    advancedAt.current = -1;
    setOpen(id);
    setStep(0);
    setPicked(null);
    setAnswers([]);
    setLeft(PER_QUESTION);
  };
  const advance = (choice: number | null) => {
    if (advancedAt.current === stepRef.current) return;
    advancedAt.current = stepRef.current;
    setAnswers((a) => [...a, choice]);
    setPicked(null);
    setLeft(PER_QUESTION);
    setStep((s) => s + 1);
  };
  const pickedRef = useRef(picked);
  pickedRef.current = picked;

  // The clock, as in the real quiz: when it runs out the question counts as skipped
  useEffect(() => {
    if (!open || finished) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [open, finished, step]);
  useEffect(() => {
    if (left === 0 && open && !finished) advance(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  // The walkthrough: open System design, answer the first question, move on, then hand over
  useEffect(() => {
    if (reduce || !cursor) return;
    let alive = true;
    const go = async () => alive && (await cursor.gate()) && alive;
    (async () => {
      await wait(600);
      if (!(await go())) return;
      await cursor.moveToSel('[data-quiz="sd"]', 0.75);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      start("sd");
      await wait(750);
      if (!(await go())) return;
      await cursor.moveToSel('[data-opt="0"]', 0.65);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      setPicked(0);
      await wait(450);
      if (!(await go())) return;
      await cursor.moveToSel("[data-next]", 0.55);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      advance(0);
      await wait(700);
      cursor.hide();
      cursor.finish();
    })();
    return () => {
      alive = false;
    };
  }, [cursor, reduce]);

  const quiz = PRACTICE.find((q) => q.id === open);
  const r = 13;
  const c = 2 * Math.PI * r;

  // The score, from the visitor's own answers
  const correct = answers.filter((a, i) => a !== null && a === questions[i]?.answer).length;
  const skipped = answers.filter((a) => a === null).length;
  const wrong = answers.length - correct - skipped;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  let toneRing = "stroke-red-500";
  let verdict = "Worth another go";
  if (pct >= 70) {
    toneRing = "stroke-emerald-500";
    verdict = "Nicely done";
  } else if (pct >= 40) {
    toneRing = "stroke-amber-500";
    verdict = "Getting there";
  }
  // The progress bar under the timer: answered, skipped, current, still to come
  const barTone = (i: number) => {
    if (i < step) return answers[i] === null ? "bg-[var(--pv-faint)]" : "bg-[var(--pv-text)]";
    if (i === step) return "bg-[var(--pv-faint)]/60";
    return "bg-[var(--pv-fill)]";
  };
  const R = 32;
  const C = 2 * Math.PI * R;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!open && (
        <motion.div key="list" {...slide} className="flex h-full flex-col">
          <div className="flex items-center justify-between">
            <p className={`text-[12px] ${muted}`}>4 quizzes</p>
            <span className={`${inkBtn} !h-7 !px-2.5 !text-[11.5px]`}>
              <Sparkles className="h-3 w-3" /> Generate
            </span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {PRACTICE.map((q) => (
              <li key={q.id}>
                <ListRow
                  id={q.id}
                  icon={BrainCircuit}
                  name={q.name}
                  meta={`${QUESTIONS[q.id].length} questions · ${q.meta}`}
                  badge={<span className={`${q.c} shrink-0`}>{q.d}</span>}
                  onOpen={() => start(q.id)}
                />
              </li>
            ))}
          </ul>
        </motion.div>
      )}
      {open && finished && (
        <motion.div key={`score-${open}`} {...slide} className="flex h-full flex-col">
          <div className="flex items-center gap-2.5">
            <BackButton onClick={() => setOpen(null)} />
            <div className="min-w-0 flex-1">
              <p className={`truncate text-[12.5px] font-medium ${tx}`}>{quiz?.name}</p>
              <p className={`text-[11px] ${faint}`}>Trial complete</p>
            </div>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="relative h-[84px] w-[84px]">
              <svg viewBox="0 0 76 76" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="38" cy="38" r={R} fill="none" strokeWidth="5" className="stroke-[var(--pv-fill)]" />
                <motion.circle
                  cx="38"
                  cy="38"
                  r={R}
                  fill="none"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className={toneRing}
                  strokeDasharray={C}
                  initial={{ strokeDashoffset: C }}
                  animate={{ strokeDashoffset: C * (1 - correct / total) }}
                  transition={{ duration: 0.9, delay: 0.15, ease }}
                />
              </svg>
              <span className={`absolute inset-0 flex flex-col items-center justify-center ${tx}`}>
                <span className="text-lg font-semibold leading-none tabular-nums">{pct}%</span>
                <span className={`mt-1 text-[10px] ${muted}`}>
                  {correct} of {total}
                </span>
              </span>
            </div>
            <p className={`mt-3 text-[15px] font-medium ${tx}`}>{verdict}</p>
            <div className="mt-3.5 grid w-full max-w-[290px] grid-cols-3 gap-2">
              {(
                [
                  ["Correct", correct, "bg-emerald-500"],
                  ["Wrong", wrong, "bg-red-500"],
                  ["Skipped", skipped, "bg-[var(--pv-faint)]"],
                ] as const
              ).map(([label, value, dot]) => (
                <div key={label} className="rounded-lg bg-[var(--pv-fill)] px-2.5 py-2 text-left">
                  <p className={`text-[15px] font-semibold leading-tight tabular-nums ${tx}`}>{value}</p>
                  <p className={`mt-0.5 flex items-center gap-1.5 text-[11px] ${muted}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                    {label}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setOpen(null)} className={lineBtn}>
                All quizzes
              </button>
              <button type="button" onClick={() => start(open)} className={inkBtn}>
                <RotateCcw className="h-3.5 w-3.5" /> Retake
              </button>
            </div>
          </div>
        </motion.div>
      )}
      {open && !finished && (
        <motion.div key={`take-${open}`} {...slide} className="flex h-full flex-col">
          <div className="flex items-center gap-2.5">
            <BackButton onClick={() => setOpen(null)} />
            <div className="min-w-0 flex-1">
              <p className={`truncate text-[12.5px] font-medium ${tx}`}>{quiz?.name}</p>
              <p className={`text-[11px] ${faint}`}>
                Question {step + 1} of {total}
              </p>
            </div>
            <div className="relative h-8 w-8">
              <svg viewBox="0 0 32 32" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="16" cy="16" r={r} fill="none" strokeWidth="2.5" className="stroke-[var(--pv-fill)]" />
                <circle
                  cx="16"
                  cy="16"
                  r={r}
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className={left <= 8 ? "stroke-amber-500" : "stroke-[var(--pv-text)]"}
                  strokeDasharray={c}
                  strokeDashoffset={c * (1 - left / PER_QUESTION)}
                  style={{ transition: "stroke-dashoffset 1s linear" }}
                />
              </svg>
              <span
                className={`absolute inset-0 flex items-center justify-center text-[11px] font-medium tabular-nums ${tx}`}
              >
                {left}
              </span>
            </div>
          </div>
          <div className="mt-3 flex gap-1" aria-hidden>
            {questions.map((_, i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${barTone(i)}`}
              />
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} {...slide} className="mt-3">
              <p className={`text-[14px] leading-snug ${tx}`}>{questions[step].q}</p>
              <div className="mt-2.5 space-y-1.5" role="radiogroup">
                {questions[step].options.map((o, i) => {
                  const on = picked === i;
                  return (
                    <button
                      key={o}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      data-opt={i}
                      onClick={() => stepRef.current === step && setPicked(i)}
                      className={`press-none relative flex w-full items-center gap-2.5 rounded-lg border border-[var(--pv-line)] bg-[var(--pv-card)] px-2.5 py-1.5 text-left text-[12.5px] transition-[background-color,transform] duration-150 hover:bg-[var(--pv-hover)] active:scale-[0.99] ${tx}`}
                    >
                      {on && (
                        <motion.span
                          layoutId={`pv-choice-${open}-${step}`}
                          className="absolute inset-0 rounded-lg border-[1.5px] border-[var(--pv-text)]"
                          transition={{ type: "spring", stiffness: 500, damping: 34 }}
                        />
                      )}
                      <motion.span
                        animate={on ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                        transition={{ duration: 0.3, ease }}
                        className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10.5px] font-semibold transition-colors ${
                          on ? "bg-[var(--pv-ink)] text-[var(--pv-on-ink)]" : `bg-[var(--pv-fill)] ${muted}`
                        }`}
                      >
                        {"ABCD"[i]}
                      </motion.span>
                      <span className="relative truncate">{o}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-auto flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => advance(null)}
              className={`text-[12px] transition-colors hover:text-[var(--pv-text)] ${muted}`}
            >
              {step === total - 1 ? "Skip and finish" : "Skip"}
            </button>
            <button
              type="button"
              data-next
              disabled={picked === null}
              onClick={() => advance(pickedRef.current)}
              className={inkBtn}
            >
              {step === total - 1 ? "Finish quiz" : "Next question"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Live quizzes: pick a hosted quiz, people pop in, start it ──────────────

const HOSTED = [
  { id: "dsa", name: "DSA warm-up", n: 10, state: "Ready to host", c: chip.green },
  { id: "trivia", name: "Friday trivia", n: 12, state: "Draft", c: chip.neutral },
  { id: "os", name: "OS revision", n: 8, state: "Hosted last week", c: chip.neutral },
];
const PLAYERS = [
  { n: "Priya", a: "Avatar3.png", s: 9 },
  { n: "Arjun", a: "Avatar2.png", s: 7 },
  { n: "Meera", a: "Avatar7.png", s: 6 },
  { n: "Kabir", a: "Avatar12.png", s: 4 },
  { n: "Isha", a: "Avatar9.png", s: 3 },
  { n: "Rohan", a: "Avatar5.png", s: 2 },
];

export function LiveMock() {
  const reduce = useReducedMotion();
  const cursor = useDemoCursor();
  const [open, setOpen] = useState<string | null>(null);
  const [joined, setJoined] = useState(0);
  const [live, setLive] = useState(false);
  const [copied, setCopied] = useState(false);
  const joinedRef = useRef(joined);
  joinedRef.current = joined;

  // Once a quiz is open, people join one by one
  useEffect(() => {
    if (!open) return;
    if (reduce) {
      setJoined(PLAYERS.length);
      return;
    }
    let n = 0;
    setJoined(0);
    const t = setInterval(() => {
      n += 1;
      setJoined(n);
      if (n >= PLAYERS.length) clearInterval(t);
    }, 480);
    return () => clearInterval(t);
  }, [open, reduce]);

  const enter = (id: string) => {
    setLive(false);
    setOpen(id);
  };
  const copy = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  // The walkthrough: open DSA warm-up, copy the code, wait for the room, start
  useEffect(() => {
    if (reduce || !cursor) return;
    let alive = true;
    const go = async () => alive && (await cursor.gate()) && alive;
    (async () => {
      await wait(600);
      if (!(await go())) return;
      await cursor.moveToSel('[data-quiz="dsa"]', 0.75);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      enter("dsa");
      await wait(650);
      if (!(await go())) return;
      await cursor.moveToSel("[data-copy]", 0.6);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      copy();
      while (alive && joinedRef.current < PLAYERS.length) await wait(80);
      await wait(450);
      if (!(await go())) return;
      await cursor.moveToSel("[data-start]", 0.6);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      setLive(true);
      await wait(1100);
      cursor.hide();
      cursor.finish();
    })();
    return () => {
      alive = false;
    };
  }, [cursor, reduce]);

  const quiz = HOSTED.find((q) => q.id === open);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!quiz ? (
        <motion.div key="list" {...slide} className="flex h-full flex-col">
          <div className="flex items-center justify-between">
            <p className={`text-[12px] ${muted}`}>3 quizzes</p>
            <span className={`${inkBtn} !h-7 !px-2.5 !text-[11.5px]`}>
              <Plus className="h-3 w-3" /> Create quiz
            </span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {HOSTED.map((q) => (
              <li key={q.id}>
                <ListRow
                  id={q.id}
                  icon={Timer}
                  name={q.name}
                  meta={`${q.n} questions`}
                  badge={<span className={`${q.c} shrink-0`}>{q.state}</span>}
                  onOpen={() => enter(q.id)}
                />
              </li>
            ))}
          </ul>
        </motion.div>
      ) : (
        <motion.div key={`portal-${quiz.id}`} {...slide} className="flex h-full flex-col">
          <div className="flex items-center gap-2.5">
            <BackButton onClick={() => setOpen(null)} />
            <div className="min-w-0 flex-1">
              <p className={`truncate text-[14px] font-medium ${tx}`}>{quiz.name}</p>
              <p className={`text-[11px] ${faint}`}>{quiz.n} questions</p>
            </div>
            <button type="button" data-start onClick={() => setLive((v) => !v)} className={inkBtn}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={String(live)}
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -8, opacity: 0 }}
                  transition={{ duration: 0.2, ease }}
                >
                  {live ? "End quiz" : "Start quiz"}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>

          <div className={`${card} mt-3 flex items-center justify-between gap-3 px-3.5 py-2.5`}>
            <div>
              <p className={`text-[11px] ${faint}`}>Join code</p>
              <p className={`font-mono text-lg tracking-[0.28em] ${tx}`}>ABC123</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" data-copy onClick={copy} className={lineBtn}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={String(copied)}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 24 }}
                    className={`flex items-center gap-1.5 ${copied ? "text-emerald-500" : ""}`}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </motion.span>
                </AnimatePresence>
              </button>
              <span className={`${lineBtn} !px-2`} aria-hidden>
                <QrCode className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <span className={`transition-colors duration-300 ${live ? chip.green : chip.amber}`}>
              {live ? "Live" : "Waiting to start"}
            </span>
            <span className={`${chip.neutral} tabular-nums`}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={joined}
                  initial={{ y: 6, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -6, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="inline-block"
                >
                  {joined}
                </motion.span>
              </AnimatePresence>
              &nbsp;joined
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {!live ? (
              <motion.div
                key="lobby"
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-3 grid grid-cols-6 gap-2"
              >
                {PLAYERS.map((pl, i) => {
                  const inRoom = i < joined;
                  return (
                    <div key={pl.n} className="flex flex-col items-center gap-1">
                      <div className="relative h-11 w-11">
                        <span
                          className={`absolute inset-0 rounded-full border border-dashed border-[var(--pv-line)] transition-opacity duration-300 ${
                            inRoom ? "opacity-0" : "opacity-100"
                          }`}
                        />
                        {inRoom && (
                          <>
                            {/* A ring bursts out as they arrive */}
                            <motion.span
                              className="absolute inset-0 rounded-full border-2 border-emerald-400"
                              initial={{ scale: 0.8, opacity: 0.8 }}
                              animate={{ scale: 1.7, opacity: 0 }}
                              transition={{ duration: 0.7, ease }}
                            />
                            <motion.div
                              initial={{ scale: 0, y: 10, rotate: -12 }}
                              animate={{ scale: 1, y: 0, rotate: 0 }}
                              transition={{ type: "spring", stiffness: 520, damping: 15 }}
                              className="absolute inset-0 overflow-hidden rounded-full border-2 border-[var(--pv-line)]"
                            >
                              <NextImage
                                src={`/quiz/avatars/${pl.a}`}
                                alt=""
                                width={44}
                                height={44}
                                className="h-full w-full scale-110 object-cover"
                              />
                            </motion.div>
                          </>
                        )}
                      </div>
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={String(inRoom)}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.25, delay: inRoom ? 0.12 : 0 }}
                          className={`max-w-full truncate text-[10.5px] ${inRoom ? tx2 : faint}`}
                        >
                          {inRoom ? pl.n : "Waiting"}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  );
                })}
              </motion.div>
            ) : (
              <motion.ul
                key="board"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease }}
                className="mt-3 space-y-1.5"
              >
                {PLAYERS.slice(0, 3).map((pl, i) => (
                  <motion.li
                    key={pl.n}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: i * 0.06, ease }}
                    className={`${card} flex items-center gap-2.5 px-3 py-1.5 text-[12.5px]`}
                  >
                    <span className={`w-3 text-[11px] tabular-nums ${faint}`}>{i + 1}</span>
                    <NextImage
                      src={`/quiz/avatars/${pl.a}`}
                      alt=""
                      width={20}
                      height={20}
                      className="h-5 w-5 rounded-full"
                    />
                    <span className={`w-12 truncate ${tx}`}>{pl.n}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--pv-fill)]">
                      <motion.span
                        className="block h-full origin-left rounded-full bg-[var(--pv-text)]"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: pl.s / 10 }}
                        transition={{ duration: 0.7, delay: 0.15 + i * 0.07, ease }}
                      />
                    </span>
                    <span className={`w-6 text-right tabular-nums ${tx2}`}>{pl.s * 10}</span>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Dashboard: finish today, the streak catches fire and a badge lands ─────

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** The app's streak badges, in order, with the days each one takes (as in the backend) */
const STREAK_BADGES = [
  { id: "spark", name: "Spark", days: 3 },
  { id: "the-keeper", name: "The Keeper", days: 7 },
  { id: "the-perfectionist", name: "The Perfectionist", days: 30 },
  { id: "unbreakable", name: "Unbreakable", days: 90 },
  { id: "the-guardian", name: "The Guardian", days: 180 },
];
/** The one that finishing today earns */
const NEXT_BADGE = STREAK_BADGES[2];
/** Every streak badge there is, the two past the shelf's end included */
const STREAK_BADGE_TOTAL = 7;

const WEEKS = 14;
/** Activity on a day, 0 to 4. Agrees with the streak: every one of its days has some, the day before it has none */
const heat = (w: number, d: number) => {
  const ago = WEEKS * 7 - 1 - (w * 7 + d);
  if (ago === STREAK + 1) return 0;
  const v = (Math.sin(w * 12.9898 + d * 78.233) * 43758.5453) % 1;
  const x = Math.abs(v) * 0.6 + (w / WEEKS) * 0.45;
  const lvl = [0.3, 0.5, 0.7, 0.88].filter((min) => x >= min).length;
  return ago <= STREAK ? Math.max(1, lvl) : lvl;
};
const HEAT = ["bg-[var(--pv-fill)]", "bg-emerald-500/25", "bg-emerald-500/45", "bg-emerald-500/70", "bg-emerald-500"];

/** A badge on the shelf: earned in full colour, the next one muted, later ones still a mystery (as on the Badges page) */
function ShelfBadge({ badge, state }: { badge: (typeof STREAK_BADGES)[number]; state: "earned" | "next" | "hidden" }) {
  const reduce = useReducedMotion();
  const earned = state === "earned";
  const art = "block aspect-square h-auto w-full";
  return (
    <li className="flex min-w-0 flex-1 flex-col items-center text-center">
      <div className="relative w-full max-w-[62px]">
        <span
          className={`absolute -inset-2 rounded-full transition-opacity duration-500 ${earned ? "opacity-100" : "opacity-0"}`}
          style={{ background: `radial-gradient(circle, ${tierAccent(badge.id)}38 0%, transparent 68%)` }}
          aria-hidden
        />
        {state === "hidden" ? (
          <>
            <BadgeArt badgeId={badge.id} still className={`${art} [filter:brightness(0)_invert(var(--pv-mystery))]`} />
            <svg viewBox="0 0 96 96" className={`absolute inset-0 h-full w-full ${muted}`} aria-hidden>
              <text x="48" y={badgeCrestCy(badge.id) + 9} textAnchor="middle" fill="currentColor" fontSize="26" fontWeight="600">
                ?
              </text>
            </svg>
          </>
        ) : (
          <motion.div
            initial={false}
            animate={earned && badge === NEXT_BADGE && !reduce ? { scale: [1, 1.18, 1] } : { scale: 1 }}
            transition={{ duration: 0.5, ease }}
          >
            <BadgeArt
              badgeId={badge.id}
              still
              className={`relative ${art} transition-[filter,opacity] duration-500 ${
                earned ? "" : "opacity-70 [filter:saturate(0.35)_brightness(0.8)]"
              }`}
            />
          </motion.div>
        )}
      </div>
      <p className={`-mt-1 hidden whitespace-nowrap text-[11px] font-medium sm:block ${state === "hidden" ? faint : tx}`}>
        {state === "hidden" ? "Hidden" : badge.name}
      </p>
      <p className={`whitespace-nowrap text-[11px] tabular-nums sm:mt-0.5 ${state === "next" ? tx2 : faint}`}>
        {state === "next" ? `${STREAK} of ${badge.days}` : `${badge.days} days`}
      </p>
    </li>
  );
}

export function StreaksMock() {
  const reduce = useReducedMotion();
  const cursor = useDemoCursor();
  const setDayDone = useContext(StreakContext);
  const [today, setToday] = useState(false);
  const [unlock, setUnlock] = useState(false);
  const [owned, setOwned] = useState(false);
  const earned = useRef(false);
  // The top bar's streak moves together with the page's, and goes back when the page leaves
  useEffect(() => {
    setDayDone(today);
    return () => setDayDone(false);
  }, [today, setDayDone]);
  // Finishing today (the first time) earns a badge, shortly after the streak ticks over
  useEffect(() => {
    if (!today || earned.current) return;
    earned.current = true;
    const t = setTimeout(() => setUnlock(true), 1100);
    return () => clearTimeout(t);
  }, [today]);
  const unlockRef = useRef(unlock);
  unlockRef.current = unlock;
  // Closing the pop-up lights the badge up on the shelf
  const closeUnlock = () => {
    setUnlock(false);
    setOwned(true);
  };

  // The walkthrough: finish today, the badge pops, put it on the profile
  useEffect(() => {
    if (reduce || !cursor) return;
    let alive = true;
    const go = async () => alive && (await cursor.gate()) && alive;
    (async () => {
      await wait(700);
      if (!(await go())) return;
      await cursor.moveToSel("[data-today]", 0.8);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      setToday(true);
      while (alive && !unlockRef.current) await wait(80);
      await wait(1500);
      if (!(await go())) return;
      await cursor.moveToSel("[data-unlock-ok]", 0.7);
      if (!(await go())) return;
      await cursor.click();
      // The visitor may have clicked meanwhile: their click wins
      if (!alive || !cursor.ok()) return;
      closeUnlock();
      await wait(600);
      cursor.hide();
      cursor.finish();
    })();
    return () => {
      alive = false;
    };
  }, [cursor, reduce]);

  const count = today ? STREAK + 1 : STREAK;
  const accent = tierAccent(NEXT_BADGE.id);
  const badgeState = (days: number) => {
    if (days <= STREAK || (days === NEXT_BADGE.days && owned)) return "earned";
    return days === NEXT_BADGE.days ? "next" : "hidden";
  };

  return (
    <div className="relative flex h-full flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className={title}>Good evening, Asha</p>
        <p className={`relative flex items-center text-[13px] font-semibold tabular-nums ${tx}`}>
          {today ? "12,495" : "12,480"} <CurrencyIcon size={10} className="!ml-1.5" />
          <AnimatePresence>
            {today && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: [0, 1, 1, 0], y: -10 }}
                transition={{ duration: 1.4, ease }}
                className="absolute right-full top-0 mr-2 text-[11px] font-semibold text-emerald-500"
              >
                +15
              </motion.span>
            )}
          </AnimatePresence>
        </p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_min(41%,208px)]">
        <div className={`${card} p-3`}>
          <div className="flex items-center gap-3">
            <StreakMedal lit={today} className="h-[60px] w-[60px] shrink-0" />
            <div className="min-w-0">
              <p className={`flex items-baseline gap-1.5 ${tx}`}>
                <span className="relative inline-flex overflow-hidden text-[28px] font-semibold leading-none tracking-tight tabular-nums">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={count}
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -20, opacity: 0 }}
                      transition={{ duration: 0.35, ease }}
                    >
                      {count}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <span className={`text-[13px] ${tx2}`}>day streak</span>
              </p>
              <p className={`mt-1.5 truncate text-[11.5px] ${muted}`}>{today ? "Done for today" : "Finish today to reach 30"}</p>
            </div>
          </div>
          {/* The week as one chain: the link reaches today once today is done */}
          <div className="relative mt-3 flex justify-between">
            <span className="absolute inset-x-3.5 top-[11px] h-1.5 rounded-full bg-[var(--pv-fill)]" aria-hidden>
              <span
                className="block h-full w-full origin-left rounded-full bg-emerald-500/35 transition-transform duration-500"
                style={{ transform: `scaleX(${today ? 1 : 5 / 6})` }}
              />
            </span>
            {DAYS.map((d, i) => {
              const isToday = i === 6;
              const dot = "relative flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold";
              return (
                <div key={i} className="flex w-7 flex-col items-center gap-1">
                  {isToday ? (
                    <motion.button
                      type="button"
                      onClick={() => setToday((v) => !v)}
                      className={`press-none ${dot} transition-colors ${
                        today
                          ? "bg-emerald-500 text-white"
                          : `border border-dashed border-[var(--pv-faint)] bg-[var(--pv-card)] ${muted} hover:border-[var(--pv-text)] hover:text-[var(--pv-text)]`
                      }`}
                      aria-label="Finish today"
                      data-today
                      whileTap={{ scale: 0.88 }}
                      animate={today ? { scale: [1, 1.22, 1] } : { scale: 1 }}
                      transition={{ duration: 0.4, ease }}
                    >
                      {today ? <Check size={13} strokeWidth={3} /> : d}
                    </motion.button>
                  ) : (
                    <span className={`${dot} bg-emerald-500 text-white`}>
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                  <span className={`whitespace-nowrap text-[10px] ${isToday ? tx2 : faint}`}>{isToday ? "Today" : d}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Wide windows also have room for the activity map. Its width is capped: the squares set
            its height, and a taller map would push the badges out of the window */}
        <div className={`${card} hidden flex-col p-3 sm:flex`}>
          <div className="flex items-center justify-between text-[11px]">
            <span className={tx2}>Activity</span>
            <span className={faint}>{WEEKS} weeks</span>
          </div>
          <div className="mt-auto grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridAutoColumns: "minmax(0, 1fr)" }}>
            {Array.from({ length: WEEKS }, (_, w) =>
              Array.from({ length: 7 }, (_, d) => {
                const last = w === WEEKS - 1 && d === 6;
                const todayLvl = today ? 4 : 0;
                const lvl = last ? todayLvl : heat(w, d);
                return (
                  <span
                    key={`${w}-${d}`}
                    className={`aspect-square rounded-[2px] transition-colors duration-500 ${HEAT[lvl]} ${
                      last ? "ring-1 ring-[var(--pv-faint)]" : ""
                    }`}
                  />
                );
              }),
            )}
          </div>
        </div>
      </div>

      <div className={`${card} flex min-h-0 flex-1 flex-col px-3 pb-1.5 pt-3`}>
        <div className="flex items-center justify-between text-[11px]">
          <span className={tx2}>Streak badges</span>
          <span className={`tabular-nums ${faint}`}>
            {owned ? 3 : 2} of {STREAK_BADGE_TOTAL} earned
          </span>
        </div>
        <ul className="my-auto flex justify-between pt-1">
          {STREAK_BADGES.map((b) => (
            <ShelfBadge key={b.id} badge={b} state={badgeState(b.days)} />
          ))}
        </ul>
      </div>

      {/* Badge unlocked: the platform's moment, small */}
      <AnimatePresence>
        {unlock && (
          <motion.div
            key="unlock"
            className="absolute -inset-4 z-10 flex items-center justify-center rounded-b-xl bg-black/55 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className={`${card} relative w-full max-w-[300px] overflow-hidden px-5 pb-5 pt-6 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]`}
              initial={{ opacity: 0, y: 14, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 26 }}
            >
              {/* The badge's own light behind it, as in the app */}
              <span
                className="pointer-events-none absolute left-1/2 top-[76px] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ background: `radial-gradient(circle, ${accent}40 0%, transparent 66%)` }}
                aria-hidden
              />
              <div className="relative mx-auto h-[104px] w-[104px] [perspective:600px]">
                {/* One ring and a few sparks in the badge's gold, once */}
                <motion.span
                  className="absolute inset-2 rounded-full border"
                  style={{ borderColor: accent }}
                  initial={{ scale: 0.6, opacity: 0.6 }}
                  animate={{ scale: 1.7, opacity: 0 }}
                  transition={{ duration: 1, delay: 0.3, ease }}
                  aria-hidden
                />
                {Array.from({ length: 12 }, (_, n) => {
                  const a = (n / 12) * Math.PI * 2;
                  const far = 66 + (n % 3) * 12;
                  return (
                    <motion.span
                      key={n}
                      className="absolute left-1/2 top-1/2 h-1 w-1 rounded-full"
                      style={{ background: n % 3 ? accent : "#ffffff" }}
                      initial={{ x: 0, y: 0, opacity: 0, scale: 1 }}
                      animate={{ x: Math.cos(a) * far, y: Math.sin(a) * far, opacity: [0, 1, 0], scale: 0.4 }}
                      transition={{ duration: 0.9, delay: 0.3, ease }}
                      aria-hidden
                    />
                  );
                })}
                {/* The medal turns to face the visitor */}
                <motion.div
                  className="relative h-full w-full"
                  initial={{ rotateY: -110, scale: 0.7, opacity: 0 }}
                  animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 120, damping: 13, delay: 0.1 }}
                >
                  <BadgeArt badgeId={NEXT_BADGE.id} still className="h-full w-full" />
                </motion.div>
              </div>
              <motion.div
                className="relative"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, duration: 0.3 }}
              >
                <p className={`mt-3 text-[11.5px] ${muted}`}>Gold badge · Streak</p>
                <p className={`mt-1 text-[16px] font-semibold tracking-tight ${tx}`}>You earned {NEXT_BADGE.name}</p>
                <p className={`mt-1 text-[12px] ${muted}`}>Maintained a {NEXT_BADGE.days}-day streak</p>
              </motion.div>
              <motion.div
                className="relative mt-4 flex gap-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55 }}
              >
                <span className={`${lineBtn} flex-1`}>View badges</span>
                <button type="button" data-unlock-ok onClick={closeUnlock} className={`${inkBtn} flex-1`}>
                  Show on profile
                </button>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
