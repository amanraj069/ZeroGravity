import { API_ENDPOINTS, apiCallWithAuth } from "@/config/api";

/** What the user can spend on AI, as the server reports it */
export interface CreditBalance {
  daily: { allowance: number; used: number; remaining: number; resetsAt: string };
  bank: { balance: number; cap: number; spentToday: number; availableToday: number };
  /** What the next AI action can draw on right now */
  spendable: number;
  settings: { useBank: boolean; bankDailyLimit: number | null };
}

export interface CreditCosts {
  chatMessage: number;
  practiceQuiz: number;
  practiceQuizAgent: number;
  studyPlan: number;
  goalPlan: number;
  categoryInsight: number;
  hostedQuizQuestionsPerCredit: number;
}

export interface CreditsInfo extends CreditBalance {
  costs: CreditCosts;
  allowances: { basic: number; pro: number };
  proMonthlyGrant: number;
  rewards: {
    loginStreakDay7: number;
    leaderboard: { coins: number; credits: number }[];
    badgeByTier: Record<string, number>;
  };
}

export interface CreditHistoryItem {
  id: string;
  type: "spend" | "refund" | "grant" | "reward" | "overflow" | "admin";
  amount: number;
  daily: number;
  bank: number;
  feature?: string;
  reason?: string;
  createdAt: string;
}

export interface CreditHistorySummary {
  earned: Record<string, number>;
  spent: number;
  lost: number;
}

/** The 402 an AI route answers with when the user can't pay */
export class InsufficientCreditsError extends Error {
  constructor(
    message: string,
    public cost: number,
    public credits?: CreditBalance,
  ) {
    super(message);
    this.name = "InsufficientCreditsError";
  }
}

/** Turn a 402 body into an InsufficientCreditsError (or null if it isn't one) */
export function creditErrorFrom(status: number, body: unknown): InsufficientCreditsError | null {
  const b = body as { code?: string; message?: string; cost?: number; credits?: CreditBalance } | null;
  if (status !== 402 || b?.code !== "INSUFFICIENT_CREDITS") return null;
  return new InsufficientCreditsError(b.message || "Not enough AI credits", b.cost ?? 0, b.credits);
}

/** Cost of generating `n` hosted-quiz questions (mirrors the server) */
export const hostedQuizCost = (n: number, perCredit = 5) => Math.max(1, Math.ceil(n / perCredit));

export const BANK_LIMIT_CHOICES = [null, 10, 25, 50, 100] as const;

export const creditsService = {
  async getCredits(): Promise<CreditsInfo> {
    const res = await apiCallWithAuth(API_ENDPOINTS.CREDITS.GET);
    const data = await res.json().catch(() => ({}));
    // The top bar reads this on every page, so a reply without the balance counts as a failure
    if (!res.ok || !data.success || !data.data?.settings) throw new Error(data.message || "Couldn't load your AI credits");
    return data.data;
  },

  async getHistory(page = 1): Promise<{
    items: CreditHistoryItem[];
    pagination: { page: number; totalPages: number; total: number };
    /** All-time totals, on page 1: earned by source, spent on AI, lost to a full bank */
    summary?: CreditHistorySummary;
  }> {
    const res = await apiCallWithAuth(`${API_ENDPOINTS.CREDITS.HISTORY}?page=${page}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || "Couldn't load your credit history");
    return data.data;
  },

  async updateSettings(settings: Partial<CreditBalance["settings"]>): Promise<CreditBalance> {
    const res = await apiCallWithAuth(API_ENDPOINTS.CREDITS.SETTINGS, {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || "Couldn't save your credit settings");
    return data.data;
  },
};
