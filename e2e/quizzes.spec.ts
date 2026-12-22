import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors, practiceQuiz, hostedQuiz, type AppState } from "./app-mock";

// My Quizzes: practice and hosted tabs, server-side search, empty states, delete with the
// confirm dialog, and the trash. Backend mocked.

const twoPractice = (s: AppState) => {
  s.practiceQuizzes.push(practiceQuiz("pq1", "Graph algorithms", { categories: ["DSA", "Graphs"], difficulty: "hard" }));
  s.practiceQuizzes.push(practiceQuiz("pq2", "SQL joins", { categories: ["Databases"], difficulty: "easy", numberOfQuestions: 5 }));
};
const quizCard = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]");
const search = (page: Page) => page.getByPlaceholder(/Search (practice|hosted) quizzes/);
// The app's one confirm dialog (ToastContext), found by its title
const confirmDialog = (page: Page, title: string) => page.getByRole("alertdialog", { name: title });

test("the practice tab without quizzes offers to generate one", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/dashboard/quizzes");
  await expect(page).toHaveURL(/type=practice/);
  await expect(page.getByRole("tab", { name: "Practice Quizzes" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "No practice quizzes yet" })).toBeVisible();
  await page.getByRole("button", { name: "Generate quiz" }).click();
  await expect(page).toHaveURL(/\/dashboard\/quizzes\/practice\/generate$/);
  watch.expectClean();
});

test("practice quizzes show their name, categories, size and difficulty", async ({ page }) => {
  await mockApp(page, { state: twoPractice });
  await page.goto("/dashboard/quizzes?type=practice");
  const card = quizCard(page, "Graph algorithms");
  await expect(card).toContainText("DSA");
  await expect(card).toContainText("Graphs");
  await expect(card).toContainText("10 Qs");
  await expect(card).toContainText("30s / Q");
  await expect(card).toContainText(/hard/i);
  await expect(quizCard(page, "SQL joins")).toContainText("5 Qs");
});

test("search asks the server and shows only what matches, or says nothing was found", async ({ page }) => {
  const api = await mockApp(page, { state: twoPractice });
  await page.goto("/dashboard/quizzes?type=practice");
  await expect(quizCard(page, "SQL joins")).toBeVisible();

  await search(page).fill("graph");
  await expect.poll(() => api.sent("GET", "/api/practice-quizzes").some((r) => r.search.get("search") === "graph")).toBe(true);
  await expect(quizCard(page, "Graph algorithms")).toBeVisible();
  await expect(page.getByRole("heading", { name: "SQL joins" })).toHaveCount(0);

  await search(page).fill("kubernetes");
  await expect(page.getByRole("heading", { name: "No quizzes found" })).toBeVisible();
  await search(page).fill("");
  await expect(quizCard(page, "SQL joins")).toBeVisible();
});

test("opening a practice quiz shows its details", async ({ page }) => {
  await mockApp(page, { state: twoPractice });
  await page.goto("/dashboard/quizzes?type=practice");
  await page.getByRole("heading", { name: "SQL joins" }).click();
  await expect(page).toHaveURL(/\/dashboard\/quizzes\/practice\/pq2$/);
  await expect(page.getByRole("heading", { level: 1, name: "SQL joins" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Answers" })).toBeVisible();
});

test("deleting a practice quiz asks first; Cancel keeps it, Delete removes it", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page, { state: twoPractice });
  await page.goto("/dashboard/quizzes?type=practice");
  const del = quizCard(page, "SQL joins").getByTitle("Delete practice quiz");

  await del.click();
  const dialog = confirmDialog(page, "Delete practice quiz?");
  // Names the quiz and says it can come back from Trash
  await expect(dialog).toContainText("“SQL joins”");
  await expect(dialog).toContainText("It moves to Trash, where you can restore it.");
  // Cancel is focused first, so Enter can't delete by accident
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(api.sent("DELETE", /\/api\/practice-quizzes\//)).toEqual([]);
  await expect(quizCard(page, "SQL joins")).toBeVisible();

  // Escape cancels too
  await del.click();
  await expect(confirmDialog(page, "Delete practice quiz?")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirmDialog(page, "Delete practice quiz?")).toBeHidden();
  expect(api.sent("DELETE", /\/api\/practice-quizzes\//)).toEqual([]);

  await del.click();
  await confirmDialog(page, "Delete practice quiz?").getByRole("button", { name: "Delete", exact: true }).click();
  await api.waitForRequest("DELETE", "/api/practice-quizzes/pq2");
  await expect(page.getByRole("status").filter({ hasText: "Practice quiz deleted." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "SQL joins" })).toHaveCount(0);
  await expect(quizCard(page, "Graph algorithms")).toBeVisible();
  watch.expectClean();
});

test("the hosted tab loads hosted quizzes and shows the create prompt when there are none", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/dashboard/quizzes?type=practice");
  await page.getByRole("tab", { name: "Hosted Quizzes" }).click();
  await expect(page).toHaveURL(/type=host/);
  await api.waitForRequest("GET", "/api/quizzes");
  await expect(page.getByRole("heading", { name: "Ready to create your first quiz?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create Your First Quiz" })).toBeVisible();
  await expect(search(page)).toHaveAttribute("placeholder", "Search hosted quizzes...");
});

test("hosted quizzes show their status, and a published one opens its host screen", async ({ page }) => {
  await mockApp(page, {
    state: (s) => {
      s.hostedQuizzes.push(hostedQuiz("hq1", "Friday DSA quiz"));
      s.hostedQuizzes.push(hostedQuiz("hq2", "Draft OS quiz", { status: "draft", joinCode: undefined }));
    },
  });
  await page.goto("/dashboard/quizzes?type=host");
  await expect(quizCard(page, "Friday DSA quiz")).toContainText("Published");
  await expect(quizCard(page, "Draft OS quiz")).toContainText("Draft");
  await page.getByRole("heading", { name: "Friday DSA quiz" }).click();
  await expect(page).toHaveURL(/\/dashboard\/quizzes\/host\/hq1\?code=ABC123$/);
});

test("Trash lists deleted practice quizzes and can restore one", async ({ page }) => {
  const api = await mockApp(page, {
    state: (s) => s.deletedPracticeQuizzes.push(practiceQuiz("pq9", "Old regex quiz", { topic: "Regex" })),
  });
  await page.goto("/dashboard/quizzes?type=practice");
  await page.getByRole("button", { name: "Trash" }).click();
  await expect(page).toHaveURL(/\/dashboard\/quizzes\/deleted\?type=practice/);
  await expect(page.getByText("Old regex quiz").first()).toBeVisible();

  await page.getByTitle("Restore quiz").click();
  await confirmDialog(page, "Restore practice quiz?").getByRole("button", { name: "Restore" }).click();
  await api.waitForRequest("POST", "/api/practice-quizzes/pq9/restore");
  await expect(page.getByRole("status").filter({ hasText: "Quiz restored successfully!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No deleted quizzes" })).toBeVisible();
});

test("practice progress without attempts says there is nothing yet", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/dashboard/quizzes?type=practice");
  await page.getByRole("button", { name: /AI Progress/ }).click();
  await expect(page).toHaveURL(/\/practice\/progress$/);
  await expect(page.getByRole("heading", { name: "No progress yet" })).toBeVisible();
  watch.expectClean();
});

test("practice quizzes come a page at a time, with page numbers that survive going back", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page, {
    state: (s) => {
      // 13 quizzes, 5 a page (6 cards with the Generate tile): pages of 5, 5 and 3
      for (let i = 1; i <= 13; i++) s.practiceQuizzes.push(practiceQuiz(`pq${i}`, `Practice set ${i}`));
    },
  });
  await page.goto("/dashboard/quizzes?type=practice");
  const pager = page.getByRole("navigation", { name: "Pagination" });
  await expect(page.getByRole("heading", { name: "Practice set 1", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Practice set \d+$/ })).toHaveCount(5);
  await expect(pager).toContainText("1–5 of 13 practice quizzes");
  await expect(pager.getByRole("button", { name: "Previous page" })).toBeDisabled();

  await pager.getByRole("button", { name: "Page 3" }).click();
  await expect(page).toHaveURL(/type=practice&page=3|page=3&type=practice/);
  await expect(page.getByRole("heading", { name: /^Practice set \d+$/ })).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Practice set 13", exact: true })).toBeVisible();
  await expect(pager).toContainText("11–13 of 13 practice quizzes");
  await expect(pager.getByRole("button", { name: "Page 3" })).toHaveAttribute("aria-current", "page");
  await expect(pager.getByRole("button", { name: "Next page" })).toBeDisabled();
  // Only one page is ever asked for at a time, never the whole list
  expect(api.sent("GET", "/api/practice-quizzes").every((r) => r.search.get("limit") === "5")).toBe(true);

  // A short last page keeps the pager at the page's foot, not straight under the cards
  const vh = page.viewportSize()!.height;
  const pagerBox = (await pager.boundingBox())!;
  expect(pagerBox.y + pagerBox.height).toBeGreaterThan(vh - 120);

  // Open a quiz and come back: still on page 3
  await page.getByRole("heading", { name: "Practice set 12", exact: true }).click();
  await expect(page).toHaveURL(/\/practice\/pq12$/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Practice set 13", exact: true })).toBeVisible();

  await pager.getByRole("button", { name: "Previous page" }).click();
  await expect(page.getByRole("heading", { name: "Practice set 6", exact: true })).toBeVisible();
  watch.expectClean();
});

test("deleting the only quiz on the last page steps back a page", async ({ page }) => {
  await mockApp(page, {
    state: (s) => {
      for (let i = 1; i <= 6; i++) s.practiceQuizzes.push(practiceQuiz(`pq${i}`, `Practice set ${i}`));
    },
  });
  await page.goto("/dashboard/quizzes?type=practice&page=2");
  await expect(page.getByRole("heading", { name: /^Practice set \d+$/ })).toHaveCount(1);
  await quizCard(page, "Practice set 6").getByTitle("Delete practice quiz").click();
  await confirmDialog(page, "Delete practice quiz?").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Practice set \d+$/ })).toHaveCount(5);
  // Everything fits on one page again: no page numbers
  await expect(page.getByRole("navigation", { name: "Pagination" })).toHaveCount(0);
});

test("while taking a quiz, options in a row are the same height however long their text is", async ({ page }) => {
  const options = [
    "S stands for Single Responsibility, meaning a class should have only one reason to change, and nothing else besides",
    "O stands for Open/Closed, meaning a class should be closed to modification",
    "L stands for Liskov Substitution, meaning subclasses must be interchangeable with superclasses",
    "All of the above",
  ].map((text, i) => ({ key: "ABCD"[i], text }));
  await mockApp(page, {
    state: (s) => s.practiceQuizzes.push(practiceQuiz("pq1", "SOLID", { numberOfQuestions: 1, questions: [{ questionId: "q1", text: "Which is correct?", options }] })),
  });
  await page.addInitScript(() => (Element.prototype.requestFullscreen = async () => {}));
  await page.goto("/dashboard/quizzes/practice/pq1/take");
  await page.getByRole("button", { name: /start/i }).last().click();
  const option = page.locator("[data-quiz-option]");
  await expect(option).toHaveCount(4);
  const heights = () => option.evaluateAll((all) => all.map((o) => Math.round((o as HTMLElement).offsetHeight)));
  await expect.poll(async () => new Set(await heights()).size).toBe(1);
  // On a phone they're one under the other, each as tall as its own text
  await page.setViewportSize({ width: 360, height: 780 });
  await expect.poll(async () => new Set(await heights()).size).toBeGreaterThan(1);
});

test("a player's answers fill the row: an odd last question takes all of it", async ({ page }) => {
  const api = await mockApp(page);
  const questions = ["A question long enough to wrap over two lines in half the width of the page, unlike the next", "Short", "Last"].map((text, i) => ({
    questionId: `q${i}`, text, options: ["Yes", "No"].map((t, k) => ({ key: "AB"[k], text: t, isCorrect: k === 0 })),
  }));
  const responses = questions.map((q) => ({ questionId: q.questionId, selectedOptionKey: "A", isCorrect: true }));
  api.override(/\/api\/quizzes\/hq1\/sessions\/x1$/, () => ({
    body: { success: true, session: { title: "Friday quiz", sessionNumber: 1, endedAt: "2026-12-01T10:00:00.000Z", duration: 60, totalParticipants: 1, totalQuestions: 3, questions,
      leaderboard: [{ quizUserId: "p1", participantName: "Kiran", totalScore: 3, correctAnswers: 3, incorrectAnswers: 0, accuracy: 100, responses }] } },
  }));
  await page.goto("/dashboard/quizzes/sessions/hq1/x1");
  await page.getByText("Kiran", { exact: true }).last().click();
  const marks = page.getByText("Correct", { exact: true }).locator("visible=true");
  await expect(marks).toHaveCount(3);
  const cards = marks.locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]");
  const [first, second, last] = await cards.evaluateAll((all) => all.map((e) => (e as HTMLElement).offsetWidth));
  expect(first).toBe(second);
  expect(last).toBeGreaterThan(first * 2);
  // "Correct" sits on one line across the row, though one question is longer
  const [a, b] = await marks.evaluateAll((all) => all.map((e) => Math.round((e as HTMLElement).offsetTop + (e.closest(".rounded-lg") as HTMLElement).offsetTop)));
  expect(a).toBe(b);
});
