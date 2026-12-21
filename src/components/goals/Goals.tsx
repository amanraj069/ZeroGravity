"use client";

import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import {
  Target,
  CheckCircle,
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import AddGoalForm from "./AddGoalForm";
import GoalPlannerModal from "./GoalPlannerModal";
import DailyTasks from "./DailyTasks";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/lib/preferences";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/contexts/ToastContext";
import { useGoals, useToggleGoalCompletion, useToggleMilestoneCompletion, useDeleteGoal, useCreateGoal, useUpdateGoal } from "@/hooks/useGoals";
import { Goal, CreateGoalData, GoalDraft, UpdateGoalData } from "@/services/goalsService";
import GoalsSkeleton from "./GoalsSkeleton";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { btnPrimary, emptyTitle, chip, chipTone, priorityChip } from "@/lib/ui";

type FilterType =
  | "current"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "all";
type ViewType = "daily-tasks" | "goals";

// Helper function to check if a goal is overdue (past target date and not completed)
const isGoalOverdue = (goal: Goal): boolean => {
  if (goal.completed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const targetDate = new Date(goal.targetDate);
  targetDate.setHours(0, 0, 0, 0);
  return targetDate < today;
};

// Card background and border for a goal, by completion, overdue state and priority
const goalCardClass = (goal: Goal, mounted: boolean): string => {
  if (goal.completed) {
    return "bg-gray-50/50 dark:bg-[#1a1a1a]/50 border border-gray-200 dark:border-white/15";
  }
  if (mounted && isGoalOverdue(goal)) {
    return "bg-red-50/40 dark:bg-red-950/30 border-2 border-dashed border-red-400 dark:border-red-600";
  }
  if (goal.priority === "high") {
    return "bg-red-50/30 dark:bg-red-950/20 border border-red-100 dark:border-red-900/50";
  }
  if (goal.priority === "medium") {
    return "bg-amber-50/30 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/50";
  }
  return "bg-emerald-50/30 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50";
};

// Helper function to check if a goal is current (within the current period)
const isGoalCurrent = (goal: Goal): boolean => {
  const today = new Date();
  const targetDate = new Date(goal.targetDate);

  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const currentQuarter = Math.floor(currentMonth / 3);

  // Get the start of the current week (Monday)
  const currentWeekStart = new Date(today);
  const dayOfWeek = today.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  currentWeekStart.setDate(today.getDate() + diff);
  currentWeekStart.setHours(0, 0, 0, 0);

  const currentWeekEnd = new Date(currentWeekStart);
  currentWeekEnd.setDate(currentWeekStart.getDate() + 6);
  currentWeekEnd.setHours(23, 59, 59, 999);

  switch (goal.category) {
    case "weekly":
      return targetDate >= currentWeekStart && targetDate <= currentWeekEnd;
    case "monthly":
      return (
        targetDate.getFullYear() === currentYear &&
        targetDate.getMonth() === currentMonth
      );
    case "quarterly":
      return (
        targetDate.getFullYear() === currentYear &&
        Math.floor(targetDate.getMonth() / 3) === currentQuarter
      );
    case "yearly":
      return targetDate.getFullYear() === currentYear;
    default:
      return false;
  }
};

const Goals: React.FC = () => {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { theme } = useTheme();
  const searchParams = useSearchParams();
  const { showToast, showErrorToast, confirmDelete } = useToast();

  // Get tab from URL params; without one, open the side chosen in Settings
  const { tasksDefaultView } = usePreferences();
  const defaultTab = tasksDefaultView === "goals" ? "all" : "daily";
  const getInitialView = (): ViewType => {
    const tab = searchParams.get("tab") || defaultTab;
    if (tab === "all") return "goals";
    return "daily-tasks";
  };

  const [activeView, setActiveView] = useState<ViewType>(getInitialView());
  const [activeFilter, setActiveFilter] = useState<FilterType>("current");
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  // The AI goal planner, and a goal it drafted that's open in the form for editing
  const [showGoalPlanner, setShowGoalPlanner] = useState(false);
  const [goalDraft, setGoalDraft] = useState<GoalDraft | null>(null);
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());
  const [mounted, setMounted] = useState(false);

  // TanStack Query hooks
  const { data: goalsData, isLoading, error, refetch } = useGoals({
    enabled: isLoggedIn && activeView === "goals",
  });


  // Mutations
  const createGoalMutation = useCreateGoal({
    onError: (error) => showErrorToast(error),
  });
  const updateGoalMutation = useUpdateGoal({
    onError: (error) => showErrorToast(error),
  });
  const deleteGoalMutation = useDeleteGoal({
    onError: (error) => showErrorToast(error),
  });
  const toggleGoalCompletionMutation = useToggleGoalCompletion({
    onError: (error) => showErrorToast(error),
  });
  const toggleMilestoneCompletionMutation = useToggleMilestoneCompletion({
    onError: (error) => showErrorToast(error),
  });

  // Extract data from query


  // Derived state
  const filteredGoals = useMemo(() => {
    const currentGoals = goalsData?.goals ?? [];
    return currentGoals
      .filter((goal) => {
        if (activeFilter === "all") return true;
        if (activeFilter === "current") return isGoalCurrent(goal);
        return goal.category === activeFilter;
      })
      .sort((a, b) => {
        // Unfinished goals come first
        if (a.completed !== b.completed) {
          return a.completed ? 1 : -1;
        }
        return 0;
      });
  }, [goalsData?.goals, activeFilter]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Update URL when activeView changes
  const updateURL = (view: ViewType) => {
    const tab = view === "goals" ? "all" : "daily";
    window.history.pushState(null, "", `/dashboard/goals?tab=${tab}`);
  };

  // Handle view change
  const handleViewChange = (view: ViewType) => {
    setActiveView(view);
    updateURL(view);
  };

  // Update activeView when URL changes
  useEffect(() => {
    const tab = searchParams.get("tab") || defaultTab;
    const newView: ViewType = tab === "all" ? "goals" : "daily-tasks";
    if (newView !== activeView) {
      setActiveView(newView);
    }
  }, [searchParams, activeView, defaultTab]);

  // Set initial URL if no tab parameter exists
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (!tab) {
      window.history.replaceState(null, "", `/dashboard/goals?tab=${defaultTab}`);
    }
  }, [searchParams, defaultTab]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Calculate progress
  const calculateProgress = (goal: Goal): number => {
    if (goal.completed) return 100;
    if (goal.progress !== undefined) return goal.progress;
    if (goal.milestones.length === 0) return 0;

    const completedMilestones = goal.milestones.filter(
      (m) => m.completed,
    ).length;
    return Math.round((completedMilestones / goal.milestones.length) * 100);
  };

  const toggleGoalExpansion = (goalId: string) => {
    setExpandedGoals((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(goalId)) {
        newSet.delete(goalId);
      } else {
        newSet.add(goalId);
      }
      return newSet;
    });
  };

  const handleAddGoal = async (goalData: CreateGoalData) => {
    await createGoalMutation.mutateAsync(goalData);
  };

  const handleUpdateGoal = async (goalId: string, updateData: UpdateGoalData) => {
    await updateGoalMutation.mutateAsync({ id: goalId, data: updateData });
  };

  const handleDeleteGoal = async (goal: Goal) => {
    const milestones = goal.milestones?.length ?? 0;
    const milestonesNote = milestones === 1 ? "milestone goes" : `${milestones} milestones go`;
    const confirmed = await confirmDelete({
      what: "goal",
      name: goal.title,
      detail: milestones > 0 ? `Its ${milestonesNote} with it.` : undefined,
    });
    if (!confirmed) return;
    await deleteGoalMutation.mutateAsync(goal._id);
  };

  const handleToggleGoalCompletion = async (goalId: string) => {
    await toggleGoalCompletionMutation.mutateAsync(goalId);
  };

  const handleToggleMilestoneCompletion = async (
    goalId: string,
    milestoneId: string,
  ) => {
    await toggleMilestoneCompletionMutation.mutateAsync({ goalId, milestoneId });
  };

  // If showing daily tasks, render the DailyTasks component inside the layout
  // The title row and tab switcher stay mounted across tabs (so the pill glides);
  // each tab portals its own buttons into this slot beside the title.
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);
  const renderHeaderActions = (actions: React.ReactNode) => (actionsSlot ? createPortal(actions, actionsSlot) : null);

  // The period the Goals filter names, if any: new goals and AI plans start on it
  const filterCategory =
    activeFilter === "weekly" || activeFilter === "monthly" || activeFilter === "quarterly" || activeFilter === "yearly"
      ? activeFilter
      : undefined;

  const openGoalPlanner = () => {
    setShowAddGoal(false);
    setEditingGoal(null);
    setGoalDraft(null);
    setShowGoalPlanner(true);
  };

  const addGoalButton = (
    <>
    {/* AI Planner, in the same look as the one on Daily Tasks */}
    <div className="relative group">
      <div className="ai-glow" aria-hidden />
      <button
        onClick={openGoalPlanner}
        className="relative flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-black text-sm font-medium text-white transition-colors hover:bg-gray-900 dark:bg-white dark:text-black dark:hover:bg-gray-100 md:w-auto md:px-3"
        title="Plan a goal with AI"
        aria-label="AI Planner"
      >
        <Sparkles className="h-4 w-4" />
        <span className="hidden md:inline">AI Planner</span>
      </button>
    </div>
    <button
      onClick={() => {
        setGoalDraft(null);
        setShowAddGoal(true);
      }}
      className="flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-[#131313] dark:text-gray-200 dark:hover:bg-[#1a1a1a] dark:hover:text-white md:w-auto md:px-3"
      aria-label="Add Goal"
    >
      <Plus size={14} />
      <span className="hidden md:inline">Add Goal</span>
    </button>
    </>
  );

  const renderContent = () => {
    if (activeView === "daily-tasks") {
      return <DailyTasks renderHeaderActions={renderHeaderActions} />;
    }

    if (authLoading || (activeView === "goals" && isLoading)) {
      return (
        <>
          {renderHeaderActions(addGoalButton)}
          <GoalsSkeleton includeTabs={false} mode="goals" />
        </>
      );
    }

    if (error) {
      return (
        // Centred in the space below the navbar and the tab bar
        <>
        {renderHeaderActions(addGoalButton)}
        <div className="flex min-h-[calc(100dvh-14rem)] items-center justify-center px-4">
          <div className="max-w-md text-center">
            <AlertCircle className="w-8 h-8 text-red-500 dark:text-red-400 mx-auto mb-3" />
            <p className="mb-3 text-sm text-red-600 dark:text-red-400">{error.message}</p>
            {!isLoggedIn ? (
              <a
                href="/login"
                className={btnPrimary}
              >
                Go to Login
              </a>
            ) : (
              <button
                onClick={() => refetch()}
                className={btnPrimary}
              >
                Try Again
              </button>
            )}
          </div>
        </div>
        </>
      );
    }

    // Goals content
    return (
      <>
        {renderHeaderActions(addGoalButton)}

        {/* Inline Goal Form (like DailyTasks) - before filter */}
        {(showAddGoal || editingGoal) && (
          <AddGoalForm
            editingGoal={editingGoal}
            draft={editingGoal ? null : goalDraft}
            initialCategory={filterCategory}
            onAddGoal={async (goalData) => {
              await handleAddGoal(goalData);
              setShowAddGoal(false);
              setGoalDraft(null);
            }}
            onUpdateGoal={async (id, updateData) => {
              await handleUpdateGoal(id, updateData);
              setEditingGoal(null);
            }}
            onCancel={() => {
              setShowAddGoal(false);
              setEditingGoal(null);
              setGoalDraft(null);
            }}
          />
        )}

        {/* Filter, in the same gliding switcher as Daily Tasks / Goals */}
        <SlidingTabs
          size="sm"
          dense
          layoutId="goals-filter-tabs"
          active={activeFilter}
          onChange={setActiveFilter}
          tabs={(["current", "all", "weekly", "monthly", "quarterly", "yearly"] as FilterType[]).map((filter) => ({
            id: filter,
            label: filter.charAt(0).toUpperCase() + filter.slice(1),
          }))}
        />

        {/* Mobile-optimized Goals Display */}
        <div className="space-y-4">
          {filteredGoals.length === 0 ? (
            <div className="bg-white dark:bg-[#1a1a1a] flex flex-col items-center justify-center min-h-[calc(100dvh-300px)] py-12 pb-16 px-4 text-center shadow-sm relative mt-4 rounded-xl">
              {/* Dark mode hint - only show in light mode */}
              {theme === "light" && (
                <div className="absolute top-4 right-4 text-xs text-gray-400 flex items-center gap-1">
                  <span>🌙</span>
                  <span>Turn on dark mode to see the clouds</span>
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/goals/dGoals.png"
                alt="No goals yet"
                className="w-full max-w-[240px] sm:max-w-[320px] h-auto object-contain mx-auto mb-4"
                draggable={false}
              />
              <h3 className={`${emptyTitle} mb-4`}>
                {activeFilter === "current"
                  ? "No current goals"
                  : "No goals created yet"}
              </h3>
              {!showAddGoal && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => {
                      setGoalDraft(null);
                      setShowAddGoal(true);
                    }}
                    className={btnPrimary}
                  >
                    Create Goal
                  </button>
                  <button
                    onClick={openGoalPlanner}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/[0.05]"
                  >
                    <Sparkles className="h-4 w-4" />
                    Plan with AI
                  </button>
                </div>
              )}
            </div>
          ) : (
            filteredGoals.map((goal) => (
              <div
                key={goal._id}
                className={`rounded-xl shadow-sm overflow-hidden ${goalCardClass(goal, mounted)}`}
              >
                {/* Goal Header - Mobile optimized */}
                <div className="p-4">
                  <div className="flex items-start gap-4">
                    <button
                      onClick={() => handleToggleGoalCompletion(goal._id)}
                      disabled={toggleGoalCompletionMutation.isPending}
                      className={`rounded-md flex-shrink-0 w-6 h-6  border-2 flex items-center justify-center mt-0.5 transition-colors ${goal.completed
                        ? "bg-black dark:bg-white border-black dark:border-white text-white dark:text-black"
                        : "border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500"
                        }`}
                    >
                      {goal.completed && <CheckCircle className="w-4 h-4" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          <h3
                            className={`font-medium text-[15px] leading-snug sm:text-base ${goal.completed
                              ? "line-through text-gray-500 dark:text-gray-400"
                              : "text-gray-900 dark:text-white"
                              }`}
                          >
                            {goal.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1 ml-2">
                          <button
                            onClick={() => setEditingGoal(goal)}
                            disabled={updateGoalMutation.isPending}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteGoal(goal)}
                            disabled={deleteGoalMutation.isPending}
                            title="Delete goal"
                            aria-label="Delete goal"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {goal.description && (
                        <p className="text-[13px] sm:text-sm text-gray-600 dark:text-gray-400 mb-2 leading-relaxed">
                          {goal.description}
                        </p>
                      )}

                      {/* Progress Bar */}
                      {goal.milestones.length > 0 && (
                        <div className="mb-3 mt-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {
                                goal.milestones.filter((m) => m.completed)
                                  .length
                              }
                              /{goal.milestones.length} milestones completed
                            </span>
                            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                              {calculateProgress(goal)}%
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-[#252525] h-2">
                            <div
                              className="bg-black dark:bg-white h-2  transition-all duration-300"
                              style={{ width: `${calculateProgress(goal)}%` }}
                            ></div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-2">
                        <span
                          className={`text-xs ${mounted && isGoalOverdue(goal)
                            ? "text-red-600 dark:text-red-400 font-medium"
                            : "text-gray-500 dark:text-gray-400"
                            }`}
                        >
                          {mounted && isGoalOverdue(goal) ? (
                            <>
                              ⚠️ Overdue (was due{" "}
                              {new Date(goal.targetDate).toLocaleDateString()}
                              )
                            </>
                          ) : (
                            <>
                              Due{" "}
                              {new Date(goal.targetDate).toLocaleDateString()}
                            </>
                          )}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <span className={`${chip} capitalize ${chipTone.neutral}`}>
                            {goal.category}
                          </span>
                          <span
                            className={`${chip} capitalize ${priorityChip[goal.priority] ?? chipTone.neutral}`}
                          >
                            {goal.priority}
                          </span>

                          {goal.milestones.length > 0 && (
                            <button
                              onClick={() => toggleGoalExpansion(goal._id)}
                              className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                            >
                              {expandedGoals.has(goal._id) ? (
                                <>
                                  <span>Hide details</span>
                                  <ChevronUp className="w-3 h-3" />
                                </>
                              ) : (
                                <>
                                  <span>Show details</span>
                                  <ChevronDown className="w-3 h-3" />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Milestones - Collapsible on mobile with animation */}
                {goal.milestones.length > 0 &&
                  expandedGoals.has(goal._id) && (
                    <div
                      className="px-4 pb-3 ml-9 animate-slideDown"
                      style={{
                        animation: "slideDown 0.3s ease-out forwards",
                      }}
                    >
                      <style jsx>{`
                        @keyframes slideDown {
                          from {
                            opacity: 0;
                            transform: translateY(-10px);
                          }
                          to {
                            opacity: 1;
                            transform: translateY(0);
                          }
                        }
                      `}</style>
                      <div className="divide-y divide-gray-200 dark:divide-gray-600">
                        {goal.milestones.map((milestone, idx) => (
                          <div
                            key={milestone.id}
                            className="flex items-center gap-3 py-2.5 transition-all"
                            style={{
                              animation: `slideDown 0.3s ease-out ${idx * 0.05
                                }s forwards`,
                              opacity: 0,
                            }}
                          >
                            <button
                              onClick={() =>
                                handleToggleMilestoneCompletion(
                                  goal._id,
                                  milestone.id,
                                )
                              }
                              disabled={toggleMilestoneCompletionMutation.isPending}
                              className={`rounded-md flex-shrink-0 w-5 h-5 border-2 flex items-center justify-center transition-colors ${milestone.completed
                                ? "bg-black dark:bg-white border-black dark:border-white text-white dark:text-black"
                                : "border-gray-300 dark:border-gray-500 hover:border-gray-400 dark:hover:border-gray-400"
                                }`}
                            >
                              {milestone.completed && (
                                <CheckCircle className="w-3 h-3" />
                              )}
                            </button>
                            <div className="flex-1 min-w-0 flex items-center justify-between">
                              <span
                                className={`text-sm font-medium ${milestone.completed
                                  ? "line-through text-gray-400 dark:text-gray-500"
                                  : "text-gray-800 dark:text-gray-200"
                                  }`}
                              >
                                {milestone.title}
                              </span>
                              {milestone.targetDate && (
                                <span className="text-xs text-gray-500 dark:text-gray-400 ml-4 flex-shrink-0">
                                  Due:{" "}
                                  {new Date(
                                    milestone.targetDate,
                                  ).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            ))
          )}
        </div>
      </>
    );
  };

  return (
    <div className="bg-transparent flex-1 pb-12">
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-4 pt-4 sm:pt-8 space-y-2 sm:space-y-4">
        <PageHeader
          title="Tasks & goals"
          actions={<div ref={setActionsSlot} className="flex items-center gap-2" />}
        />

        {/* Main switcher: full width and the tall size, on this page only */}
        <SlidingTabs
          size="lg"
          active={activeView}
          onChange={handleViewChange}
          tabs={[
            { id: "daily-tasks", label: "Daily Tasks", icon: <Clock className="w-4 h-4" /> },
            { id: "goals", label: "Goals", icon: <Target className="w-4 h-4" /> },
          ]}
        />

        {/* Dynamic Content */}
        {renderContent()}

        <GoalPlannerModal
          isOpen={showGoalPlanner}
          onClose={() => setShowGoalPlanner(false)}
          initialCategory={filterCategory}
          onAdd={async (draft) => {
            await createGoalMutation.mutateAsync(draft);
            showToast("Goal added", "success");
          }}
          onEdit={(draft) => {
            // Opens in the form above the list, with every field editable before it's saved
            setGoalDraft(draft);
            setEditingGoal(null);
            setShowAddGoal(true);
            setShowGoalPlanner(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    </div>
  );
};

export default Goals;