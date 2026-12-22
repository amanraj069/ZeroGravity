import API_BASE_URL, { apiCallWithAuth } from "@/config/api";
import { PROGRESS_TYPE, readWithProgress } from "@/lib/progressStream";
import type { CreditBalance } from "@/services/creditsService";

export interface PracticeQuizOption {
  key: string;
  text: string;
}

export interface PracticeQuizQuestion {
  questionId: string;
  text: string;
  options: PracticeQuizOption[];
  // correctKey and explanation are only available if the quiz is given up, or fetched via attempt insights.
  // For GOD difficulty, correctKey is a comma-joined sorted string of keys e.g. "A,C".
  correctKey?: string;
  explanation?: string;
  // Per-question timer set by AI for Hard/GOD mode. Null/absent for Easy/Medium.
  timePerQuestion?: number | null;
  isMultiSelect?: boolean;
}

export interface PracticeQuiz {
  quizId: string;
  name?: string;
  topic: string;
  categories: string[];
  difficulty: string;
  timePerQuestion: number;
  numberOfQuestions: number;
  questions?: PracticeQuizQuestion[];
  createdAt: string;
  isGivenUp: boolean;
  maxTrials: number;
}

export interface PracticeAttempt {
  attemptId: string;
  quizId: string;
  trialNumber: number;
  score: number;
  totalQuestions: number;
  pointsEarned: number;
  userAnswers: Record<string, string>;
  completedAt: string;
}

/**
 * How far a quiz being generated has got, as the server reports it:
 *   plan    agent mode: splitting the topic up
 *   write   `done` of `total` questions written; stays 0 when the AI answers in one go
 *   check   agent mode: `done` of `total` answers verified
 *   fix     agent mode: rewriting the `total` questions that failed
 *   save    all written, being stored
 */
export interface QuizProgress {
  stage: "plan" | "write" | "check" | "fix" | "save";
  done: number;
  total: number;
}

export const QUIZ_READY_EVENT = "zg:quiz-ready";

export interface GenerateQuizResult {
  success: boolean;
  message?: string;
  quizId?: string;
  creditsSpent?: number;
  credits?: CreditBalance;
}

export const generatePracticeQuiz = async (
  topic: string,
  categories: string[],
  difficulty: string,
  timePerQuestion: number,
  numberOfQuestions: number,
  name: string = "",
  useAgent: boolean = false,
  onProgress: (progress: QuizProgress) => void = () => {},
): Promise<GenerateQuizResult> => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/generate`,
    {
      method: "POST",
      headers: { Accept: `${PROGRESS_TYPE}, application/json` },
      body: JSON.stringify({
        topic,
        name,
        categories,
        difficulty,
        timePerQuestion,
        numberOfQuestions,
        useAgent,
      }),
    },
  );
  const result = await readWithProgress<GenerateQuizResult, QuizProgress>(response, onProgress);
  // An open list of quizzes shows the new one at once
  if (result.success) window.dispatchEvent(new Event(QUIZ_READY_EVENT));
  return result;
};

export interface QuizListQuery {
  page?: number;
  limit?: number;
  search?: string;
}

const listQuery = (params?: QuizListQuery) => {
  if (!params) return "";
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search) qs.set("search", params.search);
  const text = qs.toString();
  return text ? `?${text}` : "";
};

/**
 * With `params`, one page of the list (searched on the server, with `pagination` in the answer).
 * Without, every practice quiz, which the progress page needs for its category names.
 */
export const getPracticeQuizzes = async (params?: QuizListQuery) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes${listQuery(params)}`,
  );
  return response.json();
};

export const getPracticeQuizById = async (quizId: string) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}`,
  );
  return response.json();
};

export const submitPracticeAttempt = async (
  quizId: string,
  userAnswers: Record<string, string>,
) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}/attempt`,
    {
      method: "POST",
      body: JSON.stringify({ userAnswers }),
    },
  );
  return response.json();
};

export const giveUpPracticeQuiz = async (quizId: string) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}/give-up`,
    {
      method: "POST",
    },
  );
  return response.json();
};

export const getPracticeAttemptInsights = async (
  quizId: string,
  attemptId: string,
) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}/attempts/${attemptId}`,
  );
  return response.json();
};

export const deletePracticeQuiz = async (quizId: string) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}`,
    {
      method: "DELETE",
    },
  );
  return response.json();
};

export const listDeletedPracticeQuizzes = async (params?: QuizListQuery) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/deleted/all${listQuery(params)}`,
  );
  return response.json();
};

export const restorePracticeQuiz = async (quizId: string) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}/restore`,
    {
      method: "POST",
    },
  );
  return response.json();
};

export const getPracticeAnalytics = async () => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/analytics`,
  );
  return response.json();
};

export const getCategoryInsights = async (
  category: string,
  forceRefresh: boolean = false,
) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/analytics/category-insight`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, forceRefresh }),
    },
  );
  const data = await response.json();
  // Include status code in response for rate limit handling
  return { ...data, status: response.status };
};

export const permanentlyDeletePracticeQuiz = async (quizId: string) => {
  const response = await apiCallWithAuth(
    `${API_BASE_URL}/api/practice-quizzes/${quizId}/permanent`,
    {
      method: "DELETE",
    },
  );
  return response.json();
};
