"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrainCircuit, Flame, ListChecks } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCredits } from "@/hooks/useCredits";
import { useSetPreference } from "@/lib/preferences";
import { useOverlayTurn } from "@/lib/overlayLock";
import { useNavigateTo } from "@/lib/useNavigateTo";
import { btnPrimary, btnSecondary } from "@/lib/ui";
import Spotlight, { findTarget, keepTabInside } from "./Spotlight";
import { afterTour, clearTourRequest, dashboardStops, tourById, type Stop } from "./tours";

/*
 * A new member's first minute, on the dashboard: a welcome, then a tour that lights up the real
 * things on the page one at a time. It opens by itself once per account (the server marks new
 * accounts, see `preferences.intro`), and again from Help & support. It ends by offering the next
 * section's tour (SectionTour), so a new member can carry on through the whole app or stop here.
 */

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
// The tour points at the streak and the AI credits, which load after the page: how long it waits
const LOOK_MS = 100;
const GIVE_UP_MS = 4000;

export default function WelcomeTour() {
  const { user, isLoggedIn } = useAuth();
  const { data: credits, isLoading: creditsLoading } = useCredits();
  const setPreference = useSetPreference();
  const { navigate } = useNavigateTo();
  // "starting": waiting for what the tour points at. "leaving": the tour ended by opening another page. Still holds the pop-up lock, or the login bonus
  // would open for a moment on the page being left and count as seen
  const [phase, setPhase] = useState<"idle" | "welcome" | "starting" | "tour" | "leaving">("idle");
  const [replay, setReplay] = useState(false);
  const [over, setOver] = useState(false);
  const [stops, setStops] = useState<Stop[]>([]);

  const userId = user?.userId ?? "";
  const pending = isLoggedIn && user?.preferences?.intro === "pending";
  const due = (pending && !over && !!userId && !seenHere(userId)) || replay;
  // Asked for from the moment it's due, so the login bonus and badge pop-ups wait for it to finish
  const turn = useOverlayTurn("intro", phase !== "idle" || due);

  // "Take the tour": started by the address, which goes back to normal so a refresh doesn't restart it
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tour") !== "1") return;
    clearTourRequest();
    setReplay(true);
  }, []);

  const startTour = useCallback(() => {
    // Only what's on screen: the credits may be turned off in Settings
    setStops(dashboardStops(credits?.daily.allowance ?? 30).filter((stop) => findTarget(stop)));
    setPhase("tour");
  }, [credits]);

  useEffect(() => {
    if (!due || !turn || phase !== "idle") return;
    const timer = setTimeout(() => setPhase(replay ? "starting" : "welcome"), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [due, turn, phase, replay]);

  const tour = useRef({ start: startTour, creditsLoading });
  tour.current = { start: startTour, creditsLoading };
  useEffect(() => {
    if (phase !== "starting") return;
    const since = Date.now();
    const ready = () => !tour.current.creditsLoading && !!document.querySelector(tourById("dashboard")!.ready);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      if (ready() || Date.now() - since > GIVE_UP_MS) tour.current.start();
      else timer = setTimeout(look, LOOK_MS);
    };
    look();
    return () => clearTimeout(timer);
  }, [phase]);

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

  if (phase === "welcome") return <Welcome name={user?.firstName || ""} onStart={() => setPhase("starting")} onSkip={() => finish()} />;
  if (phase === "tour" && stops.length > 0) return <Spotlight stops={stops} onward={afterTour("dashboard")} onEnd={finish} />;
  return null;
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
      className="zg-dialog-backdrop fixed bottom-0 left-[var(--shell-left)] right-0 top-14 z-50 flex items-center justify-center bg-scrim px-[10vw] py-4 backdrop-blur-sm sm:top-[64px] sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        aria-describedby="welcome-text"
        className="zg-dialog flex outline-none max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-surface"
      >
        <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
          <h2 id="welcome-title" className="text-xl font-light text-gray-900 dark:text-white sm:text-2xl">
            Welcome{name ? `, ${name}` : ""}
          </h2>
          <p id="welcome-text" className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            Here is what ZeroGravity helps you with. Want a quick look around first?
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
