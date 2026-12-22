import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors, dailyTask, goal, localDate, type AppState } from "./app-mock";

// Tasks & goals: daily tasks (create, complete, delete) and goals (create, complete, delete,
// filters). Backend mocked; the app's requests are checked as well as the screen.

const daysAhead = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return localDate(d);
};
const taskForm = (page: Page) => page.locator("form").filter({ has: page.locator("#title") });
// A task card's first button is its tick box; edit/delete are titled
const taskCard = (page: Page, title: string) =>
  page.getByText(title, { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]");
// Goal cards have unlabelled icon buttons: [complete, edit, delete] in that order
const goalCard = (page: Page, title: string) =>
  page.getByRole("heading", { name: title, exact: true }).locator("xpath=ancestor::div[contains(@class,'gap-4')][1]");

test.describe("daily tasks", () => {
  test("with no tasks the page says so and offers to create one", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page);
    await page.goto("/dashboard/goals?tab=daily");
    await expect(page.getByRole("heading", { name: "No daily tasks for this date" })).toBeVisible();
    await page.getByRole("button", { name: "Create task" }).click();
    await expect(page.getByRole("heading", { name: "Add daily task" })).toBeVisible();
    watch.expectClean();
  });

  test("with nothing yet, tasks and goals offer the same two ways to start, in the same place", async ({ page }) => {
    await mockApp(page);
    const start = async (tab: string, create: string) => {
      await page.goto(`/dashboard/goals?tab=${tab}`);
      const byHand = page.getByRole("button", { name: create });
      const withAi = page.getByRole("button", { name: "Plan with AI" });
      await expect(byHand).toBeVisible();
      await expect(withAi).toBeVisible();
      const panel = byHand.locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]");
      return { height: (await panel.boundingBox())!.height, withAi };
    };
    const goals = await start("all", "Create goal");
    const tasks = await start("daily", "Create task");
    expect(tasks.height).toBeCloseTo(goals.height, 1);
    await tasks.withAi.click();
    await expect(page.getByRole("dialog", { name: /planner/i })).toBeVisible();
  });

  test("creating a task sends it and shows it in today's list", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("button", { name: "Add task" }).first().click();
    await page.getByLabel(/Title/).fill("  Revise DP patterns  ");
    await page.getByLabel("Priority").selectOption("high");
    await taskForm(page).getByRole("button", { name: "Add task" }).click();

    const req = await api.waitForRequest("POST", "/api/daily-tasks");
    // Trimmed title; by default it runs from today for a week
    expect(req.body).toMatchObject({
      title: "Revise DP patterns",
      priority: "high",
      dateStarted: localDate(),
      dateEnded: daysAhead(7),
    });
    await expect(page.getByRole("heading", { name: "Add daily task" })).toBeHidden();
    await expect(taskCard(page, "Revise DP patterns")).toBeVisible();
    watch.expectClean();
  });

  test("a new task starts with the priority and length chosen in Settings", async ({ page }) => {
    const api = await mockApp(page, {
      state: (s) => {
        s.user.preferences = { defaultTaskPriority: "low", defaultTaskLength: 30 };
      },
    });
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("button", { name: "Create task" }).click();
    await expect(page.getByLabel("Priority")).toHaveValue("low");
    await page.getByLabel(/Title/).fill("Read a system design chapter");
    await taskForm(page).getByRole("button", { name: "Add task" }).click();
    const req = await api.waitForRequest("POST", "/api/daily-tasks");
    expect(req.body).toMatchObject({ priority: "low", dateEnded: daysAhead(30) });
  });

  test("a task needs a title", async ({ page }) => {
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("button", { name: "Create task" }).click();
    await taskForm(page).getByRole("button", { name: "Add task" }).click();
    await expect(page.getByText("Title is required")).toBeVisible();
    expect(api.sent("POST", "/api/daily-tasks")).toEqual([]);
    // Closing the form leaves the list untouched
    await page.getByRole("button", { name: "Cancel" }).first().click();
    await expect(page.getByRole("heading", { name: "Add daily task" })).toBeHidden();
  });

  test("ticking a task completes it for today once, and shows the points earned", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page, { state: (s) => s.tasks.push(dailyTask("t1", "30 min of LeetCode")) });
    await page.goto("/dashboard/goals?tab=daily");
    const check = taskCard(page, "30 min of LeetCode").getByRole("button").first();
    await expect(check.locator("svg")).toHaveCount(0);
    await check.click();

    const req = await api.waitForRequest("PATCH", "/api/daily-tasks/t1/toggle-completion");
    expect(req.body).toEqual({ date: localDate() });
    // Safe to retry: the server de-duplicates on this key
    expect(req.headers["idempotency-key"]).toBeTruthy();
    await expect(check.locator("svg")).toHaveCount(1);
    await expect(page.getByText("+10", { exact: true })).toBeVisible();
    expect(api.state.tasks[0].isCompletedToday).toBe(true);
    watch.expectClean();
  });

  test("deleting a task removes it and brings back the empty state", async ({ page }) => {
    const api = await mockApp(page, { state: (s) => s.tasks.push(dailyTask("t1", "Ship the auth refactor")) });
    await page.goto("/dashboard/goals?tab=daily");
    await taskCard(page, "Ship the auth refactor").getByTitle("Delete task").locator("visible=true").click();
    // Asks first, naming the task
    const dialog = page.getByRole("alertdialog", { name: "Delete task?" });
    await expect(dialog).toContainText("“Ship the auth refactor”");
    expect(api.sent("DELETE", "/api/daily-tasks/t1")).toEqual([]);
    await dialog.getByRole("button", { name: "Delete forever" }).click();
    await api.waitForRequest("DELETE", "/api/daily-tasks/t1");
    await expect(page.getByText("Ship the auth refactor")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "No daily tasks for this date" })).toBeVisible();
  });
});

// Days a Future Voyager was used on: what is added to them later counts as done too, unless the
// user keeps it to do
test.describe("days a Future Voyager covers", () => {
  const cover = (...days: [number, number?][]) => (s: AppState) => {
    s.coveredDays = days.map(([n, open = 0]) => ({ date: daysAhead(n), tasks: 2, open }));
  };
  const choice = (page: Page) => page.getByRole("group", { name: "Days covered by a Future Voyager" });

  test("a new task landing on them asks what to do, and marks them done by default", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page, { state: cover([1], [2]) });
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("button", { name: "Create task" }).click();
    await expect(choice(page)).toContainText("are covered by your Future Voyagers");
    await expect(choice(page)).toContainText("your streak carries on");
    await expect(choice(page).getByRole("tab", { name: "Mark as done" })).toHaveAttribute("aria-selected", "true");

    // It follows the dates: gone when the task stays clear of those days
    await page.locator("#dateEnded").fill(daysAhead(0));
    await expect(choice(page)).toBeHidden();
    await page.locator("#dateEnded").fill(daysAhead(1));
    await expect(choice(page)).toContainText("is covered by your Future Voyager");

    await page.getByLabel(/Title/).fill("Write the migration script");
    await taskForm(page).getByRole("button", { name: "Add task" }).click();
    const req = await api.waitForRequest("POST", "/api/daily-tasks");
    expect(req.body).toMatchObject({ dateEnded: daysAhead(1), coveredDays: "done" });
    watch.expectClean();
  });

  test("keeping it to do says what that risks", async ({ page }) => {
    const api = await mockApp(page, { state: cover([1]) });
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("button", { name: "Create task" }).click();
    await choice(page).getByRole("tab", { name: "Keep to do" }).click();
    await expect(choice(page)).toContainText("If you don't finish it on that day, your streak will break.");
    await page.getByLabel(/Title/).fill("Write the migration script");
    await taskForm(page).getByRole("button", { name: "Add task" }).click();
    expect((await api.waitForRequest("POST", "/api/daily-tasks")).body).toMatchObject({ coveredDays: "open" });
  });

  test("with no covered days nothing is asked or sent", async ({ page }) => {
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("button", { name: "Create task" }).click();
    await page.getByLabel(/Title/).fill("Write the migration script");
    await taskForm(page).getByRole("button", { name: "Add task" }).click();
    expect((await api.waitForRequest("POST", "/api/daily-tasks")).body).not.toHaveProperty("coveredDays");
  });

  test("a longer end date asks only about the days it adds", async ({ page }) => {
    const at = (n: number) => `${daysAhead(n)}T00:00:00.000Z`;
    const api = await mockApp(page, {
      state: (s) => {
        cover([1], [3])(s);
        s.tasks.push(dailyTask("t1", "Review the PR queue", { dateStarted: at(0), dateEnded: at(2) }));
      },
    });
    await page.goto("/dashboard/goals?tab=daily");
    await taskCard(page, "Review the PR queue").getByTitle("Edit task").locator("visible=true").click();
    await expect(choice(page)).toBeHidden();
    await page.locator("#dateEnded").fill(daysAhead(3));
    await expect(choice(page)).toContainText("is covered by your Future Voyager");
    await taskForm(page).getByRole("button", { name: "Update task" }).click();
    expect((await api.waitForRequest("PUT", "/api/daily-tasks/t1")).body).toMatchObject({ dateEnded: daysAhead(3), coveredDays: "done" });
  });

  test("an AI plan asks about the picked tasks on those days", async ({ page }) => {
    const api = await mockApp(page, { state: cover([1], [2]) });
    const task = (n: number) => ({
      date: daysAhead(n), title: `System design: part ${n}`, description: "Read, then sketch it.", priority: "medium",
      selected: true, estimatedMinutes: 60, key: `d${n + 1}b1`,
    });
    api.override("/api/study-planner/generate", () => ({
      body: { success: true, planId: "7b0f9a4e-8b3c-4b7e-9d53-0d1f3c1c2a11", plan: [0, 1, 2, 3].map(task), tasksPerDay: 1 },
    }));
    let saved: Record<string, unknown> = {};
    api.override("/api/study-planner/bulk-create", (body) => {
      saved = body ?? {};
      return { body: { success: true, data: [], count: 3 } };
    });
    await page.goto("/dashboard/goals?tab=daily&aiPlanner=true&prompt=System%20design");
    const planner = page.getByRole("dialog", { name: "AI Planner" });
    await planner.getByRole("button", { name: /^Generate plan/ }).click();
    await expect(choice(page)).toContainText("The 2 tasks on those days will be marked done");
    // Unpicking one leaves one task on one day
    await planner.getByText("System design: part 2").click();
    await expect(choice(page)).toContainText("The task on that day will be marked done");
    await choice(page).getByRole("tab", { name: "Keep to do" }).click();
    await planner.getByRole("button", { name: "Add 3 tasks" }).click();
    await expect.poll(() => saved.coveredDays).toBe("open");
    await expect(planner).toBeHidden();
  });

  test("tasks still open on a covered day can be marked done there, without another pass", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page, {
      state: (s) => {
        cover([0, 1])(s);
        s.tasks.push(dailyTask("t1", "Future Voyager: Deep work block", { isCompletedToday: true }), dailyTask("t2", "Ship the release notes"));
      },
    });
    await page.goto("/dashboard/goals?tab=daily");
    await expect(page.getByText("1 task is still to do")).toBeVisible();
    await page.getByRole("button", { name: "Mark as done" }).click();
    expect((await api.waitForRequest("POST", "/api/daily-tasks/covered-days/done")).body).toEqual({ date: daysAhead(0) });
    await expect(page.getByText("Your Future Voyager covers this day, so it is already done.")).toBeVisible();
    await expect(taskCard(page, "Ship the release notes").getByRole("button").first().locator("svg")).toHaveCount(1);
    watch.expectClean();
  });

  test("the shop doesn't take a second pass for a covered day", async ({ page }) => {
    const api = await mockApp(page, { state: (s) => (s.powerups.futureVoyagers.owned = 2) });
    api.override("/api/shop/powerups/voyager-days", () => ({
      body: {
        success: true,
        data: {
          days: [1, 2, 3, 4, 5, 6, 7].map((n) => ({
            date: daysAhead(n), daysAhead: n, tasks: 3, completed: n === 1 ? 2 : 0, done: false, covered: n === 1,
          })),
        },
      },
    }));
    await page.goto("/shop");
    await page.getByRole("button", { name: "View & use" }).last().click();
    const picker = page.getByRole("dialog");
    const first = picker.getByRole("button", { name: /already covered by a Future Voyager/ });
    await expect(first).toBeDisabled();
    await expect(first).toContainText("Covered");
    // The nearest day a pass can still go to is picked instead
    await expect(picker.locator('[aria-pressed="true"]')).toHaveCount(1);
  });

  test("the flame is lit on a covered day with no tasks", async ({ page }) => {
    const api = await mockApp(page);
    api.override("/api/daily-tasks/streak/info", () => ({
      body: { success: true, data: { currentStreak: 5, longestStreak: 9, streakLast: null, totalActiveTasks: 0, completedToday: 0, coveredToday: true } },
    }));
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("link", { name: "5 day streak" }).hover();
    await expect(page.getByText("Covered", { exact: true })).toBeVisible();
  });
});

test.describe("goals", () => {
  test("the Goals tab shows an empty state and offers to create one", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=daily");
    await page.getByRole("tab", { name: "Goals" }).click();
    await expect(page).toHaveURL(/tab=all/);
    await expect(page.getByRole("heading", { name: "No current goals" })).toBeVisible();
    await api.waitForRequest("GET", "/api/goals");
    watch.expectClean();
  });

  test("creating a goal sends it and lists it under Current", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=all");
    await page.getByRole("button", { name: "Create goal" }).click();
    await page.getByPlaceholder("Enter goal title").fill("Finish the OS course");
    await page.getByRole("button", { name: "Create goal" }).click();

    const req = await api.waitForRequest("POST", "/api/goals");
    expect(req.body).toMatchObject({ title: "Finish the OS course", category: "monthly", priority: "medium", milestones: [] });
    await expect(goalCard(page, "Finish the OS course")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No current goals" })).toBeHidden();
    watch.expectClean();
  });

  test("the AI planner drafts a goal with dated milestones, charges 5 credits, and adds it", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=all");
    await page.getByRole("button", { name: "AI Planner" }).click();
    const dialog = page.getByRole("dialog", { name: "AI goal planner" });
    await dialog.getByLabel("What do you want to achieve?").fill("Dynamic programming");
    await dialog.getByLabel(/Where you're starting from/).fill("Know recursion");
    await dialog.getByRole("tab", { name: "Quarter" }).click();
    await dialog.getByRole("tab", { name: "High" }).click();
    await dialog.getByRole("button", { name: /Plan my goal/ }).click();

    const req = await api.waitForRequest("POST", "/api/goals/ai-plan");
    expect(req.body).toMatchObject({ goal: "Dynamic programming", context: "Know recursion", category: "quarterly", priority: "high" });
    // This quarter: from today to the quarter's last day
    const now = new Date();
    const quarterEnd = localDate(new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + 3, 0));
    expect(req.body).toMatchObject({ startDate: localDate(now), targetDate: quarterEnd });

    // The draft, for review
    await expect(dialog.getByRole("heading", { name: "Master dynamic programming" })).toBeVisible();
    await expect(dialog.getByText("Pass a timed mock test")).toBeVisible();
    await expect(dialog.getByText("3 milestones")).toBeVisible();
    // 120 credits before, 5 spent
    await expect(page.getByRole("button", { name: /AI credits available/ })).toContainText("115");

    await dialog.getByRole("button", { name: "Add goal" }).click();
    const saved = await api.waitForRequest("POST", "/api/goals");
    expect(saved.body).toMatchObject({ title: "Master dynamic programming", category: "quarterly", priority: "high", targetDate: quarterEnd });
    expect((saved.body as { milestones: unknown[] }).milestones).toHaveLength(3);
    await expect(dialog).toBeHidden();
    await expect(goalCard(page, "Master dynamic programming")).toBeVisible();
    watch.expectClean();
  });

  test("an AI draft can be opened in the goal form and edited before saving", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page);
    await page.goto("/dashboard/goals?tab=all");
    await page.getByRole("button", { name: "Plan with AI" }).click();
    const dialog = page.getByRole("dialog", { name: "AI goal planner" });
    await dialog.getByLabel("What do you want to achieve?").fill("Graphs");
    await dialog.getByRole("button", { name: "Next month" }).click();
    await dialog.getByRole("button", { name: /Plan my goal/ }).click();
    const req = await api.waitForRequest("POST", "/api/goals/ai-plan");
    const { targetDate } = req.body as { targetDate: string };
    await dialog.getByRole("button", { name: "Edit", exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { name: "Review AI goal" })).toBeVisible();
    const title = page.getByPlaceholder("Enter goal title");
    await expect(title).toHaveValue("Master graphs");
    await title.fill("Master graph algorithms");
    await page.getByRole("button", { name: "Create goal" }).click();

    const saved = await api.waitForRequest("POST", "/api/goals");
    // The drafted dates are kept: the goal's target and its three milestones
    expect(saved.body).toMatchObject({ title: "Master graph algorithms", category: "monthly", targetDate });
    expect((saved.body as { milestones: unknown[] }).milestones).toHaveLength(3);
    // Next month's goal isn't "current": it's listed under All
    await page.getByRole("tab", { name: "All", exact: true }).click();
    await expect(goalCard(page, "Master graph algorithms")).toBeVisible();
    watch.expectClean();
  });

  test("with too few credits the planner says so instead of planning", async ({ page }) => {
    const api = await mockApp(page);
    api.state.credits.spendable = 3;
    api.state.credits.daily.remaining = 3;
    api.state.credits.bank.balance = 0;
    api.state.credits.bank.availableToday = 0;
    await page.goto("/dashboard/goals?tab=all");
    await page.getByRole("button", { name: "AI Planner" }).click();
    const dialog = page.getByRole("dialog", { name: "AI goal planner" });
    await dialog.getByLabel("What do you want to achieve?").fill("Anything");
    await expect(dialog.getByRole("button", { name: "Not enough AI credits" })).toBeDisabled();
  });

  test.describe("in India (UTC+5:30)", () => {
    test.use({ timezoneId: "Asia/Kolkata" });
    test("a monthly goal is due on the last day of the month", async ({ page }) => {
      const api = await mockApp(page);
      await page.goto("/dashboard/goals?tab=all");
      await page.getByRole("button", { name: "Create goal" }).click();
      await page.getByPlaceholder("Enter goal title").fill("Finish the OS course");
      await page.getByRole("button", { name: "Create goal" }).click();
      const req = await api.waitForRequest("POST", "/api/goals");
      const now = await page.evaluate(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
      const last = new Date(now.y, now.m + 1, 0).getDate();
      expect(req.body?.targetDate).toBe(`${now.y}-${String(now.m + 1).padStart(2, "0")}-${String(last).padStart(2, "0")}`);
    });
  });

  test("ticking a goal completes it and strikes it through", async ({ page }) => {
    const api = await mockApp(page, { state: (s) => s.goals.push(goal("g1", "Solve 50 graph problems")) });
    await page.goto("/dashboard/goals?tab=all");
    const card = goalCard(page, "Solve 50 graph problems");
    await card.getByRole("button").nth(0).click();
    await api.waitForRequest("PATCH", "/api/goals/g1/toggle-completion");
    await expect(page.getByRole("heading", { name: "Solve 50 graph problems" })).toHaveClass(/line-through/);
  });

  test("deleting a goal asks first, then removes it", async ({ page }) => {
    const api = await mockApp(page, { state: (s) => s.goals.push(goal("g1", "Mock interviews")) });
    await page.goto("/dashboard/goals?tab=all");
    await goalCard(page, "Mock interviews").getByTitle("Delete goal").click();
    const dialog = page.getByRole("alertdialog", { name: "Delete goal?" });
    await expect(dialog).toContainText("“Mock interviews”");
    expect(api.sent("DELETE", "/api/goals/g1")).toEqual([]);
    await dialog.getByRole("button", { name: "Delete forever" }).click();
    await api.waitForRequest("DELETE", "/api/goals/g1");
    await expect(page.getByRole("heading", { name: "Mock interviews" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "No current goals" })).toBeVisible();
  });

  test("filters: a goal due next year is not current but shows under All and Yearly", async ({ page }) => {
    await mockApp(page, {
      state: (s) => {
        const nextYear = new Date().getFullYear() + 1;
        s.goals.push(goal("g1", "This month's goal"));
        s.goals.push(goal("g2", "Land an internship", { category: "yearly", targetDate: `${nextYear}-12-31T12:00:00.000Z` }));
      },
    });
    await page.goto("/dashboard/goals?tab=all");
    await expect(page.getByRole("heading", { name: "This month's goal" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Land an internship" })).toHaveCount(0);

    await page.getByRole("tab", { name: "All", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Land an internship" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "This month's goal" })).toBeVisible();

    await page.getByRole("tab", { name: "Yearly" }).click();
    await expect(page.getByRole("heading", { name: "Land an internship" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "This month's goal" })).toHaveCount(0);
  });

  test("Settings can make Tasks & goals open on Goals", async ({ page }) => {
    await mockApp(page, { state: (s) => (s.user.preferences = { tasksDefaultView: "goals" }) });
    await page.goto("/dashboard/goals");
    await expect(page.getByRole("tab", { name: "Goals" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "No current goals" })).toBeVisible();
  });
});

test("on a phone, a task's edit and delete sit beside its title, as they do on a goal", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockApp(page, { state: (s) => s.tasks.push(dailyTask("t1", "Ship the auth refactor")) });
  await page.goto("/dashboard/goals?tab=daily");
  const card = taskCard(page, "Ship the auth refactor");
  const title = (await card.getByText("Ship the auth refactor").boundingBox())!;
  const edit = (await card.getByTitle("Edit task").boundingBox())!;
  const del = (await card.getByTitle("Delete task").boundingBox())!;
  const box = (await card.boundingBox())!;
  expect(edit.x).toBeGreaterThan(title.x);
  expect(Math.round(edit.y)).toBe(Math.round(del.y));
  expect(edit.y).toBeLessThan(title.y + title.height);
  expect(del.x + del.width).toBeLessThanOrEqual(box.x + box.width);
});
