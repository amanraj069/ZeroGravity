"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, AlertCircle, Sparkles, Brain, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/lib/preferences";
import { showPointsPopup } from "@/components/PointsPopup";
import {
  CoveredDaysChoice,
  dailyTasksService,
  DailyTask,
  CreateDailyTaskData,
  UpdateDailyTaskData,
  StudyPlanTaskInput,
} from "@/services/dailyTasksService";
import { useToast } from "@/contexts/ToastContext";
import { useCoveredDays } from "@/hooks/useCoveredDays";

import StudyPlannerModal from "./StudyPlannerModal";
import AddTaskForm from "./AddTaskForm";
import DailyTaskItem from "./DailyTaskItem";
import GoalsSkeleton from "./GoalsSkeleton";
import PlannerEmpty from "./PlannerEmpty";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { btnPrimary, btnSm } from "@/lib/ui";

// Helper function to get local date string in YYYY-MM-DD format
const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// 7 days starting `weekOffset` weeks from today (0 = today + the next 6 days)
const getUpcomingDays = (weekOffset = 0): {
  date: string;
  dayName: string;
  dayNumber: number;
  isToday: boolean;
}[] => {
  const days: {
    date: string;
    dayName: string;
    dayNumber: number;
    isToday: boolean;
  }[] = [];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + weekOffset * 7 + i);
    days.push({
      date: getLocalDateString(date),
      dayName: dayNames[date.getDay()],
      dayNumber: date.getDate(),
      isToday: weekOffset === 0 && i === 0,
    });
  }

  return days;
};

interface DailyTasksProps {
  /** Places this tab's buttons beside the page title */
  renderHeaderActions: (actions: React.ReactNode) => React.ReactNode;
}

// On phones, Give quiz and AI Planner sit beside the date picker with their names showing
// (the header only has room for bare icons there); wider screens keep all three in the header
const usePhone = () => {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone;
};

const DailyTasks: React.FC<DailyTasksProps> = ({ renderHeaderActions }) => {
  const phone = usePhone();
  const { isLoggedIn, isLoading: authLoading, refreshPoints } = useAuth();
  const { pointsPopup } = usePreferences();
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [selectedDate, setSelectedDate] =
    useState<string>(getLocalDateString());
  const [showAddTask, setShowAddTask] = useState(false);
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Day labels in the 7-day strip: "Thu, 3 Dec" (wide), "Thu 3" (short) or two lines (phone)
  const [dayLabelSize, setDayLabelSize] = useState<"phone" | "short" | "wide">("short");
  // Which week the strip shows (0 = this week), and the direction of the last move for the slide
  const [weekOffset, setWeekOffset] = useState(0);
  const [weekDirection, setWeekDirection] = useState(0);
  const weekOffsetRef = useRef(0);
  const showWeek = (offset: number) => {
    if (offset === weekOffsetRef.current) return;
    setWeekDirection(offset > weekOffsetRef.current ? 1 : -1);
    weekOffsetRef.current = offset;
    setWeekOffset(offset);
  };
  const { showErrorToast, confirmDelete } = useToast();
  const coveredDays = useCoveredDays(!authLoading && isLoggedIn);
  const [finishingDay, setFinishingDay] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [showStudyPlanner, setShowStudyPlanner] = useState(false);
  const [initialPlannerPrompt, setInitialPlannerPrompt] = useState("");
  const [initialPlannerStyle, setInitialPlannerStyle] = useState("balanced");
  const [mounted, setMounted] = useState(false);

  const [showQuizDropdown, setShowQuizDropdown] = useState(false);
  const [selectedQuizTasks, setSelectedQuizTasks] = useState<string[] | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  // Task IDs with a toggle request in flight; extra clicks are ignored until it settles
  const togglingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowQuizDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const shouldOpenPlanner = searchParams.get("aiPlanner") === "true";
    if (shouldOpenPlanner) {
      setInitialPlannerPrompt(searchParams.get("prompt") || "");
      setInitialPlannerStyle(searchParams.get("style") || "balanced");
      setShowStudyPlanner(true);
      // Clean up URL so refresh doesn't reopen it
      router.replace("/dashboard/goals?tab=daily");
    }
  }, [searchParams, router]);

  // Stable callbacks for the StudyPlannerModal to prevent re-renders
  const handleCloseStudyPlanner = useCallback(
    () => setShowStudyPlanner(false),
    [],
  );

  // The list for the day on screen. Answers can come back out of order (another day picked, two
  // quick changes), so only the newest request may fill the list.
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const listRequestRef = useRef(0);
  const reload = useCallback(async () => {
    const id = ++listRequestRef.current;
    // The streak in the top bar follows any change to the tasks
    window.dispatchEvent(new Event("streak-updated"));
    const list = await dailyTasksService.getDailyTasks(selectedDateRef.current);
    if (id === listRequestRef.current) setTasks(list);
  }, []);

  // Saves the tasks picked in the AI planner. A failed save rejects, so the
  // planner keeps the plan on screen instead of losing it.
  const handleAddSelectedTasks = useCallback(
    async (tasksToCreate: StudyPlanTaskInput[], planId?: string, onCovered?: CoveredDaysChoice) => {
      await dailyTasksService.bulkCreateStudyTasks(tasksToCreate, planId, onCovered);

      // The tasks exist now. Refreshing the list is a separate step: if it
      // fails, the save still stands.
      void (async () => {
        try {
          setIsLoading(true);
          await reload();
        } catch (error) {
          console.error("Error refreshing tasks after a study plan:", error);
          showErrorToast(error);
        } finally {
          setIsLoading(false);
        }
      })();
    },
    [reload, showErrorToast],
  );

  const handleGiveQuiz = () => {
    const tasksToUse = selectedQuizTasks !== null 
      ? tasks.filter(t => selectedQuizTasks.includes(t._id))
      : tasks;

    if (tasksToUse.length === 0) {
      showErrorToast("No tasks available to generate a quiz for this day.");
      return;
    }
    const topic = tasksToUse.map((t) => {
      const desc = t.description ? ` - ${t.description}` : "";
      return `${t.title}${desc}`;
    }).join(", ");

    // Extract categories from titles (e.g., "OS: History" -> "OS")
    const extractedCategories = new Set<string>();
    extractedCategories.add("General");
    tasksToUse.forEach(t => {
      const match = t.title.match(/^([^:]+):/);
      if (match && match[1]) {
        extractedCategories.add(match[1].trim());
      }
    });

    const categoriesParams = Array.from(extractedCategories)
      .map(c => `&category=${encodeURIComponent(c)}`)
      .join("");

    const [year, month, day] = selectedDate.split("-");
    const formattedDate = `${day}/${month}/${year.slice(2)}`;
    const quizName = `Daily Quiz ${formattedDate}`;
    
    router.push(`/dashboard/quizzes/practice/generate?topic=${encodeURIComponent(topic)}&quizName=${encodeURIComponent(quizName)}${categoriesParams}&numQuestions=15`);
  };

  // Check if selected date is today
  const isToday = selectedDate === getLocalDateString();

  // Wide screens get longer day labels in the 7-day switcher
  useEffect(() => {
    const checkMobile = () => {
      if (window.innerWidth < 640) {
        setDayLabelSize("phone");
      } else if (window.innerWidth >= 1400) {
        setDayLabelSize("wide");
      } else {
        setDayLabelSize("short");
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // When a date is picked (e.g. from the date field), show the week that contains it
  useEffect(() => {
    const today = new Date(getLocalDateString() + "T00:00:00");
    const selected = new Date(selectedDate + "T00:00:00");
    const diffDays = Math.round((selected.getTime() - today.getTime()) / 86400000);
    showWeek(Math.floor(diffDays / 7));
  }, [selectedDate]);

  const shiftWeek = (dir: 1 | -1) => showWeek(weekOffsetRef.current + dir);

  // Load tasks when date or auth changes
  useEffect(() => {
    const loadTasks = async () => {
      const id = ++listRequestRef.current;
      try {
        setIsLoading(true);
        setError(null);
        const fetchedTasks =
          await dailyTasksService.getDailyTasks(selectedDate);
        if (id === listRequestRef.current) setTasks(fetchedTasks);
      } catch (error) {
        if (id !== listRequestRef.current) return;
        if (!(error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests")))) {
          console.error("Error loading daily tasks:", error);
        }
        let errorMessage = "Failed to load daily tasks";
        if (error instanceof Error) {
          if (
            error.message.includes("Failed to fetch") ||
            error.message.includes("fetch") ||
            error.message.includes("Failed to connect to backend server")
          ) {
            errorMessage = "Failed to connect to the backend server.";
          } else if (
            error.message.includes("http") ||
            error.message.includes("api/")
          ) {
            errorMessage = "The API request failed.";
          } else {
            errorMessage = error.message;
          }
        }
        setError(errorMessage);
      } finally {
        // Another day was picked meanwhile: its own request ends the loading state
        if (selectedDateRef.current === selectedDate) setIsLoading(false);
      }
    };

    if (!authLoading && isLoggedIn) {
      loadTasks();
    } else if (!authLoading && !isLoggedIn) {
      setIsLoading(false);
      setError("Please log in to view your daily tasks");
    }
  }, [authLoading, isLoggedIn, selectedDate]);

  // Both reject when the save failed, so the form stays open with everything typed in it. Once
  // saved, a list that couldn't be refreshed is a smaller problem of its own.
  const addTask = async (taskData: CreateDailyTaskData) => {
    try {
      await dailyTasksService.createDailyTask(taskData);
    } catch (error) {
      showErrorToast(error);
      throw error;
    }
    await reload().catch(showErrorToast);
  };

  const updateTask = async (
    taskId: string,
    updateData: UpdateDailyTaskData,
  ) => {
    try {
      await dailyTasksService.updateDailyTask(taskId, updateData);
    } catch (error) {
      showErrorToast(error);
      throw error;
    }
    await reload().catch(showErrorToast);
  };

  const deleteTask = async (taskId: string) => {
    const task = tasks.find((t) => t._id === taskId);
    const confirmed = await confirmDelete({
      what: "task",
      name: task?.title,
    });
    if (!confirmed) return;
    try {
      const result = await dailyTasksService.deleteDailyTask(taskId);
      setTasks((now) => now.filter((t) => t._id !== taskId));
      if (result.pointsAwarded) {
        if (pointsPopup) showPointsPopup(result.pointsAwarded);
        refreshPoints();
      }
      await reload();
    } catch (error) {
      console.error("Error deleting daily task:", error);
      showErrorToast(error);
    }
  };

  const toggleTaskCompletion = async (taskId: string) => {
    if (togglingRef.current.has(taskId)) return;
    togglingRef.current.add(taskId);

    // Ticked at once; a failure flips just this task back
    const day = selectedDate;
    const flip = () =>
      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task._id === taskId
            ? { ...task, isCompletedToday: !task.isCompletedToday }
            : task,
        ),
      );
    flip();

    try {
      const result = await dailyTasksService.toggleTaskCompletion(
        taskId,
        day,
      );

      // Fetch in background to sync state
      reload().catch(console.error);

      // Show points animation if points were awarded
      if (pointsPopup && result.pointsAwarded && result.pointsAwarded > 0) {
        showPointsPopup(result.pointsAwarded);
      }

      // Show points deduction animation if points were deducted
      if (pointsPopup && result.pointsDeducted && result.pointsDeducted > 0) {
        showPointsPopup(result.pointsDeducted, { deduction: true });
      }

      // Refresh user points in context
      await refreshPoints();

      // Show success message if all tasks are completed
      if (result.allTasksCompleted && result.isCompleted) {
        if (process.env.NODE_ENV === "development") {
          console.log("All daily tasks completed for today!");
        }
      }
    } catch (error) {
      console.error("Error toggling task completion:", error);
      // The list on screen may be another day's by now
      if (selectedDateRef.current === day) flip();

      showErrorToast(error);
    } finally {
      togglingRef.current.delete(taskId);
    }
  };

  // The day on screen is under a Future Voyager: what is left on it can be marked done for free
  const isCovered = coveredDays.some((d) => d.date === selectedDate);
  const openTasks = tasks.filter((t) => !t.isCompletedToday).length;
  const openTasksVerb = openTasks === 1 ? " is" : "s are";
  const openTasksStay = openTasks === 1 ? "it stays" : "they stay";
  const finishCoveredDay = async () => {
    setFinishingDay(true);
    try {
      await dailyTasksService.completeCoveredDay(selectedDate);
      await reload();
    } catch (error) {
      showErrorToast(error);
    } finally {
      setFinishingDay(false);
    }
  };

  // Give quiz needs today's tasks; the topic picker needs at least two to choose from
  const quizTopicCount = selectedQuizTasks === null ? tasks.length : selectedQuizTasks.length;
  const showQuizTopicPicker = !isLoading && tasks.length > 1;
  let quizDisabledReason: string | null = null;
  if (isLoading) {
    quizDisabledReason = "Loading today's tasks…";
  } else if (tasks.length === 0) {
    quizDisabledReason = "Add a task for today to unlock quizzes";
  } else if (quizTopicCount === 0) {
    quizDisabledReason = "Pick at least one topic to quiz on";
  }

  // `labelled`: always show the button names (phone row beside the date picker)
  const aiActions = (labelled: boolean) => (
    <>
      {selectedDate === getLocalDateString() && (
        <div className="relative group group/quiz" ref={dropdownRef}>
          {!quizDisabledReason && (
            <div className="ai-glow" aria-hidden />
          )}
          <div data-tour="give-quiz" className="relative flex h-9 items-stretch rounded-lg bg-white dark:bg-panel">
            <button
              onClick={() => {
                if (!quizDisabledReason) handleGiveQuiz();
              }}
              aria-disabled={!!quizDisabledReason}
              className={`z-10 flex ${labelled ? "w-auto px-3" : "w-9 md:w-auto md:px-3"} shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border text-sm font-medium transition-all duration-200 ease-out ${
                showQuizTopicPicker ? "md:rounded-r-none md:border-r-0" : ""
              } ${
                quizDisabledReason
                  ? "cursor-not-allowed border-gray-300 text-gray-400 dark:border-white/15 dark:text-gray-500"
                  : "border-black text-black hover:bg-black hover:text-white active:scale-[0.98] dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-black"
              }`}
              aria-label="Give quiz"
              aria-describedby={quizDisabledReason ? "give-quiz-hint" : undefined}
            >
              <Brain className="w-4 h-4" />
              {labelled ? (
                <span>
                  <span className="hidden min-[400px]:inline">Give </span>Quiz
                </span>
              ) : (
                <span className="hidden md:inline">Give quiz</span>
              )}
            </button>
            {/* Topic picker only makes sense with 2+ tasks to choose between */}
            {showQuizTopicPicker && (
              <>
                <div className="z-10 hidden w-[1px] bg-black dark:bg-white md:block"></div>
                <button
                  onClick={() => setShowQuizDropdown(!showQuizDropdown)}
                  className="z-10 hidden shrink-0 items-center justify-center rounded-r-lg border-y border-r border-black px-1.5 text-black transition-all duration-200 ease-out hover:bg-black hover:text-white active:scale-[0.98] dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-black md:flex"
                  aria-label="Choose quiz topics"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Why Give quiz is off: shown on hover, or on tap/focus on touch screens */}
          {quizDisabledReason && !showQuizDropdown && (
            <div
              id="give-quiz-hint"
              role="tooltip"
              className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-max whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs leading-snug text-gray-600 opacity-0 shadow-lg transition-opacity duration-150 group-hover/quiz:opacity-100 group-focus-within/quiz:opacity-100 dark:border-white/10 dark:bg-surface dark:text-gray-300 md:left-0 md:right-auto"
            >
              {quizDisabledReason}
            </div>
          )}

                {showQuizDropdown && showQuizTopicPicker && (
                  <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-surface border border-gray-200 dark:border-white/10 rounded-xl shadow-xl z-50 p-2 backdrop-blur-xl">
                    <div className="mb-2 px-2 flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Select topics</span>
                      {selectedQuizTasks === null || selectedQuizTasks.length === tasks.length ? (
                        <button onClick={() => setSelectedQuizTasks([])} className="text-xs text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300">Deselect all</button>
                      ) : (
                        <button onClick={() => setSelectedQuizTasks(null)} className="text-xs text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300">Select all</button>
                      )}
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar">
                      {tasks.map(t => (
                        <label key={t._id} className="flex items-start gap-2 p-2 hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedQuizTasks === null || selectedQuizTasks.includes(t._id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                if (selectedQuizTasks !== null) {
                                  setSelectedQuizTasks([...selectedQuizTasks, t._id]);
                                }
                              } else {
                                if (selectedQuizTasks === null) {
                                  setSelectedQuizTasks(tasks.map(task => task._id).filter(id => id !== t._id));
                                } else {
                                  setSelectedQuizTasks(selectedQuizTasks.filter(id => id !== t._id));
                                }
                              }
                            }}
                            className="mt-0.5 rounded border-gray-300 text-black dark:text-white focus:ring-black dark:focus:ring-white bg-white dark:bg-raised cursor-pointer"
                          />
                          <span className="text-sm text-gray-700 dark:text-gray-200 line-clamp-2 leading-tight">{t.title}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
        </div>
      )}
      <div className="relative group">
        <div className="ai-glow" aria-hidden />
        <button
          onClick={() => setShowStudyPlanner(true)}
          className={`relative flex ${labelled ? "h-9 w-auto px-3" : "h-9 w-9 md:w-auto md:px-3"} shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-black text-sm font-medium text-white transition-colors hover:bg-gray-900 dark:bg-white dark:text-black dark:hover:bg-gray-100`}
          title="AI Study Planner"
          data-tour="ai-planner"
          aria-label="AI Planner"
        >
          <Sparkles className="w-4 h-4" />
          {labelled ? (
            <span>
              <span className="hidden min-[400px]:inline">AI </span>Planner
            </span>
          ) : (
            <span className="hidden md:inline">AI Planner</span>
          )}
        </button>
      </div>
    </>
  );

  const addTaskButton = (
      <button
        onClick={() => setShowAddTask(true)}
        className="flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-surface dark:text-gray-200 dark:hover:bg-raised dark:hover:text-white md:w-auto md:px-3"
        aria-label="Add task"
      >
        <Plus size={14} />
        <span className="hidden md:inline">Add task</span>
      </button>
  );

  const headerActions = phone ? (
    addTaskButton
  ) : (
    <>
      {aiActions(false)}
      {addTaskButton}
    </>
  );

  // Show full page loading state only on initial auth load
  if (authLoading) {
    return (
      <>
        {renderHeaderActions(headerActions)}
        <GoalsSkeleton includeTabs={false} mode="daily" />
      </>
    );
  }

  // Show error state
  if (error) {
    return (
      <>
        {renderHeaderActions(headerActions)}
      <div className="bg-transparent px-4">
        <div className="max-w-4xl mx-auto">
          {/* Centred in the space below the navbar and the tab bar */}
          <div className="flex min-h-[calc(100dvh-14rem)] items-center justify-center">
            <div className="max-w-md text-center">
              <AlertCircle className="w-8 h-8 text-red-500 dark:text-red-400 mx-auto mb-3" />
              <p className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>
              {!isLoggedIn ? (
                <a
                  href="/login"
                  className={btnPrimary}
                >
                  Log in
                </a>
              ) : (
                <button
                  onClick={async () => {
                    try {
                      setIsLoading(true);
                      setError(null);
                      const fetchedTasks =
                        await dailyTasksService.getDailyTasks(selectedDate);
                      setTasks(fetchedTasks);
                    } catch (error) {
                      if (!(error instanceof Error && (error.message.includes("429") || error.message.toLowerCase().includes("too many requests")))) {
                        console.error("Error loading daily tasks:", error);
                      }
                      let errorMessage = "Failed to load daily tasks";
                      if (error instanceof Error) {
                        if (
                          error.message.includes("Failed to fetch") ||
                          error.message.includes("fetch") ||
                          error.message.includes("Failed to connect")
                        ) {
                          errorMessage =
                            "Failed to connect to the backend server.";
                        } else if (
                          error.message.includes("http") ||
                          error.message.includes("api/")
                        ) {
                          errorMessage = "The API request failed.";
                        } else {
                          errorMessage = error.message;
                        }
                      }
                      setError(errorMessage);
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  className={btnPrimary}
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }

  return (
    <>
      {renderHeaderActions(headerActions)}


      {/* Expandable Add/Edit Task Form */}
      {(showAddTask || editingTask) && (
        <AddTaskForm
          editingTask={editingTask}
          coveredDays={coveredDays}
          onAddTask={async (taskData) => {
            await addTask(taskData);
            setShowAddTask(false);
          }}
          onUpdateTask={async (taskId, updateData) => {
            await updateTask(taskId, updateData);
            setEditingTask(null);
          }}
          onCancel={() => {
            setShowAddTask(false);
            setEditingTask(null);
          }}
        />
      )}

      {/* Date picker + the next 7 days, in the same gliding switcher as Daily tasks / Goals */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        {/* Phone: date picker with Give quiz / AI Planner beside it. Wider: just the picker (md:contents) */}
        <div className="flex min-w-0 items-center gap-2 md:contents">
        <input
          type="date"
          id="selectedDate"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
          aria-label="Pick a date"
          className="h-9 min-w-0 flex-1 cursor-pointer rounded-lg border md:h-10 border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition-colors focus:border-gray-400 dark:border-white/10 dark:bg-surface dark:text-gray-100 dark:[color-scheme:dark] dark:focus:border-white/25 md:w-40 md:flex-none md:shrink-0"
        />
        {phone && aiActions(true)}
        </div>
        {mounted ? (
          // One bar: ‹ previous week · the 7 days · next week ›
          <div className="flex h-9 min-w-0 items-center gap-0.5 rounded-lg border md:h-10 border-gray-200/50 bg-gray-200/60 p-1 dark:border-white/5 dark:bg-surface/80 md:flex-1">
            <button
              type="button"
              onClick={() => shiftWeek(-1)}
              aria-label="Previous week"
              className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md text-gray-500 transition-all hover:bg-white hover:text-gray-900 hover:shadow-sm active:scale-90 dark:text-gray-400 dark:hover:bg-raised dark:hover:text-white sm:w-8"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1 overflow-hidden">
              <motion.div
                key={weekOffset}
                initial={{ opacity: 0, x: weekDirection * 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
              >
                <SlidingTabs
                  size="sm"
                  dense
                  className="!h-8 !rounded-md !border-0 !bg-transparent !p-0 !backdrop-blur-none"
                  layoutId="daily-day-tabs"
                  active={selectedDate}
                  onChange={setSelectedDate}
                  tabs={getUpcomingDays(weekOffset).map((day) => {
                    const dateObj = new Date(day.date + "T00:00:00");
                    const month = dateObj.toLocaleString("default", { month: "short" });
                    const highlightToday = day.isToday && selectedDate !== day.date;
                    let label: React.ReactNode = `${day.dayName} ${day.dayNumber}`;
                    if (dayLabelSize === "phone") {
                      label = (
                        <span className="flex flex-col items-center leading-none">
                          <span className="text-[11px] font-normal opacity-70">{day.dayName}</span>
                          <span className="mt-0.5 text-[13px] font-semibold tabular-nums">{day.dayNumber}</span>
                        </span>
                      );
                    } else if (day.isToday) {
                      label = "Today";
                    } else if (dayLabelSize === "wide") {
                      label = `${day.dayName}, ${month} ${day.dayNumber}`;
                    }
                    return {
                      id: day.date,
                      // Today keeps its green tint while another day is selected
                      label: highlightToday ? <span className="text-emerald-600 dark:text-emerald-400">{label}</span> : label,
                    };
                  })}
                />
              </motion.div>
            </div>
            <button
              type="button"
              onClick={() => shiftWeek(1)}
              aria-label="Next week"
              className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md text-gray-500 transition-all hover:bg-white hover:text-gray-900 hover:shadow-sm active:scale-90 dark:text-gray-400 dark:hover:bg-raised dark:hover:text-white sm:w-8"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="h-9 flex-1 rounded-lg border border-gray-200/50 md:h-10 bg-gray-200/60 dark:border-white/5 dark:bg-surface/80" />
        )}
      </div>

      {/* Read-only indicator for non-today dates */}
      {mounted && isCovered && !isLoading && (
        <div
          className={`mt-2 flex items-center justify-between gap-3 rounded-xl border p-3 text-sm sm:mt-4 ${
            openTasks > 0
              ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
              : "border-gray-200 bg-white text-gray-600 dark:border-white/10 dark:bg-surface dark:text-gray-300"
          }`}
        >
          <p className="min-w-0">
            {openTasks > 0
              ? `Your Future Voyager covers this day, but ${openTasks} task${openTasksVerb} still to do. If ${openTasksStay} unfinished, your streak will break.`
              : "Your Future Voyager covers this day, so it is already done."}
          </p>
          {openTasks > 0 && (
            <button type="button" onClick={finishCoveredDay} disabled={finishingDay} className={btnSm}>
              {finishingDay ? "Marking..." : "Mark as done"}
            </button>
          )}
        </div>
      )}
      {mounted && !isToday && !isCovered && (
        <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 p-3 flex items-center gap-2 mt-2 sm:mt-4 rounded-xl">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            <span>
              You are viewing tasks for a{" "}
              {selectedDate < getLocalDateString() ? "past" : "future"} date.
            </span>
            <span className="hidden sm:inline">
              {" "}
              You can only mark tasks as complete for today.
            </span>
          </p>
        </div>
      )}

      {/* Tasks Display */}
      <div className="space-y-2 sm:space-y-4 mt-2 sm:mt-4">
        {isLoading ? (
          <div className="space-y-2 sm:space-y-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-surface p-4 sm:p-5 shadow-sm border border-gray-100 dark:border-white/10 flex items-stretch gap-3 sm:gap-4 animate-pulse min-h-[90px] sm:min-h-[110px] rounded-xl relative"
              >
                <div className="flex flex-col justify-between items-center shrink-0">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 border-2 border-gray-300 dark:border-gray-600 mt-0.5 rounded-md" />
                  {/* Mobile Edit/Delete Buttons Skeleton */}
                  <div className="md:hidden flex flex-col gap-1 mt-auto pb-0.5">
                    <div className="w-7 h-7 bg-gray-50/50 dark:bg-raised/40 rounded-md" />
                    <div className="w-7 h-7 bg-gray-50/50 dark:bg-raised/40 rounded-md" />
                  </div>
                </div>
                <div className="flex-1 space-y-3 sm:space-y-4 py-0.5">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 sm:space-y-2.5 flex-1 min-w-0">
                      <div className="h-3.5 sm:h-5 w-[60%] sm:w-[40%] bg-gray-200 dark:bg-high rounded" />
                      <div className="space-y-1 sm:space-y-1.5 mt-1">
                        <div className="h-2.5 sm:h-4 w-[90%] sm:w-[85%] bg-gray-100 dark:bg-raised/60 rounded" />
                        <div className="h-2.5 sm:h-4 w-[75%] sm:w-[65%] bg-gray-100 dark:bg-raised/60 rounded" />
                      </div>
                    </div>
                    {/* Desktop Edit/Delete Buttons Skeleton */}
                    <div className="hidden md:flex items-center gap-1 ml-2 shrink-0">
                      <div className="w-8 h-8 bg-gray-50/50 dark:bg-raised/40 rounded-lg" />
                      <div className="w-8 h-8 bg-gray-50/50 dark:bg-raised/40 rounded-lg" />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="h-3 sm:h-3.5 w-32 sm:w-40 bg-gray-100 dark:bg-raised/50 rounded" />
                      <div className="absolute bottom-4 right-4 md:static md:bottom-auto md:right-auto h-4 sm:h-5 w-14 sm:w-20 bg-gray-100 dark:bg-raised/30 border border-gray-200 dark:border-white/15 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {!isLoading && tasks.length === 0 && (
          <PlannerEmpty
            image="/goals/dTasks.png"
            title="No daily tasks for this date"
            createLabel="Create task"
            onCreate={() => setShowAddTask(true)}
            onPlan={() => setShowStudyPlanner(true)}
            formOpen={showAddTask}
          />
        )}
        {!isLoading && tasks.length > 0 && (
          tasks.map((task) => (
            <DailyTaskItem
              key={task._id}
              task={task}
              isToday={isToday}
              onToggleCompletion={toggleTaskCompletion}
              onEdit={setEditingTask}
              onDelete={deleteTask}
            />
          ))
        )}
      </div>
      <StudyPlannerModal
        isOpen={showStudyPlanner}
        onClose={handleCloseStudyPlanner}
        onAddSelectedTasks={handleAddSelectedTasks}
        initialPrompt={initialPlannerPrompt}
        initialStyle={initialPlannerStyle}
        coveredDays={coveredDays}
      />
    </>
  );
};

export default DailyTasks;
