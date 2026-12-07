"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  getPracticeQuizById,
  giveUpPracticeQuiz,
  PracticeQuiz,
  PracticeAttempt,
} from "@/services/practiceQuizService";
import { BackButton } from "@/components/BackButton";
import { motion } from "framer-motion";
import {
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Clock,
  Target as TargetIcon,
  TrendingUp,
  Sparkles,
  Lock,
  RotateCcw,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { PracticeQuizInsightsSkeleton } from "@/components/quizzes/PracticeQuizInsightsSkeleton";
import { useNavigateTo } from "@/lib/useNavigateTo";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { pageMain, pageContainer } from "@/lib/ui";

export default function PracticeQuizInsightsPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast, showDialog } = useToast();
  const router = useRouter();
  const params = useParams();
  const quizId = params.quizId as string;

  const [quiz, setQuiz] = useState<PracticeQuiz | null>(null);
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUnlocking, setIsUnlocking] = useState(false);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();


  const [selectedAttemptId, setSelectedAttemptId] = useState<string>("");
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);

  const fetchQuizDetails = useCallback(async () => {
    try {
      const response = await getPracticeQuizById(quizId);
      if (response.success && response.data) {
        setQuiz(response.data);
        setAttempts(response.attempts || []);
        if (response.attempts && response.attempts.length > 0) {
          setSelectedAttemptId(
            response.attempts[response.attempts.length - 1].attemptId,
          );
        }
      } else {
        router.push("/dashboard/quizzes");
      }
    } catch {
      router.push("/dashboard/quizzes");
    } finally {
      setLoading(false);
    }
  }, [quizId, router]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn) {
      fetchQuizDetails();
    }
  }, [isLoggedIn, authLoading, fetchQuizDetails, router]);

  const handleUnlockAnswers = async () => {
    const confirmed = await showDialog({
      title: "Give Up and Unlock Answers?",
      message:
        "You still have trials remaining. Unlocking answers will give up this quiz and you won't be able to attempt it again. Are you sure?",
      confirmLabel: "Give Up & Unlock",
      variant: "danger",
    });

    if (!confirmed) return;

    setIsUnlocking(true);
    try {
      const response = await giveUpPracticeQuiz(quizId);
      if (response.success) {
        setLoading(true);
        await fetchQuizDetails();
        showToast("Answers unlocked!", "success");
      } else {
        showToast(response.message || "Failed to unlock answers", "error");
      }
    } catch (error) {
      showToast((error as Error).message || "Error", "error");
    } finally {
      setIsUnlocking(false);
    }
  };

  if (authLoading || loading) return <PracticeQuizInsightsSkeleton />;
  if (!quiz) return null;

  // When not given up, API omits questions entirely
  const answersLocked = !quiz.isGivenUp;
  const totalQuestions = quiz.numberOfQuestions;
  const selectedAttempt = attempts.find(
    (a) => a.attemptId === selectedAttemptId,
  );

  const pieData = selectedAttempt
    ? [
        { name: "Correct", value: selectedAttempt.score, color: "#10b981" },
        {
          name: "Incorrect",
          value: selectedAttempt.totalQuestions - selectedAttempt.score,
          color: "#ef4444",
        },
      ]
    : [];

  const lineData = attempts.map((a) => ({
    name: `Trial ${a.trialNumber}`,
    score: a.score,
    accuracy: Math.round((a.score / a.totalQuestions) * 100),
  }));

  const estimatedAvgTime = selectedAttempt
    ? Math.max(
        5,
        Math.round(
          quiz.timePerQuestion *
            (0.3 +
              (selectedAttempt.score / selectedAttempt.totalQuestions) * 0.4),
        ),
      )
    : 0;

  return (
    <div className="bg-transparent flex-1 flex flex-col">
      <main className={pageMain}>
        <div className={pageContainer}>
          {/* Header */}
          <div className="mb-4 sm:mb-6 flex flex-wrap items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-[180px] order-1">
              <BackButton href={`/dashboard/quizzes/practice/${quizId}`} />
              <div>
                <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white mb-0.5 sm:mb-1">
                  Quiz Insights
                </h1>
                <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
                  {quiz.name || quiz.topic}
                </p>
              </div>
            </div>

            {(() => {
              const preferredCategory =
                quiz.categories?.find((c: string) => c !== "General") ||
                quiz.categories?.[0] ||
                "General";
              const progressUrl = `/dashboard/quizzes/practice/progress?category=${encodeURIComponent(preferredCategory)}`;
              return (
            <div className="relative group shrink-0 order-2 sm:order-3 self-start sm:self-auto mt-0.5 sm:mt-0">
              <div className="ai-glow" aria-hidden />
              <button
                onClick={() => handleNavigate(progressUrl)}
                onMouseEnter={() => router.prefetch(progressUrl)}
                className="relative flex h-9 items-center justify-center gap-1.5 bg-black text-white dark:bg-white dark:text-black px-3 sm:px-3.5 text-[13px] sm:text-sm font-medium rounded-lg hover:bg-gray-900 dark:hover:bg-gray-100 transition-colors whitespace-nowrap disabled:opacity-70"
              >
                {navigatingTo !== null ? (
                  <div className="w-4 h-4 border-2 border-white dark:border-black border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Category AI insights</span>
                <span className="sm:hidden">AI Insights</span>
              </button>
            </div>
              );
            })()}

            {attempts.length > 1 && (
              <SlidingTabs
                tabs={attempts.map((a) => ({ id: a.attemptId, label: `Trial #${a.trialNumber}` }))}
                active={selectedAttemptId}
                onChange={setSelectedAttemptId}
                className="order-3 sm:order-2 sm:w-auto"
              />
            )}
          </div>

          {/* No attempts state */}
          {!selectedAttempt ? (
            <div className="bg-white dark:bg-[#1a1a1a] p-6 sm:p-8 rounded-xl text-center border border-gray-100 dark:border-white/15">
              <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
              <h2 className="text-lg font-medium text-black dark:text-white">
                No Attempts Found
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
                You gave up without making any attempts.
              </p>
              {quiz.questions && (
                <div className="mt-6 space-y-3 text-left">
                  {quiz.questions.map((q, i) => (
                    <div
                      key={q.questionId}
                      className="p-4 bg-gray-50 dark:bg-[#252525]/50 rounded-lg border border-gray-100 dark:border-white/15"
                    >
                      <p className="text-[15px] sm:text-base font-medium leading-snug text-black dark:text-white mb-2">
                        {i + 1}. {q.text}
                      </p>
                      <p className="text-sm text-green-600 dark:text-green-400 font-medium">
                        Correct Answer:{" "}
                        {q.options.find((o) => o.key === q.correctKey)?.text}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 bg-white dark:bg-[#1a1a1a] p-3 rounded-lg">
                        {q.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-6">
              {/* Analytics Dashboard */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                <div className="md:col-span-2 grid grid-cols-[40%_60%] md:grid-cols-2 gap-0 md:gap-4 bg-white dark:bg-[#151515] md:bg-transparent md:dark:bg-transparent rounded-xl border border-gray-100 dark:border-white/10 md:border-none shadow-sm md:shadow-none p-4 sm:p-5 md:p-0">
                  {/* Main Stats Card */}
                  <div className="flex flex-col justify-center pr-3 sm:pr-4 border-r border-gray-100 dark:border-white/10 md:border-none md:bg-white md:dark:bg-[#151515] md:rounded-xl md:p-5 md:px-5 md:border md:dark:border-white/10 md:shadow-sm md:h-full md:justify-between">
                    <div className="hidden md:block">
                      <h2 className="text-base font-medium text-black dark:text-white mb-1">
                        Attempt Summary
                      </h2>
                      <p className="text-gray-500 dark:text-gray-400 text-xs mb-0 sm:mb-4">
                        {new Date(
                          selectedAttempt.completedAt,
                        ).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex flex-col gap-4 mt-0 md:mt-4 h-full md:h-auto justify-center">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium tracking-wider sm:tracking-widest uppercase mb-1 md:mb-0 flex items-center gap-1.5">
                          <TargetIcon className="w-3.5 h-3.5" /> Accuracy
                        </p>
                        <div className="flex items-baseline gap-1 mt-auto md:mt-0">
                          <span className="text-xl sm:text-2xl font-semibold text-black dark:text-white leading-none">
                            {selectedAttempt.score}
                          </span>
                          <span className="text-xs sm:text-sm font-medium text-gray-400 dark:text-gray-500">
                            / {selectedAttempt.totalQuestions}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col pt-4 border-t border-gray-100 dark:border-white/10 md:flex-row md:items-center md:justify-between">
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium tracking-wider sm:tracking-widest uppercase mb-1 md:mb-0 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" /> Avg Time / Q
                        </p>
                        <div className="flex items-baseline gap-1 mt-auto md:mt-0">
                          <span className="text-xl sm:text-2xl font-semibold text-black dark:text-white leading-none">
                            {estimatedAvgTime}
                          </span>
                          <span className="text-xs sm:text-sm font-medium text-gray-400 dark:text-gray-500 ml-1">
                            secs
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Accuracy Chart */}
                  <div className="flex flex-col items-center justify-center pl-2 sm:pl-4 md:bg-white md:dark:bg-[#151515] md:rounded-xl md:p-5 md:px-5 md:border md:dark:border-white/10 md:shadow-sm md:min-h-[280px]">
                    <h3 className="hidden md:block text-base font-medium text-black dark:text-white w-full text-left mb-4">
                      Accuracy Ratio
                    </h3>
                    <div className="w-full min-h-[140px] md:h-full md:min-h-[180px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius="55%"
                            outerRadius="85%"
                            paddingAngle={5}
                            dataKey="value"
                            stroke="none"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: "none",
                              background: "#1c1c21",
                              color: "#fff",
                              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                            }}
                            itemStyle={{ color: "#fff" }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex gap-2 sm:gap-4 justify-between md:justify-center w-full md:w-auto text-[11px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 mt-2 px-1 md:px-0">
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        <div className="w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full bg-emerald-500"></div>
                        Correct
                      </div>
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        <div className="w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full bg-red-500"></div>
                        Incorrect
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progression Chart */}
                <div className="bg-white dark:bg-[#151515] rounded-xl p-4 sm:p-5 border border-gray-100 dark:border-white/10 shadow-sm flex flex-col items-center justify-center min-h-[240px] sm:min-h-[280px]">
                  <h3 className="text-base font-medium text-black dark:text-white w-full text-left mb-4">
                    Attempt Progression
                  </h3>
                  <div className="w-full h-full min-h-[160px] sm:min-h-[180px]">
                    {attempts.length > 1 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={lineData}
                          margin={{ top: 5, right: 5, bottom: 5, left: -20 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#404040"
                            vertical={false}
                            opacity={0.3}
                          />
                          <XAxis
                            dataKey="name"
                            stroke="#737373"
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                            padding={{ left: 30, right: 30 }}
                          />
                          <YAxis
                            stroke="#737373"
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                            domain={[0, totalQuestions]}
                            allowDecimals={false}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: "none",
                              background: "#1c1c21",
                              color: "#fff",
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="score"
                            stroke="#6366f1"
                            strokeWidth={3}
                            dot={{ r: 4, strokeWidth: 2, fill: "#15151a" }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-400 text-xs sm:text-sm flex-col gap-2">
                        <TrendingUp className="w-6 h-6 sm:w-8 sm:h-8 opacity-20" />
                        <span className="text-center">
                          Take another trial to see progression
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Detailed Breakdown — only rendered when answers are unlocked (questions present) */}
              {!answersLocked && quiz.questions && (
                <div className="space-y-2 sm:space-y-3 pt-2 pb-4 sm:pb-8">
                  <h3 className="text-base font-medium text-black dark:text-white mb-3 px-1">
                    Detailed Breakdown
                  </h3>
                  {quiz.questions.map((question, index) => {
                    const userAnswerKey =
                      selectedAttempt.userAnswers[question.questionId] || "";
                    // GOD mode: correctKey is a comma-joined sorted string e.g. "A,C"
                    const isGodQuestion =
                      quiz.difficulty === "god" &&
                      question.correctKey?.includes(",");
                    const correctKeys = new Set(
                      question.correctKey
                        ? question.correctKey
                            .split(",")
                            .map((k) => k.trim())
                            .filter(Boolean)
                        : [],
                    );
                    const userKeys = new Set(
                      userAnswerKey
                        ? userAnswerKey
                            .split(",")
                            .map((k) => k.trim())
                            .filter(Boolean)
                        : [],
                    );
                    // Correct only if sets are identical (all-or-nothing for GOD, exact match for others)
                    const isCorrect = question.correctKey
                      ? [...correctKeys].sort().join(",") ===
                          [...userKeys].sort().join(",") && userKeys.size > 0
                      : false;
                    const isUnanswered = userKeys.size === 0;
                    const isExpanded = expandedQuestion === question.questionId;

                    return (
                      <div
                        key={question.questionId}
                        className={`bg-white dark:bg-[#151515] rounded-xl border transition-colors overflow-hidden ${
                          isCorrect
                            ? "border-green-100 dark:border-green-900/30"
                            : isUnanswered
                              ? "border-gray-100 dark:border-white/10"
                              : "border-red-100 dark:border-red-900/30"
                        }`}
                      >
                        <button
                          onClick={() =>
                            setExpandedQuestion(
                              isExpanded ? null : question.questionId,
                            )
                          }
                          className="w-full p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 text-left"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="mt-0.5 shrink-0">
                              {isCorrect ? (
                                <CheckCircle className="w-5 h-5 text-green-500" />
                              ) : isUnanswered ? (
                                <div className="w-5 h-5 rounded-full border-2 border-gray-300 dark:border-gray-600" />
                              ) : (
                                <XCircle className="w-5 h-5 text-red-500" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1 block">
                                  Question {index + 1}
                                </span>
                                {isGodQuestion && (
                                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40 mb-1">
                                    {" "}
                                    Multi-answer
                                  </span>
                                )}
                              </div>
                              <p className="text-sm sm:text-[15px] font-medium text-black dark:text-white leading-snug">
                                {question.text}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-gray-400">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </div>
                        </button>

                        <div
                          className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                        >
                          <div className="overflow-hidden">
                            <div className="border-t border-gray-100 dark:border-white/10 bg-gray-50/30 dark:bg-[#151515]/50 px-4 sm:px-5 py-3 sm:py-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mb-3 sm:mb-4">
                                {question.options.map((opt) => {
                                  const isSelected = userKeys.has(opt.key);
                                  const isActualCorrect = correctKeys.has(
                                    opt.key,
                                  );
                                  let optionClass =
                                    "border-gray-200 dark:border-white/10 bg-white dark:bg-[#1a1a1a] text-gray-600 dark:text-gray-400";
                                  if (isActualCorrect) {
                                    optionClass =
                                      "border-green-500 bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400";
                                  } else if (isSelected && !isActualCorrect) {
                                    optionClass =
                                      "border-red-500 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400";
                                  }
                                  return (
                                    <div
                                      key={opt.key}
                                      className={`p-3 rounded-lg border flex items-start gap-2 sm:gap-3 ${optionClass}`}
                                    >
                                      <span
                                        className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md flex items-center justify-center text-[11px] sm:text-xs font-bold shrink-0 ${
                                          isActualCorrect
                                            ? "bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200"
                                            : isSelected
                                              ? "bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200"
                                              : "bg-gray-100 text-gray-500 dark:bg-[#1a1a1a] dark:text-gray-400"
                                        }`}
                                      >
                                        {opt.key}
                                      </span>
                                      <span className="text-[13px] sm:text-sm font-medium pt-0.5">
                                        {opt.text}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30 rounded-lg p-3 sm:p-4">
                                <h4 className="text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider mb-1.5">
                                  Explanation
                                </h4>
                                <p className="text-blue-900 dark:text-blue-100/80 text-[13px] sm:text-sm leading-relaxed">
                                  {question.explanation}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Unlock Answers CTA — shown only when answers are still locked */}
              {answersLocked && (
                <motion.div
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="pb-3 sm:pb-8"
                >
                  <div className="bg-white dark:bg-[#151515] rounded-xl border border-amber-200 dark:border-amber-800/40 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900 dark:text-white mb-0.5">
                          Answers are locked
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                          You still have trials remaining. Give up to reveal the
                          correct answers and full explanations.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                      <button
                        onClick={() => router.push(`/dashboard/quizzes/practice/${quizId}`)}
                        className="shrink-0 flex h-9 items-center gap-1.5 px-3.5 bg-gray-100 dark:bg-[#1a1a1a] hover:bg-gray-200 dark:hover:bg-[#1a1a1a] text-gray-900 dark:text-white border border-gray-200 dark:border-white/10 text-sm font-medium rounded-lg transition-colors w-full sm:w-auto justify-center"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Retake Quiz
                      </button>
                      <button
                        onClick={handleUnlockAnswers}
                        disabled={isUnlocking}
                        className="shrink-0 flex h-9 items-center gap-1.5 px-3.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors w-full sm:w-auto justify-center"
                      >
                        <Lock className="w-4 h-4" />
                        {isUnlocking ? "Unlocking..." : "Unlock Answers"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
