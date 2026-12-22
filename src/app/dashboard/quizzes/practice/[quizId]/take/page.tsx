"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  getPracticeQuizById,
  submitPracticeAttempt,
  PracticeQuiz,
  PracticeQuizQuestion,
} from "@/services/practiceQuizService";
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useAnimationControls,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart2,
  Brain,
  Check,
  ListChecks,
  Maximize2,
  Play,
  ShieldAlert,
  Timer,
  X,
} from "lucide-react";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { showPointsPopup } from "@/components/PointsPopup";
import EmptyState from "@/components/ui/EmptyState";
import { QuizProps } from "@/components/quizzes/QuizArt";
import { btnPrimary, chip } from "@/lib/ui";

/**
 * Taking a practice quiz, full screen and outside the app shell. Three views share one frame:
 *
 *   start     a card like the app's dialogs: the quiz, its numbers and the rules, then Start
 *   question  header (leave, title, warnings, timer ring) + one segment per question, the question
 *             and its options in a centred column, Skip / Next at the foot
 *   result    a card with the score ring, accuracy, answered and points, then Insights
 *
 * Sizes follow lib/ui.ts, except the quiz itself keeps large tap targets (44px buttons, 64px options).
 * Selection stays neutral (dark ring, filled letter): green would read as "correct" mid-quiz.
 * Motion is transform/opacity only; MotionConfig honours reduced motion.
 */

const MAX_WARNINGS = 3;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const DIFFICULTY_CHIP: Record<string, string> = {
  god: "border-amber-200 bg-amber-100 text-amber-700 dark:border-amber-800/40 dark:bg-amber-900/30 dark:text-amber-400",
  hard: "border-transparent bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  medium: "border-transparent bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  easy: "border-transparent bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
};

const timeFor = (quiz: PracticeQuiz, q?: PracticeQuizQuestion) => q?.timePerQuestion ?? quiz.timePerQuestion;

const formatMinutes = (seconds: number) => (seconds < 60 ? `${seconds}s` : `${Math.ceil(seconds / 60)} min`);

export default function TakePracticeQuizPage() {
  const { isLoggedIn, isLoading: authLoading, refreshPoints } = useAuth();
  const { showToast, showDialog } = useToast();
  const router = useRouter();
  const params = useParams();
  const quizId = params.quizId as string;

  const [quiz, setQuiz] = useState<PracticeQuiz | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [loading, setLoading] = useState(true);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  // The answers didn't reach the server. The quiz stops where it is and waits for "Try again".
  const [submitFailed, setSubmitFailed] = useState(false);

  // Tab switch & fullscreen state
  const [hasStarted, setHasStarted] = useState(false);
  const [tabSwitchWarnings, setTabSwitchWarnings] = useState(0);
  const warningsRef = useRef(0);
  const submittingRef = useRef(false);
  // While the leave dialog is open, answer keys must not reach the quiz behind it
  const dialogOpenRef = useRef(false);

  // Stats after submission
  const [score, setScore] = useState(0);
  const [pointsEarned, setPointsEarned] = useState(0);

  const fetchQuiz = useCallback(async () => {
    try {
      const response = await getPracticeQuizById(quizId);
      if (response.success && response.data) {
        if (response.data.isGivenUp) {
          showToast("You have already given up on this quiz.", "error");
          router.push(`/dashboard/quizzes/practice/${quizId}`);
          return;
        }
        setQuiz(response.data);
        setAttemptsUsed(response.attempts?.length ?? 0);
        // For Hard/GOD each question has its own timer; fall back to quiz-level for Easy/Medium
        setTimeLeft(timeFor(response.data, response.data.questions?.[0]));
      } else {
        router.push("/dashboard/quizzes");
      }
    } catch {
      router.push("/dashboard/quizzes");
    } finally {
      setLoading(false);
    }
  }, [quizId, router, showToast]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn) {
      fetchQuiz();
    }
  }, [isLoggedIn, authLoading, fetchQuiz, router]);

  const enterFullscreen = () => {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().catch(() => {});
    }
  };

  const exitFullscreen = () => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Exit fullscreen on unmount
  useEffect(() => {
    return () => {
      exitFullscreen();
    };
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!quiz || submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitFailed(false);

    try {
      const response = await submitPracticeAttempt(quizId, userAnswers);
      if (response.success) {
        setIsFinished(true);
        exitFullscreen();
        setScore(response.data.score);
        setPointsEarned(response.data.pointsEarned);
        showPointsPopup(response.data.pointsEarned);
        // The balance in the shell's top bar is current when they go back
        if (response.data.pointsEarned > 0) refreshPoints().catch(() => {});
      } else {
        setSubmitFailed(true);
        showToast(response.message || "Couldn't submit your quiz.", "error");
      }
    } catch {
      setSubmitFailed(true);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [quiz, quizId, userAnswers, showToast, refreshPoints]);

  // Tab switch detection. Counted in a ref, not inside a state updater: React may run updaters
  // twice, which showed every warning twice.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden || !hasStarted || isFinished || submitFailed || submittingRef.current) return;
      const count = warningsRef.current + 1;
      warningsRef.current = count;
      setTabSwitchWarnings(count);
      if (count >= MAX_WARNINGS) {
        showToast("Quiz ended: you switched tabs 3 times.", "error");
        handleSubmit();
      } else {
        showToast(`Stay on this tab. Warning ${count} of ${MAX_WARNINGS}.`, "error");
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hasStarted, isFinished, submitFailed, handleSubmit, showToast]);

  const handleNext = useCallback(() => {
    if (!quiz || !quiz.questions) return;

    if (currentQuestionIndex < quiz.questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);
      // Use per-question time for Hard/GOD, otherwise use quiz-level time
      setTimeLeft(timeFor(quiz, quiz.questions[nextIndex]));
    } else {
      handleSubmit();
    }
  }, [quiz, currentQuestionIndex, handleSubmit]);

  // Timer logic
  useEffect(() => {
    if (loading || isSubmitting || submitFailed || isFinished || !quiz || !hasStarted) return;

    if (timeLeft <= 0) {
      handleNext();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, loading, isSubmitting, submitFailed, isFinished, quiz, hasStarted, handleNext]);

  const handleSelectOption = useCallback(
    (questionId: string, optionKey: string) => {
      const currentQ = quiz?.questions?.find((q) => q.questionId === questionId);
      if (quiz?.difficulty === "god" && currentQ?.isMultiSelect) {
        // Multi-select: toggle the clicked option in/out of the comma-joined selection
        setUserAnswers((prev) => {
          const current = prev[questionId] ? prev[questionId].split(",") : [];
          const updated = current.includes(optionKey)
            ? current.filter((k) => k !== optionKey)
            : [...current, optionKey];
          updated.sort();
          return { ...prev, [questionId]: updated.join(",") };
        });
      } else {
        setUserAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
      }
    },
    [quiz],
  );

  const handleExit = async () => {
    if (!isFinished && Object.keys(userAnswers).length > 0) {
      exitFullscreen();
      dialogOpenRef.current = true;
      const confirmed = await showDialog({
        title: "Leave this quiz?",
        message: "Your answers so far are lost, and this attempt won't count as a trial.",
        confirmLabel: "Leave quiz",
        cancelLabel: "Keep going",
        variant: "danger",
      });
      dialogOpenRef.current = false;
      if (!confirmed) {
        if (hasStarted) enterFullscreen();
        return;
      }
    } else {
      exitFullscreen();
    }
    router.push(`/dashboard/quizzes/practice/${quizId}`);
  };

  const handleStartQuiz = () => {
    enterFullscreen();
    setHasStarted(true);
  };

  // Keyboard: A–D (or 1–4) picks an option, Enter moves on once something is picked
  useEffect(() => {
    if (!hasStarted || isFinished || submitFailed || !quiz?.questions) return;
    const question = quiz.questions[currentQuestionIndex];
    if (!question) return;
    const onKey = (e: KeyboardEvent) => {
      if (dialogOpenRef.current || submittingRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;

      let index = -1;
      if (/^[1-9]$/.test(e.key)) index = Number(e.key) - 1;
      else if (e.key.length === 1)
        index = question.options.findIndex((o) => o.key.toUpperCase() === e.key.toUpperCase());
      if (index >= 0 && index < question.options.length) {
        e.preventDefault();
        if (!e.repeat) handleSelectOption(question.questionId, question.options[index].key);
        return;
      }

      if (e.key === "Enter") {
        // Leave keeps its own Enter. Otherwise, with an answer picked, Enter always means Next,
        // even if focus is still on Skip from a click; with none picked, Skip keeps its Enter.
        if (target?.closest("[data-quiz-leave]")) return;
        if (userAnswers[question.questionId]) {
          e.preventDefault();
          if (!e.repeat) handleNext();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasStarted, isFinished, submitFailed, quiz, currentQuestionIndex, userAnswers, handleSelectOption, handleNext]);

  if (authLoading || loading) return <ZeroGravityLoading title="Loading quiz" showNavigation={false} />;

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 overflow-y-auto">
        <div className="m-auto w-full max-w-md px-4">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load this quiz"
            description="It may have been deleted, or it's unavailable for a moment. Try again from your quizzes."
            action={
              <button type="button" onClick={() => router.push("/dashboard/quizzes")} className={btnPrimary}>
                <ArrowLeft className="h-4 w-4" />
                Back to quizzes
              </button>
            }
          />
        </div>
      </div>
    );
  }

  let view: React.ReactNode;
  if (!hasStarted && !isFinished) {
    view = <StartView quiz={quiz} attemptsUsed={attemptsUsed} onStart={handleStartQuiz} onBack={handleExit} />;
  } else if (isFinished) {
    view = (
      <ResultView
        total={quiz.questions.length}
        answered={quiz.questions.filter((q) => userAnswers[q.questionId]).length}
        score={score}
        pointsEarned={pointsEarned}
        endedEarly={tabSwitchWarnings >= MAX_WARNINGS}
        onInsights={() => router.push(`/dashboard/quizzes/practice/${quizId}`)}
        onDetails={() => router.push("/dashboard/quizzes")}
      />
    );
  } else {
    view = (
      <QuestionView
        quiz={quiz}
        index={currentQuestionIndex}
        userAnswers={userAnswers}
        timeLeft={timeLeft}
        warnings={tabSwitchWarnings}
        isSubmitting={isSubmitting}
        submitFailed={submitFailed}
        onRetry={handleSubmit}
        onSelect={handleSelectOption}
        onNext={handleNext}
        onExit={handleExit}
      />
    );
  }

  return <MotionConfig reducedMotion="user">{view}</MotionConfig>;
}

// ─── Start ───────────────────────────────────────────────────────────────────

function StartView({
  quiz,
  attemptsUsed,
  onStart,
  onBack,
}: {
  quiz: PracticeQuiz;
  attemptsUsed: number;
  onStart: () => void;
  onBack: () => void;
}) {
  const questions = quiz.questions ?? [];
  const times = questions.map((q) => timeFor(quiz, q));
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const totalTime = times.reduce((sum, t) => sum + t, 0);
  const isGod = quiz.difficulty === "god";
  const timesVary = minTime !== maxTime || quiz.difficulty === "hard" || isGod;
  const trial = Math.min(attemptsUsed + 1, quiz.maxTrials);

  const rules: {
    icon: typeof Timer;
    title: string;
    text: string;
    amber?: boolean;
  }[] = [
    {
      icon: Maximize2,
      title: "Full screen, one tab",
      text: "Stay on this page until you finish. Leaving the tab or window counts as a warning.",
    },
    {
      icon: ShieldAlert,
      title: "Three warnings end it",
      text: "On the third, the quiz is submitted with the answers you have.",
    },
    {
      icon: Timer,
      title: timesVary ? "A timer on every question" : `${minTime} seconds a question`,
      text: timesVary
        ? "Each question has its own limit, set by how hard it is. When it runs out, you move on."
        : "When the timer runs out, you move on to the next question.",
    },
  ];
  if (isGod) {
    rules.push({
      icon: ListChecks,
      title: "Some questions have more than one answer",
      text: "Pick every correct option to score. There's no partial credit.",
      amber: true,
    });
  }

  const stats = [
    { label: "Questions", value: questions.length },
    {
      label: "Per question",
      value: minTime === maxTime ? `${minTime}s` : `${minTime}–${maxTime}s`,
    },
    { label: "At most", value: formatMinutes(totalTime) },
  ];

  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
      <div className="m-auto w-full max-w-md px-4 py-8">
        <div className="relative">
          <QuizProps layout="start" />
          <div className="zg-dialog relative z-10 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface">
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <div className="zg-dialog-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-200/70 dark:bg-white/[0.06] dark:text-gray-300 dark:ring-white/10">
                  <Brain className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <h1 className="line-clamp-2 break-words text-lg font-medium leading-snug text-gray-900 dark:text-white">
                    {quiz.name || quiz.topic}
                  </h1>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span
                      className={`${chip} border capitalize ${DIFFICULTY_CHIP[quiz.difficulty] ?? DIFFICULTY_CHIP.easy}`}
                    >
                      {quiz.difficulty}
                    </span>
                    {quiz.maxTrials > 0 && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        Trial {trial} of {quiz.maxTrials}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div
                className="zg-rise mt-5 grid grid-cols-3 divide-x divide-gray-200 rounded-lg border border-gray-200 dark:divide-white/10 dark:border-white/10"
                style={{ animationDelay: "80ms" }}
              >
                {stats.map((s) => (
                  <div key={s.label} className="px-2 py-3 text-center">
                    <p className="text-lg font-semibold tabular-nums leading-tight text-gray-900 dark:text-white">
                      {s.value}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{s.label}</p>
                  </div>
                ))}
              </div>

              <ul className="mt-5 space-y-3.5">
                {rules.map((rule, i) => (
                  <li
                    key={rule.title}
                    className="zg-rise flex items-start gap-3"
                    style={{ animationDelay: `${140 + i * 50}ms` }}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        rule.amber
                          ? "bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200/70 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20"
                          : "bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-300"
                      }`}
                    >
                      <rule.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 pt-px">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{rule.title}</p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">{rule.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-4 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex h-10 flex-1 sm:h-11 items-center justify-center rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-raised dark:text-gray-300 dark:hover:border-white/20 dark:hover:bg-raised dark:hover:text-white"
              >
                Go back
              </button>
              <button
                type="button"
                autoFocus
                onClick={onStart}
                className="group inline-flex h-10 flex-1 sm:h-11 items-center justify-center gap-2 rounded-lg bg-gray-900 text-sm font-medium text-white shadow-sm transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
              >
                <Play className="h-4 w-4 fill-current transition-transform duration-200 group-hover:translate-x-0.5" />
                Start quiz
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Question ────────────────────────────────────────────────────────────────

const sectionVariants: Variants = {
  enter: { opacity: 0, x: 24 },
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.28,
      ease: EASE_OUT,
      staggerChildren: 0.035,
      delayChildren: 0.04,
    },
  },
  exit: { opacity: 0, x: -16, transition: { duration: 0.14, ease: "easeIn" } },
};

const itemVariants: Variants = {
  enter: { opacity: 0, y: 10 },
  center: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_OUT } },
};

function QuestionView({
  quiz,
  index,
  userAnswers,
  timeLeft,
  warnings,
  isSubmitting,
  submitFailed,
  onRetry,
  onSelect,
  onNext,
  onExit,
}: {
  quiz: PracticeQuiz;
  index: number;
  userAnswers: Record<string, string>;
  timeLeft: number;
  warnings: number;
  isSubmitting: boolean;
  submitFailed: boolean;
  onRetry: () => void;
  onSelect: (questionId: string, key: string) => void;
  onNext: () => void;
  onExit: () => void;
}) {
  const questions = quiz.questions ?? [];
  const question = questions[index];
  const total = questions.length;
  const isLast = index === total - 1;
  const answer = userAnswers[question.questionId] || "";
  const isMultiSelect = quiz.difficulty === "god" && !!question.isMultiSelect;
  const selected = new Set(answer.split(",").filter(Boolean));
  const keyRange = `${question.options[0]?.key ?? "A"}–${question.options[question.options.length - 1]?.key ?? "D"}`;
  const nextLabel = isLast ? (
    <>
      <Check className="h-4 w-4" />
      Finish quiz
    </>
  ) : (
    <>
      Next question
      <ArrowRight className="h-4 w-4 transition-transform duration-200" />
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b border-gray-200 dark:border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 pt-3 sm:gap-3 sm:px-6 sm:pt-4">
          <button
            type="button"
            onClick={onExit}
            data-quiz-leave
            aria-label="Leave quiz"
            title="Leave quiz"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-500 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm sm:text-[15px] font-medium leading-snug text-gray-900 dark:text-white">
              {quiz.name || quiz.topic}
            </p>
            <p className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
              Question {index + 1} of {total}
            </p>
          </div>
          <AnimatePresence>
            {warnings > 0 && (
              <motion.span
                key={warnings}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1, x: [0, -3, 3, -2, 2, 0] }}
                transition={{
                  type: "spring",
                  stiffness: 520,
                  damping: 24,
                  x: { duration: 0.35, delay: 0.1 },
                }}
                className={`${chip} shrink-0 border border-red-200 bg-red-50 tabular-nums text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400`}
                title={`${warnings} of ${MAX_WARNINGS} warnings for leaving the tab`}
              >
                <AlertTriangle className="h-3 w-3" />
                {warnings}/{MAX_WARNINGS}
                <span className="hidden sm:inline">warnings</span>
              </motion.span>
            )}
          </AnimatePresence>
          <TimerRing timeLeft={timeLeft} total={timeFor(quiz, question)} paused={isSubmitting || submitFailed} />
        </div>
        <div className="mx-auto w-full max-w-4xl px-4 pb-3 pt-3 sm:px-6 sm:pb-4">
          <QuizProgress questions={questions} index={index} userAnswers={userAnswers} />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-4 py-6 sm:px-6 sm:py-10">
          <AnimatePresence mode="wait">
            <motion.section
              key={question.questionId}
              variants={sectionVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="my-auto w-full"
              aria-labelledby={`q-${question.questionId}`}
            >
              {isMultiSelect && (
                <motion.p
                  variants={itemVariants}
                  className={`${chip} mb-3 border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400`}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  Select all that apply
                </motion.p>
              )}
              <motion.h2
                variants={itemVariants}
                id={`q-${question.questionId}`}
                className="text-xl font-medium leading-snug tracking-tight text-gray-900 dark:text-white sm:text-2xl"
              >
                {question.text}
              </motion.h2>

              <div
                role={isMultiSelect ? "group" : "radiogroup"}
                aria-labelledby={`q-${question.questionId}`}
                className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 md:auto-rows-fr md:grid-cols-2"
              >
                {question.options.map((option) => (
                  <motion.div key={option.key} variants={itemVariants}>
                    <OptionButton
                      questionId={question.questionId}
                      optionKey={option.key}
                      text={option.text}
                      selected={selected.has(option.key)}
                      multi={isMultiSelect}
                      disabled={isSubmitting || submitFailed}
                      onSelect={() => onSelect(question.questionId, option.key)}
                    />
                  </motion.div>
                ))}
              </div>
            </motion.section>
          </AnimatePresence>
        </div>
      </main>

      <footer className="shrink-0 border-t border-gray-200 pb-[env(safe-area-inset-bottom)] dark:border-white/[0.06]">
        {submitFailed ? (
          <div role="alert" className="mx-auto flex min-h-[72px] w-full max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <p className="min-w-0 text-sm text-gray-600 dark:text-gray-300">
              Your answers haven&apos;t been submitted. They&apos;re safe here, so check your connection and try again.
            </p>
            <button type="button" onClick={onRetry} className={`${btnPrimary} !h-10 px-5 sm:!h-11`}>
              Try again
            </button>
          </div>
        ) : (
        <div className="mx-auto flex h-16 w-full sm:h-[72px] max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={onNext}
            disabled={isSubmitting}
            className="inline-flex h-10 items-center rounded-lg px-3 sm:h-11 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white sm:px-4"
          >
            {isLast ? "Skip and finish" : "Skip"}
          </button>

          <p
            className="hidden items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500 lg:flex"
            aria-hidden="true"
          >
            <Kbd>{keyRange}</Kbd> to choose
            <span className="mx-1 text-gray-300 dark:text-gray-700">·</span>
            <Kbd>Enter</Kbd> {isLast ? "to finish" : "for next"}
          </p>

          <button
            type="button"
            onClick={onNext}
            disabled={!answer || isSubmitting}
            className="inline-flex h-10 min-w-[8rem] sm:h-11 sm:min-w-[9.5rem] [&:enabled:hover_svg]:translate-x-0.5 items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 disabled:shadow-none dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200 dark:disabled:bg-white/[0.06] dark:disabled:text-gray-500"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Submitting
              </>
            ) : (
              nextLabel
            )}
          </button>
        </div>
        )}
      </footer>
    </div>
  );
}

function OptionButton({
  questionId,
  optionKey,
  text,
  selected,
  multi,
  disabled,
  onSelect,
}: {
  questionId: string;
  optionKey: string;
  text: string;
  selected: boolean;
  multi: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      data-quiz-option
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      aria-keyshortcuts={optionKey}
      disabled={disabled}
      onClick={onSelect}
      className={`group relative flex h-full min-h-16 w-full items-center gap-3.5 rounded-xl border bg-white px-4 py-3.5 text-left transition-[border-color,background-color,transform] duration-200 dark:bg-surface sm:px-5 sm:py-4 [@media(hover:hover)]:hover:-translate-y-0.5 ${
        selected
          ? "border-transparent"
          : "border-gray-200 dark:border-white/10 [@media(hover:hover)]:hover:border-gray-400 dark:[@media(hover:hover)]:hover:border-white/25"
      }`}
    >
      {/* The selection ring: for one-answer questions it glides from the old choice to the new one */}
      <AnimatePresence initial={false}>
        {selected && (
          <motion.span
            layoutId={multi ? undefined : `quiz-choice-${questionId}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              type: "spring",
              stiffness: 560,
              damping: 40,
              opacity: { duration: 0.15 },
            }}
            className="pointer-events-none absolute -inset-px rounded-xl border-2 border-gray-900 bg-gray-50 dark:border-white dark:bg-white/[0.04]"
          />
        )}
      </AnimatePresence>

      <motion.span
        animate={{ scale: selected ? [1, 1.14, 1] : 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
        className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-semibold transition-colors duration-200 ${
          selected
            ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
            : "bg-gray-100 text-gray-500 group-hover:text-gray-700 dark:bg-white/[0.06] dark:text-gray-400 dark:group-hover:text-gray-200"
        }`}
      >
        {multi && selected ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            />
          </svg>
        ) : (
          optionKey
        )}
      </motion.span>
      <span
        className={`relative text-[15px] font-medium leading-snug transition-colors duration-200 sm:text-base ${
          selected ? "text-gray-900 dark:text-white" : "text-gray-700 dark:text-gray-200"
        }`}
      >
        {text}
      </span>
    </button>
  );
}

/**
 * One segment per question: answered ones dark, skipped ones faint, the current one filled as you
 * arrive. Past 30 questions the segments would get too thin, so it becomes one bar.
 */
function QuizProgress({
  questions,
  index,
  userAnswers,
}: {
  questions: PracticeQuizQuestion[];
  index: number;
  userAnswers: Record<string, string>;
}) {
  const total = questions.length;
  const progressProps = {
    role: "progressbar" as const,
    "aria-label": "Quiz progress",
    "aria-valuemin": 1,
    "aria-valuemax": total,
    "aria-valuenow": index + 1,
  };

  if (total > 30) {
    return (
      <div {...progressProps} className="h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-white/[0.08]">
        <div
          className="h-full origin-left rounded-full bg-gray-900 transition-transform duration-500 ease-out dark:bg-white"
          style={{ transform: `scaleX(${(index + 1) / total})` }}
        />
      </div>
    );
  }

  return (
    <div {...progressProps} className="flex gap-1">
      {questions.map((q, i) => {
        const skipped = i < index && !userAnswers[q.questionId];
        return (
          <span key={q.questionId} className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-white/[0.08]">
            <span
              className={`block h-full origin-left rounded-full transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                skipped ? "bg-gray-300 dark:bg-white/25" : "bg-gray-900 dark:bg-white"
              }`}
              style={{ transform: `scaleX(${i <= index ? 1 : 0})` }}
            />
          </span>
        );
      })}
    </div>
  );
}

/**
 * Seconds left, inside a ring that drains with them. Amber in the last third, red in the last five
 * seconds, where each tick gives a small bump. A new question refills the ring quickly.
 */
function TimerRing({ timeLeft, total, paused }: { timeLeft: number; total: number; paused: boolean }) {
  const r = 17;
  const circumference = 2 * Math.PI * r;
  const shown = Math.max(0, timeLeft);
  const fraction = total > 0 ? Math.min(1, shown / total) : 0;
  const low = shown <= 5;
  const warn = !low && shown <= Math.ceil(total / 3);
  const refilling = shown >= total;
  const controls = useAnimationControls();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (low && !paused && !reduceMotion)
      controls.start({
        scale: [1.1, 1],
        transition: { duration: 0.3, ease: EASE_OUT },
      });
  }, [shown, low, paused, reduceMotion, controls]);

  let tone = "text-gray-900 dark:text-white";
  if (low) tone = "text-red-500";
  else if (warn) tone = "text-amber-500";

  return (
    <motion.div
      animate={controls}
      role="timer"
      aria-label={`${shown} seconds left`}
      className={`relative flex h-11 w-11 shrink-0 items-center justify-center transition-colors duration-300 ${tone}`}
    >
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="3" className="stroke-gray-200 dark:stroke-white/10" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          style={{
            transition: refilling
              ? "stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "stroke-dashoffset 1s linear",
          }}
        />
      </svg>
      <span className="relative h-5 overflow-hidden text-sm font-semibold tabular-nums leading-5">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={shown}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="block"
          >
            {shown}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-gray-200 bg-white px-1.5 font-sans text-[11px] font-medium text-gray-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-gray-400">
      {children}
    </kbd>
  );
}

// ─── Result ──────────────────────────────────────────────────────────────────

/** Counts from 0 up to the target with an ease-out, after a short delay */
function useCountUp(target: number, duration = 800, delay = 0) {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? target : 0);
  useEffect(() => {
    if (reduceMotion || target === 0) {
      setValue(target);
      return;
    }
    let frame = 0;
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    const timer = setTimeout(() => (frame = requestAnimationFrame(step)), delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, duration, delay, reduceMotion]);
  return value;
}

function ResultView({
  total,
  answered,
  score,
  pointsEarned,
  endedEarly,
  onInsights,
  onDetails,
}: {
  total: number;
  answered: number;
  score: number;
  pointsEarned: number;
  endedEarly: boolean;
  onInsights: () => void;
  onDetails: () => void;
}) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const shownScore = useCountUp(score, 900, 250);
  const shownPct = useCountUp(pct, 900, 350);
  const shownPoints = useCountUp(pointsEarned, 900, 450);

  let tone = "text-red-500";
  if (pct >= 70) tone = "text-emerald-500";
  else if (pct >= 40) tone = "text-amber-500";
  let [headline, line] = ["Keep practising", "Your results show where to focus on the next try."];
  if (endedEarly)
    [headline, line] = ["Quiz ended early", "You left the tab three times, so it was submitted with the answers you had."];
  else if (pct === 100) [headline, line] = ["Perfect score", "Every answer right. Nicely done."];
  else if (pct >= 80) [headline, line] = ["Great work", "You know this topic well."];
  else if (pct >= 50) [headline, line] = ["Good effort", "Your results show which questions to revisit."];

  const r = 52;
  const stats = [
    { label: "Accuracy", value: `${shownPct}%` },
    { label: "Answered", value: `${answered}/${total}` },
  ];

  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
      <div className="m-auto w-full max-w-md px-4 py-8">
        <div className="relative">
          <QuizProps layout="result" />
          <div className="zg-dialog relative z-10 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface">
            <div className="flex flex-col items-center px-5 pb-5 pt-7 text-center sm:px-6 sm:pt-8">
              <div className={`relative h-32 w-32 ${tone}`}>
                <svg viewBox="0 0 128 128" className="absolute inset-0 -rotate-90" aria-hidden="true">
                  <circle
                    cx="64"
                    cy="64"
                    r={r}
                    fill="none"
                    strokeWidth="8"
                    className="stroke-gray-100 dark:stroke-white/[0.06]"
                  />
                  {score > 0 && (
                    <motion.circle
                      cx="64"
                      cy="64"
                      r={r}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="8"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: score / total }}
                      transition={{
                        duration: 0.9,
                        delay: 0.25,
                        ease: EASE_OUT,
                      }}
                    />
                  )}
                </svg>
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center"
                  aria-label={`${score} out of ${total} correct`}
                >
                  <span className="text-3xl font-semibold tabular-nums leading-none text-gray-900 dark:text-white">
                    {shownScore}
                  </span>
                  <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">of {total} correct</span>
                </div>
              </div>

              <h1
                className="zg-rise mt-5 text-xl font-medium text-gray-900 dark:text-white"
                style={{ animationDelay: "120ms" }}
              >
                {headline}
              </h1>
              <p
                className="zg-rise mt-1.5 max-w-xs text-sm leading-relaxed text-gray-500 dark:text-gray-400"
                style={{ animationDelay: "170ms" }}
              >
                {line}
              </p>

              <div
                className="zg-rise mt-6 grid w-full grid-cols-3 divide-x divide-gray-200 rounded-lg border border-gray-200 dark:divide-white/10 dark:border-white/10"
                style={{ animationDelay: "220ms" }}
              >
                {stats.map((s) => (
                  <div key={s.label} className="px-2 py-3">
                    <p className="text-lg font-semibold tabular-nums leading-tight text-gray-900 dark:text-white">
                      {s.value}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{s.label}</p>
                  </div>
                ))}
                <div className="px-2 py-3">
                  <p
                    className={`flex items-center justify-center gap-1 text-lg font-semibold tabular-nums leading-tight ${
                      pointsEarned > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-gray-900 dark:text-white"
                    }`}
                  >
                    +{shownPoints}
                    <CurrencyIcon size={15} />
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Coins</p>
                </div>
              </div>
              {pointsEarned === 0 && (
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                  You can earn coins on 2 practice quizzes a day, for your first 3 tries at each.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-4 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
              <button
                type="button"
                onClick={onDetails}
                className="group inline-flex h-10 flex-1 sm:h-11 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-raised dark:text-gray-300 dark:hover:border-white/20 dark:hover:bg-raised dark:hover:text-white"
              >
                <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                All quizzes
              </button>
              <button
                type="button"
                autoFocus
                onClick={onInsights}
                className="inline-flex h-10 flex-1 sm:h-11 items-center justify-center gap-2 rounded-lg bg-gray-900 text-sm font-medium text-white shadow-sm transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
              >
                <BarChart2 className="h-4 w-4" />
                See results
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
