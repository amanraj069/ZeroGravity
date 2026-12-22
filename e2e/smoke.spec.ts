import { test, expect } from "@playwright/test";
import { mockApp, watchErrors, horizontalOverflow, practiceQuiz, hostedQuiz } from "./app-mock";

// Every page opens, shows its heading and raises no errors, signed in and signed out.
// The backend is mocked (e2e/app-mock.ts); runs against the dev server on :3000.
//   npx playwright test e2e/smoke.spec.ts --workers=1

const withQuizzes = {
  state: (s: import("./app-mock").AppState) => {
    s.practiceQuizzes.push(practiceQuiz("pq1", "Graph algorithms"));
    s.hostedQuizzes.push(hostedQuiz("hq1", "Friday DSA quiz"));
  },
};

// [path, heading the page shows]
const SIGNED_IN: Array<[string, string | RegExp]> = [
  ["/dashboard", "Dashboard"],
  ["/dashboard/inbox", "Inbox"],
  ["/dashboard/goals", "Tasks & goals"],
  ["/dashboard/notes", "All notes"],
  ["/dashboard/quizzes", "My quizzes"],
  ["/dashboard/quizzes/deleted", "Trash"],
  ["/dashboard/quizzes/practice/progress", "Practice Progress"],
  ["/dashboard/quizzes/practice/generate", "Generate AI quiz"],
  ["/dashboard/quizzes/practice/pq1", "Graph algorithms"],
  ["/dashboard/academia", "Academia"],
  ["/dashboard/academia/s1", "Semester 1"],
  ["/leaderboard", "Leaderboard"],
  ["/studentsHub", "Students Hub"],
  ["/badges", "Badges"],
  ["/shop", "Shop"],
  ["/profile", "Profile"],
  ["/profileVisitors", "Profile visitors"],
  ["/settings", "Settings"],
  ["/help", "Help & support"],
  ["/help/daily-tasks", "Daily tasks"],
];

const PUBLIC: Array<[string, string | RegExp]> = [
  ["/", /Break free from/],
  ["/about", "A calmer way to plan, study and grow."],
  ["/contact", "Get in touch"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms and Conditions"],
  ["/cancellation", "Cancellation and Refunds"],
  ["/shipping", "Shipping Policy"],
  ["/login", "Welcome back"],
  ["/signup", "Create your account"],
  ["/forgot-password", "Reset your password"],
  ["/joinQuiz", "Join quiz"],
  ["/this-page-does-not-exist", "This page drifted out of orbit"],
];

// Signed out, sections of the app open in the shell with a locked view (LockedPage), not a redirect
const LOCKED: Array<[string, string]> = [
  ["/dashboard", "Your day, at a glance"],
  ["/dashboard/inbox", "Rewards and reminders land here"],
  ["/dashboard/goals", "Plan it, do it, keep the streak"],
  ["/dashboard/notes", "Notes that stay organised"],
  ["/dashboard/quizzes", "Practise until it sticks"],
  ["/dashboard/academia/s1", "Every grade in one place"],
  ["/leaderboard", "See where you'd rank"],
  ["/shop", "Spend what you earn"],
  ["/profile", "A profile that shows your progress"],
  ["/profileVisitors", "See who visited your profile"],
  ["/settings", "Make it yours"],
];

test.describe("signed in, every app page", () => {
  for (const [path, heading] of SIGNED_IN) {
    test(`${path} shows "${heading}" without errors`, async ({ page }) => {
      const watch = watchErrors(page);
      await mockApp(page, withQuizzes);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({ timeout: 20000 });
      // Let late requests (badges, streak, inventory) land before checking for errors
      await page.waitForLoadState("networkidle");
      watch.expectClean();
    });
  }

  test("the host page of a published quiz shows the quiz and its join code", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page, withQuizzes);
    await page.goto("/dashboard/quizzes/host/hq1?code=ABC123");
    await expect(page.getByRole("heading", { name: "Friday DSA quiz" }).first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("heading", { name: "Participants" }).first()).toBeVisible();
    await expect(page.getByText("ABC123").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    watch.expectClean();
  });

  test("dashboard banners side by side are the same height, whatever their text wraps to", async ({ page }) => {
    await mockApp(page);
    for (const width of [820, 1100, 1512]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/dashboard");
      const height = async (name: string) =>
        (await page.getByRole("main").getByRole("link").filter({ hasText: name }).first().boundingBox())!.height;
      await expect(page.getByRole("main").getByText("Write, organise, and manage your notes")).toBeVisible();
      expect(await height("Create and take quizzes")).toBeCloseTo(await height("Write, organise, and manage"), 0);
    }
  });

  test("another member's public profile opens", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page);
    await page.goto("/profile/u7");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 20000 });
    await page.waitForLoadState("networkidle");
    watch.expectClean();
  });

  test("a Students Hub category lists its benefits", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page);
    await page.goto("/studentsHub");
    await page.locator('a[href="/studentsHub/software"]').first().click();
    await expect(page).toHaveURL(/\/studentsHub\/software$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByPlaceholder(/search/i)).toBeVisible();
    watch.expectClean();
  });
});

test.describe("public pages", () => {
  for (const [path, heading] of PUBLIC) {
    test(`${path} shows "${heading}" to a signed-out visitor`, async ({ page }) => {
      const watch = watchErrors(page);
      await mockApp(page, { signedIn: false });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({ timeout: 20000 });
      await page.waitForLoadState("networkidle");
      watch.expectClean();
    });
  }
});

test.describe("signed out, app sections are locked in place", () => {
  for (const [path, heading] of LOCKED) {
    test(`${path} shows the locked view instead of the page`, async ({ page }) => {
      const watch = watchErrors(page);
      const api = await mockApp(page, { signedIn: false });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({ timeout: 20000 });
      // Stays on the page (no redirect) and offers both ways in, coming back here afterwards
      expect(new URL(page.url()).pathname).toBe(path);
      const back = encodeURIComponent(path);
      await expect(page.getByRole("link", { name: "Create a free account" })).toHaveAttribute("href", `/signup?next=${back}`);
      await expect(page.getByRole("link", { name: "Log in", exact: true }).last()).toHaveAttribute("href", `/login?next=${back}`);
      // Nothing private was asked for
      expect(api.requests.filter((r) => /\/api\/(academia|daily-tasks$|goals|notifications$|shop\/items|leaderboard)/.test(r.path))).toEqual([]);
      watch.expectClean();
    });
  }
});

test.describe("phone width (360px) has no sideways scroll", () => {
  test.use({ viewport: { width: 360, height: 780 } });
  const PAGES = [
    "/dashboard",
    "/dashboard/inbox",
    "/dashboard/goals",
    "/dashboard/quizzes",
    "/dashboard/academia",
    "/dashboard/academia/s1",
    "/leaderboard",
    "/badges",
    "/shop",
    "/profile",
    "/settings",
  ];
  for (const path of PAGES) {
    test(`${path} fits a 360px screen`, async ({ page }) => {
      await mockApp(page, withQuizzes);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 20000 });
      await page.waitForLoadState("networkidle");
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }
  for (const path of ["/", "/login", "/signup", "/about", "/joinQuiz"]) {
    test(`public ${path} fits a 360px screen`, async ({ page }) => {
      await mockApp(page, { signedIn: false });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 20000 });
      await page.waitForLoadState("networkidle");
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test("a locked page's two buttons share a row and are only as wide as their words", async ({ page }) => {
    await mockApp(page, { signedIn: false });
    await page.goto("/dashboard/academia");
    const signUp = page.getByRole("link", { name: "Create a free account" });
    const logIn = signUp.locator("xpath=..").getByRole("link", { name: "Log in" });
    await expect(signUp).toBeVisible({ timeout: 20000 });
    await expect(logIn).toBeVisible();
    // Both in one go: the page may still be easing in, so a moment later they are somewhere else
    const [a, b] = await signUp.evaluate((el) =>
      [...el.parentElement!.querySelectorAll("a")].map((link) => link.getBoundingClientRect()).map(({ y, width, height }) => ({ y, width, height })),
    );
    expect(Math.round(a.y)).toBe(Math.round(b.y));
    expect(Math.round(a.height)).toBe(Math.round(b.height));
    expect(a.width).toBeLessThan(200);
    expect(b.width).toBeLessThan(100);
  });

  for (const [path, name] of [
    ["/dashboard/goals", "Tasks & goals"],
    ["/studentsHub", "Students Hub"],
    ["/help", "Help & support"],
    ["/profileVisitors", "Profile visitors"],
  ]) {
    test(`the top bar shows all of "${name}"`, async ({ page }) => {
      await mockApp(page);
      await page.goto(path);
      const label = page.getByRole("navigation", { name: "Breadcrumb" }).getByText(name, { exact: true });
      await expect(label).toBeVisible({ timeout: 20000 });
      await expect(page.getByRole("button", { name: /credits/i }).first()).toBeVisible({ timeout: 20000 });
      expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});
