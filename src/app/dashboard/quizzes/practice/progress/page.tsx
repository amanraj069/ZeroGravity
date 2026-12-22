"use client";

import { useCredits, useRefreshCredits } from "@/hooks/useCredits";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { InsightSkeleton, PracticeProgressSkeleton } from "@/components/quizzes/PracticeProgressSkeleton";
import { getPracticeAnalytics, getCategoryInsights } from "@/services/practiceQuizService";
import { getPracticeQuizzes } from "@/services/practiceQuizService";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { motion } from "framer-motion";
import { RefreshCw, Sparkles, BarChart2, Target, Trophy, Layers, Activity } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import { BackButton } from "@/components/BackButton";
import { useNavigateTo } from "@/lib/useNavigateTo";
import SlidingTabs from "@/components/ui/SlidingTabs";
import AiButton from "@/components/ui/AiButton";
import { btnIcon, btnPrimary, card, cardPad, field, metaText, pageContainer, pageMain, sectionTitle } from "@/lib/ui";
import { shortDate } from "@/lib/dates";

/**
 * Practice progress for one category at a time (tabs in the title row), as one bento grid laid
 * out like the earlier page:
 *
 *   [ insights: the AI summary and Improve this category | topic mastery              ]
 *   [ score per trial                        ][ stats: attempts, average accuracy,    ]
 *   [                                        ][ best attempt, quizzes taken (rows)    ]
 *   [ attempts by category: donut + list  ][ accuracy over trials                    ]
 *
 * Both charts share one quiz filter (shown on each). A row of the category list switches to it.
 *
 * Colour carries meaning only: one three-step accuracy scale (red under 40, amber under 70, green),
 * the same as the quiz page. Charts draw in the text colour, so they follow the theme.
 */

/** The accuracy scale shared with the quiz page */
const tone = (pct: number) => {
  if (pct >= 70) return { bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" };
  if (pct >= 40) return { bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" };
  return { bar: "bg-red-500", text: "text-red-600 dark:text-red-400" };
};

/** Colour of the latest trial against the first: up, down or level */
const trendText = (trend: number) => {
  if (trend > 0) return "text-emerald-600 dark:text-emerald-400";
  if (trend < 0) return "text-red-600 dark:text-red-400";
  return "text-gray-700 dark:text-gray-300";
};

/** How the latest trial compares with the first, in words */
const trendLabel = (trend: number) => {
  if (trend > 0) return `${trend} points above`;
  if (trend < 0) return `${-trend} points below`;
  return "level with";
};

const tooltipStyle = {
  contentStyle: {
    backgroundColor: "#131313",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    color: "#fff",
    fontSize: "12px",
    padding: "8px 10px",
    boxShadow: "0 10px 30px -10px rgba(0,0,0,0.5)",
  },
  itemStyle: { color: "#fff", fontWeight: 500, padding: 0 },
  labelStyle: { color: "#a3a3a3", marginBottom: "4px", fontSize: "12px" },
};

export default function PracticeProgressPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  // Define interfaces for analytics data
  interface AnalyticsAttempt {
    attemptId: string;
    quizId: string;
    quizName: string;
    topic: string;
    category: string;
    score: number;
    totalQuestions: number;
    accuracy: number;
    completedAt: string;
  }

  interface CategoryStat {
    category: string;
    averageAccuracy: number;
    totalAttempts: number;
  }

  interface TopicScore {
    topic: string;
    score: number;
  }

  interface InsightData {
    generalInsight: string;
    shortGeneralInsight?: string;
    topicsToImprove: string[];
    topicScores: TopicScore[];
  }

  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState<{
    attempts: AnalyticsAttempt[];
    categoryStats: CategoryStat[];
  }>({ attempts: [], categoryStats: [] });

  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("General");
  const [selectedTopic, setSelectedTopic] = useState<string>("All");
  const [insightData, setInsightData] = useState<InsightData | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const insightCacheRef = useRef<Record<string, InsightData>>({});
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();

  useEffect(() => {
    const fetchAnalytics = async () => {
      setLoading(true);
      try {
        const response = await getPracticeAnalytics();
        if (response.success) {
          setAnalyticsData(response.data);

          // Fetch user's current practice quizzes to derive categories only
          // from quizzes that are not deleted (`isDeleted: false`).
          let activeCategories: string[] = [];
          try {
            const quizzesRes = await getPracticeQuizzes();
            if (quizzesRes && quizzesRes.success && Array.isArray(quizzesRes.data)) {
              const cats = new Set<string>();
              for (const q of quizzesRes.data) {
                if (q.isDeleted) continue; // skip deleted quizzes
                if (Array.isArray(q.categories) && q.categories.length > 0) {
                  q.categories.forEach((c: string) => cats.add(c));
                } else if (q.topic) {
                  cats.add(q.topic);
                }
              }
              activeCategories = Array.from(cats);
            }
          } catch (err) {
            console.error("Failed to fetch practice quizzes for categories:", err);
          }

          // Fallback: if no active categories found, derive from analytics attempts
          if (activeCategories.length === 0) {
            const uniqueCategories = Array.from(
              new Set(response.data.attempts.map((a: { category: string }) => a.category)),
            );
            activeCategories = uniqueCategories as string[];
          }

          const updatedCategories = activeCategories as string[];
          setCategories(updatedCategories);

          let defaultCategory = selectedCategory;
          if (typeof window !== "undefined") {
            const urlCategory = new URLSearchParams(window.location.search).get("category");
            if (urlCategory && updatedCategories.includes(urlCategory)) {
              defaultCategory = urlCategory;
            }
          }

          // If defaultCategory is not in categories and current selection isn't valid, pick first available
          if (!updatedCategories.includes(defaultCategory) && updatedCategories.length > 0) {
            setSelectedCategory(updatedCategories[0] as string);
          } else {
            setSelectedCategory(defaultCategory);
          }
        } else {
          showToast("Failed to fetch analytics", "error");
        }
      } catch (error) {
        console.error(error);
        showToast("Error loading analytics", "error");
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn) {
      void fetchAnalytics();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, authLoading, router, showToast]);

  // The category on screen, for answers that come back after another one was picked
  const categoryRef = useRef(selectedCategory);
  categoryRef.current = selectedCategory;

  useEffect(() => {
    const category = selectedCategory;
    const onScreen = () => categoryRef.current === category;
    const fetchInsight = async () => {
      if (selectedCategory === "All") {
        setInsightData(null);
        return;
      }

      if (insightCacheRef.current[selectedCategory]) {
        setInsightData(insightCacheRef.current[selectedCategory]);
        setInsightLoading(false);
        return;
      }

      setInsightLoading(true);
      try {
        const res = await getCategoryInsights(category);
        if (res.success) insightCacheRef.current[category] = res.data;
        if (onScreen()) setInsightData(res.success ? res.data : null);
      } catch (err) {
        console.error(err);
        if (onScreen()) setInsightData(null);
      } finally {
        if (onScreen()) setInsightLoading(false);
      }
    };

    if (isLoggedIn) {
      void fetchInsight();
    }
  }, [selectedCategory, isLoggedIn]);

  // A refresh you ask for costs AI credits (the automatic update is free)
  const { data: credits } = useCredits();
  const refreshCredits = useRefreshCredits();
  const insightCost = credits?.costs.categoryInsight ?? 2;

  const handleRefreshInsight = async () => {
    if (selectedCategory === "All") return;
    if (credits && credits.spendable < insightCost) {
      showToast(`Refreshing an insight costs ${insightCost} AI credits. They reset at midnight UTC.`, "error");
      return;
    }

    const category = selectedCategory;
    setInsightLoading(true);
    try {
      const res = await getCategoryInsights(category, true); // forceRefresh = true
      if (res.success) {
        if (categoryRef.current === category) setInsightData(res.data);
        insightCacheRef.current[category] = res.data;
        showToast("Insights refreshed", "success");
        refreshCredits(res.credits, res.creditsSpent);
      } else if (res.status === 429) {
        // Rate limit reached
        showToast(
          res.message || "AI insights can only be refreshed once every 6 hours. Please try again later.",
          "error",
        );
      } else {
        showToast(res.message || "Failed to refresh insights", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Couldn't refresh the insights. Try again.", "error");
    } finally {
      if (categoryRef.current === category) setInsightLoading(false);
    }
  };

  if (loading || authLoading) {
    return <PracticeProgressSkeleton />;
  }

  const { attempts, categoryStats } = analyticsData;
  const filteredAttempts =
    selectedCategory === "All" ? attempts : attempts.filter((a) => a.category === selectedCategory);

  // Get unique quizzes for the selected category (use name with topic fallback)
  const availableQuizzes = Array.from(new Map(filteredAttempts.map((a) => [a.topic, a.quizName || a.topic])).entries()); // [[topic, displayName], ...]

  // Filter by quiz (topic) if one is selected
  const topicFilteredAttempts =
    selectedTopic === "All" ? filteredAttempts : filteredAttempts.filter((a) => a.topic === selectedTopic);

  // Sort by completedAt ascending (oldest first = Trial 1)
  const sortedAttempts = [...topicFilteredAttempts].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
  );

  const chartData = sortedAttempts.map((attempt, index) => ({
    name: `Trial ${index + 1}`,
    date: shortDate(attempt.completedAt),
    accuracy: Math.round(attempt.accuracy),
    score: attempt.score,
    missed: attempt.totalQuestions - attempt.score,
    totalQuestions: attempt.totalQuestions,
    topic: attempt.topic,
    quizName: attempt.quizName || attempt.topic,
  }));

  const categoryStat = categoryStats.find((c) => c.category === selectedCategory);
  const avgAccuracy = Math.round(categoryStat?.averageAccuracy || 0);
  const bestAccuracy = filteredAttempts.length ? Math.round(Math.max(...filteredAttempts.map((a) => a.accuracy))) : 0;
  const quizzesTaken = new Set(filteredAttempts.map((a) => a.topic)).size;
  const first = sortedAttempts[0];
  const last = sortedAttempts[sortedAttempts.length - 1];
  const trend = sortedAttempts.length > 1 ? Math.round(last.accuracy) - Math.round(first.accuracy) : null;

  const improveUrl = () => {
    const scores = [...(insightData?.topicScores ?? [])];
    const weak = scores
      .filter((t) => t.score < 70)
      .map((t) => t.topic)
      .join(", ");
    const byScore = [...scores];
    byScore.sort((a, b) => a.score - b.score);
    const prompt = weak
      ? `I want to strengthen my understanding of ${weak} from the ${selectedCategory} category.`
      : `I want to achieve complete expert mastery in ${selectedCategory}. Give me advanced challenges, focusing especially on ${
          byScore
            .slice(0, 2)
            .map((t) => t.topic)
            .join(" and ") || selectedCategory
        }.`;
    return `/dashboard/goals?tab=daily&aiPlanner=true&style=practical&prompt=${encodeURIComponent(prompt)}`;
  };

  const spinner = <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />;

  // Categories by trials taken; the one being looked at is drawn solid, the rest in fading greys
  const byAttempts = [...categoryStats].sort((a, b) => b.totalAttempts - a.totalAttempts);
  const others = byAttempts.filter((c) => c.category !== selectedCategory).map((c) => c.category);
  const shadeOf = (category: string) =>
    category === selectedCategory ? 0.9 : [0.34, 0.24, 0.16, 0.11][Math.min(others.indexOf(category), 3)];

  // One quiz filter for both charts, shown in each chart's header (in-card size)
  const quizFilter = availableQuizzes.length > 1 && (
    <select
      value={selectedTopic}
      onChange={(e) => setSelectedTopic(e.target.value)}
      aria-label="Quiz"
      className={`${field} !h-8 !w-auto max-w-[9rem] cursor-pointer truncate pr-8 !text-[13px] sm:max-w-[14rem]`}
    >
      <option value="All">All quizzes</option>
      {availableQuizzes.map(([topicKey, displayName]) => (
        <option key={topicKey} value={topicKey}>
          {displayName}
        </option>
      ))}
    </select>
  );

  const stats = [
    { icon: Activity, label: "Attempts", value: filteredAttempts.length },
    {
      icon: Target,
      label: "Average accuracy",
      value: `${avgAccuracy}%`,
    },
    { icon: Trophy, label: "Best attempt", value: `${bestAccuracy}%` },
    { icon: Layers, label: "Quizzes taken", value: quizzesTaken },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-x-hidden bg-transparent text-black dark:text-white">
      <main className={pageMain}>
        <div className={pageContainer}>
          <div className="mb-4 flex flex-col justify-between gap-3 sm:mb-6 sm:gap-4 md:flex-row md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <BackButton />
              <h1 className="truncate text-[22px] font-light text-black dark:text-white sm:text-3xl">Practice progress</h1>
            </div>
            {categories.length > 0 && (
              <SlidingTabs
                tabs={categories.map((cat) => ({ id: cat, label: cat }))}
                active={selectedCategory}
                onChange={(cat) => {
                  setSelectedCategory(cat);
                  setSelectedTopic("All");
                }}
                className="custom-scrollbar md:w-auto md:max-w-[60%]"
              />
            )}
          </div>

          {attempts.length === 0 ? (
            <EmptyState
              icon={BarChart2}
              title="No progress yet"
              description="Finish a practice quiz to see your scores and weak topics here."
              action={
                <button
                  onClick={() => handleNavigate("/dashboard/quizzes?type=practice")}
                  onMouseEnter={() => router.prefetch("/dashboard/quizzes?type=practice")}
                  className={btnPrimary}
                >
                  {navigatingTo === "/dashboard/quizzes?type=practice" ? spinner : "Take a practice quiz"}
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
              {/* AI insights: the widest tile, so it gets more room than the others (28px, wider gutter) */}
              <section className={`${card} zg-rise p-5 sm:p-7 lg:col-span-5`}>
                <div className="mb-5 flex items-center justify-between gap-3 sm:mb-6">
                  <h2 className={`${sectionTitle} flex min-w-0 items-center gap-2`}>
                    <Sparkles className="h-4 w-4 shrink-0 text-gray-400" />
                    <span className="truncate">{selectedCategory} insights</span>
                  </h2>
                  <button
                    type="button"
                    onClick={handleRefreshInsight}
                    disabled={insightLoading}
                    className={`${btnIcon} -my-1 -mr-2`}
                    title={`Refresh insights (${insightCost} AI credits)`}
                    aria-label={`Refresh insights for ${insightCost} AI credits`}
                  >
                    <RefreshCw className={`h-4 w-4 ${insightLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {insightLoading && <InsightSkeleton label={`Reading your ${selectedCategory} results`} />}
                {!insightLoading && (insightData ? (
                  // Laid out for what the server writes: five topics, and a summary sized to fill the
                  // space beside them on a laptop. Phones get the short cut of the same summary.
                  <div className="grid grid-cols-1 gap-7 xl:grid-cols-2 xl:gap-12">
                    <div className="flex min-w-0 flex-col">
                      <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300 sm:hidden">
                        {insightData.shortGeneralInsight || insightData.generalInsight}
                      </p>
                      <p className="hidden text-sm leading-relaxed text-gray-600 dark:text-gray-300 sm:block">
                        {insightData.generalInsight}
                      </p>
                      {/* Level with the last bar beside it */}
                      <div className="mt-5 xl:mt-auto xl:pt-5">
                        <AiButton
                          onClick={() => handleNavigate(improveUrl())}
                          busy={navigatingTo !== null}
                          wrapperClassName="w-fit"
                        >
                          Improve this category
                        </AiButton>
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <h3 className="mb-3 text-sm font-medium text-gray-900 dark:text-white">Topic mastery</h3>
                      {insightData.topicScores?.length ? (
                        <ul className="flex flex-1 flex-col justify-between gap-4">
                          {insightData.topicScores.map((ts, i) => (
                            <li key={ts.topic}>
                              <div className="mb-1.5 flex justify-between gap-4 text-sm">
                                <span className="truncate text-gray-700 dark:text-gray-200">{ts.topic}</span>
                                <span className={`shrink-0 font-medium tabular-nums ${tone(ts.score).text}`}>
                                  {ts.score}%
                                </span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                                <motion.div
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: Math.max(4, ts.score) / 100 }}
                                  transition={{ duration: 0.7, delay: 0.1 + i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                                  className={`h-full origin-left rounded-full ${tone(ts.score).bar}`}
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Not enough answers yet to score topics on their own.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="py-4 text-sm text-gray-500 dark:text-gray-400">
                    Couldn&apos;t write insights for {selectedCategory} right now. Try the refresh button in a while.
                  </p>
                ))}
              </section>

              {/* Score per trial, with the numbers beside it */}
              <ChartCard
                title="Score per trial"
                legend={[
                  ["bg-emerald-500", "Correct"],
                  ["bg-gray-300 dark:bg-white/20", "Missed"],
                ]}
                action={quizFilter}
                className="lg:col-span-3"
                delay={60}
              >
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        className="stroke-gray-200 dark:stroke-white/10"
                      />
                      <XAxis dataKey="name" stroke="#a3a3a3" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="#a3a3a3" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip cursor={{ fill: "rgba(127,127,127,0.08)" }} {...tooltipStyle} />
                      <Bar
                        dataKey="score"
                        stackId="a"
                        fill="#10b981"
                        name="Correct"
                        maxBarSize={28}
                        animationDuration={400}
                      />
                      <Bar
                        dataKey="missed"
                        stackId="a"
                        fill="currentColor"
                        fillOpacity={0.14}
                        name="Missed"
                        maxBarSize={28}
                        radius={[4, 4, 0, 0]}
                        animationDuration={400}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <NoTrials />
                )}
              </ChartCard>

              {/* The numbers as one card of rows (label left, value right), sharing the chart's height */}
              <div className={`${card} zg-rise flex min-w-0 flex-col lg:col-span-2`} style={{ animationDelay: "90ms" }}>
                <div className="flex min-h-8 items-center px-4 pt-4 sm:px-5 sm:pt-5">
                  <h3 className="truncate text-sm font-medium text-gray-900 dark:text-white">{selectedCategory} stats</h3>
                </div>
                <dl className="mt-2 flex flex-1 flex-col divide-y divide-gray-100 pb-1 dark:divide-white/[0.06]">
                  {stats.map((s) => (
                    <div key={s.label} className="flex flex-1 items-center justify-between gap-3 px-4 py-3 sm:px-5">
                      <dt className="flex min-w-0 items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                        <s.icon className="h-4 w-4 shrink-0 text-gray-400" />
                        <span className="truncate">{s.label}</span>
                      </dt>
                      <dd className="shrink-0 text-xl font-semibold tabular-nums leading-tight text-gray-900 dark:text-white">
                        {s.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Attempts by category: a donut of trials per category, and the list that switches */}
              <div
                className={`${card} ${cardPad} zg-rise flex min-w-0 flex-col lg:col-span-2`}
                style={{ animationDelay: "180ms" }}
              >
                <h3 className="mb-4 text-sm font-medium text-gray-900 dark:text-white">Attempts by category</h3>
                {/* Donut beside the list; stacked above it where the tile is narrow (1024-1279px) */}
                <div className="flex flex-1 items-center gap-4 sm:gap-5 lg:flex-col lg:items-stretch lg:justify-center xl:flex-row xl:items-center">
                  <div className="relative h-28 w-28 shrink-0 text-gray-900 dark:text-white sm:h-36 sm:w-36 lg:h-28 lg:w-28 lg:self-center xl:h-36 xl:w-36 xl:self-auto">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={byAttempts}
                          dataKey="totalAttempts"
                          nameKey="category"
                          innerRadius="70%"
                          outerRadius="100%"
                          paddingAngle={byAttempts.length > 1 ? 3 : 0}
                          startAngle={90}
                          endAngle={-270}
                          stroke="none"
                          animationDuration={500}
                        >
                          {byAttempts.map((c) => (
                            <Cell key={c.category} fill="currentColor" fillOpacity={shadeOf(c.category)} />
                          ))}
                        </Pie>
                        <Tooltip
                          {...tooltipStyle}
                          formatter={(value) => [`${value ?? 0} ${value === 1 ? "trial" : "trials"}`, ""]}
                          separator=""
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-lg font-semibold tabular-nums leading-none sm:text-xl">{attempts.length}</span>
                      <span className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                        {attempts.length === 1 ? "trial" : "trials"}
                      </span>
                    </div>
                  </div>
                  <ul className="min-w-0 flex-1 space-y-0.5 lg:flex-none xl:flex-1">
                    {byAttempts.map((c) => {
                      const pct = Math.round(c.averageAccuracy);
                      const active = c.category === selectedCategory;
                      const selectable = categories.includes(c.category);
                      return (
                        <li key={c.category}>
                          <button
                            type="button"
                            disabled={!selectable || active}
                            onClick={() => {
                              setSelectedCategory(c.category);
                              setSelectedTopic("All");
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            title={`${c.category}: ${c.totalAttempts} ${c.totalAttempts === 1 ? "trial" : "trials"}, ${pct}% average`}
                            className="press-none flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors enabled:hover:bg-gray-50 disabled:cursor-default dark:enabled:hover:bg-white/[0.04]"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full bg-current text-gray-900 dark:text-white"
                              style={{ opacity: shadeOf(c.category) }}
                            />
                            <span
                              className={`min-w-0 flex-1 truncate text-sm ${
                                active ? "font-medium text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-300"
                              }`}
                            >
                              {c.category}
                            </span>
                            {/* Phones keep the name and average only */}
                            <span className="hidden shrink-0 text-xs text-gray-500 dark:text-gray-400 sm:inline">
                              {c.totalAttempts} {c.totalAttempts === 1 ? "trial" : "trials"}
                            </span>
                            <span className={`w-9 shrink-0 text-right text-xs font-medium tabular-nums ${tone(pct).text}`}>
                              {pct}%
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              <ChartCard
                title="Accuracy over trials"
                action={quizFilter}
                className="lg:col-span-3"
                delay={210}
                footer={
                  trend !== null && (
                    <p className={`${metaText} mt-3`}>
                      Your latest trial is{" "}
                      <span
                        className={`font-medium ${trendText(trend)}`}
                      >
                        {trendLabel(trend)}
                      </span>{" "}
                      your first{selectedTopic === "All" ? " across these quizzes" : " on this quiz"}.
                    </p>
                  )
                }
              >
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        className="stroke-gray-200 dark:stroke-white/10"
                      />
                      <XAxis
                        dataKey="name"
                        stroke="#a3a3a3"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        padding={{ left: 16, right: 16 }}
                      />
                      <YAxis
                        stroke="#a3a3a3"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        {...tooltipStyle}
                        formatter={(value) => [`${value ?? 0}%`, "Accuracy"]}
                        labelFormatter={(label, payload) =>
                          payload?.[0] ? `${payload[0].payload.date} · ${payload[0].payload.quizName}` : label
                        }
                      />
                      <Line
                        type="monotone"
                        dataKey="accuracy"
                        stroke="currentColor"
                        strokeWidth={2}
                        dot={{ r: 3.5, strokeWidth: 2, fill: "currentColor" }}
                        activeDot={{ r: 5, strokeWidth: 0, fill: "currentColor" }}
                        animationDuration={400}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <NoTrials />
                )}
              </ChartCard>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function ChartCard({
  title,
  legend,
  action,
  footer,
  className = "",
  delay = 0,
  children,
}: {
  title: string;
  legend?: [string, string][];
  action?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <div className={`${card} ${cardPad} zg-rise min-w-0 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-4 flex min-h-8 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <h3 className="truncate text-sm font-medium text-gray-900 dark:text-white">{title}</h3>
          {/* Phones and narrow tiles (1024-1279px) drop the legend; the tooltip names each colour */}
          {legend && (
            <div className="hidden items-center gap-3 sm:flex lg:hidden xl:flex">
              {legend.map(([dot, label]) => (
                <span key={label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <span className={`h-2 w-2 rounded-full ${dot}`} />
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
        {action}
      </div>
      <div className="h-[220px] w-full text-gray-900 dark:text-white sm:h-[240px]">{children}</div>
      {footer}
    </div>
  );
}

function NoTrials() {
  return (
    <div className="flex h-full w-full items-center justify-center text-sm text-gray-500 dark:text-gray-400">
      No trials in this category yet.
    </div>
  );
}
