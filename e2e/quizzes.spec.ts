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
// The app's confirm dialog (ToastContext) has no dialog role: find it by its title
const confirmDialog = (page: Page, title: string) =>
  page.locator("div.fixed").filter({ has: page.getByRole("heading", { name: title }) }).last();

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
  await expect(page.getByRole("heading", { level: 1, name: "Quiz Details" })).toBeVisible();
  await expect(page.getByText("SQL joins").first()).toBeVisible();
});

test("deleting a practice quiz asks first; Cancel keeps it, Delete removes it", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page, { state: twoPractice });
  await page.goto("/dashboard/quizzes?type=practice");
  const del = quizCard(page, "SQL joins").getByTitle("Delete practice quiz");

  await del.click();
  const dialog = confirmDialog(page, "Delete Practice Quiz");
  await expect(dialog).toContainText("Are you sure you want to delete this practice quiz?");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Delete Practice Quiz" })).toBeHidden();
  expect(api.sent("DELETE", /\/api\/practice-quizzes\//)).toEqual([]);
  await expect(quizCard(page, "SQL joins")).toBeVisible();

  await del.click();
  await confirmDialog(page, "Delete Practice Quiz").getByRole("button", { name: "Delete" }).click();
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
  await confirmDialog(page, "Restore Quiz").getByRole("button", { name: "Restore" }).click();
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
