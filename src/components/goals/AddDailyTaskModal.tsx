"use client";

import React, { useState, useEffect } from "react";
import { Clock, Calendar } from "lucide-react";
import Modal, {
  modalButtonPrimary,
  modalButtonSecondary,
  modalField,
  modalFieldError,
  modalLabel,
} from "@/components/ui/Modal";
import {
  DailyTask,
  CreateDailyTaskData,
  UpdateDailyTaskData,
} from "@/services/dailyTasksService";

interface AddDailyTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTask: (taskData: CreateDailyTaskData) => Promise<void>;
  onUpdateTask?: (
    taskId: string,
    updateData: UpdateDailyTaskData
  ) => Promise<void>;
  editingTask?: DailyTask | null;
}

const AddDailyTaskModal: React.FC<AddDailyTaskModalProps> = ({
  isOpen,
  onClose,
  onAddTask,
  onUpdateTask,
  editingTask,
}) => {
  const [formData, setFormData] = useState<CreateDailyTaskData>({
    title: "",
    description: "",
    priority: "medium",
    dateStarted: new Date().toISOString().split("T")[0], // Today's date by default
    dateEnded: "",
    dailyStartTime: "09:00",
    dailyEndTime: "17:00",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof CreateDailyTaskData, string>>
  >({});

  // Reset form when modal opens/closes or editing task changes
  useEffect(() => {
    if (isOpen) {
      if (editingTask) {
        // Populate form with editing task data
        setFormData({
          title: editingTask.title,
          description: editingTask.description || "",
          priority: editingTask.priority || "medium",
          dateStarted: new Date(editingTask.dateStarted)
            .toISOString()
            .split("T")[0],
          dateEnded: new Date(editingTask.dateEnded)
            .toISOString()
            .split("T")[0],
          dailyStartTime: editingTask.dailyStartTime,
          dailyEndTime: editingTask.dailyEndTime,
        });
      } else {
        // Reset to default values for new task
        const today = new Date().toISOString().split("T")[0];
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);

        setFormData({
          title: "",
          description: "",
          priority: "medium",
          dateStarted: today,
          dateEnded: nextWeek.toISOString().split("T")[0],
          dailyStartTime: "09:00",
          dailyEndTime: "17:00",
        });
      }
      setErrors({});
      setIsSubmitting(false);
    }
  }, [isOpen, editingTask]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear error when user starts typing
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
    }

    if (!formData.dailyStartTime) {
      newErrors.dailyStartTime = "Daily start time is required";
    }

    if (!formData.dailyEndTime) {
      newErrors.dailyEndTime = "Daily end time is required";
    }

    if (formData.dailyStartTime && formData.dailyEndTime) {
      const [startHour, startMin] = formData.dailyStartTime
        .split(":")
        .map(Number);
      const [endHour, endMin] = formData.dailyEndTime.split(":").map(Number);

      const startTotalMinutes = startHour * 60 + startMin;
      const endTotalMinutes = endHour * 60 + endMin;

      if (startTotalMinutes >= endTotalMinutes) {
        newErrors.dailyEndTime = "End time must be after start time";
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
      };

      if (editingTask && onUpdateTask) {
        await onUpdateTask(editingTask._id, taskData);
      } else {
        await onAddTask(taskData);
      }

      onClose();
    } catch (error) {
      console.error("Error saving daily task:", error);
      setErrors({
        title: error instanceof Error ? error.message : "Failed to save task",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  type Field = "title" | "dateStarted" | "dateEnded" | "dailyStartTime" | "dailyEndTime";
  const fieldClass = (name: Field) => `${modalField} ${errors[name] ? modalFieldError : ""}`;
  const errorText = (name: Field) =>
    errors[name] ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors[name]}</p> : null;
  const idleSubmitLabel = editingTask ? "Save changes" : "Add task";

  return (
    <Modal title={editingTask ? "Edit daily task" : "New daily task"} onClose={onClose} busy={isSubmitting}>
      <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
        <div>
          <label htmlFor="title" className={modalLabel}>
            Title
          </label>
          <input
            type="text"
            id="title"
            name="title"
            value={formData.title}
            onChange={handleInputChange}
            className={fieldClass("title")}
            placeholder="What will you do each day?"
            disabled={isSubmitting}
          />
          {errorText("title")}
        </div>

        <div>
          <label htmlFor="description" className={modalLabel}>
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            value={formData.description}
            onChange={handleInputChange}
            className={`${modalField} resize-none`}
            placeholder="Optional"
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label htmlFor="priority" className={modalLabel}>
            Priority
          </label>
          <select
            id="priority"
            name="priority"
            value={formData.priority}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                priority: e.target.value as "low" | "medium" | "high",
              }))
            }
            className={`${modalField} cursor-pointer`}
            disabled={isSubmitting}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="dateStarted" className={modalLabel}>
              <Calendar size={14} className="text-gray-400" />
              Start date
            </label>
            <input
              type="date"
              id="dateStarted"
              name="dateStarted"
              value={formData.dateStarted}
              onChange={handleInputChange}
              className={fieldClass("dateStarted")}
              disabled={isSubmitting}
            />
            {errorText("dateStarted")}
          </div>
          <div>
            <label htmlFor="dateEnded" className={modalLabel}>
              <Calendar size={14} className="text-gray-400" />
              End date
            </label>
            <input
              type="date"
              id="dateEnded"
              name="dateEnded"
              value={formData.dateEnded}
              onChange={handleInputChange}
              className={fieldClass("dateEnded")}
              disabled={isSubmitting}
            />
            {errorText("dateEnded")}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="dailyStartTime" className={modalLabel}>
              <Clock size={14} className="text-gray-400" />
              Start time
            </label>
            <input
              type="time"
              id="dailyStartTime"
              name="dailyStartTime"
              value={formData.dailyStartTime}
              onChange={handleInputChange}
              className={fieldClass("dailyStartTime")}
              disabled={isSubmitting}
            />
            {errorText("dailyStartTime")}
          </div>
          <div>
            <label htmlFor="dailyEndTime" className={modalLabel}>
              <Clock size={14} className="text-gray-400" />
              End time
            </label>
            <input
              type="time"
              id="dailyEndTime"
              name="dailyEndTime"
              value={formData.dailyEndTime}
              onChange={handleInputChange}
              className={fieldClass("dailyEndTime")}
              disabled={isSubmitting}
            />
            {errorText("dailyEndTime")}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={modalButtonSecondary} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" className={modalButtonPrimary} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : idleSubmitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AddDailyTaskModal;
