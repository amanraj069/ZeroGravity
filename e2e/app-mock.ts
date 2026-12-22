import { expect, type Page, type Route } from "@playwright/test";
import { mockBackend, type MockNote } from "./notes-mock";

// In-memory stand-in for the whole backend (everything except notes, which e2e/notes-mock.ts
// already covers). Shapes follow src/services/*.ts so the pages read them exactly as they read
// the real server. Built on mockBackend: it sets the fake token and answers anything unhandled
// with an empty success; the route registered here runs first and falls back to it.

export type Json = Record<string, unknown>;
export interface Logged {
  method: string;
  path: string;
  search: URLSearchParams;
  body: Json | null;
  headers: Record<string, string>;
}

const iso = (d: Date) => d.toISOString();
const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
/** YYYY-MM-DD in the browser's (and this process's) local time */
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const USER = {
  _id: "u1",
  userId: "u1",
  username: "asha.dev",
  email: "asha@example.com",
  firstName: "Asha",
  lastName: "Rao",
  role: "student",
  subscription: "pro",
  isActive: true,
  isVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  points: 1200,
  totalPointsEarned: 4000,
  unlockedBorders: ["default"],
  equippedBorder: "default",
  consecutiveLoginDays: 3,
  loginStreakDay: 3,
  loginStreakCompleted: false,
  loginStreakClaimed: true,
  usernameChangesCount: 0,
  isProfilePublic: true,
  hideProfileVisits: false,
  preferences: {},
};
export type MockUser = typeof USER & Json;

// ── fixtures ────────────────────────────────────────────────────────────────

export const course = (courseId: string, name: string, grade: string, credits = 4, absents = 0) => ({
  courseId,
  name,
  grade,
  credits,
  additionalInfo: "",
  absents,
  createdAt: "2026-01-10T00:00:00.000Z",
  updatedAt: "2026-01-10T00:00:00.000Z",
});

export const semester = (semesterId: string, name: string, order: number, courses: ReturnType<typeof course>[]) => ({
  semesterId,
  name,
  order,
  isCurrent: false,
  courses,
  createdAt: "2026-01-10T00:00:00.000Z",
  updatedAt: "2026-01-10T00:00:00.000Z",
});

export const dailyTask = (id: string, title: string, extra: Json = {}) => ({
  _id: id,
  userId: "u1",
  title,
  description: "",
  priority: "medium",
  dateStarted: iso(daysFromNow(-3)),
  dateEnded: iso(daysFromNow(10)),
  dailyStartTime: "09:00",
  dailyEndTime: "17:00",
  isActive: true,
  isCompletedToday: false,
  createdAt: iso(daysFromNow(-3)),
  updatedAt: iso(daysFromNow(-3)),
  ...extra,
});

/** A goal due at the end of this month, so the default "Current" filter shows it */
export const goal = (id: string, title: string, extra: Json = {}) => {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 12);
  return {
    _id: id,
    title,
    description: "",
    category: "monthly",
    priority: "medium",
    targetDate: iso(end),
    createdAt: iso(daysFromNow(-2)),
    completed: false,
    milestones: [] as Json[],
    ...extra,
  };
};

export const notification = (id: string, title: string, extra: Json = {}) => ({
  _id: id,
  userId: "u1",
  type: "system",
  title,
  message: `${title}: details`,
  points: 0,
  credits: 0,
  expiresAt: null as string | null,
  isRead: false,
  isClaimed: false,
  createdAt: iso(new Date(Date.now() - 5 * 60_000)),
  updatedAt: iso(new Date(Date.now() - 5 * 60_000)),
  ...extra,
});

export const practiceQuiz = (quizId: string, name: string, extra: Json = {}) => ({
  quizId,
  name,
  topic: name,
  categories: ["DSA"],
  difficulty: "medium",
  timePerQuestion: 30,
  numberOfQuestions: 10,
  createdAt: "2026-11-01T00:00:00.000Z",
  isGivenUp: false,
  maxTrials: 3,
  ...extra,
});

export const border = (id: string, name: string, price: number, extra: Json = {}) => ({
  id,
  name,
  price,
  color: "#CD7F32",
  description: `${name} frame`,
  tier: "common",
  owned: false,
  equipped: false,
  ...extra,
});

export const badge = (id: string, name: string, extra: Json = {}) => ({
  id,
  name,
  description: `How to earn ${name}`,
  category: "tasks",
  requirement: 10,
  current: 0,
  progress: 0,
  unlocked: false,
  metric: "totalTasksCompleted",
  earnedAt: null,
  tier: "bronze",
  ...extra,
});

export const leaderboardEntry = (userId: string, first: string, last: string, points: number, rank: number | null, streak = 2) => ({
  userId,
  points,
  rank,
  user: {
    userId,
    firstName: first,
    lastName: last,
    username: `${first.toLowerCase()}.${last.toLowerCase()}`,
    email: `${first.toLowerCase()}@example.com`,
    equippedBorder: "default",
    currentStreak: streak,
  },
});

export const hostedQuiz = (quizId: string, title: string, extra: Json = {}) => ({
  _id: `db-${quizId}`,
  quizId,
  title,
  description: "Weekly DSA warm-up",
  status: "published",
  joinCode: "ABC123",
  ownerUserId: "u1",
  questions: [
    { questionId: "q1", text: "Big-O of binary search?", options: [{ key: "A", text: "O(log n)", isCorrect: true }, { key: "B", text: "O(n)" }], timeLimitSeconds: 30, maxMarks: 1 },
  ],
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-02T00:00:00.000Z",
  ...extra,
});

export function defaultState() {
  return {
    user: { ...USER } as MockUser,
    semesters: [
      semester("s1", "Semester 1", 0, [course("c1", "Data Structures", "A", 4), course("c2", "Operating Systems", "B", 4)]),
      semester("s2", "Semester 2", 1, [course("c3", "Computer Networks", "O", 3), course("c4", "Compilers", "", 4)]),
    ],
    tasks: [] as ReturnType<typeof dailyTask>[],
    goals: [] as ReturnType<typeof goal>[],
    notifications: [] as ReturnType<typeof notification>[],
    practiceQuizzes: [] as ReturnType<typeof practiceQuiz>[],
    deletedPracticeQuizzes: [] as ReturnType<typeof practiceQuiz>[],
    hostedQuizzes: [] as Json[],
    borders: [
      border("default", "Default", 0, { tier: "free", owned: true, equipped: true }),
      border("bronze", "Bronze", 300),
      border("gold", "Gold", 1200),
      border("diamond", "Diamond", 5000, { tier: "legendary" }),
    ],
    badges: [
      badge("first-step", "First Step", { category: "start", requirement: 1, current: 1, progress: 1, unlocked: true, earnedAt: "2026-02-01T00:00:00.000Z" }),
      badge("spark", "Spark", { category: "streak", requirement: 3, current: 3, progress: 1, unlocked: true, earnedAt: "2026-03-01T00:00:00.000Z" }),
      badge("centurion", "Centurion", { category: "tasks", requirement: 100, current: 60, progress: 0.6 }),
      badge("night-owl", "Night Owl", { category: "time", requirement: 10, current: 1, progress: 0.1 }),
    ],
    streak: { currentStreak: 4, longestStreak: 9, streakLast: localDate(daysFromNow(-1)), totalActiveTasks: 0, completedToday: 0 },
    // Days a Future Voyager covers: { date, tasks, open }
    coveredDays: [] as { date: string; tasks: number; open: number }[],
    leaderboard: {
      weekStart: "2026-12-07T00:00:00.000Z",
      weekEnd: "2026-12-13T23:59:59.000Z",
      entries: [
        leaderboardEntry("u7", "Kiran", "Mehta", 950, 1, 12),
        leaderboardEntry("u8", "Dev", "Patel", 610, 2, 5),
        leaderboardEntry("u1", "Asha", "Rao", 420, 3, 4),
        leaderboardEntry("u9", "Nina", "Shah", 120, 4, 1),
      ],
      notEligibleEntries: [leaderboardEntry("u10", "Omar", "Ali", 0, null, 0)],
      notEligibleCount: 1,
    },
    visitors: [] as Json[],
    // AI credits (shape of GET /api/credits). The mock user is Pro: 100 a day, bank up to 200.
    credits: {
      daily: { allowance: 100, used: 20, remaining: 80, resetsAt: iso(new Date(Date.now() + 5 * 3_600_000)) },
      bank: { balance: 40, cap: 200, spentToday: 0, availableToday: 40 },
      spendable: 120,
      settings: { useBank: true, bankDailyLimit: null as number | null },
    },
    creditHistory: [] as Json[],
    powerups: {
      timeTravelTickets: { owned: 0, max: 7, price: 500, monthlyPurchased: 0, monthlyLimit: 5 },
      futureVoyagers: { owned: 0, max: 7, price: 400, monthlyPurchased: 0, monthlyLimit: 5, daysAhead: 7 },
      streakStatus: { canUse: false, missedDays: 0, previousStreak: 0 },
    },
  };
}
export type AppState = ReturnType<typeof defaultState>;

export type Responder = (body: Json | null, method: string) => { status?: number; body: unknown };

export interface MockOptions {
  /** false: the session check says signed out and no token is stored */
  signedIn?: boolean;
  /** Changes applied to the default fixtures */
  state?: (s: AppState) => void;
  /** Start with nothing in localStorage about badges, like a first visit on this browser */
  freshBrowser?: boolean;
  /** Notes the account has (e2e/notes-mock.ts, which serves them) */
  notes?: MockNote[];
}

/**
 * Stand in for the practice quiz generator, which answers line by line while it works: the test
 * sends each line itself. Call before page.goto; everything else still goes to mockApp.
 */
export async function mockQuizGeneration(page: Page) {
  await page.addInitScript(() => {
    const realFetch = window.fetch;
    const w = window as unknown as { __quiz: { body?: unknown; send: (l: unknown) => void; end: () => void; drop: () => void } };
    window.fetch = (input, init) => {
      if (!String(input).endsWith("/api/practice-quizzes/generate")) return realFetch(input, init);
      const text = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          w.__quiz = {
            body: JSON.parse(String(init?.body)),
            send: (line) => c.enqueue(text.encode(`${JSON.stringify(line)}\n`)),
            end: () => c.close(),
            drop: () => c.error(new TypeError("network error")),
          };
        },
      });
      return Promise.resolve(new Response(stream, { headers: { "content-type": "application/x-ndjson" } }));
    };
  });
  type Quiz = { __quiz: { body?: Json; send: (l: unknown) => void; end: () => void; drop: () => void } };
  return {
    body: () => page.evaluate(() => (window as unknown as Quiz).__quiz.body),
    progress: (stage: string, done = 0, total = 0) =>
      page.evaluate((l) => (window as unknown as Quiz).__quiz.send(l), { type: "progress", stage, done, total }),
    result: (body: Json) =>
      page.evaluate((l) => {
        const { __quiz } = window as unknown as Quiz;
        __quiz.send(l);
        __quiz.end();
      }, { type: "result", status: 200, ...body }),
    drop: () => page.evaluate(() => (window as unknown as Quiz).__quiz.drop()),
  };
}

/**
 * Mock the backend for one page. Returns the live state (mutate it to change what later
 * requests see) and a log of every backend request the app made, with parsed bodies.
 */
export async function mockApp(page: Page, opts: MockOptions = {}) {
  const signedIn = opts.signedIn !== false;
  const state = defaultState();
  opts.state?.(state);
  const requests: Logged[] = [];
  // Flip signedIn to change what the session check answers from now on (e.g. after a login)
  const control = { signedIn };
  // Per-test answers that take precedence over the defaults below (and are still logged)
  const overrides: Array<{ path: string | RegExp; respond: Responder }> = [];
  let nextId = 1000;
  const id = (p: string) => `${p}${nextId++}`;
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  const ok = (route: Route, data: unknown, extra: Json = {}) => json(route, { success: true, data, ...extra });

  // Nothing reaches a real server: anything not served by the dev server that is not the API is
  // dropped (fonts, Google sign-in, avatars), and the live-quiz socket gets a silent stand-in
  const devServer = (url: URL) => (url.hostname === "localhost" || url.hostname === "127.0.0.1") && url.port === "3000";
  await page.route((url) => !devServer(url) && !url.pathname.startsWith("/api/"), (route) => route.abort());
  await page.routeWebSocket((url) => !devServer(url), () => {});
  await mockBackend(page, opts.notes ?? []);
  await page.addInitScript(
    ({ signedIn, userId, seenBadges, revealedBadges }) => {
      if (!signedIn) localStorage.removeItem("authToken");
      // Popups that would cover the page under test: the cookie banner and badge moments. A
      // returning browser has already seen the badges it holds (BadgeUnlockWatcher's keys).
      localStorage.setItem("cookie-preference", "necessary");
      if (seenBadges) {
        localStorage.setItem(`zg_welcome_shown_${userId}`, "1");
        localStorage.setItem(`zg_bronze_seeded_${userId}`, "1");
        if (!localStorage.getItem(`zg_seen_badges_${userId}`)) localStorage.setItem(`zg_seen_badges_${userId}`, JSON.stringify(seenBadges));
        if (!localStorage.getItem(`zg_revealed_badges_${userId}`)) localStorage.setItem(`zg_revealed_badges_${userId}`, JSON.stringify(revealedBadges));
      }
    },
    {
      signedIn,
      userId: USER.userId,
      seenBadges: opts.freshBrowser ? null : state.badges.filter((b) => b.unlocked).map((b) => b.id),
      revealedBadges: state.badges.filter((b) => b.unlocked || b.progress >= 0.5).map((b) => b.id),
    },
  );

  const goalsResponse = () => {
    const done = state.goals.filter((g) => g.completed).length;
    return {
      goals: state.goals,
      analytics: {
        currentStreak: 0,
        longestStreak: 0,
        totalCompleted: done,
        totalGoals: state.goals.length,
        completionRate: state.goals.length ? Math.round((done / state.goals.length) * 100) : 0,
      },
      pagination: { page: 1, limit: 100, total: state.goals.length, hasNext: false },
    };
  };
  const isReward = (n: ReturnType<typeof notification>) => n.type === "leaderboard_reward" || n.points > 0;
  const notificationCounts = () => ({
    all: state.notifications.length,
    unread: state.notifications.filter((n) => !n.isRead).length,
    rewards: state.notifications.filter(isReward).length,
    updates: state.notifications.filter((n) => !isReward(n)).length,
  });
  const unreadCount = () => state.notifications.filter((n) => !n.isRead).length;
  // One page of a list, as the server pages it (?page, ?limit, ?search)
  const page1 = <T,>(rows: T[], search: URLSearchParams, match: (row: T, term: string) => boolean) => {
    const term = (search.get("search") || "").toLowerCase();
    const matches = term ? rows.filter((r) => match(r, term)) : rows;
    const page = Math.max(Number(search.get("page")) || 1, 1);
    const limit = Math.min(Math.max(Number(search.get("limit")) || 24, 1), 100);
    const items = matches.slice((page - 1) * limit, page * limit);
    return { items, pagination: { page, limit, total: matches.length, hasNext: page * limit < matches.length } };
  };

  await page.route(
    (url) => url.pathname.startsWith("/api/") && url.port !== "3000",
    async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const p = url.pathname;
      const m = req.method();
      let body: Json | null = null;
      try {
        body = req.postDataJSON();
      } catch {
        body = null;
      }
      requests.push({ method: m, path: p, search: url.searchParams, body, headers: req.headers() });
      const custom = [...overrides].reverse().find((o) => (typeof o.path === "string" ? o.path === p : o.path.test(p)));
      if (custom) {
        const answer = custom.respond(body, m);
        return json(route, answer.body, answer.status ?? 200);
      }

      // ── auth ──
      if (p === "/api/auth/session-status") {
        return control.signedIn
          ? json(route, { success: true, isLoggedIn: true, user: state.user, userId: state.user.userId })
          : json(route, { success: true, isLoggedIn: false });
      }
      if (p === "/api/auth/update-profile" && m === "PUT") {
        const b = body || {};
        const { preferences, ...rest } = b as { preferences?: Json };
        Object.assign(state.user, rest);
        if (preferences) state.user.preferences = { ...(state.user.preferences as Json), ...preferences };
        return json(route, { success: true, message: "Profile updated", user: state.user });
      }
      if (p === "/api/auth/profile-visitors") return ok(route, { visitors: state.visitors });
      if (p.startsWith("/api/auth/profile/")) {
        return ok(route, { user: { ...state.user, highestBadgeId: "spark" }, streakInfo: state.streak });
      }
      if (p === "/api/promo/status") return json(route, { success: true, availableCount: 0 });

      // ── shell ──
      if (p === "/api/notifications/count") {
        return ok(route, { unreadCount: unreadCount(), unclaimedCount: 0, hasNewNotifications: unreadCount() > 0 });
      }
      if (p === "/api/daily-tasks/streak/info") {
        return ok(route, { ...state.streak, totalActiveTasks: state.tasks.length, completedToday: state.tasks.filter((t) => t.isCompletedToday).length });
      }
      if (p === "/api/shop/powerups" && m === "GET") return ok(route, { ...state.powerups, userPoints: state.user.points });
      if (p === "/api/badges/progress" || p === "/api/badges/preview") {
        const preview = p.endsWith("preview");
        const badges = preview ? state.badges.map((b) => ({ ...b, unlocked: false, current: 0, progress: 0, earnedAt: null })) : state.badges;
        return ok(route, {
          badges,
          metrics: { maxStreak: 9, currentStreak: 4, totalTasksCompleted: 60, earlyBirdCount: 0, nightOwlCount: 1, completedGoalsCount: 0, perfectDaysCount: 2, practiceQuizzesCount: 0 },
          highestBadgeId: preview ? null : "spark",
        });
      }
      if (p === "/api/daily-tasks/activity/graph") {
        // ?year=YYYY: that calendar year (one completion on Mar 3); otherwise two completions yesterday
        const year = url.searchParams.get("year");
        if (year) {
          return ok(route, { activities: [{ date: `${year}-03-03`, count: 1 }], totalCompletions: 1, maxCount: 1, startDate: `${year}-01-01`, endDate: `${year}-12-31` });
        }
        const end = new Date();
        const start = daysFromNow(-120);
        return ok(route, { activities: [{ date: localDate(daysFromNow(-1)), count: 2 }], totalCompletions: 2, maxCount: 2, startDate: localDate(start), endDate: localDate(end) });
      }

      // ── notifications ──
      if (p === "/api/notifications" && m === "GET") {
        const filter = url.searchParams.get("filter") || "all";
        const rows = state.notifications.filter((n) =>
          filter === "unread" ? !n.isRead : filter === "rewards" ? isReward(n) : filter === "updates" ? !isReward(n) : true,
        );
        return ok(route, {
          notifications: rows,
          hasMore: false,
          nextCursor: null,
          counts: notificationCounts(),
          unreadCount: unreadCount(),
          unclaimedCount: state.notifications.filter((n) => n.points > 0 && !n.isClaimed).length,
          hasNewNotifications: unreadCount() > 0,
        });
      }
      if (p === "/api/notifications/read-all" && m === "PUT") {
        state.notifications.forEach((n) => (n.isRead = true));
        return ok(route, null);
      }
      const nRead = p.match(/^\/api\/notifications\/([^/]+)\/read$/);
      if (nRead && m === "PUT") {
        const n = state.notifications.find((x) => x._id === nRead[1]);
        if (n) n.isRead = true;
        return ok(route, n);
      }
      const nClaim = p.match(/^\/api\/notifications\/([^/]+)\/claim$/);
      if (nClaim && m === "POST") {
        const n = state.notifications.find((x) => x._id === nClaim[1])!;
        if (n.expiresAt && new Date(n.expiresAt) <= new Date()) {
          return json(route, { success: false, code: "REWARD_EXPIRED", message: "This reward has expired." }, 410);
        }
        // Like the server: credits past the bank's cap need the user's OK, then the excess is lost
        const bank = state.credits.bank;
        const room = Math.max(0, bank.cap - bank.balance);
        if (n.credits > room && body?.acceptOverflow !== true) {
          return json(route, {
            success: false, code: "CREDIT_OVERFLOW", message: "Overflow",
            credits: n.credits, fits: room, lost: n.credits - room, bank: { balance: bank.balance, cap: bank.cap },
          }, 409);
        }
        const creditsAdded = Math.min(n.credits, room);
        bank.balance += creditsAdded;
        bank.availableToday += creditsAdded;
        state.credits.spendable += creditsAdded;
        n.isClaimed = true;
        n.isRead = true;
        state.user.points += n.points;
        return ok(route, {
          notification: n, pointsAdded: n.points, creditsAdded, creditsLost: n.credits - creditsAdded,
          newTotalPoints: state.user.points,
        });
      }

      // ── AI credits ──
      if (p === "/api/credits" && m === "GET") {
        return ok(route, {
          ...state.credits,
          costs: { chatMessage: 1, practiceQuiz: 5, practiceQuizAgent: 10, studyPlan: 8, goalPlan: 5, categoryInsight: 2, hostedQuizQuestionsPerCredit: 5 },
          allowances: { basic: 30, pro: 100 },
          proMonthlyGrant: 100,
          rewards: {
            loginStreakDay7: 20,
            leaderboard: [30, 25, 20, 15, 12, 10, 8, 6, 5, 4].map((credits, i) => ({ coins: [1000, 500, 250, 200, 175, 150, 125, 100, 75, 50][i], credits })),
            badgeByTier: { bronze: 2, silver: 5, gold: 10, diamond: 20, cosmic: 40 },
          },
        });
      }
      if (p === "/api/credits/history" && m === "GET") {
        return ok(route, { items: state.creditHistory, pagination: { page: 1, limit: 20, total: state.creditHistory.length, totalPages: 1 } });
      }
      if (p === "/api/credits/settings" && m === "PUT") {
        const st = state.credits.settings;
        if (body && "useBank" in body) st.useBank = Boolean(body.useBank);
        if (body && "bankDailyLimit" in body) st.bankDailyLimit = body.bankDailyLimit as number | null;
        const bank = state.credits.bank;
        bank.availableToday = !st.useBank ? 0 : st.bankDailyLimit === null ? bank.balance : Math.min(bank.balance, st.bankDailyLimit - bank.spentToday);
        state.credits.spendable = state.credits.daily.remaining + bank.availableToday;
        return ok(route, state.credits);
      }

      // ── academia ──
      if (p === "/api/academia" && m === "GET") return ok(route, state.semesters);
      if (p === "/api/academia/semesters" && m === "POST") {
        const s = semester(id("s"), String(body?.name), state.semesters.length, []);
        state.semesters.push(s);
        return ok(route, s, { message: "Semester created" });
      }
      const sem = p.match(/^\/api\/academia\/semesters\/([^/]+)$/);
      if (sem) {
        const s = state.semesters.find((x) => x.semesterId === sem[1]);
        if (!s) return json(route, { success: false, message: "Semester not found" }, 404);
        if (m === "GET") return ok(route, s);
        if (m === "PUT") return ok(route, Object.assign(s, body));
        if (m === "DELETE") {
          state.semesters.splice(state.semesters.indexOf(s), 1);
          return ok(route, null);
        }
      }
      const addCourse = p.match(/^\/api\/academia\/semesters\/([^/]+)\/courses$/);
      if (addCourse && m === "POST") {
        const s = state.semesters.find((x) => x.semesterId === addCourse[1])!;
        const b = body as { name: string; grade?: string; credits?: number; absents?: number; additionalInfo?: string };
        const c = { ...course(id("c"), b.name, b.grade || "", b.credits ?? 4, b.absents ?? 0), additionalInfo: b.additionalInfo || "" };
        s.courses.push(c);
        return ok(route, c);
      }
      const oneCourse = p.match(/^\/api\/academia\/semesters\/([^/]+)\/courses\/([^/]+)$/);
      if (oneCourse) {
        const s = state.semesters.find((x) => x.semesterId === oneCourse[1])!;
        const c = s.courses.find((x) => x.courseId === oneCourse[2])!;
        if (m === "PUT") return ok(route, Object.assign(c, body));
        if (m === "DELETE") {
          s.courses.splice(s.courses.indexOf(c), 1);
          return ok(route, null);
        }
      }

      // ── daily tasks ──
      if (p === "/api/daily-tasks" && m === "GET") return ok(route, state.tasks);
      if (p === "/api/daily-tasks" && m === "POST") {
        const t = dailyTask(id("t"), String(body?.title), body || {});
        state.tasks.push(t);
        return ok(route, t);
      }
      const toggleTask = p.match(/^\/api\/daily-tasks\/([^/]+)\/toggle-completion$/);
      if (toggleTask && m === "PATCH") {
        const t = state.tasks.find((x) => x._id === toggleTask[1])!;
        t.isCompletedToday = !t.isCompletedToday;
        state.user.points += t.isCompletedToday ? 10 : -10;
        return ok(route, {
          taskId: t._id,
          isCompleted: t.isCompletedToday,
          allTasksCompleted: state.tasks.every((x) => x.isCompletedToday),
          ...(t.isCompletedToday ? { pointsAwarded: 10 } : { pointsDeducted: 10 }),
          totalPoints: state.user.points,
        });
      }
      if (p === "/api/daily-tasks/covered-days" && m === "GET") return ok(route, { days: state.coveredDays });
      if (p === "/api/daily-tasks/covered-days/done" && m === "POST") {
        const day = state.coveredDays.find((d) => d.date === body?.date)!;
        const tasksMarked = day.open;
        day.open = 0;
        state.tasks.forEach((t) => (t.isCompletedToday = true));
        return ok(route, { date: day.date, tasksMarked, currentStreak: state.streak.currentStreak });
      }
      const oneTask = p.match(/^\/api\/daily-tasks\/([^/]+)$/);
      if (oneTask) {
        const t = state.tasks.find((x) => x._id === oneTask[1]);
        if (m === "DELETE") {
          state.tasks = state.tasks.filter((x) => x._id !== oneTask[1]);
          return ok(route, null);
        }
        if (m === "PUT" && t) return ok(route, Object.assign(t, body));
        if (m === "GET") return ok(route, t);
      }

      // ── goals ──
      if (p === "/api/goals" && m === "GET") return ok(route, goalsResponse());
      // The AI goal planner: 5 credits, a goal with milestones spread up to the target date
      if (p === "/api/goals/ai-plan" && m === "POST") {
        const b = body as Json;
        const c = state.credits;
        if (c.spendable < 5) {
          return route.fulfill({
            status: 402, contentType: "application/json",
            body: JSON.stringify({ success: false, code: "INSUFFICIENT_CREDITS", message: "Not enough AI credits: this needs 5.", credits: c }),
          });
        }
        const fromDaily = Math.min(5, c.daily.remaining);
        c.daily.used += fromDaily;
        c.daily.remaining -= fromDaily;
        c.bank.balance -= 5 - fromDaily;
        c.bank.availableToday -= 5 - fromDaily;
        c.spendable -= 5;
        const start = new Date(`${b.startDate}T00:00:00`).getTime();
        const end = new Date(`${b.targetDate}T00:00:00`).getTime();
        const at = (f: number) => localDate(new Date(start + Math.round(((end - start) / 86_400_000) * f) * 86_400_000));
        return json(route, {
          success: true,
          goal: {
            title: `Master ${String(b.goal).toLowerCase()}`,
            description: "Steady practice with a clear finish line.",
            category: b.category,
            priority: b.priority,
            targetDate: b.targetDate,
            milestones: [
              { title: "Learn the core patterns", description: "Notes for each one", targetDate: at(1 / 3) },
              { title: "Solve 20 practice problems", targetDate: at(2 / 3) },
              { title: "Pass a timed mock test", targetDate: at(1) },
            ],
          },
          credits: c,
        });
      }
      if (p === "/api/goals" && m === "POST") {
        const b = body as Json;
        const g = goal(id("g"), String(b.title), {
          ...b,
          targetDate: new Date(String(b.targetDate)).toISOString(),
          milestones: ((b.milestones as Json[]) || []).map((ms) => ({ ...ms, _id: id("m"), completed: false, createdAt: iso(new Date()) })),
        });
        state.goals.push(g);
        return ok(route, g);
      }
      const toggleGoal = p.match(/^\/api\/goals\/([^/]+)\/toggle-completion$/);
      if (toggleGoal && m === "PATCH") {
        const g = state.goals.find((x) => x._id === toggleGoal[1])!;
        g.completed = !g.completed;
        return ok(route, { ...g, completedAt: g.completed ? iso(new Date()) : undefined });
      }
      const oneGoal = p.match(/^\/api\/goals\/([^/]+)$/);
      if (oneGoal) {
        const g = state.goals.find((x) => x._id === oneGoal[1]);
        if (m === "DELETE") {
          state.goals = state.goals.filter((x) => x._id !== oneGoal[1]);
          return ok(route, null);
        }
        if (m === "PUT" && g) return ok(route, Object.assign(g, body));
        if (m === "GET") return ok(route, g);
      }

      // ── practice + hosted quizzes ──
      if (p === "/api/practice-quizzes" && m === "GET") {
        if (!url.searchParams.get("page")) return ok(route, state.practiceQuizzes);
        const { items, pagination } = page1(state.practiceQuizzes, url.searchParams, (q, t) =>
          `${q.name} ${q.topic}`.toLowerCase().includes(t),
        );
        return ok(route, items, { pagination });
      }
      if (p === "/api/practice-quizzes/deleted/all") {
        const { items, pagination } = page1(state.deletedPracticeQuizzes, url.searchParams, (q, t) =>
          `${q.name} ${q.topic}`.toLowerCase().includes(t),
        );
        return ok(route, items, { pagination });
      }
      if (p === "/api/practice-quizzes/analytics") return ok(route, { attempts: [], categoryStats: [] });
      if (p === "/api/practice-quizzes/analytics/category-insight") return json(route, { success: false, message: "No attempts yet" });
      const restorePractice = p.match(/^\/api\/practice-quizzes\/([^/]+)\/restore$/);
      if (restorePractice && m === "POST") {
        const q = state.deletedPracticeQuizzes.find((x) => x.quizId === restorePractice[1]);
        state.deletedPracticeQuizzes = state.deletedPracticeQuizzes.filter((x) => x.quizId !== restorePractice[1]);
        if (q) state.practiceQuizzes.push(q);
        return json(route, { success: true, message: "Quiz restored" });
      }
      const onePractice = p.match(/^\/api\/practice-quizzes\/([^/]+)$/);
      if (onePractice && m === "DELETE") {
        const q = state.practiceQuizzes.find((x) => x.quizId === onePractice[1]);
        state.practiceQuizzes = state.practiceQuizzes.filter((x) => x.quizId !== onePractice[1]);
        if (q) state.deletedPracticeQuizzes.push(q);
        return json(route, { success: true, message: "Quiz moved to trash" });
      }
      const practiceById = p.match(/^\/api\/practice-quizzes\/([^/]+)$/);
      if (practiceById && m === "GET") {
        const q = state.practiceQuizzes.find((x) => x.quizId === practiceById[1]);
        return q ? ok(route, q, { attempts: [] }) : json(route, { success: false, message: "Quiz not found" }, 404);
      }
      const hostedPart = p.match(/^\/api\/quizzes\/([^/]+)\/(participants|sessions|leaderboard)$/);
      if (hostedPart && m === "GET") {
        if (hostedPart[2] === "participants") return json(route, { success: true, participants: [], pagination: { page: 1, total: 0, hasNext: false } });
        if (hostedPart[2] === "sessions") return json(route, { success: true, sessions: [] });
        return json(route, { success: true, leaderboard: [] });
      }
      const hostedById = p.match(/^\/api\/quizzes\/([^/]+)$/);
      if (hostedById && m === "GET" && hostedById[1] !== "deleted") {
        const q = state.hostedQuizzes.find((x) => x.quizId === hostedById[1]);
        return q ? json(route, { success: true, quiz: q }) : json(route, { success: false, message: "Quiz not found" }, 404);
      }
      if (p === "/api/quizzes" && m === "GET") {
        const { items, pagination } = page1(state.hostedQuizzes, url.searchParams, (q, t) => String(q.title).toLowerCase().includes(t));
        return ok(route, items, { pagination });
      }

      // ── shop ──
      if (p === "/api/shop/items") return ok(route, { borders: state.borders, userPoints: state.user.points });
      if (p === "/api/shop/purchase" && m === "POST") {
        const b = state.borders.find((x) => x.id === body?.borderId)!;
        if (state.user.points < b.price) return json(route, { success: false, message: "Not enough points" }, 400);
        state.user.points -= b.price;
        b.owned = true;
        state.user.unlockedBorders = [...state.user.unlockedBorders, b.id];
        return json(route, { success: true, message: `${b.name} unlocked!`, data: { newPoints: state.user.points, unlockedBorders: state.user.unlockedBorders } });
      }
      if (p === "/api/shop/equip" && m === "POST") {
        state.borders.forEach((x) => (x.equipped = x.id === body?.borderId));
        state.user.equippedBorder = String(body?.borderId);
        return json(route, { success: true, message: "Equipped", data: { equippedBorder: body?.borderId } });
      }
      if (p === "/api/shop/powerups/buy" && m === "POST") {
        const item = body?.type === "futureVoyager" ? state.powerups.futureVoyagers : state.powerups.timeTravelTickets;
        if (state.user.points < item.price) return json(route, { success: false, message: "Not enough points" }, 400);
        state.user.points -= item.price;
        item.owned += 1;
        item.monthlyPurchased += 1;
        return json(route, { success: true, message: "Power-up purchased!", data: { newPoints: state.user.points, owned: item.owned, monthlyPurchased: item.monthlyPurchased } });
      }
      if (p === "/api/shop/points") {
        return ok(route, { points: state.user.points, totalPointsEarned: state.user.totalPointsEarned, equippedBorder: state.user.equippedBorder });
      }

      // ── leaderboard ──
      if (p === "/api/leaderboard") return ok(route, state.leaderboard);

      return route.fallback();
    },
  );

  /** The logged requests to `path` (exact match, or a RegExp) with this method */
  const sent = (method: string, path: string | RegExp) =>
    requests.filter((r) => r.method === method && (typeof path === "string" ? r.path === path : path.test(r.path)));
  /** Waits until a request like that has been made and returns the last one */
  const waitForRequest = async (method: string, path: string | RegExp) => {
    await expect.poll(() => sent(method, path).length, { message: `${method} ${path}` }).toBeGreaterThan(0);
    const all = sent(method, path);
    return all[all.length - 1];
  };
  /** Answer `path` (exact, or a RegExp) with `respond` from now on, ahead of the defaults */
  const override = (path: string | RegExp, respond: Responder) => {
    overrides.push({ path, respond });
  };
  return { state, requests, sent, waitForRequest, control, override };
}

// Console errors that are not the app's fault: requests this file aborts on purpose (anything
// external) or answers with an error status, and React's hydration-attribute warning, which the
// shared dev server raises on every shell page while its server build of DashboardLayout lags
// the client one (see the report). Everything else is counted.
const NOISE = [/^Failed to load resource/, /A tree hydrated but some attributes of the server rendered HTML didn't match/];

/**
 * Collects uncaught page errors and console errors. The Next.js dev overlay lists exactly these
 * ("Runtime Error" for uncaught ones, "Console Error" for console.error), so an empty list means
 * the overlay has nothing to show. Call before page.goto.
 */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  const consoleErrors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !NOISE.some((re) => re.test(msg.text()))) consoleErrors.push(msg.text().slice(0, 300));
  });
  return {
    errors,
    consoleErrors,
    expectClean() {
      expect(errors, "uncaught page errors").toEqual([]);
      expect(consoleErrors, "errors the Next overlay would show").toEqual([]);
    },
  };
}

/** Whether the page scrolls sideways at the current viewport */
export const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
