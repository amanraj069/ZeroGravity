import { API_ENDPOINTS, apiCall, apiCallWithAuth } from "@/config/api";
import { QuizListResponse, QuizSessionSummary, QuizSessionDetail } from "@/types/quiz";

export interface QuizOption {
  key: string;
  text: string;
  isCorrect?: boolean;
}

export interface QuizQuestion {
  questionId?: string;
  text: string;
  options: QuizOption[];
  timeLimitSeconds: number;
  maxMarks: number;
}

export interface QuizDraft {
  title: string;
  description?: string;
  questions: QuizQuestion[];
}

export const createQuiz = async (draft: QuizDraft) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.CREATE, {
    method: "POST",
    body: JSON.stringify(draft),
  });
  return res.json();
};

export const generateQuizWithAI = async (prompt: string, numOptions: number, numQuestions: number, difficulty: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.GENERATE_AI, {
    method: "POST",
    body: JSON.stringify({ prompt, numOptions, numQuestions, difficulty }),
  });
  return res.json();
};
export const updateDraft = async (
  quizId: string,
  draft: Partial<QuizDraft>,
) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.GET(quizId), {
    method: "PATCH",
    body: JSON.stringify(draft),
  });
  return res.json();
};

export const publishQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.PUBLISH(quizId), {
    method: "POST",
  });
  return res.json();
};

export const getQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.GET(quizId));
  return res.json();
};

export const getQuizPublicInfo = async (quizId: string) => {
  const res = await apiCall(API_ENDPOINTS.QUIZZES.GET_PUBLIC_INFO(quizId));
  return res.json();
};

export const getCurrentQuestion = async (
  quizId: string,
  quizUserId?: string,
) => {
  const url = quizUserId
    ? `${API_ENDPOINTS.QUIZZES.CURRENT(quizId)}?quizUserId=${quizUserId}`
    : API_ENDPOINTS.QUIZZES.CURRENT(quizId);
  const res = await apiCall(url);
  return res.json();
};

export const joinQuiz = async (
  joinCode: string,
  name: string,
  avatar?: string,
  rejoinToken?: string,
) => {
  const res = await apiCall(API_ENDPOINTS.QUIZZES.JOIN, {
    method: "POST",
    body: JSON.stringify({ joinCode, name, avatar, rejoinToken }),
  });
  return res.json();
};

// The server hands participants out a page at a time. A lobby, a host screen and the "N joined"
// counts all need the whole room, so these walk every page and return one complete list in the
// same shape a single page has. A page that fails makes the whole call fail: half a room must
// never be shown as the room.
const MAX_PARTICIPANT_PAGES = 40;

async function allParticipantPages(
  fetchPage: (page: number) => Promise<Response>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> {
  const first = await (await fetchPage(1)).json();
  if (!first?.success || !Array.isArray(first.participants)) return first;

  const seen = new Set<string>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const participants: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const add = (rows: any[]) => {
    for (const row of rows) {
      // Someone leaving between two requests shifts the pages by one; never list a person twice
      const id = String(row?.quizUserId ?? row?._id ?? "");
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      participants.push(row);
    }
  };
  add(first.participants);

  let hasNext = first.pagination?.hasNext === true;
  for (let page = 2; hasNext && page <= MAX_PARTICIPANT_PAGES; page++) {
    const next = await (await fetchPage(page)).json();
    if (!next?.success || !Array.isArray(next.participants)) return next;
    add(next.participants);
    hasNext = next.pagination?.hasNext === true && next.participants.length > 0;
  }

  return {
    ...first,
    participants,
    pagination: {
      ...first.pagination,
      total: Math.max(first.pagination?.total ?? 0, participants.length),
      hasNext,
    },
  };
}

/** Everyone in the quiz, for its owner. */
export const listParticipants = async (quizId: string) =>
  allParticipantPages((page) =>
    apiCallWithAuth(`${API_ENDPOINTS.QUIZZES.PARTICIPANTS(quizId)}?limit=500&page=${page}`),
  );

/**
 * Everyone in the quiz, for a participant. With `me` (the caller's quizUserId) the answer also
 * carries `isMember`: whether the server still has them in this quiz.
 */
export const listParticipantsPublic = async (quizId: string, me?: string) =>
  allParticipantPages((page) => {
    const qs = new URLSearchParams({ limit: "100", page: String(page) });
    if (me) qs.set("me", me);
    return apiCall(`${API_ENDPOINTS.QUIZZES.PARTICIPANTS_PUBLIC(quizId)}?${qs}`);
  });

export const hostQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.PUBLISH(quizId), {
    method: "POST",
  });
  return res.json();
};

export const startQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.START(quizId), {
    method: "POST",
  });
  return res.json();
};

export const pushQuestion = async (quizId: string, index: number) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.PUSH(quizId, index), {
    method: "POST",
  });
  return res.json();
};

// The rejoin token proves the request comes from this participant
const participantHeaders = (rejoinToken: string) => ({
  "X-Quiz-Session-Token": rejoinToken,
});

export const submitAnswer = async (
  quizId: string,
  payload: {
    quizUserId: string;
    questionId: string;
    selectedOptionKey: string;
    timeLeftSeconds: number;
  },
  rejoinToken: string,
) => {
  const res = await apiCall(API_ENDPOINTS.QUIZZES.ANSWER(quizId), {
    method: "POST",
    headers: participantHeaders(rejoinToken),
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const leaderboard = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.LEADERBOARD(quizId));
  return res.json();
};

export const endQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.END(quizId), {
    method: "POST",
  });
  return res.json();
};

export const unhostQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.UNHOST(quizId), {
    method: "POST",
  });
  return res.json();
};

export const endQuestion = async (quizId: string) => {
  const res = await apiCallWithAuth(
    API_ENDPOINTS.QUIZZES.END_QUESTION(quizId),
    {
      method: "POST",
    },
  );
  return res.json();
};

export const leaveQuiz = async (
  quizId: string,
  quizUserId: string,
  rejoinToken: string,
) => {
  const res = await apiCall(API_ENDPOINTS.QUIZZES.LEAVE(quizId), {
    method: "POST",
    headers: participantHeaders(rejoinToken),
    body: JSON.stringify({ quizUserId }),
  });
  return res.json();
};

// Host removing a participant: authorised by the host's own session
export const removeParticipant = async (quizId: string, quizUserId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.LEAVE(quizId), {
    method: "POST",
    body: JSON.stringify({ quizUserId }),
  });
  return res.json();
};

export const clearParticipants = async (quizId: string) => {
  const res = await apiCallWithAuth(
    `${API_ENDPOINTS.QUIZZES.GET(quizId)}/participants/clear`,
    { method: "POST" },
  );
  return res.json();
};

export const deleteQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.DELETE(quizId), {
    method: "DELETE",
  });
  return res.json();
};

export const listDeletedQuizzes = async (params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<QuizListResponse> => {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const url = `${API_ENDPOINTS.QUIZZES.LIST_DELETED}${
    qs.toString() ? `?${qs.toString()}` : ""
  }`;
  const res = await apiCallWithAuth(url);
  return res.json();
};

export const restoreQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.RESTORE(quizId), {
    method: "POST",
  });
  return res.json();
};

export const permanentlyDeleteQuiz = async (quizId: string) => {
  const res = await apiCallWithAuth(
    API_ENDPOINTS.QUIZZES.DELETE_PERMANENT(quizId),
    {
      method: "DELETE",
    },
  );
  return res.json();
};

// Simple obfuscation (not cryptographic): base64
export const obfuscate = (text: string) => {
  if (typeof window === "undefined") return text;
  try {
    return btoa(unescape(encodeURIComponent(text)));
  } catch {
    return text;
  }
};
export const deobfuscate = (text: string) => {
  if (typeof window === "undefined") return text;
  try {
    return decodeURIComponent(escape(atob(text)));
  } catch {
    return text;
  }
};

// Admin services
export const adminListPastQuizzes = async (params?: {
  ownerUserId?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const qs = new URLSearchParams();
  if (params?.ownerUserId) qs.set("ownerUserId", params.ownerUserId);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const url = API_ENDPOINTS.QUIZZES.ADMIN_LIST_PAST(qs.toString());
  const res = await apiCallWithAuth(url);
  return res.json();
};

export const adminQuizDetails = async (quizId: string) => {
  const res = await apiCallWithAuth(
    API_ENDPOINTS.QUIZZES.ADMIN_DETAILS(quizId),
  );
  return res.json();
};

// List quizzes by current user
export const listUserQuizzes = async (params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<QuizListResponse> => {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const url = `${API_ENDPOINTS.QUIZZES.LIST}${
    qs.toString() ? `?${qs.toString()}` : ""
  }`;
  if (process.env.NODE_ENV === "development") {
    console.log("Making API call to:", url);
  }
  const res = await apiCallWithAuth(url);
  if (process.env.NODE_ENV === "development") {
    console.log("API response status:", res.status);
  }
  const data = await res.json();
  if (process.env.NODE_ENV === "development") {
    console.log("API response data:", data);
  }
  return data;
};

// Quiz sessions (history)
export const getQuizSessions = async (
  quizId: string,
): Promise<{ success: boolean; sessions: QuizSessionSummary[] }> => {
  const res = await apiCallWithAuth(API_ENDPOINTS.QUIZZES.SESSIONS(quizId));
  return res.json();
};

export const getSessionDetails = async (
  quizId: string,
  sessionId: string,
): Promise<{ success: boolean; session: QuizSessionDetail }> => {
  const res = await apiCallWithAuth(
    API_ENDPOINTS.QUIZZES.SESSION_DETAIL(quizId, sessionId),
  );
  return res.json();
};
