"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, type TargetAndTransition } from "framer-motion";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import DashboardMock, { INITIAL_TASKS } from "./ProductPreview";

/**
 * waiting:    space reserved at the bottom of the hero, window invisible until it pops up
 * open:       window shown over the bottom of the hero
 * minimized / closed: tucked away; the hero shows a "See how it works" button instead
 * fullscreen: window fills the screen
 */
export type WindowMode = "waiting" | "open" | "minimized" | "closed" | "fullscreen";

const WINDOW_ID = "zg-app-window";

/** macOS-style traffic lights; the glyphs appear when hovering the group, like on a Mac. */
function TrafficLights({
  fullscreen,
  onClose,
  onMinimize,
  onToggleFullscreen,
}: {
  fullscreen: boolean;
  onClose: () => void;
  onMinimize: () => void;
  onToggleFullscreen: () => void;
}) {
  const light =
    "flex h-3 w-3 items-center justify-center rounded-full text-black/60 transition-transform active:scale-90";
  const glyph = "opacity-0 transition-opacity group-hover/lights:opacity-100";
  return (
    <div className="group/lights flex items-center gap-2">
      <button type="button" onClick={onClose} aria-label="Close window" className={`${light} bg-[#ff5f57]`}>
        <X size={8} strokeWidth={3} className={glyph} />
      </button>
      <button
        type="button"
        onClick={onMinimize}
        disabled={fullscreen}
        aria-label="Minimise window"
        className={`${light} bg-[#febc2e] disabled:bg-[#3a3d45]`}
      >
        <Minus size={8} strokeWidth={3} className={glyph} />
      </button>
      <button
        type="button"
        onClick={onToggleFullscreen}
        aria-label={fullscreen ? "Exit full screen" : "Enter full screen"}
        className={`${light} bg-[#28c840]`}
      >
        {fullscreen ? (
          <Minimize2 size={7} strokeWidth={3} className={glyph} />
        ) : (
          <Maximize2 size={7} strokeWidth={3} className={glyph} />
        )}
      </button>
    </div>
  );
}

/**
 * The dashboard window that rises over the bottom of the hero. Its mode is owned by the hero
 * (so the hero's button can open it). Task state survives every mode change.
 */
export default function AppWindow({ mode, onModeChange }: { mode: WindowMode; onModeChange: (m: WindowMode) => void }) {
  const reduceMotion = useReducedMotion();
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [mounted, setMounted] = useState(false);
  const [height, setHeight] = useState<number>();
  // Tucked away and finished animating out: drop the reserved space so the page closes the gap
  const [collapsed, setCollapsed] = useState(false);
  const windowRef = useRef<HTMLDivElement>(null);
  // Coming back from full screen, the shared layout animation brings the window home; don't replay the pop-up
  const prevModeRef = useRef(mode);
  const returningFromFullscreen = prevModeRef.current === "fullscreen";
  useEffect(() => {
    prevModeRef.current = mode;
  }, [mode]);

  useEffect(() => setMounted(true), []);

  const inline = mode === "waiting" || mode === "open";
  useEffect(() => {
    if (inline || mode === "fullscreen") setCollapsed(false);
  }, [inline, mode]);

  // Remember the window's height so full screen doesn't leave a hole in the page
  useEffect(() => {
    const el = windowRef.current;
    if (!el || !inline) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [inline]);

  // Full screen: lock page scroll and let Esc exit
  useEffect(() => {
    if (mode !== "fullscreen") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onModeChange("open");
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mode, onModeChange]);

  const toggleTask = useCallback(
    (i: number) => setTasks((prev) => prev.map((t, j) => (j === i ? { ...t, done: !t.done } : t))),
    [],
  );

  const chrome = (fullscreen: boolean) => (
    <>
      <div className="flex h-10 shrink-0 items-center border-b border-[#1e2128] bg-[#0e1015] px-4">
        <TrafficLights
          fullscreen={fullscreen}
          onClose={() => onModeChange("closed")}
          onMinimize={() => onModeChange("minimized")}
          onToggleFullscreen={() => onModeChange(fullscreen ? "open" : "fullscreen")}
        />
        <span className="mx-auto pr-12 text-xs text-white/40">zerogravity.aman-raj.me/dashboard</span>
      </div>
      <div className={fullscreen ? "min-h-0 flex-1 overflow-y-auto" : ""}>
        <DashboardMock tasks={tasks} onToggle={toggleTask} />
      </div>
    </>
  );

  // Near-black, with a crisp edge and a deep shadow so it separates from the sky behind it
  const windowClass =
    "overflow-hidden border border-[#2a2d35] bg-[#0c0e13] text-white " +
    "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(0,0,0,0.8),0_50px_100px_-20px_rgba(0,0,0,0.9)]";

  const hidden = { opacity: 0, scale: 0.88, y: 70 };
  const shown = { opacity: 1, scale: 1, y: 0 };

  // How the inline window leaves, depending on what replaced it
  const exitFor = (next: WindowMode): TargetAndTransition =>
    reduceMotion
      ? { opacity: 0, transition: { duration: 0.15 } }
      : next === "minimized"
        ? // shrink up into the "See how it works" button at the bottom of the hero
          { opacity: 0, scale: 0.15, y: -30, transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] as const } }
        : next === "closed"
          ? { opacity: 0, scale: 0.94, transition: { duration: 0.2 } }
          : { opacity: 0, transition: { duration: 0 } }; // full screen: the shared layout animation takes over

  return (
    <>
      <div
        className={
          collapsed
            ? "hidden"
            : // pointer-events-none: the wrapper overlaps the hero's bottom (and its button); only the window takes clicks
              "pointer-events-none relative z-10 mx-auto -mt-[150px] max-w-5xl px-4 sm:-mt-[190px] sm:px-10"
        }
        style={{ minHeight: mode === "fullscreen" ? height : undefined }}
      >
        <AnimatePresence custom={mode} initial={false} onExitComplete={() => !inline && mode !== "fullscreen" && setCollapsed(true)}>
          {inline && (
            <motion.div
              key="window"
              ref={windowRef}
              layoutId={reduceMotion ? undefined : WINDOW_ID}
              custom={mode}
              variants={{ exit: (next: WindowMode) => exitFor(next) }}
              initial={reduceMotion ? { opacity: 0 } : returningFromFullscreen ? shown : hidden}
              animate={mode === "open" ? shown : reduceMotion ? { opacity: 0 } : hidden}
              exit="exit"
              transition={{ type: "spring", stiffness: 220, damping: 26 }}
              style={{ borderRadius: 12, transformOrigin: "50% 0%" }}
              aria-hidden={mode === "waiting"}
              className={`relative z-10 ${windowClass} ${mode === "open" ? "pointer-events-auto" : ""}`}
            >
              {chrome(false)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Full screen lives in a portal so it covers the whole viewport */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {mode === "fullscreen" && (
              <>
                <motion.div
                  key="backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => onModeChange("open")}
                  className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
                />
                <motion.div
                  key="fullscreen-window"
                  layoutId={reduceMotion ? undefined : WINDOW_ID}
                  initial={reduceMotion ? { opacity: 0 } : undefined}
                  animate={reduceMotion ? { opacity: 1 } : undefined}
                  exit={reduceMotion ? { opacity: 0 } : undefined}
                  transition={{ type: "spring", stiffness: 260, damping: 30 }}
                  style={{ borderRadius: 12 }}
                  role="dialog"
                  aria-modal="true"
                  aria-label="ZeroGravity dashboard preview"
                  className={`fixed inset-3 z-[101] flex flex-col sm:inset-8 ${windowClass}`}
                >
                  {chrome(true)}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
