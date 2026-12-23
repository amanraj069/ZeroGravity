"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/lib/preferences";
import { useToast } from "@/contexts/ToastContext";
import {
  generatePracticeQuiz,
  getPracticeAnalytics,
  getPracticeQuizById,
  type QuizProgress,
} from "@/services/practiceQuizService";
import QuizGeneration from "@/components/quizzes/QuizGeneration";
import { handOffQuiz } from "@/lib/quizHandoff";
import { CreditIcon } from "@/components/credits/CreditIcon";
import { useCredits, useRefreshCredits } from "@/hooks/useCredits";
import PageHeader from "@/components/PageHeader";
import { AlertCircle, Info, Plus, ShieldCheck, Timer, X, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PracticeGenerateSkeleton } from "@/components/quizzes/PracticeGenerateSkeleton";
import { pageMain, pageContainer, fieldLabel, field } from "@/lib/ui";
import SlidingTabs from "@/components/ui/SlidingTabs";
import AiButton from "@/components/ui/AiButton";

const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
  { value: "god", label: "GOD" },
];

// What each level asks of you, matching the server's question-writing guide
const DIFFICULTY_DETAIL: Record<string, string> = {
  easy: "Foundational questions. No tricks or edge cases.",
  medium: "Needs solid understanding, with some nuance.",
  hard: "Edge cases and precision, the level of real expertise.",
  god: "Expert level. About half the questions have 2 or 3 correct answers.",
};
// Hard and GOD are timed by the AI per question, within these bounds
const AI_TIMING: Record<string, string> = { hard: "15–30s", god: "10–25s" };

const QUESTIONS_OPTIONS = [
  { value: 5, label: "5" },
  { value: 10, label: "10" },
  { value: 15, label: "15" },
];

// The topic box shows three lines to start, grows with what's typed up to six, then scrolls
const TOPIC_MIN_PX = 3 * 24 + 18;
const TOPIC_MAX_PX = 6 * 24 + 18;
const fitTopic = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = "auto";
  const h = Math.min(Math.max(el.scrollHeight + 2, TOPIC_MIN_PX), TOPIC_MAX_PX);
  el.style.height = `${h}px`;
  el.style.overflowY = el.scrollHeight + 2 > TOPIC_MAX_PX ? "auto" : "hidden";
};

// How long "Your quiz is ready" stays before its page opens: long enough to read
const READY_MS = 1800;

export default function GeneratePracticeQuizPage() {
  return (
    <Suspense fallback={<PracticeGenerateSkeleton />}>
      <GeneratePracticeQuizContent />
    </Suspense>
  );
}

function GeneratePracticeQuizContent() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const searchParams = useSearchParams();
  const [quizName, setQuizName] = useState(searchParams.get("quizName") || "");
  const [topic, setTopic] = useState(searchParams.get("topic") || "");
  const topicRef = useRef<HTMLTextAreaElement>(null);

  // While set, the generating screen takes the form's place; the form's fields stay in state, so a
  // failed attempt comes back to them as they were
  const [progress, setProgress] = useState<QuizProgress | null>(null);
  const [ready, setReady] = useState(false);
  const generating = progress !== null;

  useEffect(() => {
    const fit = () => fitTopic(topicRef.current);
    fit();
    // Once more after fonts and the entrance settle, and whenever the width changes
    const t = setTimeout(fit, 150);
    window.addEventListener("resize", fit);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", fit);
    };
  }, [topic, generating]);
  const urlCategories = searchParams.getAll("category");
  const [categories, setCategories] = useState<string[]>(
    urlCategories.length > 0 ? Array.from(new Set(urlCategories)) : ["General"],
  );
  const [newCategory, setNewCategory] = useState("");
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const prefs = usePreferences();
  const [difficulty, setDifficulty] = useState<string>(prefs.quizDifficulty);
  const [timePerQuestion, setTimePerQuestion] = useState(30);
  const urlNumQuestions = searchParams.get("numQuestions");
  const [numberOfQuestions, setNumberOfQuestions] = useState(
    urlNumQuestions ? Number.parseInt(urlNumQuestions, 10) : prefs.quizQuestions,
  );
  // If the account loads after this page, start from its saved defaults (once, before any change)
  const appliedPrefs = useRef(false);
  const prefsReady = !authLoading && isLoggedIn;
  useEffect(() => {
    if (appliedPrefs.current || !prefsReady) return;
    appliedPrefs.current = true;
    setDifficulty(prefs.quizDifficulty);
    if (!urlNumQuestions) setNumberOfQuestions(prefs.quizQuestions);
  }, [prefsReady, prefs.quizDifficulty, prefs.quizQuestions, urlNumQuestions]);

  // Leaving doesn't stop the quiz: it is finished and saved without this page
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  // A quiz costs AI credits (more in agent mode); the balance is shared with the top bar
  const { data: credits, isLoading: creditsLoading } = useCredits();
  const refreshCredits = useRefreshCredits();
  const [existingCategories, setExistingCategories] = useState<string[]>([]);
  const [useAgent, setUseAgent] = useState(false);
  const [showAgentInfo, setShowAgentInfo] = useState(false);
  const standardCost = credits?.costs.practiceQuiz ?? 5;
  const agentCost = credits?.costs.practiceQuizAgent ?? 10;
  const creditCost = useAgent ? agentCost : standardCost;
  const cantAfford = !!credits && credits.spendable < creditCost;
  const outOfCredits = !!credits && credits.spendable < standardCost;

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn) {
      void fetchExistingCategories();
    }
  }, [isLoggedIn, authLoading, router]);

  const fetchExistingCategories = async () => {
    try {
      const response = await getPracticeAnalytics();
      if (response.success && response.data?.categoryStats) {
        const cats = response.data.categoryStats.map((c: { category: string }) => c.category);
        setExistingCategories(cats);
      }
    } catch (error) {
      console.error("Error fetching existing categories:", error);
    }
  };

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed) {
      setIsAddingCategory(false);
      return;
    }
    if (categories.includes(trimmed)) {
      showToast("Category already added", "error");
      return;
    }
    setCategories([...categories, trimmed]);
    setNewCategory("");
    setIsAddingCategory(false);
  };

  const handleRemoveCategory = (catToRemove: string) => {
    if (categories.length === 1) {
      showToast("A quiz must have at least one category.", "error");
      return;
    }
    setCategories(categories.filter((c) => c !== catToRemove));
  };

  const handleAddExistingCategory = (cat: string) => {
    if (!categories.includes(cat)) {
      setCategories([...categories, cat]);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      showToast("Please enter a topic", "error");
      return;
    }
    if (categories.length === 0) {
      showToast("Please add at least one category", "error");
      return;
    }

    if (cantAfford) {
      showToast(
        useAgent && credits && credits.spendable >= standardCost
          ? `Agent mode needs ${agentCost} AI credits and you have ${credits.spendable}. Switch to standard mode or try again after the reset.`
          : "Not enough AI credits. They reset at midnight UTC.",
        "error",
      );
      return;
    }

    const name = quizName.trim();
    setProgress({ stage: useAgent ? "plan" : "write", done: 0, total: numberOfQuestions });
    window.scrollTo({ top: 0 });
    let opening = false;
    try {
      const effectiveTime = difficulty === "hard" || difficulty === "god" ? 0 : timePerQuestion;
      const response = await generatePracticeQuiz(
        topic,
        categories,
        difficulty,
        effectiveTime,
        numberOfQuestions,
        quizName,
        useAgent,
        setProgress,
      );
      refreshCredits(response.credits, response.creditsSpent);
      if (response.success && response.quizId) {
        if (!here.current) {
          showToast(`${name} is ready in Quizzes`, "success");
          return;
        }
        // Show that it's ready while its page and questions load, so the page opens complete
        opening = true;
        setReady(true);
        const url = `/dashboard/quizzes/practice/${response.quizId}`;
        router.prefetch(url);
        await Promise.all([
          getPracticeQuizById(response.quizId)
            .then((quiz) => quiz.success && quiz.data && handOffQuiz(quiz.data))
            .catch(() => {}), // the page fetches it itself then
          new Promise((resolve) => setTimeout(resolve, READY_MS)),
        ]);
        // Gone somewhere else meanwhile: don't pull them back
        if (here.current) router.push(url);
      } else {
        showToast(response.message || "Failed to generate quiz", "error");
      }
    } catch (error) {
      showToast((error as Error).message || "Something went wrong", "error");
    } finally {
      // The ready screen stays up until the quiz's page replaces it
      if (!opening) setProgress(null);
    }
  };

  // Categories that exist in user's history but aren't currently selected
  const suggestedCategories = existingCategories.filter((cat) => !categories.includes(cat));

  if (authLoading || creditsLoading) {
    return <PracticeGenerateSkeleton />;
  }

  // Fields lock when not even a standard quiz is affordable
  const isDisabled = outOfCredits;
  const timed = difficulty !== "hard" && difficulty !== "god";
  const timePct = ((timePerQuestion - 10) / 110) * 100;

  if (progress) {
    return (
      <QuizGeneration
        name={quizName.trim()}
        difficulty={difficulty}
        questions={numberOfQuestions}
        agent={useAgent}
        progress={progress}
        ready={ready}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <PageHeader title="Generate AI quiz" subtitle="Turn any topic into a practice quiz" />

          <form onSubmit={handleGenerate} className="space-y-4">
              {outOfCredits && (
                <div className="flex items-start gap-2.5 rounded-xl border border-gray-200 bg-white p-3.5 dark:border-white/10 dark:bg-surface text-gray-700 dark:text-gray-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="text-sm">
                    You&apos;re out of AI credits for now. Today&apos;s allowance resets at midnight UTC, and rewards
                    from your inbox add to your bank.
                  </p>
                </div>
              )}

            {/* 1. The prompt: what to practice, and how hard the AI works on it */}
            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface dark:shadow-none sm:p-5">
              <label htmlFor="practice-topic" className="mb-2 block text-sm font-medium text-gray-900 dark:text-white">
                What do you want to practise?
              </label>
              <textarea
                id="practice-topic"
                ref={topicRef}
                placeholder="Name a topic, list subtopics, or paste your notes. e.g. JavaScript closures and the event loop, with a few output-prediction questions"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  fitTopic(e.target);
                }}
                style={{ minHeight: TOPIC_MIN_PX }}
                className={`${field} block resize-none overflow-hidden py-2 leading-6 disabled:opacity-60 dark:!bg-white/[0.02]`}
                rows={3}
                disabled={isDisabled}
                required
              />
              <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {/* The platform's gliding switcher, as for Difficulty and Daily tasks / Goals */}
                <div className={`w-[220px] ${isDisabled ? "pointer-events-none opacity-60" : ""}`}>
                  <SlidingTabs
                    dense
                    tabs={[
                      { id: "standard", label: "Standard", icon: <Zap className="h-3.5 w-3.5" /> },
                      { id: "agent", label: "Agent", icon: <ShieldCheck className="h-3.5 w-3.5" /> },
                    ]}
                    active={useAgent ? "agent" : "standard"}
                    onChange={(id) => setUseAgent(id === "agent")}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAgentInfo(true)}
                  aria-label="How agent mode works"
                  title="How agent mode works"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/[0.06] dark:hover:text-gray-200"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
                <span className="hidden text-xs text-gray-400 dark:text-gray-500 sm:block">More detail, sharper questions</span>
              </div>
            </section>

            {/* 2. The quiz itself, and the action */}
            <section className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface dark:shadow-none">
              <h2 className="px-4 pt-4 text-sm font-medium text-gray-900 dark:text-white sm:px-5">Quiz settings</h2>
              <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 md:grid-cols-2">
                <div>
                  <label htmlFor="practice-name" className={fieldLabel}>
                    Quiz name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="practice-name"
                    type="text"
                    placeholder="e.g. DSA-Q1"
                    value={quizName}
                    onChange={(e) => setQuizName(e.target.value)}
                    className={field}
                    disabled={isDisabled}
                    maxLength={30}
                    required
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <label htmlFor="practice-time" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Time per question
                    </label>
                    {timed && <span className="text-sm font-medium tabular-nums text-gray-900 dark:text-white">{timePerQuestion}s</span>}
                  </div>
                  {timed ? (
                    <div className="relative flex h-9 items-center sm:h-10">
                      <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-white/10" />
                      <div className="absolute left-0 h-1.5 rounded-full bg-gray-900 dark:bg-white" style={{ width: `${timePct}%` }} />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 rounded-full border-2 border-gray-900 bg-white shadow-sm dark:border-white dark:bg-surface"
                        style={{ left: `${timePct}%` }}
                      />
                      <input
                        id="practice-time"
                        type="range"
                        min={10}
                        max={120}
                        step={5}
                        value={timePerQuestion}
                        onChange={(e) => setTimePerQuestion(Number(e.target.value))}
                        className="absolute inset-0 w-full cursor-pointer opacity-0"
                        disabled={isDisabled}
                      />
                    </div>
                  ) : (
                    <p className="flex h-9 items-center gap-2 sm:h-10 rounded-lg bg-gray-50 px-3 text-sm text-gray-600 dark:bg-white/[0.04] dark:text-gray-300">
                      <Timer className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="whitespace-nowrap">
                        Set by the AI
                        <span className="text-gray-400 dark:text-gray-500"> · {AI_TIMING[difficulty]} each</span>
                      </span>
                    </p>
                  )}
                </div>
                <div>
                  <span className={fieldLabel}>Difficulty</span>
                  <div className={isDisabled ? "pointer-events-none opacity-60" : undefined}>
                    <SlidingTabs
                      tabs={DIFFICULTY_OPTIONS.map((o) => ({ id: String(o.value), label: o.label }))}
                      active={String(difficulty)}
                      onChange={(v) => setDifficulty(v)}
                    />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{DIFFICULTY_DETAIL[difficulty]}</p>
                </div>
                <div>
                  <span className={fieldLabel}>Number of questions</span>
                  <div className={isDisabled ? "pointer-events-none opacity-60" : undefined}>
                    <SlidingTabs
                      tabs={QUESTIONS_OPTIONS.map((o) => ({ id: String(o.value), label: o.label }))}
                      active={String(numberOfQuestions)}
                      onChange={(v) => setNumberOfQuestions(Number(v))}
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                <span className={fieldLabel}>
                  Categories <span className="text-red-500">*</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <AnimatePresence>
                    {categories.map((cat) => (
                      <motion.span
                        key={cat}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 pl-3 pr-1.5 text-[13px] font-medium text-gray-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-gray-200"
                      >
                        {cat}
                        <button
                          type="button"
                          onClick={() => handleRemoveCategory(cat)}
                          aria-label={`Remove ${cat}`}
                          className="flex h-5 w-5 items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </motion.span>
                    ))}
                  </AnimatePresence>

                  {/* Categories used before, one tap to add */}
                  {suggestedCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleAddExistingCategory(cat)}
                      disabled={isDisabled}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-gray-300 px-2.5 text-[13px] font-medium text-gray-500 transition-colors hover:border-gray-400 hover:text-gray-900 dark:border-white/15 dark:text-gray-400 dark:hover:border-white/30 dark:hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {cat}
                    </button>
                  ))}

                  {isAddingCategory ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCategory();
                          } else if (e.key === "Escape") {
                            setIsAddingCategory(false);
                            setNewCategory("");
                          }
                        }}
                        autoFocus
                        placeholder="New category"
                        aria-label="New category"
                        className="h-8 w-36 rounded-lg border border-gray-300 bg-white px-2.5 text-[13px] text-gray-900 outline-none focus:border-gray-500 dark:border-white/15 dark:bg-surface dark:text-white dark:focus:border-white/40"
                      />
                      <button
                        type="button"
                        onClick={handleAddCategory}
                        className="h-8 rounded-lg bg-gray-900 px-3 text-[13px] font-medium text-white dark:bg-white dark:text-gray-900"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAddingCategory(true)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New category
                    </button>
                  )}
                </div>
              </div>
              </div>
              <div className="rounded-b-xl border-t border-gray-100 bg-gray-50/60 px-4 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-5">
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                {credits && (
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-[13px] text-gray-500 dark:text-gray-400 sm:text-sm">
                    Costs
                    <strong className="inline-flex items-center gap-1 font-medium tabular-nums text-gray-900 dark:text-white">
                      <CreditIcon size={14} />
                      {creditCost}
                    </strong>
                    {/* Phones: the top bar already shows the balance */}
                    <span className="text-gray-400 dark:text-gray-500 max-sm:hidden">· {credits.spendable} available</span>
                  </span>
                )}
                <AiButton
                  type="submit"
                  wrapperClassName="ml-auto sm:ml-0"
                  disabled={!topic.trim() || !quizName.trim() || categories.length === 0 || cantAfford}
                >
                  {useAgent ? "Generate with agent" : "Generate quiz"}
                </AiButton>
                </div>
              </div>
            </section>
          </form>

          <AgentModeInfo
            open={showAgentInfo}
            onClose={() => setShowAgentInfo(false)}
            standardCost={standardCost}
            agentCost={agentCost}
            agentOn={useAgent}
            onUseAgent={() => {
              setUseAgent(true);
              setShowAgentInfo(false);
            }}
            canUseAgent={!isDisabled && !!credits && credits.spendable >= agentCost}
          />
        </div>
      </main>
    </div>
  );
}

/** What agent mode does, in the same family as the app's other dialogs */
function AgentModeInfo({
  open,
  onClose,
  standardCost,
  agentCost,
  agentOn,
  onUseAgent,
  canUseAgent,
}: {
  open: boolean;
  onClose: () => void;
  standardCost: number;
  agentCost: number;
  agentOn: boolean;
  onUseAgent: () => void;
  canUseAgent: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const steps = [
    ["Plans", "Breaks your topic into distinct sub-concepts"],
    ["Writes", "Drafts questions that cover each one"],
    ["Checks", "Verifies every answer independently"],
    ["Fixes", "Rewrites any question that fails the check"],
  ];
  const compare = [
    { title: "Standard", cost: standardCost, time: "About 3 seconds", how: "One AI pass" },
    { title: "Agent", cost: agentCost, time: "About 8 seconds", how: "Answers verified" },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 left-[var(--shell-left)] z-50 flex items-center justify-center bg-scrim px-[10vw] pb-4 pt-[88px] backdrop-blur-sm sm:px-4 sm:pt-[80px]"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Agent mode"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-surface"
          >
            <div className="flex items-start gap-3 px-5 pt-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 ring-1 ring-gray-200/70 dark:bg-white/[0.06] dark:text-gray-200 dark:ring-white/10">
                <ShieldCheck className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">Agent mode</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                  A multi-step pipeline that checks its own work, for questions you can trust.
                </p>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="-mr-1.5 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mx-5 mt-5 space-y-3">
              {steps.map(([title, desc], i) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gray-200 text-[11px] font-semibold tabular-nums text-gray-600 dark:border-white/15 dark:text-gray-300">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 text-sm">
                    <span className="font-medium text-gray-900 dark:text-white">{title}</span>
                    <span className="text-gray-500 dark:text-gray-400"> · {desc}</span>
                  </p>
                </li>
              ))}
            </ol>

            <div className="mx-5 mt-5 grid grid-cols-2 gap-2">
              {compare.map((c) => (
                <div
                  key={c.title}
                  className={`rounded-lg border p-3 ${
                    c.title === "Agent" ? "border-gray-900 dark:border-white/50" : "border-gray-200 dark:border-white/10"
                  }`}
                >
                  <p className="text-xs text-gray-500 dark:text-gray-400">{c.title}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
                    <CreditIcon size={13} />
                    {c.cost} <span className="max-sm:hidden">AI</span> credits
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {c.time}
                    <br />
                    {c.how}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:bg-raised dark:text-gray-300 dark:hover:bg-raised"
              >
                Close
              </button>
              {!agentOn && (
                <button
                  type="button"
                  onClick={onUseAgent}
                  disabled={!canUseAgent}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
                >
                  Use agent mode
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
