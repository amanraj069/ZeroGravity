import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors } from "./app-mock";

// Settings (preferences, privacy, profile form) and the profile pages. Every setting must be
// saved to the account, so each test checks the request body as well as the screen.

const section = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name });
const toast = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
const lastProfileUpdate = (api: Awaited<ReturnType<typeof mockApp>>) =>
  api.waitForRequest("PUT", "/api/auth/update-profile").then((r) => r.body);

test("the sections switch the panel shown", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 2, name: "Profile" })).toBeVisible();
  await section(page, "Workspace").click();
  await expect(section(page, "Workspace")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 2, name: "General" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Profile" })).toHaveCount(0);
  await section(page, "Privacy & data").click();
  await expect(page.getByRole("heading", { level: 2, name: "Privacy" })).toBeVisible();
  watch.expectClean();
});

test("turning off the points pop-up saves just that preference", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await section(page, "Workspace").click();
  const sw = page.getByRole("switch", { name: "Points pop-up" });
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  expect(await lastProfileUpdate(api)).toEqual({ preferences: { pointsPopup: false } });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  expect(api.state.user.preferences).toMatchObject({ pointsPopup: false });
});

test("reduce motion saves and takes effect on the page at once", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await section(page, "Appearance").click();
  await page.getByRole("switch", { name: "Reduce motion" }).click();
  expect(await lastProfileUpdate(api)).toEqual({ preferences: { reduceMotion: true } });
  await expect(page.locator("html")).toHaveClass(/reduce-motion/);
});

test("choosing a start page saves it, and signing in then lands there", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await section(page, "Workspace").click();
  await page.getByRole("tab", { name: "Notes" }).click();
  expect(await lastProfileUpdate(api)).toEqual({ preferences: { startPage: "notes" } });
  await expect(page.getByRole("tab", { name: "Notes" })).toHaveAttribute("aria-selected", "true");
  // A signed-in visit to /login forwards to the chosen start page
  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard\/notes$/);
});

test("a setting the server refuses goes back and says so", async ({ page }) => {
  await mockApp(page);
  await page.route("**/api/auth/update-profile", (r) =>
    r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, message: "boom" }) }),
  );
  await page.goto("/settings");
  await section(page, "Workspace").click();
  const sw = page.getByRole("switch", { name: "Points pop-up" });
  await sw.click();
  await expect(page.getByRole("alert").filter({ hasText: "Couldn't save that setting. Try again." })).toBeVisible();
  await expect(sw).toHaveAttribute("aria-checked", "true");
});

test("making the profile private saves isProfilePublic=false and updates the description", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await section(page, "Privacy & data").click();
  const sw = page.getByRole("switch", { name: "Public profile" });
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  expect(await lastProfileUpdate(api)).toEqual({ isProfilePublic: false });
  await expect(toast(page, "Your profile is private")).toBeVisible();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("Only you can see your activity. Others see a locked profile.")).toBeVisible();
});

test("private visits are a Pro feature", async ({ page }) => {
  await mockApp(page, { state: (s) => (s.user.subscription = "basic") });
  await page.goto("/settings");
  await section(page, "Privacy & data").click();
  await expect(page.getByRole("switch", { name: "Visit profiles privately" })).toHaveCount(0);
  await expect(page.getByText("Pro only")).toBeVisible();
});

test("a Pro member can visit profiles privately", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await section(page, "Privacy & data").click();
  await page.getByRole("switch", { name: "Visit profiles privately" }).click();
  expect(await lastProfileUpdate(api)).toEqual({ hideProfileVisits: true });
  await expect(toast(page, "You'll visit profiles privately")).toBeVisible();
});

test("editing the profile saves trimmed names and an empty phone as null", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  const save = page.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  await page.locator('input[autocomplete="given-name"]').fill("  Asha  ");
  await page.locator('input[autocomplete="family-name"]').fill("Rao-Iyer");
  await save.click();
  expect(await lastProfileUpdate(api)).toEqual({ firstName: "Asha", lastName: "Rao-Iyer", username: "asha.dev", phoneNumber: null });
  await expect(toast(page, "Profile saved")).toBeVisible();
});

test("the profile form refuses an empty first name and a short phone number", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await page.locator('input[autocomplete="given-name"]').fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "First name can't be empty" })).toBeVisible();

  await page.locator('input[autocomplete="given-name"]').fill("Asha");
  // Letters are dropped as you type; only digits stay
  await page.getByPlaceholder("9876543210").fill("98ab765");
  await expect(page.getByPlaceholder("9876543210")).toHaveValue("98765");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Phone number should have 10 digits" })).toBeVisible();
  expect(api.sent("PUT", "/api/auth/update-profile")).toEqual([]);
});

test("your profile shows your name, username, points and streak", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 2, name: "Asha Rao" })).toBeVisible();
  await expect(page.getByText("@asha.dev").first()).toBeVisible();
  await expect(page.getByText("1,200").first()).toBeVisible();
  // Current streak 4, best 9 (from /daily-tasks/streak/info)
  const stat = (label: string) =>
    page.getByText(label, { exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]");
  await expect(stat("Current Streak")).toHaveText(/Current Streak\s*4/);
  await expect(stat("Highest Streak")).toHaveText(/Highest Streak\s*9/);
  watch.expectClean();
});

test("profile visitors without visits shows the empty state", async ({ page }) => {
  await mockApp(page);
  await page.goto("/profileVisitors");
  await expect(page.getByRole("heading", { level: 1, name: "Profile visitors" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No visitors yet" })).toBeVisible();
});

test("profile visitors lists who came by and how often", async ({ page }) => {
  await mockApp(page, {
    state: (s) =>
      s.visitors.push({
        visitor: { userId: "u7", firstName: "Kiran", lastName: "Mehta", username: "kiran.mehta", profilePicture: null, equippedBorder: "default" },
        lastVisited: new Date().toISOString(),
        visitCount: 3,
      }),
  });
  await page.goto("/profileVisitors");
  await expect(page.getByText("Kiran Mehta")).toBeVisible();
  await expect(page.getByText(/3/).first()).toBeVisible();
});
