"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  Award,
  BrainCircuit,
  CalendarDays,
  Coins,
  Flame,
  Layers,
  ListChecks,
  QrCode,
  RotateCcw,
  Sparkles,
  Timer,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { AnimatedSection } from "@/components/AnimatedSection";
import {
  type CursorApi,
  QuizzesFrame,
  LiveMock,
  MockWindow,
  PlannerMock,
  QuizMock,
  StreaksMock,
  type PreviewTheme,
} from "./FeatureMocks";
import { landingContainer, sectionHeading, sectionLead } from "./styles";

/**
 * The product, one part at a time: a pitch, three small details and a working copy of the app
 * (FeatureMocks) for each of four features.
 *
 * Wide, tall screens with a mouse or trackpad: the section pins and each scroll gesture moves
 * exactly one feature (momentum never carries past it); a fresh gesture on the first or last
 * feature leaves the section. Left alone, it moves on by itself (a thin line under the tab counts
 * down). One preview window stays on screen throughout: a demo cursor clicks the sidebar (or the
 * Quizzes tabs) to change page, and the tab highlight leans a little towards the next tab as the
 * visitor scrolls. Touch screens, phones and short screens: the four simply stack.
 */

type Detail = { icon: LucideIcon; title: string; text: string };
type Feature = {
  id: string;
  tab: string;
  icon: LucideIcon;
  title: string;
  body: string;
  details: Detail[];
  href: string;
  cta: string;
  page: string;
  nav: string;
  /** Pages that are tabs of one app page (practice and live are both Quizzes) */
  frame?: "quizzes";
  Mock: ComponentType;
};

const FEATURES: Feature[] = [
  {
    id: "planner",
    tab: "AI planner",
    icon: ListChecks,
    title: "Say the goal. Get the plan.",
    body: "Describe what you want to get done, in your own words. The planner breaks it into tasks and longer goals.",
    details: [
      { icon: Sparkles, title: "Plans from one sentence", text: "Type the goal and get dated tasks back." },
      { icon: CalendarDays, title: "Fits your week", text: "Spread over the days, at a pace you can keep." },
      { icon: Flame, title: "Feeds your streak", text: "Finish the day's tasks to keep it going." },
    ],
    href: "/dashboard/goals?tab=daily",
    cta: "Open the planner",
    page: "Tasks & goals",
    nav: "goals",
    Mock: PlannerMock,
  },
  {
    id: "quizzes",
    tab: "Practice quizzes",
    icon: BrainCircuit,
    title: "Find the gaps before the interview does.",
    body: "Generate a quiz on any topic and see exactly which answers you missed, and why.",
    details: [
      { icon: Layers, title: "Four difficulties", text: "Easy to GOD mode, with multi-answer questions." },
      { icon: RotateCcw, title: "Three trials", text: "Retake it; the answers open when you're done." },
      { icon: TrendingUp, title: "Progress by category", text: "See which topics are getting better." },
    ],
    href: "/dashboard/quizzes",
    cta: "Try a practice quiz",
    page: "Quizzes",
    nav: "quizzes",
    frame: "quizzes",
    Mock: QuizMock,
  },
  {
    id: "live",
    tab: "Live quizzes",
    icon: Timer,
    title: "Run a quiz for the whole room.",
    body: "Host a timed quiz for your team or class. Everyone plays from their own device.",
    details: [
      { icon: QrCode, title: "Join with a code", text: "Six letters, or a QR code on the big screen." },
      { icon: Timer, title: "Timed questions", text: "Every question runs on its own clock." },
      { icon: Trophy, title: "A leaderboard", text: "Scores move as the answers come in." },
    ],
    href: "/dashboard/quizzes",
    cta: "Host a quiz",
    page: "Quizzes",
    nav: "quizzes",
    frame: "quizzes",
    Mock: LiveMock,
  },
  {
    id: "streaks",
    tab: "Streaks and badges",
    icon: Flame,
    title: "Small days add up.",
    body: "Every finished day grows your streak. Points and badges mark the way.",
    details: [
      { icon: Flame, title: "A daily streak", text: "Finish the day's tasks to grow it." },
      { icon: Coins, title: "Points", text: "10 for each task, 15 more for a full day." },
      { icon: Award, title: "Badges", text: "From bronze to cosmic, for the milestones." },
    ],
    href: "/badges",
    cta: "See the badges",
    page: "Dashboard",
    nav: "dashboard",
    Mock: StreaksMock,
  },
];

const N = FEATURES.length;
const STEP_VH = 70;
const IDLE_SECONDS = 10;
const ease = [0.22, 1, 0.36, 1] as const;

function Header() {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className={`${sectionHeading} text-balance`}>Everything a focused day needs</h2>
      <p className={`${sectionLead} mx-auto text-balance`}>Planning, practice and progress, in one place.</p>
    </div>
  );
}

function Copy({ f }: { f: Feature }) {
  return (
    <div>
      <h3 className="text-balance text-2xl font-light tracking-tight text-gray-900 dark:text-white sm:text-[1.75rem] sm:leading-tight">
        {f.title}
      </h3>
      <p className="mt-3 text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">{f.body}</p>
      <ul className="mt-6 space-y-4">
        {f.details.map((d, i) => (
          <motion.li
            key={d.title}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.08 + i * 0.06, ease }}
            className="flex gap-3"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-900 dark:border-white/10 dark:bg-white/[0.03] dark:text-white">
              <d.icon className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white">{d.title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">{d.text}</p>
            </div>
          </motion.li>
        ))}
      </ul>
      <Link
        href={f.href}
        className="group mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-white"
      >
        {f.cta}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

const subTab = (f: Feature) => (f.id === "live" ? "live" : "practice");

function Preview({ f, theme, onToggleTheme }: { f: Feature; theme: PreviewTheme; onToggleTheme: () => void }) {
  return (
    <MockWindow page={f.page} nav={f.nav} theme={theme} onToggleTheme={onToggleTheme}>
      {f.frame ? (
        <QuizzesFrame tab={subTab(f)}>
          <f.Mock />
        </QuizzesFrame>
      ) : (
        <f.Mock />
      )}
    </MockWindow>
  );
}

/** Pinned: scroll walks the steps; idle moves on; the tabs jump */
function Pinned({ theme, onToggleTheme }: { theme: PreviewTheme; onToggleTheme: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const [restart, setRestart] = useState(0);
  const [hovering, setHovering] = useState(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The tab highlight follows the scroll a little: still for the first part of a step, then it
  // leans slightly towards the next tab, and when the step changes it glides across.
  const listRef = useRef<HTMLDivElement>(null);
  const tabs = useRef<{ l: number; r: number }[]>([]);
  const placed = useRef(false);
  const pillX = useSpring(0, { stiffness: 420, damping: 36, mass: 0.6 });
  const pillW = useSpring(0, { stiffness: 420, damping: 36, mass: 0.6 });
  const place = useCallback(
    (p: number) => {
      const R = tabs.current;
      if (!R.length) return;
      const pos = Math.min(N - 1, Math.max(0, p * (N - 1)));
      const a = Math.round(pos);
      const d = pos - a; // -0.5 .. 0.5 from the nearest step
      const cur = R[a];
      const toward = d > 0 ? R[a + 1] : d < 0 ? R[a - 1] : undefined;
      let l = cur.l;
      let r = cur.r;
      if (toward && !reduce) {
        // A slight lean towards the neighbour the scroll is heading for
        const k = Math.pow(Math.abs(d) / 0.5, 2) * 0.14;
        if (d > 0) {
          l += (toward.l - cur.l) * k * 0.1;
          r += (toward.r - cur.r) * k;
        } else {
          l += (toward.l - cur.l) * k;
          r += (toward.r - cur.r) * k * 0.1;
        }
      }
      if (!placed.current) {
        pillX.jump(l);
        pillW.jump(r - l);
        placed.current = true;
      } else {
        pillX.set(l);
        pillW.set(r - l);
      }
    },
    [pillX, pillW, reduce],
  );
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      tabs.current = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]')).map((el) => ({
        l: el.offsetLeft,
        r: el.offsetLeft + el.offsetWidth,
      }));
      place(scrollYProgress.get());
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [place, scrollYProgress]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    place(p);
    const i = Math.min(N - 1, Math.max(0, Math.round(p * (N - 1))));
    setActive((a) => (a === i ? a : i));
    const on = p > 0 && p < 1;
    setEngaged((e) => (e === on ? e : on));
    // The countdown starts over once scrolling stops
    clearTimeout(settle.current);
    settle.current = setTimeout(() => setRestart((r) => r + 1), 140);
  });
  useEffect(() => () => clearTimeout(settle.current), []);

  // Hover pauses the countdown. Native pointer events, not React's mouse enter and leave: when
  // a page swaps under a still pointer React can report a leave that never happened, which let
  // the countdown run (and the section move on) while the visitor was clicking around in it.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const enter = (e: PointerEvent) => e.pointerType === "mouse" && setHovering(true);
    const leave = (e: PointerEvent) => e.pointerType === "mouse" && setHovering(false);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  // Glide to the centre of a step. Input is held for a moment so the glide can finish.
  const lockUntil = useRef(0);
  const goTo = useCallback(
    (k: number) => {
      const el = track.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const range = el.offsetHeight - window.innerHeight;
      lockUntil.current = performance.now() + 480;
      window.scrollTo({ top: top + range * (k / (N - 1)), behavior: reduce ? "auto" : "smooth" });
    },
    [reduce],
  );

  // One gesture, one feature. While the section is pinned, a wheel or trackpad gesture (a burst
  // of wheel events with no gap over 180ms) moves exactly one step and the rest of it, momentum
  // included, is swallowed. From the first step up, or the last step down, a fresh gesture lets
  // the page carry on. Arriving from above or below catches the visitor on the first or last
  // step, so momentum can never carry the page through the section and back.
  useEffect(() => {
    const gesture = { last: 0, releasing: false, handled: false, dir: 0, start: 0, peak: 0 };
    const stepFrom = (dir: 1 | -1) => {
      const el = track.current;
      if (!el) return "none" as const;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const range = el.offsetHeight - vh;
      if (r.top <= 1 && r.bottom >= vh - 1) {
        const p = Math.min(0.999999, Math.max(0, -r.top / range));
        const next = Math.min(N - 1, Math.round(p * (N - 1))) + dir;
        if (next < 0 || next > N - 1) return "release" as const;
        goTo(next);
        return "step" as const;
      }
      return { r, vh };
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 1) return; // pinch zoom, sideways scroll
      const now = performance.now();
      const dir = e.deltaY > 0 ? 1 : -1;
      const size = Math.abs(e.deltaY);
      // A new gesture: a pause, a change of direction (scrolling back up during a downward
      // flick's momentum must never be swallowed), a fresh push in the middle of momentum (much
      // stronger than what was fading out), or a stream that has run on for over a second
      const fresh =
        now - gesture.last > 140 ||
        dir !== gesture.dir ||
        (now > lockUntil.current && size > gesture.peak * 1.6 && size > 12) ||
        (now > lockUntil.current && now - gesture.start > 1100);
      if (fresh) {
        gesture.releasing = false;
        gesture.handled = false;
        gesture.dir = dir;
        gesture.start = now;
        gesture.peak = size;
      } else {
        // Follow the momentum as it fades, so a later push stands out against it
        gesture.peak = Math.max(size, gesture.peak * 0.85);
      }
      gesture.last = now;
      if (gesture.releasing) return;
      // The gesture that made the last step is spent; a new one waits out the glide, then steps
      if (gesture.handled || now < lockUntil.current) {
        e.preventDefault();
        return;
      }
      const res = stepFrom(dir);
      if (res === "step") {
        gesture.handled = true;
        e.preventDefault();
      } else if (res === "release") {
        gesture.releasing = true;
      } else if (res !== "none") {
        // Not pinned: catch the visitor as the section arrives
        const { r, vh } = res;
        if (dir > 0 && r.top > 1 && r.top - e.deltaY <= 1) {
          e.preventDefault();
          gesture.handled = true;
          goTo(0);
        } else if (dir < 0 && r.bottom < vh - 1 && r.bottom - e.deltaY >= vh - 1) {
          e.preventDefault();
          gesture.handled = true;
          goTo(N - 1);
        }
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const down = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey);
      const up = e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey);
      if (!down && !up) return;
      if (performance.now() < lockUntil.current) {
        const el = track.current?.getBoundingClientRect();
        if (el && el.top <= 1 && el.bottom >= window.innerHeight - 1) e.preventDefault();
        return;
      }
      if (stepFrom(down ? 1 : -1) === "step") e.preventDefault();
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [goTo]);

  // What the window shows trails the active step: the cursor first walks to that page's icon in
  // the sidebar and clicks it, then the page swaps. The window itself never leaves.
  const [shown, setShown] = useState(0);
  // The countdown waits until the page's own walkthrough has played out
  const [demoDone, setDemoDone] = useState(false);
  useEffect(() => setDemoDone(false), [shown]);
  const cursor = useRef<CursorApi | null>(null);
  useEffect(() => {
    if (active === shown) return;
    const api = cursor.current;
    if (!api || !api.free()) {
      setShown(active);
      return;
    }
    // A page change cuts whatever the old page was showing short: its walkthrough stops, the
    // cursor goes straight to the new page's tab or sidebar icon, clicks, and the page swaps
    let alive = true;
    const from = FEATURES[shown];
    const to = FEATURES[active];
    const target = from.frame && from.frame === to.frame ? `[data-sub="${subTab(to)}"]` : `[data-nav="${to.nav}"]`;
    (async () => {
      await api.navTo(target);
      if (alive) setShown(active);
    })();
    return () => {
      alive = false;
    };
  }, [active, shown]);

  const f = FEATURES[shown];
  const counting = engaged && !reduce && active < N - 1 && demoDone && shown === active;

  return (
    <div ref={track} className="relative" style={{ height: `calc(100vh + ${(N - 1) * STEP_VH}vh)` }}>
      <div className="sticky top-0 flex h-screen flex-col justify-center pt-16">
        <div className={landingContainer}>
          <Header />
          <div className="mt-8 flex justify-center">
            <div
              ref={listRef}
              role="tablist"
              aria-label="Features"
              className="relative flex gap-1 rounded-xl border border-gray-200 bg-white p-1 dark:border-white/10 dark:bg-[#131313]"
            >
              <motion.span
                className="absolute bottom-1 left-0 top-1 rounded-lg bg-gray-100 dark:bg-white/[0.07]"
                style={{ x: pillX, width: pillW }}
                aria-hidden
              />
              {FEATURES.map((ft, i) => {
                const on = i === active;
                return (
                  <button
                    key={ft.id}
                    type="button"
                    role="tab"
                    id={`feature-tab-${ft.id}`}
                    aria-selected={on}
                    aria-controls="feature-panel"
                    onClick={() => goTo(i)}
                    className={`press-none relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      on
                        ? "text-gray-900 dark:text-white"
                        : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    }`}
                  >
                    <ft.icon className="relative h-4 w-4" strokeWidth={1.75} />
                    <span className="relative whitespace-nowrap">{ft.tab}</span>
                    {on && counting && (
                      <span className="absolute inset-x-3 bottom-0.5 h-[2px] overflow-hidden rounded-full" aria-hidden>
                        <span
                          key={`${active}-${restart}`}
                          className="zg-tab-progress block h-full origin-left rounded-full bg-gray-900/60 dark:bg-white/60"
                          style={{
                            animationDuration: `${IDLE_SECONDS}s`,
                            animationPlayState: hovering ? "paused" : "running",
                          }}
                          onAnimationEnd={() => goTo(active + 1)}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            id="feature-panel"
            role="tabpanel"
            aria-labelledby={`feature-tab-${f.id}`}
            className="mt-10"
            ref={panelRef}
            onPointerDown={() => setRestart((r) => r + 1)}
          >
            <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-14">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={f.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease }}
                >
                  <Copy f={f} />
                </motion.div>
              </AnimatePresence>
              <MockWindow
                page={f.page}
                nav={f.nav}
                theme={theme}
                onToggleTheme={onToggleTheme}
                cursorRef={cursor}
                onDemoDone={() => setDemoDone(true)}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={f.frame ?? f.id}
                    className="h-full"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease }}
                  >
                    {f.frame ? (
                      <QuizzesFrame tab={subTab(f)}>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.div
                            key={f.id}
                            className="h-full"
                            initial={{ opacity: 0, x: 14 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -14 }}
                            transition={{ duration: 0.22, ease }}
                          >
                            <f.Mock />
                          </motion.div>
                        </AnimatePresence>
                      </QuizzesFrame>
                    ) : (
                      <f.Mock />
                    )}
                  </motion.div>
                </AnimatePresence>
              </MockWindow>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A mock that waits until it is on screen, so its little show plays when someone can see it */
function LazyMock({ f, theme, onToggleTheme }: { f: Feature; theme: PreviewTheme; onToggleTheme: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-20% 0px" });
  return (
    <div ref={ref}>
      {seen ? (
        <Preview f={f} theme={theme} onToggleTheme={onToggleTheme} />
      ) : (
        <div className="h-[422px] rounded-2xl border border-white/10 bg-[#070707]" />
      )}
    </div>
  );
}

/** Stacked: phones and short screens */
function Stacked({ theme, onToggleTheme }: { theme: PreviewTheme; onToggleTheme: () => void }) {
  return (
    <div className={`${landingContainer} pb-20 pt-20 sm:pb-28 sm:pt-28`}>
      <AnimatedSection>
        <Header />
      </AnimatedSection>
      <div className="mt-14 space-y-20 sm:space-y-24">
        {FEATURES.map((f) => (
          <AnimatedSection
            key={f.id}
            className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14"
          >
            <div>
              <p className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white">
                <f.icon className="h-4 w-4" strokeWidth={1.75} />
                {f.tab}
              </p>
              <Copy f={f} />
            </div>
            <LazyMock f={f} theme={theme} onToggleTheme={onToggleTheme} />
          </AnimatedSection>
        ))}
      </div>
    </div>
  );
}

export default function FeaturesSection() {
  // Server and first paint use the stacked layout; wide, tall screens with a mouse or trackpad
  // switch to pinned (the section is well below the fold, so the switch is never seen)
  const [pinned, setPinned] = useState(false);
  // The previews' own theme, shared by all five; dark until someone switches it
  const [theme, setTheme] = useState<PreviewTheme>("dark");
  const onToggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 720px) and (hover: hover) and (pointer: fine)");
    const update = () => setPinned(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <section id="features" className={pinned ? "pb-16" : undefined}>
      {pinned ? (
        <Pinned theme={theme} onToggleTheme={onToggleTheme} />
      ) : (
        <Stacked theme={theme} onToggleTheme={onToggleTheme} />
      )}
    </section>
  );
}
