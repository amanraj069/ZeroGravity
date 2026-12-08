import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors, notification, type AppState } from "./app-mock";

// Inbox: list grouped by day, read / mark all read, tabs filtered on the server, claiming
// rewards, and the unread dots in the shell following along. Backend mocked.

const yesterdayish = new Date(Date.now() - 10 * 86_400_000).toISOString();
const someMail = (s: AppState) => {
  s.notifications.push(notification("n1", "New feature: AI planner"));
  s.notifications.push(notification("n2", "Weekly Leaderboard 2nd Place!", { type: "leaderboard_reward", points: 250 }));
  s.notifications.push(notification("n3", "Maintenance done", { isRead: true, createdAt: yesterdayish, updatedAt: yesterdayish }));
};
const row = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });
const subtitle = (page: Page) => page.getByRole("heading", { level: 1, name: "Inbox" }).locator("xpath=following::p[1]");
const navDot = (page: Page) => page.getByRole("link", { name: /Inbox/ }).getByLabel("Needs attention");
const bellDot = (page: Page) => page.getByRole("button", { name: "Notifications" }).getByLabel("Unread notifications");

test("an empty inbox says nothing is here and that you're caught up", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/dashboard/inbox");
  await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();
  await expect(subtitle(page)).toHaveText("You're all caught up");
  await expect(page.getByRole("button", { name: "Mark all read" })).toHaveCount(0);
  watch.expectClean();
});

test("notifications are grouped by day with unread counts on the tabs", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page, { state: someMail });
  await page.goto("/dashboard/inbox");
  await expect(row(page, "New feature: AI planner")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Today" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Earlier" })).toBeVisible();
  await expect(subtitle(page)).toHaveText("2 unread");
  await expect(page.getByRole("tab", { name: /^All/ })).toContainText("3");
  await expect(page.getByRole("tab", { name: /^Unread/ })).toContainText("2");
  await expect(page.getByRole("tab", { name: /^Rewards/ })).toContainText("1");
  // Unread rows carry a dot; the read one doesn't
  await expect(row(page, "New feature: AI planner").getByLabel("Unread")).toBeVisible();
  await expect(row(page, "Maintenance done").getByLabel("Unread")).toHaveCount(0);
  await expect(navDot(page)).toBeVisible();
  await expect(bellDot(page)).toBeVisible();
  watch.expectClean();
});

test("clicking an unread notification marks it read on the server and on screen", async ({ page }) => {
  const api = await mockApp(page, { state: someMail });
  await page.goto("/dashboard/inbox");
  await row(page, "New feature: AI planner").click();
  await api.waitForRequest("PUT", "/api/notifications/n1/read");
  await expect(row(page, "New feature: AI planner").getByLabel("Unread")).toHaveCount(0);
  await expect(subtitle(page)).toHaveText("1 unread");
  await expect(page.getByRole("tab", { name: /^Unread/ })).toContainText("1");
});

test("Mark all read clears every dot at once, including the sidebar and the bell", async ({ page }) => {
  const api = await mockApp(page, { state: someMail });
  await page.goto("/dashboard/inbox");
  await expect(navDot(page)).toBeVisible();
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(subtitle(page)).toHaveText("You're all caught up");
  await expect(page.getByLabel("Unread", { exact: true })).toHaveCount(0);
  await expect(navDot(page)).toHaveCount(0);
  await expect(bellDot(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mark all read" })).toHaveCount(0);
  await api.waitForRequest("PUT", "/api/notifications/read-all");
});

test("the Unread tab asks the server for unread only, and empties once all are read", async ({ page }) => {
  const api = await mockApp(page, { state: someMail });
  await page.goto("/dashboard/inbox");
  await page.getByRole("tab", { name: /^Unread/ }).click();
  await expect.poll(() => api.sent("GET", "/api/notifications").some((r) => r.search.get("filter") === "unread")).toBe(true);
  await expect(row(page, "New feature: AI planner")).toBeVisible();
  await expect(row(page, "Maintenance done")).toHaveCount(0);
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.getByRole("heading", { name: "You're all caught up" })).toBeVisible();
});

test("claiming a reward adds the points and marks it claimed", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page, { state: someMail });
  await page.goto("/dashboard/inbox");
  await row(page, "Weekly Leaderboard 2nd Place!").getByRole("button", { name: /Claim 250/ }).click();
  await api.waitForRequest("POST", "/api/notifications/n2/claim");
  await expect(row(page, "Weekly Leaderboard 2nd Place!")).toContainText("Claimed 250");
  await expect(page.getByText("+250", { exact: true })).toBeVisible();
  expect(api.state.user.points).toBe(1450);
  await expect(subtitle(page)).toHaveText("1 unread");
  watch.expectClean();
});

test("a failed claim shows the server's reason", async ({ page }) => {
  await mockApp(page, { state: someMail });
  await page.route("**/api/notifications/n2/claim", (r) =>
    r.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ success: false, message: "Reward already claimed" }) }),
  );
  await page.goto("/dashboard/inbox");
  await row(page, "Weekly Leaderboard 2nd Place!").getByRole("button", { name: /Claim 250/ }).click();
  await expect(page.getByText("Reward already claimed")).toBeVisible();
});

test("the Rewards and Updates tabs have their own empty states", async ({ page }) => {
  await mockApp(page, { state: (s) => s.notifications.push(notification("n1", "Welcome to ZeroGravity")) });
  await page.goto("/dashboard/inbox");
  await page.getByRole("tab", { name: /^Rewards/ }).click();
  await expect(page.getByRole("heading", { name: "No rewards yet" })).toBeVisible();
  await page.getByRole("tab", { name: /^Updates/ }).click();
  await expect(row(page, "Welcome to ZeroGravity")).toBeVisible();
});
