"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, ArrowLeft, Flag, Pencil, RefreshCw, Sparkles, X } from "lucide-react";
import { CreditIcon } from "@/components/credits/CreditIcon";
import { useCredits, useRefreshCredits } from "@/hooks/useCredits";
import { goalsService, type GoalCategory, type GoalDraft } from "@/services/goalsService";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { modalButtonPrimary, modalButtonSecondary, modalField, modalLabel } from "@/components/ui/Modal";

/**
 * The AI planner for goals: say what you want to achieve and over which period, and it drafts one
 * goal with dated milestones inside that period. The draft is reviewed here, then added as it is
 * or opened in the ordinary goal form to edit first. Costs AI credits per draft.
 */

const MAX_GOAL = 500;
const MAX_CONTEXT = 300;

type Priority = "low" | "medium" | "high";
type Which = "this" | "next";

const PERIODS: { id: GoalCategory; label: string; noun: string }[] = [
  { id: "weekly", label: "Week", noun: "week" },
  { id: "monthly", label: "Month", noun: "month" },
  { id: "quarterly", label: "Quarter", noun: "quarter" },
  { id: "yearly", label: "Year", noun: "year" },
];
const PRIORITIES: { id: Priority; label: string }[] = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

const tabsInDialog =
  "!border-gray-200 !bg-gray-50 dark:!border-white/10 dark:!bg-white/[0.03] !backdrop-blur-none";

const DAY_MS = 86_400_000;
// YYYY-MM-DD of a local date (toISOString would shift it to UTC)
const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const shortDate = (s: string, withYear = false) =>
  parseDay(s).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });

/** The first and last day of this or the next week (Mon–Sun), month, quarter or year */
function periodRange(category: GoalCategory, which: Which, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const y = today.getFullYear();
  const m = today.getMonth();
  const n = which === "next" ? 1 : 0;
  let first: Date;
  let last: Date;
  if (category === "weekly") {
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) + 7 * n);
    first = monday;
    last = new Date(monday);
    last.setDate(monday.getDate() + 6);
  } else if (category === "monthly") {
    first = new Date(y, m + n, 1);
    last = new Date(y, m + n + 1, 0);
  } else if (category === "quarterly") {
    const q = Math.floor(m / 3) + n;
    first = new Date(y, q * 3, 1);
    last = new Date(y, q * 3 + 3, 0);
  } else {
    first = new Date(y + n, 0, 1);
    last = new Date(y + n, 11, 31);
  }
  // This period's plan starts today, not on a day already gone
  const start = which === "this" ? today : first;
  const daysLeft = Math.round((last.getTime() - today.getTime()) / DAY_MS);
  return { startDate: localDay(start), targetDate: localDay(last), daysLeft };
}

const spinner = (
  <span aria-hidden className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
);

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Starts on this period (the Goals tab's filter, when it names one) */
  initialCategory?: GoalCategory;
  /** Save the draft as it is; resolves once it is saved */
  onAdd: (draft: GoalDraft) => Promise<void>;
  /** Open the draft in the goal form to edit before saving */
  onEdit: (draft: GoalDraft) => void;
}

export default function GoalPlannerModal({ isOpen, onClose, initialCategory, onAdd, onEdit }: Props) {
  const [goal, setGoal] = useState("");
  const [context, setContext] = useState("");
  const [category, setCategory] = useState<GoalCategory>(initialCategory ?? "monthly");
  const [which, setWhich] = useState<Which>("this");
  const [priority, setPriority] = useState<Priority>("medium");
  const [draft, setDraft] = useState<GoalDraft | null>(null);
  const [view, setView] = useState<"form" | "draft">("form");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mounted, setMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isAnimating, setIsAnimating] = useState(false);
  useEffect(() => setMounted(true), []);

  const { data: credits } = useCredits();
  const refreshCredits = useRefreshCredits();
  const cost = credits?.costs.goalPlan ?? 5;
  const cantAfford = !!(credits && credits.spendable < cost);
  const busy = generating || saving;

  // Fade in and out; start each opening on the tab's period
  useEffect(() => {
    if (isOpen) {
      if (initialCategory) setCategory(initialCategory);
      setShouldRender(true);
      const timer = setTimeout(() => setIsAnimating(true), 20);
      return () => clearTimeout(timer);
    }
    setIsAnimating(false);
    const timer = setTimeout(() => setShouldRender(false), 300);
    return () => clearTimeout(timer);
  }, [isOpen, initialCategory]);

  // Lock body scroll while open, and let Escape close
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose, busy]);

  const range = useMemo(() => periodRange(category, which), [category, which]);
  // With under two days left, "this week" can't hold a goal with milestones
  const thisTooShort = useMemo(() => periodRange(category, "this").daysLeft < 2, [category]);
  useEffect(() => {
    if (thisTooShort && which === "this") setWhich("next");
  }, [thisTooShort, which]);

  const noun = PERIODS.find((p) => p.id === category)!.noun;

  const generate = async () => {
    if (goal.trim().length < 3) {
      setError("Describe what you want to achieve.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await goalsService.planGoal({
        goal: goal.trim(),
        context: context.trim() || undefined,
        category,
        priority,
        startDate: range.startDate,
        targetDate: range.targetDate,
      });
      refreshCredits(res.credits, res.creditsSpent);
      if (res.success && res.goal) {
        setDraft(res.goal);
        setView("draft");
      } else {
        setError(res.message || "Couldn't draft a goal. Try again.");
      }
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setGenerating(false);
    }
  };

  const add = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await onAdd(draft);
      // A fresh start for the next goal
      setGoal("");
      setContext("");
      setDraft(null);
      setView("form");
      onClose();
    } catch {
      // The page shows why; the draft stays so nothing is lost
    } finally {
      setSaving(false);
    }
  };

  if (!mounted || !shouldRender) return null;

  let planLabel = "Plan my goal";
  if (cantAfford) planLabel = "Not enough AI credits";
  else if (generating) planLabel = "Planning…";
  else if (draft) planLabel = "Plan again";

  return createPortal(
    <div
      role="presentation"
      className={`fixed top-14 sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-40 flex items-center justify-center overflow-hidden bg-scrim px-6 py-4 transition-all duration-300 ease-out sm:p-4 ${
        isOpen && isAnimating ? "opacity-100 backdrop-blur-sm" : "pointer-events-none opacity-0 backdrop-blur-none"
      }`}
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI goal planner"
        className={`relative flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl transition-all duration-300 ease-out dark:border-white/10 dark:bg-surface ${
          isOpen && isAnimating ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-[0.97] opacity-0"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-5 py-4 dark:border-white/10">
          <h2 className="flex items-center gap-2 whitespace-nowrap text-base font-semibold text-gray-900 dark:text-white">
            <Sparkles className="h-4 w-4 flex-shrink-0" />
            AI Goal Planner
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
              disabled={busy}
              aria-label="Close"
              className="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {error && (
          <div className="flex-shrink-0 px-5 pt-4">
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-900/20">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-600 dark:text-red-400" />
              <p className="flex-1 text-sm text-red-800 dark:text-red-300">{error}</p>
              <button
                onClick={() => setError(null)}
                aria-label="Dismiss"
                className="text-red-400 transition-colors hover:text-red-600 dark:hover:text-red-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {view === "form" || !draft ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <div className="flex flex-col gap-5">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="goal-planner-goal" className={modalLabel}>
                    What do you want to achieve?
                  </label>
                  <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">
                    {goal.length}/{MAX_GOAL}
                  </span>
                </div>
                <textarea
                  id="goal-planner-goal"
                  className={`${modalField} resize-none`}
                  rows={3}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g. Get interview-ready in dynamic programming"
                  disabled={busy}
                  maxLength={MAX_GOAL}
                  autoFocus
                />
              </div>

              <div>
                <label htmlFor="goal-planner-context" className={modalLabel}>
                  Where you&apos;re starting from
                  <span className="font-normal text-gray-400 dark:text-gray-500">(optional)</span>
                </label>
                <input
                  id="goal-planner-context"
                  className={modalField}
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  placeholder="e.g. Comfortable with recursion, about an hour a day"
                  disabled={busy}
                  maxLength={MAX_CONTEXT}
                />
              </div>

              <div>
                <span className={modalLabel}>Timeframe</span>
                <div className={busy ? "pointer-events-none opacity-60" : ""}>
                  <SlidingTabs
                    size="sm"
                    dense
                    tabs={PERIODS.map(({ id, label }) => ({ id, label }))}
                    active={category}
                    onChange={(id) => setCategory(id as GoalCategory)}
                    className={tabsInDialog}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(["this", "next"] as Which[]).map((w) => {
                    const disabled = busy || (w === "this" && thisTooShort);
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setWhich(w)}
                        disabled={disabled}
                        aria-pressed={which === w}
                        title={w === "this" && thisTooShort ? `This ${noun} ends too soon for a goal` : undefined}
                        className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          which === w
                            ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900"
                            : "border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]"
                        }`}
                      >
                        {w === "this" ? `This ${noun}` : `Next ${noun}`}
                      </button>
                    );
                  })}
                  <span className="ml-auto text-xs tabular-nums text-gray-500 dark:text-gray-400">
                    {shortDate(range.startDate)} – {shortDate(range.targetDate, true)}
                  </span>
                </div>
              </div>

              <div>
                <span className={modalLabel}>Priority</span>
                <div className={busy ? "pointer-events-none opacity-60" : ""}>
                  <SlidingTabs
                    size="sm"
                    dense
                    tabs={PRIORITIES}
                    active={priority}
                    onChange={(id) => setPriority(id as Priority)}
                    className={tabsInDialog}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <DraftView draft={draft} />
        )}

        {/* Footer */}
        <div className="flex flex-shrink-0 items-center gap-2 border-t border-gray-200 px-5 py-4 dark:border-white/10">
          {view === "form" || !draft ? (
            <>
              {draft && (
                <button type="button" className={modalButtonSecondary} onClick={() => setView("draft")} disabled={busy}>
                  Back to draft
                </button>
              )}
              <button
                type="button"
                className={`${modalButtonPrimary} ml-auto ${draft ? "flex-1 sm:flex-none" : "w-full sm:w-auto"}`}
                onClick={generate}
                disabled={busy || goal.trim().length < 3 || cantAfford}
              >
                {generating ? spinner : <Sparkles className="h-4 w-4" />}
                {planLabel}
                {!cantAfford && !generating && (
                  <span className="ml-0.5 inline-flex items-center gap-0.5 text-xs font-medium tabular-nums opacity-70">
                    · <CreditIcon size={12} className="ml-0.5" inverted />
                    {cost}
                  </span>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`${modalButtonSecondary} !px-3 sm:!px-4`}
                onClick={() => setView("form")}
                disabled={busy}
                aria-label="Change the request"
                title="Change the request"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
              <button
                type="button"
                className={`${modalButtonSecondary} !px-3 sm:!px-4`}
                onClick={generate}
                disabled={busy || cantAfford}
                aria-label="Regenerate goal"
                title={cantAfford ? `Not enough AI credits (a plan costs ${cost})` : `Draft a different goal from the same request (${cost} credits)`}
              >
                {generating ? spinner : <RefreshCw className="h-4 w-4" />}
                <span className="hidden sm:inline">Regenerate</span>
              </button>
              <button
                type="button"
                className={`${modalButtonSecondary} ml-auto`}
                onClick={() => onEdit(draft)}
                disabled={busy}
              >
                <Pencil className="h-4 w-4" />
                Edit
              </button>
              <button type="button" className={modalButtonPrimary} onClick={add} disabled={busy}>
                {saving ? (
                  <>
                    {spinner}
                    Adding…
                  </>
                ) : (
                  "Add goal"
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

/** The drafted goal: title, why, then its milestones as a dated timeline ending at the target */
function DraftView({ draft }: { draft: GoalDraft }) {
  const period = PERIODS.find((p) => p.id === draft.category)?.label ?? draft.category;
  const priority = PRIORITIES.find((p) => p.id === draft.priority)?.label ?? draft.priority;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
        {period}ly goal · {priority} priority · by {shortDate(draft.targetDate, true)}
      </p>
      <h3 className="mt-1.5 text-lg font-semibold leading-snug text-gray-900 dark:text-white">{draft.title}</h3>
      {draft.description && (
        <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{draft.description}</p>
      )}

      <p className="mb-3 mt-6 text-xs font-medium text-gray-500 dark:text-gray-400">
        {draft.milestones.length} milestones
      </p>
      <ol className="relative">
        {draft.milestones.map((m, i) => (
          <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
            {/* The line joining the steps */}
            {i < draft.milestones.length - 1 && (
              <span aria-hidden className="absolute bottom-0 left-[11px] top-6 w-px bg-gray-200 dark:bg-white/10" />
            )}
            <span className="relative z-10 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-[11px] font-semibold tabular-nums text-gray-600 dark:border-white/15 dark:bg-surface dark:text-gray-300">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-gray-900 dark:text-white">{m.title}</p>
                <span className="flex-shrink-0 text-xs tabular-nums text-gray-500 dark:text-gray-400">{shortDate(m.targetDate)}</span>
              </div>
              {m.description && <p className="mt-0.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{m.description}</p>}
            </div>
          </li>
        ))}
        <li className="relative mt-4 flex items-center gap-3 border-t border-gray-100 pt-4 dark:border-white/[0.06]">
          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900">
            <Flag className="h-3 w-3" />
          </span>
          <p className="flex-1 text-sm font-medium text-gray-900 dark:text-white">Goal reached</p>
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{shortDate(draft.targetDate)}</span>
        </li>
      </ol>
    </div>
  );
}
