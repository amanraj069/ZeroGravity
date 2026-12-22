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

test("turning off the coins pop-up saves just that preference", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/settings");
  await section(page, "Workspace").click();
  const sw = page.getByRole("switch", { name: "Coins pop-up" });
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
  const sw = page.getByRole("switch", { name: "Coins pop-up" });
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

test("changing the username shows the coins it cost in red", async ({ page }) => {
  const api = await mockApp(page);
  await page.route("**/api/auth/update-profile", (r) => {
    Object.assign(api.state.user, { username: "asha.codes", points: 700, usernameChangesCount: 1 });
    return r.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, user: api.state.user, pointsDeducted: 500 }),
    });
  });
  await page.goto("/settings");
  await page.getByLabel("Username").fill("asha.codes");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "500 Osmic Coins used" })).toBeVisible();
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
  // Current streak 4, best 9 (from /daily-tasks/streak/info), each a label over its number
  const stat = (label: string) => page.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
  await expect(stat("Current streak")).toHaveText("4days");
  await expect(stat("Highest streak")).toHaveText("9days");
  // The account details sit in the same card: a PRO mark by the name, then role, email and join date
  const card = page.getByRole("region", { name: "Profile" });
  await expect(card.getByTitle("Pro member")).toHaveText("PRO");
  await expect(card.getByTitle("Role").first()).toHaveText("student");
  await expect(card.getByTitle("Email").first()).toHaveText("asha@example.com");
  await expect(card.getByText(/^Joined \w+ \d+, \d{4}$/).first()).toBeVisible();
  // Below the graph: the locked badges closest to done, and the collection so far (2 of 4 unlocked)
  const next = page.getByRole("region", { name: "Next badges" });
  await expect(next.getByRole("listitem").first()).toContainText("Centurion60 / 100");
  await expect(page.getByRole("region", { name: "Badge collection" })).toContainText("2of 4 unlocked");
  watch.expectClean();
});

test("the contribution graph shows the last 12 months or any year since 2025", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page, { state: (s) => void (s.user.createdAt = "2024-06-01T00:00:00.000Z") });
  await page.goto("/profile");
  await expect(page.getByText("2 contributions in the last 12 months")).toBeVisible();

  const picker = page.getByRole("button", { name: /^Contribution year/ });
  await expect(picker).toHaveText("Current");
  await picker.click();
  // Joined in 2024, but years start at 2025; newest first, up to this year
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 2025 + 1 }, (_, i) => String(thisYear - i));
  await expect(page.getByRole("menuitemradio")).toHaveText(["Current", ...years]);
  await expect(page.getByRole("menuitemradio", { name: "Current" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("menuitemradio", { name: "2025" }).click();
  await expect(page.getByText("1 contribution in 2025")).toBeVisible();
  await expect(picker).toHaveText("2025");
  expect((await api.waitForRequest("GET", "/api/daily-tasks/activity/graph")).search.get("year")).toBe("2025");

  // Back to the rolling year
  await picker.click();
  await page.getByRole("menuitemradio", { name: "Current" }).click();
  await expect(page.getByText("2 contributions in the last 12 months")).toBeVisible();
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

test("on a phone, a setting's switch stays at the right of its text", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockApp(page);
  await page.goto("/settings#privacy");
  await page.getByRole("tab", { name: "Privacy" }).click();
  const toggle = page.getByRole("switch", { name: "Public profile" });
  await expect(toggle).toBeVisible();
  const label = (await page.getByText("Public profile", { exact: true }).boundingBox())!;
  const help = (await page.getByText(/can see your activity/).boundingBox())!;
  const box = (await toggle.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(help.x + help.width);
  expect(box.y + box.height).toBeGreaterThan(label.y);
  expect(box.y).toBeLessThan(help.y + help.height);
});
