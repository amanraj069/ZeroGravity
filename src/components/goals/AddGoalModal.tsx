"use client";

import React, { useState, useEffect } from "react";
import { Plus, X } from "lucide-react";
import { CreateGoalData, Goal, UpdateGoalData } from "@/services/goalsService";
import Modal, { modalButtonPrimary, modalButtonSecondary, modalField, modalLabel } from "@/components/ui/Modal";

interface AddGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddGoal: (goal: CreateGoalData) => void;
  onUpdateGoal?: (id: string, goal: UpdateGoalData) => void;
  editingGoal?: Goal | null;
}

const AddGoalModal: React.FC<AddGoalModalProps> = ({
  isOpen,
  onClose,
  onAddGoal,
  onUpdateGoal,
  editingGoal,
}) => {
  const isEditing = !!editingGoal;

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "monthly" as "weekly" | "monthly" | "quarterly" | "yearly",
    priority: "medium" as "low" | "medium" | "high",
    targetDate: "",
  });

  const [milestones, setMilestones] = useState<
    Array<{
      id?: string;
      title: string;
      description: string;
      targetDate: string;
    }>
  >([]);

  // Populate form when editing
  useEffect(() => {
    if (editingGoal) {
      setFormData({
        title: editingGoal.title,
        description: editingGoal.description || "",
        category: editingGoal.category,
        priority: editingGoal.priority,
        targetDate: editingGoal.targetDate.toISOString().split("T")[0],
      });

      setMilestones(
        editingGoal.milestones.map((milestone) => ({
          id: milestone.id,
          title: milestone.title,
          description: milestone.description || "",
          targetDate: milestone.targetDate.toISOString().split("T")[0],
        }))
      );
    } else {
      // Reset form for new goal
      setFormData({
        title: "",
        description: "",
        category: "monthly",
        priority: "medium",
        targetDate: "",
      });
      setMilestones([]);
    }
  }, [editingGoal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isEditing && editingGoal && onUpdateGoal) {
      const updateData: UpdateGoalData = {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        priority: formData.priority,
        targetDate: formData.targetDate,
        milestones: milestones.map((milestone) => ({
          id: milestone.id,
          title: milestone.title,
          description: milestone.description,
          targetDate: milestone.targetDate,
        })),
      };

      onUpdateGoal(editingGoal._id, updateData);
    } else {
      const newGoal: CreateGoalData = {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        priority: formData.priority,
        targetDate: formData.targetDate,
        milestones: milestones.map((milestone) => ({
          title: milestone.title,
          description: milestone.description,
          targetDate: milestone.targetDate,
        })),
      };

      onAddGoal(newGoal);
    }

    onClose();

    // Reset form
    setFormData({
      title: "",
      description: "",
      category: "monthly",
      priority: "medium",
      targetDate: "",
    });
    setMilestones([]);
  };

  const addMilestone = () => {
    setMilestones((prev) => [
      ...prev,
      {
        title: "",
        description: "",
        targetDate: "",
      },
    ]);
  };

  const updateMilestone = (index: number, field: string, value: string) => {
    setMilestones((prev) =>
      prev.map((milestone, i) =>
        i === index ? { ...milestone, [field]: value } : milestone
      )
    );
  };

  const removeMilestone = (index: number) => {
    setMilestones((prev) => prev.filter((_, i) => i !== index));
  };

  if (!isOpen) return null;

  return (
    <Modal title={isEditing ? "Edit goal" : "New goal"} onClose={onClose} size="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
        <div>
          <label htmlFor="goal-title" className={modalLabel}>
            Title
          </label>
          <input
            id="goal-title"
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
            className={modalField}
            placeholder="What do you want to achieve?"
          />
        </div>

        <div>
          <label htmlFor="goal-description" className={modalLabel}>
            Description
          </label>
          <textarea
            id="goal-description"
            value={formData.description}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
            className={`${modalField} resize-none`}
            rows={3}
            placeholder="Optional"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="goal-category" className={modalLabel}>
              Timeframe
            </label>
            <select
              id="goal-category"
              required
              value={formData.category}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  category: e.target.value as "weekly" | "monthly" | "quarterly" | "yearly",
                }))
              }
              className={`${modalField} cursor-pointer`}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>

          <div>
            <label htmlFor="goal-priority" className={modalLabel}>
              Priority
            </label>
            <select
              id="goal-priority"
              required
              value={formData.priority}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, priority: e.target.value as "low" | "medium" | "high" }))
              }
              className={`${modalField} cursor-pointer`}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div>
            <label htmlFor="goal-target" className={modalLabel}>
              Target date
            </label>
            <input
              id="goal-target"
              type="date"
              required
              value={formData.targetDate}
              onChange={(e) => setFormData((prev) => ({ ...prev, targetDate: e.target.value }))}
              className={modalField}
            />
          </div>
        </div>

        <div>
          <p className={modalLabel}>Milestones</p>
          {milestones.length > 0 && (
            <div className="mb-2 space-y-2">
              {milestones.map((milestone, milestoneIndex) => (
                <div
                  key={milestoneIndex}
                  className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3 dark:border-white/10 sm:flex-row sm:items-center"
                >
                  <input
                    type="text"
                    value={milestone.title}
                    onChange={(e) => updateMilestone(milestoneIndex, "title", e.target.value)}
                    className={`${modalField} sm:flex-1`}
                    placeholder="Milestone title"
                    aria-label={`Milestone ${milestoneIndex + 1} title`}
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={milestone.targetDate}
                      onChange={(e) => updateMilestone(milestoneIndex, "targetDate", e.target.value)}
                      className={`${modalField} sm:w-40`}
                      aria-label={`Milestone ${milestoneIndex + 1} date`}
                    />
                    <button
                      type="button"
                      onClick={() => removeMilestone(milestoneIndex)}
                      aria-label="Remove milestone"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={addMilestone}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-300 text-sm font-medium text-gray-600 transition-colors hover:border-gray-400 hover:text-gray-900 dark:border-white/15 dark:text-gray-400 dark:hover:border-white/30 dark:hover:text-white"
          >
            <Plus size={15} />
            Add milestone
          </button>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={modalButtonSecondary}>
            Cancel
          </button>
          <button type="submit" className={modalButtonPrimary}>
            {isEditing ? "Save changes" : "Create goal"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AddGoalModal;
