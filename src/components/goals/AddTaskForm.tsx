"use client";

import React, { useState, useEffect } from "react";
import { Calendar } from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import {
  CoveredDay,
  CoveredDaysChoice as CoveredDaysChoiceValue,
  DailyTask,
  CreateDailyTaskData,
  UpdateDailyTaskData,
} from "@/services/dailyTasksService";
import CoveredDaysChoice from "./CoveredDaysChoice";

interface AddTaskFormProps {
  editingTask: DailyTask | null;
  /** Days a Future Voyager covers */
  coveredDays?: CoveredDay[];
  onAddTask: (taskData: CreateDailyTaskData) => Promise<void>;
  onUpdateTask?: (
    taskId: string,
    updateData: UpdateDailyTaskData
  ) => Promise<void>;
  onCancel: () => void;
}

// Helper function to get local date string in YYYY-MM-DD format
const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const AddTaskForm: React.FC<AddTaskFormProps> = ({
  editingTask,
  coveredDays = [],
  onAddTask,
  onUpdateTask,
  onCancel,
}) => {
  // New tasks start from the defaults chosen in Settings
  const { defaultTaskPriority, defaultTaskLength } = usePreferences();
  const [formData, setFormData] = useState<CreateDailyTaskData>({
    title: "",
    description: "",
    priority: defaultTaskPriority,
    dateStarted: getLocalDateString(),
    dateEnded: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [onCovered, setOnCovered] = useState<CoveredDaysChoiceValue>("done");
  const [errors, setErrors] = useState<
    Partial<Record<keyof CreateDailyTaskData, string>>
  >({});

  useEffect(() => {
    if (editingTask) {
      setFormData({
        title: editingTask.title,
        description: editingTask.description || "",
        priority: editingTask.priority || "medium",
        dateStarted: getLocalDateString(new Date(editingTask.dateStarted)),
        dateEnded: getLocalDateString(new Date(editingTask.dateEnded)),
      });
    } else {
      const today = getLocalDateString();
      const end = new Date();
      end.setDate(end.getDate() + defaultTaskLength);

      setFormData({
        title: "",
        description: "",
        priority: defaultTaskPriority,
        dateStarted: today,
        dateEnded: getLocalDateString(end),
      });
    }
    setErrors({});
    setIsSubmitting(false);
  }, [editingTask, defaultTaskPriority, defaultTaskLength]);

  // The covered days this task newly lands on: all of its days, or the ones a longer end date adds
  const oldEnd = editingTask ? getLocalDateString(new Date(editingTask.dateEnded)) : "";
  const newlyCovered = coveredDays.filter(
    ({ date }) => date >= formData.dateStarted && date <= formData.dateEnded && date > oldEnd,
  );

  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name as keyof CreateDailyTaskData]) {
      setErrors((prev) => ({
        ...prev,
        [name]: undefined,
      }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof CreateDailyTaskData, string>> = {};

    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    }

    if (!formData.dateStarted) {
      newErrors.dateStarted = "Start date is required";
    }

    if (!formData.dateEnded) {
      newErrors.dateEnded = "End date is required";
    }

    if (formData.dateStarted && formData.dateEnded) {
      const startDate = new Date(formData.dateStarted);
      const endDate = new Date(formData.dateEnded);

      if (startDate > endDate) {
        newErrors.dateEnded = "End date must be on or after start date";
      }

      // When editing, a new end date must be after today. A task on its last day keeps its own.
      if (editingTask && formData.dateEnded !== oldEnd) {
        const today = new Date(getLocalDateString());
        if (endDate <= today) {
          newErrors.dateEnded = "End date must be after today";
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const taskData = {
        ...formData,
        title: formData.title.trim(),
        description: formData.description?.trim(),
        ...(newlyCovered.length > 0 && { coveredDays: onCovered }),
      };

      if (editingTask && onUpdateTask) {
        const { dateEnded, ...rest } = taskData;
        const moved = dateEnded !== oldEnd;
        await onUpdateTask(editingTask._id, moved ? { ...rest, dateEnded } : rest);
      } else {
        await onAddTask(taskData);
      }
    } catch {
      // The page has said why; everything typed stays here to try again
    } finally {
      setIsSubmitting(false);
    }
  };

  let submitLabel = "Add task";
  if (isSubmitting) {
    submitLabel = "Saving...";
  } else if (editingTask) {
    submitLabel = "Update task";
  }

  return (
    <div
      className="bg-white dark:bg-surface p-4 sm:p-5 shadow-sm border border-gray-200 dark:border-white/15 rounded-xl mt-4"
      style={{ position: "relative" }}
    >
      <div className="mb-4 flex justify-between items-center">
        <h3 className="text-[15px] sm:text-base font-medium leading-snug text-gray-900 dark:text-white">
          {editingTask ? "Edit daily task" : "Add daily task"}
        </h3>
        <button
          type="button"
          aria-label="Cancel"
          className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:text-red-500 text-xl leading-none font-bold"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
          }}
          onClick={onCancel}
        >
          &times;
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left side: Title and Priority */}
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label
                htmlFor="title"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
              >
                Title *
              </label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className={`w-full h-9 sm:h-10 px-3 border rounded-lg text-sm bg-transparent text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-colors focus:outline-none ${
                  errors.title
                    ? "border-red-300 dark:border-red-700 focus:border-red-500 dark:focus:border-red-400 focus:ring-1 focus:ring-red-500 dark:focus:ring-red-400"
                    : "border-gray-200 dark:border-white/15 focus:border-black dark:focus:border-gray-500 focus:ring-1 focus:ring-black dark:focus:ring-white"
                }`}
                placeholder="Enter task title"
                disabled={isSubmitting}
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.title}
                </p>
              )}
            </div>

            {/* Priority */}
            <div>
              <label
                htmlFor="priority"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
              >
                Priority
              </label>
              <select
                id="priority"
                name="priority"
                value={formData.priority}
                onChange={handleInputChange}
                className="w-full h-9 sm:h-10 px-3 border border-gray-200 dark:border-white/15 bg-transparent text-black dark:text-white rounded-lg text-sm focus:outline-none focus:border-black dark:focus:border-gray-500 focus:ring-1 focus:ring-black dark:focus:ring-white transition-colors"
                disabled={isSubmitting}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          {/* Right side: Description (single line) and Date Range */}
          <div className="space-y-4">
            {/* Description - single line */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
              >
                Description
              </label>
              <input
                type="text"
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                className="w-full h-9 sm:h-10 px-3 border border-gray-200 dark:border-white/15 bg-transparent text-black dark:text-white rounded-lg text-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-black dark:focus:border-gray-500 focus:ring-1 focus:ring-black dark:focus:ring-white transition-colors"
                placeholder="Enter task description (optional)"
                disabled={isSubmitting}
              />
            </div>

            {/* Date Range - side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dateStarted"
                  className="flex items-center text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
                >
                  <Calendar className="w-4 h-4 mr-1.5" />
                  Start date *
                </label>
                <input
                  type="date"
                  id="dateStarted"
                  name="dateStarted"
                  value={formData.dateStarted}
                  onChange={handleInputChange}
                  onClick={(e) =>
                    !editingTask &&
                    (e.target as HTMLInputElement).showPicker?.()
                  }
                  className={`w-full h-9 sm:h-10 px-3 border rounded-lg text-sm bg-transparent text-black dark:text-white transition-colors focus:outline-none dark:[color-scheme:dark] ${
                    errors.dateStarted
                      ? "border-red-300 dark:border-red-700 focus:border-red-500 dark:focus:border-red-400 focus:ring-1 focus:ring-red-500 dark:focus:ring-red-400"
                      : "border-gray-200 dark:border-white/15 focus:border-black dark:focus:border-gray-500 focus:ring-1 focus:ring-black dark:focus:ring-white"
                  } ${
                    editingTask
                      ? "opacity-60 cursor-not-allowed bg-gray-100 dark:bg-raised"
                      : "cursor-pointer"
                  }`}
                  disabled={isSubmitting || !!editingTask}
                  title={
                    editingTask ? "Start date cannot be changed" : undefined
                  }
                />
                {editingTask && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Start date cannot be changed
                  </p>
                )}
                {errors.dateStarted && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.dateStarted}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="dateEnded"
                  className="flex items-center text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
                >
                  <Calendar className="w-4 h-4 mr-1.5" />
                  End date *
                </label>
                <input
                  type="date"
                  id="dateEnded"
                  name="dateEnded"
                  value={formData.dateEnded}
                  onChange={handleInputChange}
                  onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                  min={
                    editingTask
                      ? (() => {
                          const tomorrow = new Date();
                          tomorrow.setDate(tomorrow.getDate() + 1);
                          return getLocalDateString(tomorrow);
                        })()
                      : undefined
                  }
                  className={`w-full h-9 sm:h-10 px-3 border rounded-lg text-sm bg-transparent text-black dark:text-white transition-colors focus:outline-none cursor-pointer dark:[color-scheme:dark] ${
                    errors.dateEnded
                      ? "border-red-300 dark:border-red-700 focus:border-red-500 dark:focus:border-red-400 focus:ring-1 focus:ring-red-500 dark:focus:ring-red-400"
                      : "border-gray-200 dark:border-white/15 focus:border-black dark:focus:border-gray-500 focus:ring-1 focus:ring-black dark:focus:ring-white"
                  }`}
                  disabled={isSubmitting}
                />
                {editingTask && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    End date must be after today
                  </p>
                )}
                {errors.dateEnded && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.dateEnded}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {newlyCovered.length > 0 && (
          <CoveredDaysChoice days={newlyCovered} value={onCovered} onChange={setOnCovered} />
        )}

        {/* Submit Button */}
        <div className="flex justify-end gap-2 pt-2 sm:grid sm:grid-cols-2 sm:gap-4">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-4 text-[13px] sm:text-sm font-medium border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 bg-white dark:bg-surface hover:bg-gray-50 dark:hover:bg-raised hover:text-gray-900 dark:hover:text-white transition-colors disabled:opacity-50 rounded-lg"
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-9 px-4 text-[13px] sm:text-sm font-medium bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 rounded-lg"
            disabled={isSubmitting}
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddTaskForm;
