"use client";

import { useEffect } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { Check } from "lucide-react";
import { HeatmapPreview } from "@/components/space/SpaceScene";
import StreakFlame from "@/components/StreakFlame";

// Illustrative content for the landing-page mock; not real user data
export const INITIAL_TASKS = [
  { title: "Revise linear algebra notes", done: true },
  { title: "30 min DSA practice", done: true },
  { title: "Take the weekly physics quiz", done: true },
  { title: "Plan tomorrow's study blocks", done: false },
];
export type MockTask = (typeof INITIAL_TASKS)[number];

const BASE_STREAK = 42; // days before today
const BASE_POINTS = 12450;

/** Counts smoothly to `value` whenever it changes. */
function AnimatedNumber({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString("en-US"));
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.6, ease: "easeOut" });
    return controls.stop;
  }, [mv, value]);
  return <motion.span>{text}</motion.span>;
}

/**
 * The dashboard shown inside the landing-page window. Ticking tasks updates it the way the
 * real app does: 10 points a task, a 15 point bonus and +1 streak day once all are done.
 */
export default function DashboardMock({ tasks, onToggle }: { tasks: MockTask[]; onToggle: (index: number) => void }) {
  const done = tasks.filter((t) => t.done).length;
  const allDone = done === tasks.length;
  const points = BASE_POINTS + done * 10 + (allDone ? 15 : 0);
  const streak = BASE_STREAK + (allDone ? 1 : 0);

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-lg border border-[#1e2128] bg-[#111318] p-3 sm:p-4">
          <p className="text-[11px] text-white/50 sm:text-xs">Current streak</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium sm:text-xl">
            <AnimatedNumber value={streak} /> days
            <StreakFlame state={allDone ? "active" : done > 0 ? "partial" : "inactive"} className="h-4 w-4 sm:h-5 sm:w-5" />
          </p>
          <AnimatePresence>
            {allDone && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-1 hidden text-xs text-orange-300/90 sm:block"
              >
                Streak extended
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="rounded-lg border border-[#1e2128] bg-[#111318] p-3 sm:p-4">
          <p className="text-[11px] text-white/50 sm:text-xs">Points</p>
          <p className="mt-1 text-sm font-medium tabular-nums sm:text-xl">
            <AnimatedNumber value={points} />
          </p>
        </div>

        <div className="rounded-lg border border-[#1e2128] bg-[#111318] p-3 sm:p-4">
          <p className="text-[11px] text-white/50 sm:text-xs">Today</p>
          <p className="mt-1 text-sm font-medium sm:text-xl">
            {done} of {tasks.length} tasks
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#24272e]">
            <motion.div
              className="h-full rounded-full bg-emerald-400"
              initial={false}
              animate={{ width: `${(done / tasks.length) * 100}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1.5fr]">
        {/* Today's tasks: click to tick */}
        <div className="rounded-lg border border-[#1e2128] bg-[#111318] p-4">
          <p className="mb-2 text-sm font-medium">Today&apos;s tasks</p>
          <ul className="-mx-2 space-y-0.5">
            {tasks.map((t, i) => (
              <li key={t.title}>
                <button
                  type="button"
                  onClick={() => onToggle(i)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-[#191c22]"
                >
                  <motion.span
                    key={String(t.done)}
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      t.done ? "border-emerald-500 bg-emerald-500 text-[#0c0e13]" : "border-[#4a4d55]"
                    }`}
                  >
                    {t.done && <Check size={11} strokeWidth={3} />}
                  </motion.span>
                  <span className={`transition-colors ${t.done ? "text-white/45 line-through" : "text-white/85"}`}>
                    {t.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Activity map: today's cell lights up as tasks get done */}
        <div className="hidden rounded-lg border border-[#1e2128] bg-[#111318] p-4 md:block">
          <p className="mb-3 text-sm font-medium">Activity</p>
          <HeatmapPreview weeks={32} todayLevel={allDone ? 4 : done >= 2 ? 2 : done > 0 ? 1 : 0} />
          <p className="mt-3 text-xs text-white/45">Every finished day shows up here.</p>
        </div>
      </div>
    </div>
  );
}
