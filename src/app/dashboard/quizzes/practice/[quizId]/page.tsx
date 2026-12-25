"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Brain,
  ChartColumn,
  CheckCircle2,
  Circle,
  ChevronDown,
  Clock,
  Folder,
  Gauge,
  Lightbulb,
  Lock,
  MinusCircle,
  Play,
  RotateCcw,
  Trophy,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  getPracticeQuizById,
  giveUpPracticeQuiz,
  PracticeQuiz,
  PracticeAttempt,
  PracticeQuizQuestion,
} from "@/services/practiceQuizService";
import { BackButton } from "@/components/BackButton";
import { sideSubtitle } from "@/components/PageHeader";
import { PracticeQuizDetailsSkeleton } from "@/components/quizzes/PracticeQuizDetailsSkeleton";
import { PadlockArt, StopwatchArt } from "@/components/quizzes/QuizArt";
import SlidingTabs from "@/components/ui/SlidingTabs";
import AiButton from "@/components/ui/AiButton";
import { useNavigateTo } from "@/lib/useNavigateTo";
import { clearHandedOffQuiz, handedOffQuiz } from "@/lib/quizHandoff";
import {
  btnPrimary,
  btnSecondary,
  card,
  cardPad,
  chip,
  metaText,
  pageContainer,
  pageMain,
  sectionTitle,
} from "@/lib/ui";

/**
 * One page per practice quiz: what it is, how each trial went, and the answers. It used to be two
 * pages (details, then insights); /insights now redirects here.
 *
 *   header     back, quiz name, generated date, Category insights + Take / Retake (from the first
 *              trial on: before it, the big tile holds the one button there is to press)
 *   overview   one bento grid: the picked trial's ring and counts, the trial picker, best score
 *              and trials left, with questions, time per question, difficulty and topics at its foot
 *   answers    locked until the quiz is given up (padlock card), then a filterable breakdown
 *
 * The old insights page showed an "average time per question" estimated from the score; it was
 * not measured, so it is gone.
 */

const DIFFICULTY_CHIP: Record<string, string> = {
  god: "border-amber-200 bg-amber-100 text-amber-700 dark:border-amber-800/40 dark:bg-amber-900/30 dark:text-amber-400",
  hard: "border-transparent bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  medium: "border-transparent bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  easy: "border-transparent bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
};

const keysOf = (value?: string) =>
  new Set(
    (value ?? "")
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
  );

type Verdict = "correct" | "wrong" | "skipped";

function verdictFor(question: PracticeQuizQuestion, attempt?: PracticeAttempt): Verdict {
  const mine = keysOf(attempt?.userAnswers[question.questionId]);
  if (mine.size === 0) return "skipped";
  const right = keysOf(question.correctKey);
  return [...right].sort((a, b) => a.localeCompare(b)).join(",") === [...mine].sort((a, b) => a.localeCompare(b)).join(",") ? "correct" : "wrong";
}

const formatDate = (iso: string, withYear = true) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });

export default function PracticeQuizPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast, showDialog } = useToast();
  const router = useRouter();
  const params = useParams();
  const quizId = params.quizId as string;

  // Straight from generating it, the quiz is already here and shows without a skeleton
  const [quiz, setQuiz] = useState<PracticeQuiz | null>(() => handedOffQuiz(quizId));
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [loading, setLoading] = useState(!quiz);
  useEffect(clearHandedOffQuiz, []);
  const [selectedAttemptId, setSelectedAttemptId] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate } = useNavigateTo();

  const fetchQuiz = useCallback(async () => {
    try {
      const response = await getPracticeQuizById(quizId);
      if (response.success && response.data) {
        const list: PracticeAttempt[] = [...(response.attempts || [])].sort((a, b) => a.trialNumber - b.trialNumber);
        setQuiz(response.data);
        setAttempts(list);
        // Keep the trial being looked at across a refetch (after unlocking); default to the latest
        setSelectedAttemptId((prev) =>
          list.some((a) => a.attemptId === prev) ? prev : (list[list.length - 1]?.attemptId ?? ""),
        );
      } else {
        showToast(response.message || "Failed to load quiz", "error");
        router.push("/dashboard/quizzes");
      }
    } catch (error) {
      showToast((error as Error).message || "Failed to load quiz", "error");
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

  if (authLoading || loading) return <PracticeQuizDetailsSkeleton />;
  if (!quiz) return null;

  const trialsLeft = quiz.isGivenUp ? 0 : Math.max(0, quiz.maxTrials - attempts.length);
  const canTake = !quiz.isGivenUp && trialsLeft > 0;
  const untaken = canTake && attempts.length === 0;
  const takeUrl = `/dashboard/quizzes/practice/${quizId}/take`;
  const preferredCategory = quiz.categories?.find((c) => c !== "General") || quiz.categories?.[0] || "General";
  const progressUrl = `/dashboard/quizzes/practice/progress?category=${encodeURIComponent(preferredCategory)}`;
  const selectedAttempt = attempts.find((a) => a.attemptId === selectedAttemptId);

  const handleTake = () => {
    if (!canTake) return;
    navigate(takeUrl);
  };

  const handleUnlock = async () => {
    // With trials left, revealing the answers costs them, so ask. Without, there is nothing to lose.
    if (trialsLeft > 0) {
      const confirmed = await showDialog({
        title: "Give up and see the answers?",
        message: `You have ${trialsLeft} ${trialsLeft === 1 ? "trial" : "trials"} left. Seeing the answers ends this quiz, and you can't attempt it again.`,
        confirmLabel: "Give up and unlock",
        variant: "danger",
      });
      if (!confirmed) return;
    }
    setIsUnlocking(true);
    try {
      const response = await giveUpPracticeQuiz(quizId);
      if (response.success) {
        await fetchQuiz();
        showToast("Answers unlocked", "success");
      } else {
        showToast(response.message || "Failed to unlock answers", "error");
      }
    } catch (error) {
      showToast((error as Error).message || "Failed to unlock answers", "error");
    } finally {
      setIsUnlocking(false);
    }
  };

  const spinner = <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />;

  const insightsButton = (
    <AiButton
      onClick={() => navigate(progressUrl)}
      onMouseEnter={() => router.prefetch(progressUrl)}
      busy={navigatingTo === progressUrl}
      wrapperClassName="flex-1 sm:flex-none"
    >
      Category insights
    </AiButton>
  );
  const takeIcon = attempts.length > 0 ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />;
  const takeButton = canTake && (
    <button
      type="button"
      onClick={handleTake}
      onMouseEnter={() => router.prefetch(takeUrl)}
      className={`${btnSecondary} flex-1 sm:flex-none`}
    >
      {navigatingTo === takeUrl ? spinner : takeIcon}
      {attempts.length > 0 ? "Retake" : "Take quiz"}
    </button>
  );

  return (
    <div className="flex flex-1 flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          {/* Title row: one line on wider screens; on phones the two buttons get their own row */}
          <div className="mb-4 sm:mb-6">
            <div className="flex items-center justify-between gap-3 sm:gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <BackButton href="/dashboard/quizzes" />
                <div className="min-w-0">
                  <h1 className="truncate text-[22px] font-light text-black dark:text-white sm:text-3xl">
                    {quiz.name || quiz.topic}
                  </h1>
                  <p className="mt-0.5 truncate text-sm text-gray-600 dark:text-gray-400 sm:hidden">
                    Generated {formatDate(quiz.createdAt)}
                  </p>
                </div>
              </div>
              <p className={sideSubtitle}>Generated {formatDate(quiz.createdAt)}</p>
              {!untaken && (
                <div className="hidden shrink-0 items-center gap-2 sm:flex">
                  {insightsButton}
                  {takeButton}
                </div>
              )}
            </div>
            {!untaken && (
              <div className="mt-3 flex items-center gap-2 sm:hidden">
                {insightsButton}
                {takeButton}
              </div>
            )}
          </div>

          {/* Overview and trials, one bento grid */}
          <QuizBento
            quiz={quiz}
            attempts={attempts}
            selected={selectedAttempt}
            trialsLeft={trialsLeft}
            onSelect={setSelectedAttemptId}
            onTake={handleTake}
            onTakeHover={() => router.prefetch(takeUrl)}
            taking={navigatingTo === takeUrl}
          />

          {/* Answers */}
          <section id="answers" className="mt-6 scroll-mt-24 pb-4 sm:mt-8">
            {quiz.isGivenUp && quiz.questions?.length ? (
              <AnswerReview quiz={quiz} questions={quiz.questions} attempt={selectedAttempt} />
            ) : (
              <>
                <h2 className={`${sectionTitle} mb-3`}>Answers</h2>
                <LockedAnswers trialsLeft={trialsLeft} busy={isUnlocking} onUnlock={handleUnlock} />
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

// ─── Overview ────────────────────────────────────────────────────────────────

const accuracyOf = (a: PracticeAttempt) => (a.totalQuestions > 0 ? Math.round((a.score / a.totalQuestions) * 100) : 0);
/** The accuracy scale used for rings and bars: green from 70%, amber from 40%, red below */
const toneOf = (pct: number) => {
  if (pct >= 70) return { text: "text-emerald-500", bar: "bg-emerald-500" };
  if (pct >= 40) return { text: "text-amber-500", bar: "bg-amber-500" };
  return { text: "text-red-500", bar: "bg-red-500" };
};

const statValue = "text-xl font-semibold tabular-nums leading-tight text-gray-900 dark:text-white sm:text-2xl";
const ofText = "ml-1 text-sm font-normal text-gray-400 dark:text-gray-500";

/** Caption of a bento tile: a 14px icon and a 12px label */
function TileLabel({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <p className={`${metaText} flex items-center gap-1.5`}>
      <Icon className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      {children}
    </p>
  );
}

/**
 * The top of the page as one bento grid (the overview and the trials used to be two sections):
 *
 *   from 1280px  [ picked trial: ring and counts  ][ trial picker ][ best score  ]
 *                [                                ][              ][ trials left ]
 *                [ questions | per question | difficulty | topics                 ]
 *   below        the picked trial across the top, then the picker and the numbers side by side,
 *                the details as a strip (a 2x2 on phones)
 *
 * The row is as tall as the picked trial's tile: the two numbers share one card of rows and the
 * picker's bars take what height is left, so nothing stretches around empty space.
 * Before the first trial the big tile invites you to take the quiz; the others show empty, so the
 * page keeps its shape.
 */
function QuizBento({
  quiz,
  attempts,
  selected,
  trialsLeft,
  onSelect,
  onTake,
  onTakeHover,
  taking,
}: {
  quiz: PracticeQuiz;
  attempts: PracticeAttempt[];
  selected?: PracticeAttempt;
  trialsLeft: number;
  onSelect: (id: string) => void;
  onTake: () => void;
  onTakeHover: () => void;
  taking: boolean;
}) {
  const best = attempts.reduce<PracticeAttempt | null>((b, a) => (!b || a.score > b.score ? a : b), null);
  const times = (quiz.questions ?? []).map((q) => q.timePerQuestion ?? quiz.timePerQuestion);
  const minTime = times.length ? Math.min(...times) : quiz.timePerQuestion;
  const maxTime = times.length ? Math.max(...times) : quiz.timePerQuestion;
  const topics = quiz.categories?.length ? quiz.categories : ["General"];

  const details: { icon: LucideIcon; label: string; value: React.ReactNode }[] = [
    { icon: Brain, label: "Questions", value: quiz.numberOfQuestions },
    { icon: Clock, label: "Per question", value: minTime === maxTime ? `${minTime}s` : `${minTime}–${maxTime}s` },
    {
      icon: Gauge,
      label: "Difficulty",
      value: (
        <span className={`${chip} border capitalize ${DIFFICULTY_CHIP[quiz.difficulty] ?? DIFFICULTY_CHIP.easy}`}>
          {quiz.difficulty}
        </span>
      ),
    },
    {
      icon: Folder,
      label: topics.length === 1 ? "Topic" : "Topics",
      value: (
        <span className="truncate" title={topics.join(", ")}>
          {topics.join(", ")}
        </span>
      ),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {attempts.length === 0 && trialsLeft > 0 ? (
        <FirstTrial
          questions={quiz.numberOfQuestions}
          seconds={times.length ? times.reduce((sum, t) => sum + t, 0) : quiz.numberOfQuestions * quiz.timePerQuestion}
          onTake={onTake}
          onTakeHover={onTakeHover}
          taking={taking}
        />
      ) : (
        <TrialResult attempt={selected} questions={quiz.questions} />
      )}
      <TrialPicker attempts={attempts} maxTrials={quiz.maxTrials} selected={selected} onSelect={onSelect} />

      {/* The two numbers as one card of rows: label over value on phones, side by side from 640px */}
      <div
        className={`${card} zg-rise flex min-w-0 flex-col divide-y divide-gray-100 dark:divide-white/[0.06]`}
        style={{ animationDelay: "90ms" }}
      >
        {[
          {
            icon: Trophy,
            label: "Best score",
            value: best ? (
              <p className={statValue}>
                {best.score}
                <span className={ofText}>of {best.totalQuestions}</span>
              </p>
            ) : (
              <p className={`${statValue} !text-gray-300 dark:!text-gray-600`}>—</p>
            ),
          },
          {
            icon: RotateCcw,
            label: "Trials left",
            // Giving up ends the quiz, so the trials it had left no longer count
            value: quiz.isGivenUp ? (
              <p className="flex items-center gap-1.5 text-sm sm:text-[15px] font-medium leading-7 text-gray-500 dark:text-gray-400 sm:leading-8">
                <Lock className="h-3.5 w-3.5" /> Given up
              </p>
            ) : (
              <p className={statValue}>
                {trialsLeft}
                <span className={ofText}>of {quiz.maxTrials}</span>
              </p>
            ),
          },
        ].map((s) => (
          <div
            key={s.label}
            className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5"
          >
            <TileLabel icon={s.icon}>{s.label}</TileLabel>
            {s.value}
          </div>
        ))}
      </div>

      {/* The quiz itself: what it asks and how long each question gets */}
      <div
        className={`${card} zg-rise col-span-2 grid grid-cols-2 overflow-hidden sm:grid-cols-4 xl:col-span-4`}
        style={{ animationDelay: "150ms" }}
      >
        {details.map((d, i) => (
          <div
            key={d.label}
            className={`${cardPad} min-w-0 border-gray-100 dark:border-white/[0.06] ${i % 2 === 1 ? "border-l" : ""} ${
              i >= 2 ? "border-t sm:border-t-0" : ""
            } ${i === 2 ? "sm:border-l" : ""}`}
          >
            <TileLabel icon={d.icon}>{d.label}</TileLabel>
            <div className="mt-1.5 flex min-h-[22px] min-w-0 items-center text-sm sm:text-[15px] font-medium text-gray-900 dark:text-white">
              {d.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The big tile of a quiz nobody has taken yet: what it asks of you, and the button that starts it */
function FirstTrial({
  questions,
  seconds,
  onTake,
  onTakeHover,
  taking,
}: {
  questions: number;
  seconds: number;
  onTake: () => void;
  onTakeHover: () => void;
  taking: boolean;
}) {
  const minutes = Math.ceil(seconds / 60);
  return (
    <div className={`${card} zg-rise col-span-2 flex items-center gap-4 p-4 sm:gap-6 sm:p-5`}>
      <div className="zg-prop w-[84px] shrink-0 sm:w-[112px]" style={{ "--r": "-6deg" } as React.CSSProperties}>
        <StopwatchArt />
      </div>
      <div className="min-w-0 flex-1">
        <p className={sectionTitle}>Ready when you are</p>
        <p className="mt-1 max-w-sm text-sm leading-relaxed text-gray-500 dark:text-gray-400">
          {questions} questions, {minutes} {minutes === 1 ? "minute" : "minutes"} at most.
        </p>
        <button
          type="button"
          onClick={onTake}
          onMouseEnter={onTakeHover}
          className={`${btnPrimary} mt-3 sm:mt-4 sm:px-5`}
        >
          {taking ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Play className="h-4 w-4 fill-current" />
          )}
          Take quiz
        </button>
      </div>
    </div>
  );
}

/** The big tile: the picked trial's ring, date and points, and its correct / wrong / skipped counts */
function TrialResult({ attempt, questions }: { attempt?: PracticeAttempt; questions?: PracticeQuizQuestion[] }) {
  const r = 50;
  const track = (
    <circle cx="56" cy="56" r={r} fill="none" strokeWidth="6" className="stroke-gray-100 dark:stroke-white/[0.06]" />
  );

  if (!attempt) {
    return (
      <div className={`${card} zg-rise col-span-2 flex items-center gap-5 p-4 sm:gap-6 sm:p-5`}>
        <div className="relative h-24 w-24 shrink-0 sm:h-32 sm:w-32">
          <svg viewBox="0 0 112 112" className="absolute inset-0" aria-hidden="true">
            {track}
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xl font-semibold text-gray-300 dark:text-gray-600">
            —
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-sm sm:text-[15px] font-medium text-gray-900 dark:text-white">No trials yet</p>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-gray-500 dark:text-gray-400">
            You gave up before taking it. The answers are open below.
          </p>
        </div>
      </div>
    );
  }

  const total = attempt.totalQuestions;
  const pct = accuracyOf(attempt);
  const answered = questions
    ? questions.filter((q) => keysOf(attempt.userAnswers[q.questionId]).size > 0).length
    : Object.values(attempt.userAnswers).filter(Boolean).length;
  const skipped = Math.max(0, total - answered);
  const wrong = Math.max(0, total - attempt.score - skipped);
  const counts = [
    { label: "Correct", value: attempt.score, dot: "bg-emerald-500" },
    { label: "Wrong", value: wrong, dot: "bg-red-500" },
    { label: "Skipped", value: skipped, dot: "bg-gray-300 dark:bg-white/25" },
  ];
  const countTiles = counts.map((c) => (
    <div key={c.label} className="min-w-0 rounded-lg bg-gray-50 px-3 py-2 dark:bg-white/[0.03]">
      <p className="text-base font-semibold tabular-nums leading-tight text-gray-900 dark:text-white">{c.value}</p>
      <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-gray-500 dark:text-gray-400">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.dot}`} />
        {c.label}
      </p>
    </div>
  ));

  return (
    <div
      className={`${card} zg-rise col-span-2 grid grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-5 gap-y-4 p-4 sm:gap-x-6 sm:p-5`}
    >
      {/* Ring: 96px on phones, 128px wider, the figure sized to sit well inside the opening */}
      <div className={`relative h-24 w-24 sm:h-32 sm:w-32 ${toneOf(pct).text}`}>
        <svg viewBox="0 0 112 112" className="absolute inset-0 -rotate-90" aria-hidden="true">
          {track}
          {attempt.score > 0 && (
            <motion.circle
              key={attempt.attemptId}
              cx="56"
              cy="56"
              r={r}
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: attempt.score / total }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums leading-none tracking-tight text-gray-900 dark:text-white sm:text-2xl">
            {pct}%
          </span>
          <span className="mt-1 text-[11px] tabular-nums text-gray-500 dark:text-gray-400 sm:text-xs">
            {attempt.score} of {total}
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-sm sm:text-[15px] font-medium text-gray-900 dark:text-white">Trial {attempt.trialNumber}</p>
        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
          {formatDate(attempt.completedAt)}
          {attempt.pointsEarned > 0 && ` · +${attempt.pointsEarned} coins`}
        </p>
        {/* Beside the ring from 640px; under it on phones */}
        <div className="mt-3 hidden grid-cols-3 gap-2 sm:grid">{countTiles}</div>
      </div>

      <div className="col-span-2 grid grid-cols-3 gap-2 sm:hidden">{countTiles}</div>
    </div>
  );
}

/**
 * A bar per trial slot. Taken trials are bars you can pick (the result tile and the answers
 * follow); the ones still left are dashed.
 */
function TrialPicker({
  attempts,
  maxTrials,
  selected,
  onSelect,
}: {
  attempts: PracticeAttempt[];
  maxTrials: number;
  selected?: PracticeAttempt;
  onSelect: (id: string) => void;
}) {
  const slots = Math.max(maxTrials, attempts.length);
  const latest = attempts[attempts.length - 1];
  const previous = attempts[attempts.length - 2];
  const change = previous ? accuracyOf(latest) - accuracyOf(previous) : null;

  return (
    <div className={`${card} zg-rise flex min-w-0 flex-col ${cardPad}`} style={{ animationDelay: "60ms" }}>
      <TileLabel icon={ChartColumn}>Trials</TileLabel>
      {/* The bars take whatever height the row gives the tile */}
      <div role="radiogroup" aria-label="Pick a trial" className="flex flex-1 gap-2 pt-3">
        {Array.from({ length: slots }, (_, i) => {
          const a = attempts[i];
          if (!a) {
            return (
              <div key={`left-${i}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title="Not taken yet">
                <span className="text-[11px] text-transparent">0%</span>
                <span className="min-h-10 w-full flex-1 rounded-md border border-dashed border-gray-300 dark:border-white/15" />
                <span className="text-[11px] text-gray-400 dark:text-gray-500">T{i + 1}</span>
              </div>
            );
          }
          const p = accuracyOf(a);
          const isSel = a.attemptId === selected?.attemptId;
          return (
            <button
              key={a.attemptId}
              type="button"
              role="radio"
              aria-checked={isSel}
              aria-label={`Trial ${a.trialNumber}, ${p}%`}
              onClick={() => onSelect(a.attemptId)}
              className="press-none group flex min-w-0 flex-1 flex-col items-center gap-1.5"
            >
              <span
                className={`text-[11px] font-medium tabular-nums ${isSel ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500"}`}
              >
                {p}%
              </span>
              <span className="flex min-h-10 w-full flex-1 items-end overflow-hidden rounded-md bg-gray-100 dark:bg-white/[0.05]">
                <motion.span
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: Math.max(6, p) / 100 }}
                  transition={{ duration: 0.6, delay: 0.1 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className={`block h-full w-full origin-bottom rounded-md transition-colors ${
                    isSel
                      ? toneOf(p).bar
                      : "bg-gray-300 group-hover:bg-gray-400 dark:bg-white/20 dark:group-hover:bg-white/30"
                  }`}
                />
              </span>
              <span
                className={`text-[11px] ${isSel ? "font-medium text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500"}`}
              >
                T{a.trialNumber}
              </span>
            </button>
          );
        })}
      </div>
      {change !== null && change !== 0 && (
        <p className="mt-2.5 text-xs text-gray-500 dark:text-gray-400">
          <span className={change > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
            {change > 0 ? "Up" : "Down"} {Math.abs(change)}%
          </span>{" "}
          from Trial {previous!.trialNumber}
        </p>
      )}
    </div>
  );
}

// ─── Answers ─────────────────────────────────────────────────────────────────

function LockedAnswers({ trialsLeft, busy, onUnlock }: { trialsLeft: number; busy: boolean; onUnlock: () => void }) {
  const trialWord = trialsLeft === 1 ? "trial" : "trials";
  const text =
    trialsLeft > 0
      ? `You have ${trialsLeft} ${trialWord} left. The answers and their explanations open when you give up, which ends the quiz.`
      : "You've used every trial. Unlock the answers to see how each question works.";
  return (
    <div
      className={`${card} zg-rise flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:gap-5`}
      style={{ animationDelay: "160ms" }}
    >
      <div className="w-14 shrink-0 sm:w-16">
        <PadlockArt />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm sm:text-[15px] font-medium text-gray-900 dark:text-white sm:text-base">Answers are locked</p>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-gray-500 dark:text-gray-400">{text}</p>
      </div>
      <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
        <button
          type="button"
          onClick={onUnlock}
          disabled={busy}
          className={trialsLeft > 0 ? btnSecondary : btnPrimary}
        >
          {busy ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
          {trialsLeft > 0 ? "Give up and unlock" : "Unlock answers"}
        </button>
      </div>
    </div>
  );
}

type Filter = "all" | "wrong" | "skipped";

function AnswerReview({
  quiz,
  questions,
  attempt,
}: {
  quiz: PracticeQuiz;
  questions: PracticeQuizQuestion[];
  attempt?: PracticeAttempt;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  // One question open at a time: opening another closes it
  const [openId, setOpenId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stopFollow = useRef<(() => void) | null>(null);
  useEffect(() => () => stopFollow.current?.(), []);
  const verdicts = useMemo(
    () => new Map(questions.map((q) => [q.questionId, attempt ? verdictFor(q, attempt) : undefined])),
    [questions, attempt],
  );
  const count = (v: Verdict) => questions.filter((q) => verdicts.get(q.questionId) === v).length;
  const shown = questions
    .map((q, i) => ({ q, n: i + 1 }))
    .filter(({ q }) => filter === "all" || verdicts.get(q.questionId) === filter);

  const toggle = (id: string) => {
    stopFollow.current?.();
    stopFollow.current = null;
    if (openId === id) {
      setOpenId(null);
      return;
    }
    const cardEl = listRef.current?.querySelector<HTMLElement>(`[data-qid="${CSS.escape(id)}"]`);
    setOpenId(id);
    if (cardEl) stopFollow.current = followOpening(cardEl);
  };

  return (
    <>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className={sectionTitle}>
          Answers
          {attempt && (
            <span className="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
              Trial {attempt.trialNumber}
            </span>
          )}
        </h2>
        {attempt && (
          <SlidingTabs<Filter>
            tabs={[
              { id: "all", label: "All", badge: questions.length },
              { id: "wrong", label: "Wrong", badge: count("wrong") },
              { id: "skipped", label: "Skipped", badge: count("skipped") },
            ]}
            active={filter}
            onChange={setFilter}
            dense
            className="w-full min-w-0 sm:w-auto"
          />
        )}
      </div>

      {shown.length === 0 ? (
        <div className={`${card} px-5 py-10 text-center`}>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {filter === "wrong" ? "No wrong answers in this trial." : "Nothing skipped in this trial."}
          </p>
        </div>
      ) : (
        <div ref={listRef} className="space-y-2 sm:space-y-2.5">
          {shown.map(({ q, n }, i) => (
            <QuestionReview
              key={q.questionId}
              number={n}
              question={q}
              verdict={verdicts.get(q.questionId)}
              mine={keysOf(attempt?.userAnswers[q.questionId])}
              multi={quiz.difficulty === "god" && (q.correctKey?.includes(",") ?? false)}
              open={openId === q.questionId}
              onToggle={() => toggle(q.questionId)}
              delay={Math.min(i, 8) * 30}
            />
          ))}
        </div>
      )}
    </>
  );
}

/**
 * Opening a question (and closing the one that was open) moves the page for about 300ms. This
 * scrolls along frame by frame: the clicked question stays where it was on screen, then the page
 * moves down just enough for its answers to fit above the bottom edge, never pushing its top under
 * the top bar. A wheel, touch or key press from the reader stops it. Returns a stop function.
 */
function followOpening(cardEl: HTMLElement): () => void {
  const body = cardEl.querySelector<HTMLElement>("[data-q-body]");
  const barBottom = document.querySelector("header[data-app-chrome]")?.getBoundingClientRect().bottom ?? 0;
  const minTop = barBottom + 12;
  const maxBottom = window.innerHeight - 16;
  const startY = window.scrollY;
  const keepTop = Math.max(cardEl.getBoundingClientRect().top, minTop);
  const reduce =
    document.documentElement.classList.contains("reduce-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduce ? 0 : 380; // the answers take 300ms to open
  const start = performance.now();
  let raf = 0;

  // Measured every frame, as the card above may still be closing and this one opening
  const targetY = () => {
    const rect = cardEl.getBoundingClientRect();
    const fullHeight = rect.height + (body ? body.scrollHeight - body.clientHeight : 0);
    const overflow = keepTop + fullHeight - maxBottom;
    const extra = overflow > 0 ? Math.min(overflow, keepTop - minTop) : 0;
    return rect.top + window.scrollY - keepTop + extra;
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("keydown", stop);
  };
  const step = (now: number) => {
    const p = duration ? Math.min(1, (now - start) / duration) : 1;
    const eased = 1 - Math.pow(1 - p, 3);
    window.scrollTo({ top: startY + (targetY() - startY) * eased, behavior: "instant" });
    if (p < 1) raf = requestAnimationFrame(step);
    else stop();
  };
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("keydown", stop);
  raf = requestAnimationFrame(step);
  return stop;
}

const VERDICT_ICON = {
  correct: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
  wrong: <XCircle className="h-5 w-5 text-red-500" />,
  skipped: <MinusCircle className="h-5 w-5 text-gray-300 dark:text-gray-600" />,
};

function QuestionReview({
  number,
  question,
  verdict,
  mine,
  multi,
  open,
  onToggle,
  delay,
}: {
  number: number;
  question: PracticeQuizQuestion;
  verdict?: Verdict;
  mine: Set<string>;
  multi: boolean;
  open: boolean;
  onToggle: () => void;
  delay: number;
}) {
  const right = keysOf(question.correctKey);
  const icon = verdict ? VERDICT_ICON[verdict] : <Circle className="h-5 w-5 text-gray-300 dark:text-gray-600" />;
  const chevron = (
    <ChevronDown
      className={`block h-4 w-4 text-gray-400 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
    />
  );
  return (
    <div data-qid={question.questionId} className={`${card} zg-rise overflow-hidden`} style={{ animationDelay: `${delay}ms` }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="press-none flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.02] sm:px-5 sm:py-4"
      >
        {/* Phones: the icon and the chevron sit in the "Question N" line, so the question gets the full width */}
        <span className="mt-0.5 hidden shrink-0 sm:block">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400 sm:mb-0.5">
            <span className="shrink-0 sm:hidden [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
            Question {number}
            {verdict === "skipped" && <span>· Skipped</span>}
            {multi && (
              <span
                className={`${chip} border border-amber-200 bg-amber-50 !px-1.5 !py-0 text-[11px] text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400`}
              >
                Multi-answer
              </span>
            )}
            <span className="ml-auto sm:hidden">{chevron}</span>
          </span>
          <span className="block text-sm sm:text-[15px] font-medium leading-snug text-gray-900 dark:text-white">
            {question.text}
          </span>
        </span>
        <span className="mt-1 hidden shrink-0 sm:block">{chevron}</span>
      </button>

      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div data-q-body className="overflow-hidden">
          <div className="border-t border-gray-100 px-4 py-4 dark:border-white/[0.06] sm:px-5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {question.options.map((opt) => {
                const isRight = right.has(opt.key);
                const isMine = mine.has(opt.key);
                let tone = "border-gray-200 text-gray-600 dark:border-white/10 dark:text-gray-400";
                let badge = "bg-gray-100 text-gray-500 dark:bg-white/[0.06] dark:text-gray-400";
                if (isRight) {
                  tone =
                    "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200";
                  badge = "bg-emerald-500 text-white";
                } else if (isMine) {
                  tone = "border-red-300 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200";
                  badge = "bg-red-500 text-white";
                }
                return (
                  <div key={opt.key} className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 ${tone}`}>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ${badge}`}
                    >
                      {opt.key}
                    </span>
                    <span className="min-w-0 flex-1 pt-0.5 text-sm font-medium leading-snug">{opt.text}</span>
                    {isMine && <span className="shrink-0 pt-0.5 text-[11px] font-medium opacity-80">Your answer</span>}
                  </div>
                );
              })}
            </div>
            {question.explanation && (
              <div className="mt-3 flex gap-3 rounded-lg bg-gray-50 p-3.5 dark:bg-white/[0.03]">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                <div>
                  <p className="text-xs font-medium text-gray-700 dark:text-gray-300">Why</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    {question.explanation}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
