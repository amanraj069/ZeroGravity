import { apiCallWithAuth, API_ENDPOINTS, idempotencyHeaders } from "@/config/api";

export interface DailyTask {
  _id: string;
  userId: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high";
  dateStarted: string;
  dateEnded: string;
  dailyStartTime?: string;
  dailyEndTime?: string;
  lastCompletedDate?: string;
  // Set on tasks created by the AI planner
  estimatedMinutes?: number;
  isActive: boolean;
  isCompletedToday?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDailyTaskData {
  title: string;
  description?: string;
  priority: "low" | "medium" | "high";
  dateStarted: string;
  dateEnded: string;
  dailyStartTime?: string;
  dailyEndTime?: string;
}

export interface UpdateDailyTaskData extends Partial<CreateDailyTaskData> {
  isActive?: boolean;
}

export interface DailyTasksAnalytics {
  currentStreak: number;
  longestStreak: number;
  streakLast: string | null;
  totalActiveTasks: number;
  completedToday: number;
}

export interface CompletionHistory {
  [date: string]: Array<{
    _id: string;
    taskId: string;
    completedDate: string;
    completedAt: string;
  }>;
}

// ─── Study Planner Types ───────────────────────────────────────────────────

export interface StudyPlanTask {
  date: string;
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  selected: boolean;
  // How long the task should take; a day's tasks add up to the hours asked for
  estimatedMinutes?: number;
  // The task's slot in its plan (e.g. "d3b2"). Sent back on save so the same
  // slot can never be saved twice.
  key?: string;
}

// What is sent to the server when plan tasks are saved
export type StudyPlanTaskInput = Omit<StudyPlanTask, "selected">;

export interface StudyPlanQuota {
  used: number;
  limit: number;
  remaining: number;
}

export interface GenerateStudyPlanResponse {
  success: boolean;
  plan?: StudyPlanTask[];
  planId?: string;
  tasksPerDay?: number;
  minutesPerDay?: number;
  // Set when the plan is usable but not everything went to plan
  notice?: string;
  topic?: string;
  startDate?: string;
  endDate?: string;
  hoursPerDay?: number;
  studyStyle?: string;
  quota?: StudyPlanQuota;
  message?: string;
  fallbackOccurred?: boolean;
  modelUsed?: string;
}

export interface BulkCreateResponse {
  success: boolean;
  data?: DailyTask[];
  count?: number;
  // Tasks skipped because an earlier attempt had already saved them
  alreadySaved?: number;
  message?: string;
}

class DailyTasksService {
  // Get all daily tasks for a user (optionally for a specific date)
  async getDailyTasks(date?: string): Promise<DailyTask[]> {
    const url = date
      ? `${API_ENDPOINTS.DAILY_TASKS.LIST}?date=${encodeURIComponent(date)}`
      : API_ENDPOINTS.DAILY_TASKS.LIST;

    const response = await apiCallWithAuth(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // Get a specific daily task by ID
  async getDailyTask(taskId: string): Promise<DailyTask> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.DAILY_TASKS.GET(taskId)
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // Create a new daily task
  async createDailyTask(taskData: CreateDailyTaskData): Promise<DailyTask> {
    const response = await apiCallWithAuth(API_ENDPOINTS.DAILY_TASKS.CREATE, {
      method: "POST",
      body: JSON.stringify(taskData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // Update a daily task
  async updateDailyTask(
    taskId: string,
    updateData: UpdateDailyTaskData
  ): Promise<DailyTask> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.DAILY_TASKS.UPDATE(taskId),
      {
        method: "PUT",
        body: JSON.stringify(updateData),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // Toggle task completion for today (or specified date)
  async toggleTaskCompletion(
    taskId: string,
    date?: string
  ): Promise<{
    taskId: string;
    isCompleted: boolean;
    allTasksCompleted: boolean;
    pointsAwarded?: number;
    pointsDeducted?: number;
    pointsBreakdown?: { reason: string; points: number }[];
    totalPoints?: number;
  }> {
    const body = date ? JSON.stringify({ date }) : JSON.stringify({});
    const response = await apiCallWithAuth(
      API_ENDPOINTS.DAILY_TASKS.TOGGLE_COMPLETION(taskId),
      {
        method: "PATCH",
        body,
        headers: idempotencyHeaders(),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // Delete a daily task
  async deleteDailyTask(taskId: string): Promise<void> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.DAILY_TASKS.DELETE(taskId),
      {
        method: "DELETE",
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }
  }

  // Get streak information
  async getStreakInfo(): Promise<DailyTasksAnalytics> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.DAILY_TASKS.STREAK_INFO
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // Get completion history
  async getCompletionHistory(
    startDate?: string,
    endDate?: string
  ): Promise<{
    stats: CompletionHistory;
    totalCompletions: number;
  }> {
    const params = new URLSearchParams();
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);

    const queryString = params.toString();
    const url = queryString
      ? `${API_ENDPOINTS.DAILY_TASKS.COMPLETION_HISTORY}?${queryString}`
      : API_ENDPOINTS.DAILY_TASKS.COMPLETION_HISTORY;

    const response = await apiCallWithAuth(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.data;
  }

  // ─── Study Planner Methods ───────────────────────────────────────────────

  // Generate an AI study plan
  async generateStudyPlan(
    topic: string,
    startDate: string,
    endDate: string,
    hoursPerDay: number = 2,
    studyStyle: string = "balanced"
  ): Promise<GenerateStudyPlanResponse> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.STUDY_PLANNER.GENERATE,
      {
        method: "POST",
        body: JSON.stringify({ topic, startDate, endDate, hoursPerDay, studyStyle }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      // Return the error with quota info for the UI to display
      return {
        success: false,
        message: data.message || `Request failed with status ${response.status}`,
        quota: data.quota,
      };
    }

    return data;
  }

  // Bulk create study tasks from a generated plan. With the plan's id the save
  // is safe to repeat: tasks an earlier attempt saved are skipped, not doubled.
  async bulkCreateStudyTasks(
    tasks: StudyPlanTaskInput[],
    planId?: string
  ): Promise<BulkCreateResponse> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.STUDY_PLANNER.BULK_CREATE,
      {
        method: "POST",
        body: JSON.stringify({ tasks, planId }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data;
  }

  // Get study plan generation quota
  async getStudyPlanQuota(): Promise<StudyPlanQuota> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.STUDY_PLANNER.QUOTA
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    return data.quota;
  }

  // Helper method to format time for display
  static formatTime(time: string): string {
    const [hours, minutes] = time.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  }

  // Helper method to get today's date string
  static getTodayDateString(): string {
    return new Date().toISOString().split("T")[0];
  }

  // Helper method to check if a date is today
  static isToday(dateString: string): boolean {
    return dateString === this.getTodayDateString();
  }
}

export const dailyTasksService = new DailyTasksService();
export default dailyTasksService;
