"use client";

import { CreditIcon } from "@/components/credits/CreditIcon";
import { useCredits, useRefreshCredits } from "@/hooks/useCredits";
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Check,
  Minus,
  AlertCircle,
  Info,
  Sparkles,
  RefreshCw,
  Pencil,
  Clock,
  BookOpen,
  Zap,
  FlaskConical,
  Wrench,
} from "lucide-react";
import { modalButtonPrimary, modalButtonSecondary, modalField, modalLabel } from "@/components/ui/Modal";
import {
  CoveredDay,
  CoveredDaysChoice as CoveredDaysChoiceValue,
  dailyTasksService,
  StudyPlanTask,
  StudyPlanTaskInput,
} from "@/services/dailyTasksService";
import SlidingTabs from "@/components/ui/SlidingTabs";
import CoveredDaysChoice from "./CoveredDaysChoice";
import { useAuth } from "@/contexts/AuthContext";

interface StudyPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Saves the picked tasks. Must reject when the save fails: the plan is only
  // cleared once this resolves.
  onAddSelectedTasks: (
    tasks: StudyPlanTaskInput[],
    planId?: string,
    onCovered?: CoveredDaysChoiceValue,
  ) => Promise<void>;
  initialPrompt?: string;
  initialStyle?: string;
  /** Days a Future Voyager covers */
  coveredDays?: CoveredDay[];
}

// The limits the server enforces (services/studyPlanner/budget.js). They are
// repeated here only to show the size of the plan before it is generated; the
// server decides the real numbers and sends them back with the plan.
const MAX_DAYS = 30;
const MAX_TOPIC = 500;
const HOURS = ["1", "2", "3", "4", "5", "6", "7", "8"];
// More hours buy longer, deeper tasks, not one task per hour: 8 hours is 5
// tasks of about 95 minutes. Index 0 is 1 hour.
const TASKS_FOR_HOURS = [2, 2, 3, 3, 4, 4, 5, 5];
const tasksPerDayFor = (hours: number) =>
  TASKS_FOR_HOURS[Math.min(Math.max(hours, 1), TASKS_FOR_HOURS.length) - 1];

const STUDY_STYLES = [
  {
    id: "balanced",
    label: "Balanced",
    description: "Fundamentals first, then practice, then the advanced parts.",
    Icon: BookOpen,
  },
  {
    id: "exam-cram",
    label: "Exam cram",
    description: "Most-tested concepts first, with recall drills and mock tests.",
    Icon: Zap,
  },
  {
    id: "deep-dive",
    label: "Deep dive",
    description: "Fewer topics in more depth: first principles, notes, comparisons.",
    Icon: FlaskConical,
  },
  {
    id: "practical",
    label: "Practical",
    description: "Something to build, run or debug every day, adding up to a project.",
    Icon: Wrench,
  },
];

// Tabs sit on the dialog's own surface here, so they get a visible track
const tabsInDialog =
  "!border-gray-200 !bg-gray-50 dark:!border-white/10 dark:!bg-white/[0.03] !backdrop-blur-none";

// Helper function to get local date string in YYYY-MM-DD format
const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseLocalDate = (value: string) => new Date(value + "T00:00:00");

const shortDate = (value: string) =>
  parseLocalDate(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// 45 -> "45 min", 60 -> "1 h", 90 -> "1 h 30 min"
const formatMinutes = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const PRIORITY_TAG: Record<string, string> = {
  high: "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300",
  medium:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300",
  low: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
};

// What the plan on screen was generated from. The form can change afterwards
// without the plan's heading changing with it.
interface PlanMeta {
  topic: string;
  days: number;
  tasksPerDay: number;
  styleLabel: string;
}

function CheckBox({ state }: { state: "on" | "off" | "some" }) {
  return (
    <span
      aria-hidden
      className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
        state === "off"
          ? "border-gray-300 dark:border-gray-600"
          : "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-emerald-950"
      }`}
    >
      {state === "on" && <Check className="h-3 w-3" strokeWidth={3} />}
      {state === "some" && <Minus className="h-3 w-3" strokeWidth={3} />}
    </span>
  );
}

function Stat({ value, caption }: { value: string; caption: string }) {
  return (
    <div className="min-w-0 px-3 py-3 sm:px-4">
      <dt className="truncate text-base font-semibold text-gray-900 dark:text-white sm:text-lg">
        {value}
      </dt>
      <dd className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">{caption}</dd>
    </div>
  );
}

const spinner = (
  <span
    aria-hidden
    className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
  />
);

export default function StudyPlannerModal({
  isOpen,
  onClose,
  onAddSelectedTasks,
  initialPrompt = "",
  initialStyle = "balanced",
  coveredDays = [],
}: StudyPlannerModalProps) {
  const [spTopic, setSpTopic] = useState(initialPrompt);
  const [spStartDate, setSpStartDate] = useState(getLocalDateString());
  const [spEndDate, setSpEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 6);
    return getLocalDateString(d);
  });
  const [spHoursPerDay, setSpHoursPerDay] = useState("2");
  const [selectedStyle, setSelectedStyle] = useState(initialStyle);
  const [spIsGenerating, setSpIsGenerating] = useState(false);
  const [spPlan, setSpPlan] = useState<StudyPlanTask[]>([]);
  const [spPlanId, setSpPlanId] = useState<string | undefined>(undefined);
  const [spPlanMeta, setSpPlanMeta] = useState<PlanMeta | null>(null);
  // Two screens: the settings, and the plan they produced
  const [view, setView] = useState<"form" | "plan">("form");
  const [spIsSaving, setSpIsSaving] = useState(false);
  const [onCovered, setOnCovered] = useState<CoveredDaysChoiceValue>("done");
  const [spError, setSpError] = useState<string | null>(null);
  const [spNotice, setSpNotice] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isAnimating, setIsAnimating] = useState(false);

  const { user } = useAuth();
  const isPro = user?.subscription === "pro";

  // Initialize from props when modal opens
  useEffect(() => {
    if (isOpen) {
      if (initialPrompt) setSpTopic(initialPrompt);
      if (initialStyle) setSelectedStyle(initialStyle);
    }
  }, [isOpen, initialPrompt, initialStyle]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const timer = setTimeout(() => setIsAnimating(true), 20);
      return () => clearTimeout(timer);
    }
    setIsAnimating(false);
    const timer = setTimeout(() => setShouldRender(false), 300);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // A plan costs AI credits; the balance is shared with the top bar
  const { data: credits } = useCredits();
  const refreshCredits = useRefreshCredits();
  const planCost = credits?.costs.studyPlan ?? 8;

  // Lock body scroll while open, and let Escape close
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  const style = STUDY_STYLES.find((s) => s.id === selectedStyle) || STUDY_STYLES[0];
  const hours = Number.parseInt(spHoursPerDay, 10);

  // The size of the plan these settings ask for, shown before generating
  const range = useMemo(() => {
    if (!spStartDate || !spEndDate) return { days: 0, error: "Pick a start and an end date." };
    const start = parseLocalDate(spStartDate);
    const end = parseLocalDate(spEndDate);
    if (start > end) return { days: 0, error: "The end date must be on or after the start date." };
    const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    if (days > MAX_DAYS) {
      return { days, error: `A plan can cover up to ${MAX_DAYS} days. This range is ${days}.` };
    }
    return { days, error: null };
  }, [spStartDate, spEndDate]);
  const tasksPerDay = tasksPerDayFor(hours);
  const totalTasks = range.days * tasksPerDay;

  const outOfPlans = !!(credits && credits.spendable < planCost);
  const busy = spIsGenerating || spIsSaving;

  // Generate and Regenerate are the same request; only the wording of a
  // failure differs. The plan on screen is kept until a new one has arrived,
  // so a failed regeneration loses nothing.
  const runGeneration = async (failureMessage: string) => {
    const topic = spTopic.trim();
    if (!topic) {
      setSpError("Please enter a topic.");
      return;
    }
    if (topic.length > MAX_TOPIC) {
      setSpError(`Topic cannot exceed ${MAX_TOPIC} characters.`);
      return;
    }
    if (range.error) {
      setSpError(range.error);
      return;
    }

    setSpError(null);
    setSpNotice(null);
    setSpIsGenerating(true);
    try {
      const result = await dailyTasksService.generateStudyPlan(
        topic,
        spStartDate,
        spEndDate,
        hours,
        selectedStyle,
      );
      if (result.success && result.plan) {
        setSpPlan(result.plan);
        setSpPlanId(result.planId);
        setSpPlanMeta({
          topic,
          days: range.days,
          tasksPerDay: result.tasksPerDay || tasksPerDay,
          styleLabel: style.label,
        });
        setView("plan");
        refreshCredits(result.credits, result.creditsSpent);
        if (result.notice) setSpNotice(result.notice);
      } else {
        // Not enough credits says exactly why; anything else gets the generic message
        setSpError(result.code === "INSUFFICIENT_CREDITS" && result.message ? result.message : failureMessage);
        refreshCredits(result.credits);
      }
    } catch {
      setSpError(
        "A system connection error occurred. Please contact the administrator.",
      );
    } finally {
      setSpIsGenerating(false);
    }
  };

  const handleGenerate = () =>
    runGeneration(
      "Study plan generation failed due to high AI traffic. Please try again later or contact the administrator.",
    );

  const handleRegenerate = () =>
    runGeneration(
      "Regeneration failed. Please try again later or contact the administrator.",
    );

  // Save the picked tasks. The plan stays on screen until the save has
  // succeeded, so a failed save (network, server) loses nothing and can simply
  // be tried again; a repeated save cannot create a task twice.
  const handleAddTasks = async () => {
    const selected = spPlan.filter((t) => t.selected);
    if (selected.length === 0) {
      setSpError("Please select at least one task to add.");
      return;
    }

    setSpError(null);
    setSpIsSaving(true);
    try {
      await onAddSelectedTasks(
        selected.map((t) => ({
          date: t.date,
          title: t.title,
          description: t.description,
          priority: t.priority,
          estimatedMinutes: t.estimatedMinutes,
          key: t.key,
        })),
        spPlanId,
        newlyCovered.length > 0 ? onCovered : undefined,
      );

      // Saved: only now is it safe to let go of the plan
      onClose();
      setSpPlan([]);
      setSpPlanId(undefined);
      setSpPlanMeta(null);
      setSpNotice(null);
      setSpTopic("");
      setOnCovered("done");
      setView("form");
    } catch {
      setSpError(
        "Your tasks could not be added. The plan is still here, so you can try again.",
      );
    } finally {
      setSpIsSaving(false);
    }
  };

  // The plan, day by day, each task keeping its position in the full list
  const planDays = useMemo(() => {
    const byDate = new Map<string, { task: StudyPlanTask; idx: number }[]>();
    spPlan.forEach((task, idx) => {
      if (!byDate.has(task.date)) byDate.set(task.date, []);
      byDate.get(task.date)!.push({ task, idx });
    });
    return [...byDate];
  }, [spPlan]);

  const selectedTasks = spPlan.filter((t) => t.selected);
  const selectedMinutes = selectedTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  // Picked tasks that fall on days a Future Voyager covers
  const onCoveredDays = selectedTasks.filter((t) => coveredDays.some((d) => d.date === t.date));
  const newlyCovered = coveredDays.filter((d) => onCoveredDays.some((t) => t.date === d.date));
  const allSelected = spPlan.length > 0 && selectedTasks.length === spPlan.length;

  const setSelected = (match: (task: StudyPlanTask, idx: number) => boolean, selected: boolean) =>
    setSpPlan((prev) => prev.map((t, i) => (match(t, i) ? { ...t, selected } : t)));

  if (!shouldRender || !mounted) return null;

  const today = getLocalDateString();
  const waitHint =
    totalTasks > 60
      ? "A long plan can take up to 15 seconds."
      : "This usually takes a few seconds.";
  let generateLabel = "Generate plan";
  if (outOfPlans) generateLabel = "Not enough AI credits";
  else if (spIsGenerating) generateLabel = "Generating…";
  else if (spPlan.length > 0) generateLabel = "Generate new plan";

  return createPortal(
    <div
      role="presentation"
      className={`fixed top-14 sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-40 flex items-center justify-center bg-scrim px-6 py-4 sm:p-4 overflow-hidden transition-all duration-300 ease-out ${
        isOpen && isAnimating
          ? "opacity-100 backdrop-blur-sm"
          : "opacity-0 backdrop-blur-none pointer-events-none"
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI Planner"
        className={`bg-white dark:bg-surface w-full max-w-2xl border border-gray-200 dark:border-white/10 shadow-2xl flex flex-col max-h-full rounded-xl overflow-hidden relative transition-all duration-300 ease-out ${
          isOpen && isAnimating
            ? "scale-100 opacity-100 translate-y-0"
            : "scale-[0.97] opacity-0 translate-y-4"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-5 py-4 dark:border-white/10 flex-shrink-0">
          <h2 className="flex items-center gap-2 whitespace-nowrap text-base font-semibold text-gray-900 dark:text-white">
            <Sparkles className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">
              AI Planner
              {isPro && <span className="ml-1 text-amber-500 dark:text-amber-400">Pro</span>}
            </span>
          </h2>
          <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
            {credits && (
              <span
                title="AI credits you can use now"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-gray-100 px-2 py-1 text-xs font-medium tabular-nums text-gray-600 dark:bg-white/[0.06] dark:text-gray-400"
              >
                <CreditIcon size={13} />
                {credits.spendable}
              </span>
            )}
            <button
              onClick={onClose}
              aria-label="Close"
              className="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Messages */}
        {(spError || spNotice) && (
          <div className="flex-shrink-0 space-y-2 px-5 pt-4">
            {spError && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-900/20">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-600 dark:text-red-400" />
                <p className="flex-1 text-sm text-red-800 dark:text-red-300">{spError}</p>
                <button
                  onClick={() => setSpError(null)}
                  aria-label="Dismiss"
                  className="text-red-400 transition-colors hover:text-red-600 dark:hover:text-red-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {spNotice && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/50 dark:bg-amber-900/20">
                <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="flex-1 text-sm text-amber-800 dark:text-amber-300">{spNotice}</p>
                <button
                  onClick={() => setSpNotice(null)}
                  aria-label="Dismiss"
                  className="text-amber-400 transition-colors hover:text-amber-600 dark:hover:text-amber-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {view === "form" ? (
          /* Settings */
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <div className="flex flex-col gap-5">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="planner-topic" className={modalLabel}>
                    What do you want to study?
                  </label>
                  <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">
                    {spTopic.length}/{MAX_TOPIC}
                  </span>
                </div>
                <textarea
                  id="planner-topic"
                  className={`${modalField} resize-none`}
                  rows={3}
                  value={spTopic}
                  onChange={(e) => setSpTopic(e.target.value)}
                  placeholder="e.g. System design for backend interviews: caching, queues, sharding"
                  disabled={busy}
                  maxLength={MAX_TOPIC}
                />
              </div>

              <div>
                <span className={modalLabel}>Study focus</span>
                <div className={busy ? "pointer-events-none opacity-60" : ""}>
                  <SlidingTabs
                    size="sm"
                    dense
                    tabs={STUDY_STYLES.map(({ id, label, Icon }) => ({
                      id,
                      label,
                      icon: <Icon className="hidden h-4 w-4 sm:block" />,
                    }))}
                    active={style.id}
                    onChange={setSelectedStyle}
                    className={`${tabsInDialog} max-sm:[&>button]:!px-1 max-sm:[&>button]:!text-[11px]`}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{style.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label htmlFor="planner-start" className={modalLabel}>
                    Start date
                  </label>
                  <input
                    id="planner-start"
                    type="date"
                    value={spStartDate}
                    min={today}
                    onChange={(e) => setSpStartDate(e.target.value)}
                    onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                    className={`${modalField} cursor-pointer`}
                    disabled={busy}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="planner-end" className={modalLabel}>
                    End date
                  </label>
                  <input
                    id="planner-end"
                    type="date"
                    value={spEndDate}
                    min={spStartDate || today}
                    onChange={(e) => setSpEndDate(e.target.value)}
                    onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                    className={`${modalField} cursor-pointer`}
                    disabled={busy}
                  />
                </div>
              </div>

              <div>
                <span className={modalLabel}>Hours per day</span>
                <div className={busy ? "pointer-events-none opacity-60" : ""}>
                  <SlidingTabs
                    size="sm"
                    dense
                    tabs={HOURS.map((h) => ({ id: h, label: h }))}
                    active={spHoursPerDay}
                    onChange={setSpHoursPerDay}
                    className={tabsInDialog}
                  />
                </div>
              </div>

              {/* What these settings add up to */}
              <div className="rounded-xl border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/[0.03]">
                {range.error ? (
                  <p className="px-4 py-3 text-sm text-red-600 dark:text-red-400">{range.error}</p>
                ) : (
                  <dl className="grid grid-cols-3 divide-x divide-gray-200 dark:divide-white/10">
                    <Stat
                      value={plural(range.days, "day")}
                      caption={
                        range.days === 1
                          ? shortDate(spStartDate)
                          : `${shortDate(spStartDate)} – ${shortDate(spEndDate)}`
                      }
                    />
                    <Stat value={plural(totalTasks, "task")} caption={`${tasksPerDay} a day`} />
                    <Stat
                      value={formatMinutes(range.days * hours * 60)}
                      caption={`${hours} h a day`}
                    />
                  </dl>
                )}
              </div>
              {!range.error && (
                <p className="-mt-3 text-xs text-gray-500 dark:text-gray-400">
                  About {formatMinutes(Math.round((hours * 60) / tasksPerDay / 5) * 5)} a task. More hours make each
                  task deeper, not the list longer.
                </p>
              )}

              {spIsGenerating && (
                <p
                  role="status"
                  className="flex items-center gap-2.5 text-sm text-gray-600 dark:text-gray-300"
                >
                  {spinner}
                  Writing {plural(totalTasks, "task")}. {waitHint}
                </p>
              )}
            </div>
          </div>
        ) : (
          /* The plan */
          <div className="flex min-h-0 flex-1 flex-col">
            {spPlanMeta && (
              <div className="flex-shrink-0 border-b border-gray-200 px-5 py-3 dark:border-white/10">
                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                  {spPlanMeta.topic}
                </p>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {plural(spPlanMeta.days, "day")} · {plural(spPlanMeta.tasksPerDay, "task")} a day ·{" "}
                  {spPlanMeta.styleLabel}
                </p>
              </div>
            )}

            {spIsGenerating ? (
              <p
                role="status"
                className="flex flex-1 items-center justify-center gap-2.5 px-5 py-16 text-sm text-gray-600 dark:text-gray-300"
              >
                {spinner}
                Writing a new plan. {waitHint}
              </p>
            ) : (
              <>
                <div className="flex flex-shrink-0 items-center justify-between gap-3 px-5 pb-1 pt-3">
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {selectedTasks.length} of {spPlan.length} selected
                    {selectedMinutes > 0 && (
                      <span className="text-gray-400 dark:text-gray-500">
                        {" "}
                        · {formatMinutes(selectedMinutes)}
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    className="text-sm font-medium text-gray-900 hover:underline dark:text-white"
                    onClick={() => setSelected(() => true, !allSelected)}
                  >
                    {allSelected ? "Deselect all" : "Select all"}
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
                  {planDays.map(([date, rows]) => {
                    const picked = rows.filter((r) => r.task.selected);
                    const minutes = picked.reduce(
                      (sum, r) => sum + (r.task.estimatedMinutes || 0),
                      0,
                    );
                    let dayState: "off" | "on" | "some" = "some";
                    if (picked.length === 0) dayState = "off";
                    else if (picked.length === rows.length) dayState = "on";
                    const dayLabel = parseLocalDate(date).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    });
                    return (
                      <section key={date}>
                        {/* Stays in view while its tasks scroll under it */}
                        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white py-2.5 dark:bg-surface">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={dayState === "some" ? "mixed" : dayState === "on"}
                            aria-label={`All tasks on ${dayLabel}`}
                            onClick={() => setSelected((t) => t.date === date, dayState !== "on")}
                            className="flex min-w-0 items-center gap-3 pl-[13px] text-left"
                          >
                            <CheckBox state={dayState} />
                            <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {date === today ? `Today, ${shortDate(date)}` : dayLabel}
                            </span>
                          </button>
                          <span className="flex-shrink-0 text-xs text-gray-500 dark:text-gray-400">
                            {plural(picked.length, "task")}
                            {minutes > 0 ? ` · ${formatMinutes(minutes)}` : ""}
                          </span>
                        </div>

                        <ul className="space-y-2 pb-2">
                          {rows.map(({ task, idx }) => (
                            <li key={task.key || idx}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={task.selected}
                                onClick={() => setSelected((_, i) => i === idx, !task.selected)}
                                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                                  task.selected
                                    ? "border-emerald-200 bg-emerald-50/60 hover:border-emerald-400 dark:border-emerald-500/20 dark:bg-emerald-500/[0.05] dark:hover:border-emerald-500/40"
                                    : "border-gray-200 opacity-60 hover:opacity-90 dark:border-white/10"
                                }`}
                              >
                                <span className="mt-0.5">
                                  <CheckBox state={task.selected ? "on" : "off"} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                                    {task.title}
                                  </span>
                                  {task.description && (
                                    <span className="mt-1 block text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                                      {task.description}
                                    </span>
                                  )}
                                  <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                    {task.estimatedMinutes ? (
                                      <span className="flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {formatMinutes(task.estimatedMinutes)}
                                      </span>
                                    ) : null}
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                                        PRIORITY_TAG[task.priority] || PRIORITY_TAG.medium
                                      }`}
                                    >
                                      {task.priority}
                                    </span>
                                  </span>
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {view === "plan" && newlyCovered.length > 0 && (
          <div className="flex-shrink-0 border-t border-gray-200 px-5 py-4 dark:border-white/10">
            <CoveredDaysChoice
              days={newlyCovered}
              tasks={onCoveredDays.length}
              value={onCovered}
              onChange={setOnCovered}
            />
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-shrink-0 items-center gap-2 border-t border-gray-200 px-5 py-4 dark:border-white/10">
          {view === "form" ? (
            <>
              {spPlan.length > 0 && (
                <button
                  type="button"
                  className={modalButtonSecondary}
                  onClick={() => setView("plan")}
                  disabled={busy}
                >
                  Back to plan
                </button>
              )}
              <button
                type="button"
                className={`${modalButtonPrimary} ml-auto ${spPlan.length > 0 ? "flex-1 sm:flex-none" : "w-full sm:w-auto"}`}
                onClick={handleGenerate}
                disabled={busy || !spTopic.trim() || !!range.error || outOfPlans}
              >
                {spIsGenerating ? spinner : <Sparkles className="h-4 w-4" />}
                {generateLabel}
                {!outOfPlans && !spIsGenerating && (
                  <span className="ml-0.5 inline-flex items-center gap-0.5 text-xs font-medium tabular-nums opacity-70">
                    · <CreditIcon size={12} className="ml-0.5" inverted />
                    {planCost}
                  </span>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={modalButtonSecondary}
                onClick={() => setView("form")}
                disabled={busy}
              >
                <Pencil className="h-4 w-4" />
                Edit
              </button>
              <button
                type="button"
                className={`${modalButtonSecondary} !px-3 sm:!px-4`}
                title={outOfPlans ? `Not enough AI credits (a plan costs ${planCost})` : `Write a different plan with the same settings (${planCost} credits)`}
                aria-label="Regenerate plan"
                onClick={handleRegenerate}
                disabled={busy || outOfPlans}
              >
                <RefreshCw className="h-4 w-4" />
                <span className="hidden sm:inline">Regenerate</span>
              </button>
              <button
                type="button"
                className={`${modalButtonPrimary} ml-auto flex-1 truncate sm:flex-none`}
                onClick={handleAddTasks}
                disabled={busy || selectedTasks.length === 0}
              >
                {spIsSaving ? (
                  <>
                    {spinner}
                    Adding…
                  </>
                ) : (
                  `Add ${plural(selectedTasks.length, "task")}`
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
