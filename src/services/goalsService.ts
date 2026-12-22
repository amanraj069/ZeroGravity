import { apiCallWithAuth, API_ENDPOINTS } from "@/config/api";
import type { CreditBalance } from "@/services/creditsService";

export interface Milestone {
  id: string;
  title: string;
  description?: string;
  targetDate: Date;
  completed: boolean;
  createdAt: Date;
  progress?: number;
}

export interface Goal {
  _id: string;
  id?: string; // For compatibility with existing frontend code
  title: string;
  description?: string;
  category: "weekly" | "monthly" | "quarterly" | "yearly";
  priority: "low" | "medium" | "high";
  targetDate: Date;
  createdAt: Date;
  completed: boolean;
  milestones: Milestone[];
  completedAt?: Date;
  progress?: number;
}

export interface GoalsAnalytics {
  currentStreak: number;
  longestStreak: number;
  totalCompleted: number;
  totalGoals: number;
  completionRate: number;
}

export interface GoalsResponse {
  goals: Goal[];
  analytics: GoalsAnalytics;
}

// API Response interfaces (using string dates instead of Date objects)
interface ApiMilestone
  extends Omit<Milestone, "id" | "targetDate" | "createdAt"> {
  _id: string;
  targetDate: string;
  createdAt: string;
}

interface ApiGoal
  extends Omit<
    Goal,
    "_id" | "id" | "targetDate" | "createdAt" | "completedAt" | "milestones"
  > {
  _id: string;
  targetDate: string;
  createdAt: string;
  completedAt?: string;
  milestones: ApiMilestone[];
}

export interface CreateGoalData {
  title: string;
  description?: string;
  category: "weekly" | "monthly" | "quarterly" | "yearly";
  priority: "low" | "medium" | "high";
  targetDate: string | Date;
  milestones?: Array<{
    title: string;
    description?: string;
    targetDate: string | Date;
  }>;
}

export type GoalCategory = "weekly" | "monthly" | "quarterly" | "yearly";

/** What the goal AI planner is asked */
export interface GoalPlanInput {
  goal: string;
  context?: string;
  category: GoalCategory;
  priority: "low" | "medium" | "high";
  /** YYYY-MM-DD: when the milestones may start, and the goal's target date */
  startDate: string;
  targetDate: string;
}

/** A drafted goal, ready to review and save with createGoal (dates are YYYY-MM-DD) */
export interface GoalDraft {
  title: string;
  description: string;
  category: GoalCategory;
  priority: "low" | "medium" | "high";
  targetDate: string;
  milestones: Array<{ title: string; description?: string; targetDate: string }>;
}

export interface GoalPlanResponse {
  success: boolean;
  goal?: GoalDraft;
  message?: string;
  code?: string;
  credits?: CreditBalance;
  /** AI credits this draft cost */
  creditsSpent?: number;
}

export interface UpdateGoalData {
  title?: string;
  description?: string;
  category?: "weekly" | "monthly" | "quarterly" | "yearly";
  priority?: "low" | "medium" | "high";
  targetDate?: string | Date;
  completed?: boolean;
  milestones?: Array<{
    /** An existing milestone's id, so the server keeps its done state when others are removed */
    id?: string;
    title: string;
    description?: string;
    targetDate: string | Date;
  }>;
}

// 100 goals a page: far more than anyone keeps, and still a bound
const MAX_GOAL_PAGES = 30;

/** Why the server said no, in its own words ("Target date must be in the future") */
const failure = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => null);
  return new Error(body?.message || fallback);
};

export const goalsService = {
  // Get all goals with analytics
  // The goals screen filters, sorts and counts in the browser, so it needs every goal, and the
  // server hands them out a page at a time. Walk the pages; a page that fails fails the whole
  // call, because half a list of goals must never be shown as the list.
  async getGoals(): Promise<GoalsResponse> {
    const fetchPage = async (page: number) => {
      const response = await apiCallWithAuth(`${API_ENDPOINTS.GOALS.LIST}?limit=100&page=${page}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch goals: ${response.statusText}`);
      }
      const body = await response.json();
      if (!body.success) {
        throw new Error(body.message || "Failed to fetch goals");
      }
      return body;
    };

    const data = await fetchPage(1);
    const seen = new Set<string>(data.data.goals.map((goal: ApiGoal) => goal._id));
    let hasNext = data.data.pagination?.hasNext === true;
    for (let page = 2; hasNext && page <= MAX_GOAL_PAGES; page++) {
      const next = await fetchPage(page);
      for (const goal of next.data.goals as ApiGoal[]) {
        // A goal added or deleted between two requests shifts the pages; never list one twice
        if (seen.has(goal._id)) continue;
        seen.add(goal._id);
        data.data.goals.push(goal);
      }
      hasNext = next.data.pagination?.hasNext === true && next.data.goals.length > 0;
    }

    // Convert date strings to Date objects and add id field for compatibility
    const processedGoals = data.data.goals.map((goal: ApiGoal) => ({
      ...goal,
      id: goal._id, // Add id field for frontend compatibility
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      completedAt: goal.completedAt ? new Date(goal.completedAt) : undefined,
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    }));

    return {
      goals: processedGoals,
      analytics: data.data.analytics,
    };
  },

  // Get a specific goal by ID
  async getGoal(id: string): Promise<Goal> {
    const response = await apiCallWithAuth(API_ENDPOINTS.GOALS.GET(id));

    if (!response.ok) {
      throw new Error(`Failed to fetch goal: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to fetch goal");
    }

    const goal = data.data;
    return {
      ...goal,
      id: goal._id,
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      completedAt: goal.completedAt ? new Date(goal.completedAt) : undefined,
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        id: milestone._id,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    };
  },

  // Draft a goal with AI. Failures come back as { success: false } with the server's reason and,
  // when credits ran short, the balance.
  async planGoal(input: GoalPlanInput): Promise<GoalPlanResponse> {
    const response = await apiCallWithAuth(API_ENDPOINTS.GOALS.AI_PLAN, {
      method: "POST",
      body: JSON.stringify(input),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      return {
        success: false,
        message: data.message || `Request failed with status ${response.status}`,
        code: data.code,
        credits: data.credits,
      };
    }
    return data;
  },

  // Create a new goal
  async createGoal(goalData: CreateGoalData): Promise<Goal> {
    const response = await apiCallWithAuth(API_ENDPOINTS.GOALS.CREATE, {
      method: "POST",
      body: JSON.stringify(goalData),
    });

    if (!response.ok) throw await failure(response, "Couldn't save that goal");

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to create goal");
    }

    const goal = data.data;
    return {
      ...goal,
      id: goal._id,
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        id: milestone._id,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    };
  },

  // Update a goal
  async updateGoal(id: string, updateData: UpdateGoalData): Promise<Goal> {
    const response = await apiCallWithAuth(API_ENDPOINTS.GOALS.UPDATE(id), {
      method: "PUT",
      body: JSON.stringify(updateData),
    });

    if (!response.ok) throw await failure(response, "Couldn't save that goal");

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to update goal");
    }

    const goal = data.data;
    return {
      ...goal,
      id: goal._id,
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      completedAt: goal.completedAt ? new Date(goal.completedAt) : undefined,
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        id: milestone._id,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    };
  },

  // Delete a goal
  async deleteGoal(id: string): Promise<void> {
    const response = await apiCallWithAuth(API_ENDPOINTS.GOALS.DELETE(id), {
      method: "DELETE",
    });

    if (!response.ok) throw await failure(response, "Couldn't delete that goal");

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to delete goal");
    }
  },

  // Toggle goal completion
  async toggleGoalCompletion(id: string): Promise<Goal> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.GOALS.TOGGLE_COMPLETION(id),
      {
        method: "PATCH",
      }
    );

    if (!response.ok) throw await failure(response, "Couldn't save that goal");

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to toggle goal completion");
    }

    const goal = data.data;
    return {
      ...goal,
      id: goal._id,
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      completedAt: goal.completedAt ? new Date(goal.completedAt) : undefined,
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        id: milestone._id,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    };
  },

  // Toggle milestone completion
  async toggleMilestoneCompletion(
    goalId: string,
    milestoneId: string
  ): Promise<Goal> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.GOALS.TOGGLE_MILESTONE(goalId, milestoneId),
      {
        method: "PATCH",
      }
    );

    if (!response.ok) throw await failure(response, "Couldn't save that goal");

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to toggle milestone completion");
    }

    const goal = data.data;
    return {
      ...goal,
      id: goal._id,
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      completedAt: goal.completedAt ? new Date(goal.completedAt) : undefined,
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        id: milestone._id,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    };
  },

  // Get goals by category
  async getGoalsByCategory(
    category: "weekly" | "monthly" | "quarterly" | "yearly"
  ): Promise<Goal[]> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.GOALS.BY_CATEGORY(category)
    );

    if (!response.ok) {
      throw new Error(
        `Failed to fetch goals by category: ${response.statusText}`
      );
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to fetch goals by category");
    }

    return data.data.map((goal: ApiGoal) => ({
      ...goal,
      id: goal._id,
      targetDate: new Date(goal.targetDate),
      createdAt: new Date(goal.createdAt),
      completedAt: goal.completedAt ? new Date(goal.completedAt) : undefined,
      milestones: goal.milestones.map((milestone: ApiMilestone) => ({
        ...milestone,
        id: milestone._id,
        targetDate: new Date(milestone.targetDate),
        createdAt: new Date(milestone.createdAt),
      })),
    }));
  },
};
