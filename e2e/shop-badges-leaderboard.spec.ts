import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors, leaderboardEntry } from "./app-mock";

// Shop (borders and power-ups bought with points), Badges (earned, locked, hidden, guest view)
// and the weekly Leaderboard. Backend mocked. The member has 1,200 points by default.

// ── Shop ────────────────────────────────────────────────────────────────────

const balance = (page: Page) => page.getByRole("heading", { level: 1, name: "Shop" }).locator("xpath=following::span[1]");
const borderCard = (page: Page, name: string) =>
  page.getByRole("heading", { level: 3, name, exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]");

test.describe("shop", () => {
  test("shows the balance, and which borders you own, can afford or can't", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page);
    await page.goto("/shop");
    await expect(balance(page)).toHaveText("1,200");
    await expect(borderCard(page, "Default")).toContainText("Equipped");
    await expect(borderCard(page, "Bronze").getByRole("button", { name: "Purchase" })).toBeEnabled();
    await expect(borderCard(page, "Gold").getByRole("button", { name: "Purchase" })).toBeEnabled();
    const tooDear = borderCard(page, "Diamond").getByRole("button", { name: "Insufficient" });
    await expect(tooDear).toBeDisabled();
    // Cheapest first
    const names = await page.getByRole("heading", { level: 3 }).allInnerTexts();
    expect(names.filter((n) => ["Default", "Bronze", "Gold", "Diamond"].includes(n))).toEqual(["Default", "Bronze", "Gold", "Diamond"]);
    watch.expectClean();
  });

  test("buying a border spends the points and makes it yours to equip", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page);
    await page.goto("/shop");
    await borderCard(page, "Bronze").getByRole("button", { name: "Purchase" }).click();
    const req = await api.waitForRequest("POST", "/api/shop/purchase");
    expect(req.body).toEqual({ borderId: "bronze" });
    expect(req.headers["idempotency-key"]).toBeTruthy();
    await expect(page.getByRole("status").filter({ hasText: "Bronze unlocked!" })).toBeVisible();
    await expect(balance(page)).toHaveText("900");
    await expect(borderCard(page, "Bronze")).toContainText("Owned");
    await expect(borderCard(page, "Bronze").getByRole("button", { name: "Equip" })).toBeVisible();
    // Gold (1,200) is now out of reach
    await expect(borderCard(page, "Gold").getByRole("button", { name: "Insufficient" })).toBeDisabled();
    watch.expectClean();
  });

  test("spending every last point leaves a balance of 0", async ({ page }) => {
    const api = await mockApp(page);
    await page.goto("/shop");
    await borderCard(page, "Gold").getByRole("button", { name: "Purchase" }).click();
    await api.waitForRequest("POST", "/api/shop/purchase");
    await expect(borderCard(page, "Gold")).toContainText("Owned");
    expect(api.state.user.points).toBe(0);
    await expect(balance(page)).toHaveText("0");
  });

  test("a purchase the server refuses shows its reason and keeps the balance", async ({ page }) => {
    await mockApp(page);
    await page.route("**/api/shop/purchase", (r) =>
      r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ success: false, message: "Insufficient points" }) }),
    );
    await page.goto("/shop");
    await borderCard(page, "Bronze").getByRole("button", { name: "Purchase" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Insufficient points" })).toBeVisible();
    await expect(balance(page)).toHaveText("1,200");
    await expect(borderCard(page, "Bronze").getByRole("button", { name: "Purchase" })).toBeVisible();
  });

  test("equipping an owned border saves it and opens the profile", async ({ page }) => {
    const api = await mockApp(page, {
      state: (s) => {
        s.borders[1].owned = true;
      },
    });
    await page.goto("/shop");
    await borderCard(page, "Bronze").getByRole("button", { name: "Equip" }).click();
    const req = await api.waitForRequest("POST", "/api/shop/equip");
    expect(req.body).toEqual({ borderId: "bronze" });
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("buying a Time Travel Ticket adds one to the inventory", async ({ page }) => {
    const api = await mockApp(page);
    await page.goto("/shop");
    const card = page.getByRole("heading", { name: "Time Travel Ticket" }).locator("xpath=ancestor::div[contains(@class,'powerup-card')][1]");
    // The owned count rolls: the old number stays behind, hidden from assistive tech, as it rolls out
    const owned = card.locator(".pu-count > span:not([aria-hidden])");
    await expect(owned).toHaveText("0");
    await card.getByRole("button", { name: "Buy" }).click();
    const req = await api.waitForRequest("POST", "/api/shop/powerups/buy");
    expect(req.body).toEqual({ type: "timeTravelTicket" });
    await expect(balance(page)).toHaveText("700");
    await expect(owned).toHaveText("1");
    await expect(card.getByRole("button", { name: "View & Use" })).toBeVisible();
  });
});

// ── Badges ──────────────────────────────────────────────────────────────────

const badgeCard = (page: Page, name: string) => page.getByRole("button").filter({ hasText: name });

test.describe("badges", () => {
  test("earned badges come first; locked ones show progress; far-off ones stay hidden", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page);
    await page.goto("/badges");
    await expect(badgeCard(page, "Spark")).toContainText("Earned");
    await expect(badgeCard(page, "First Step")).toContainText("Earned");
    const centurion = badgeCard(page, "Centurion");
    await expect(centurion).toContainText("60 / 100");
    await expect(centurion).toContainText("60%");
    await expect(centurion.getByLabel("Locked")).toBeVisible();
    // Night Owl is at 10%: its name stays a mystery, with only a hint and the reveal point
    await expect(page.getByText("Night Owl")).toHaveCount(0);
    const mystery = page.getByRole("button").filter({ hasText: "? ? ?" });
    await expect(mystery).toContainText("Hidden in the hours you keep");
    await expect(mystery).toContainText("Reveals at 50%");
    // Earned before locked
    const order = await page.locator("main button").filter({ hasText: /Earned|%/ }).allInnerTexts();
    const firstLocked = order.findIndex((t) => !t.includes("Earned"));
    expect(order.slice(firstLocked).some((t) => t.includes("Earned"))).toBe(false);
    watch.expectClean();
  });

  test("the category tabs narrow the collection", async ({ page }) => {
    await mockApp(page);
    await page.goto("/badges");
    await page.getByRole("tab", { name: "Streak" }).click();
    await expect(badgeCard(page, "Spark")).toBeVisible();
    await expect(badgeCard(page, "Centurion")).toHaveCount(0);
    await page.getByRole("tab", { name: "Tasks" }).click();
    await expect(badgeCard(page, "Centurion")).toBeVisible();
    await expect(badgeCard(page, "Spark")).toHaveCount(0);
  });

  test("opening a badge shows its details", async ({ page }) => {
    await mockApp(page);
    await page.goto("/badges");
    await badgeCard(page, "Centurion").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Centurion" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("signed out, the collection is a preview with a way to sign up", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page, { signedIn: false });
    await page.goto("/badges");
    await expect(page.getByRole("heading", { level: 2, name: "4 badges to earn" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create a free account" }).first()).toHaveAttribute("href", "/signup?next=%2Fbadges");
    await expect(page.getByText("Sign in to start earning").first()).toBeVisible();
    await expect(page.getByText("Earned", { exact: true })).toHaveCount(0);
    expect(api.sent("GET", "/api/badges/preview").length).toBeGreaterThan(0);
    expect(api.sent("GET", "/api/badges/progress")).toEqual([]);
    watch.expectClean();
  });

  test("a first visit on a new browser doesn't pop up badges you were already halfway to", async ({ page }) => {
    // An existing account (joined in January) opening the app on a fresh browser: badge state
    // is recorded quietly, as the code intends ("remember the current state quietly")
    await mockApp(page, { freshBrowser: true });
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog", { name: "Centurion" })).toHaveCount(0);
    await expect(page.getByText("Badge revealed")).toHaveCount(0);
  });
});

// ── Leaderboard ─────────────────────────────────────────────────────────────

const lbRow = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });

test.describe("leaderboard", () => {
  test("ranks the week's members with medals, points and rewards, including you", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page);
    await page.goto("/leaderboard");
    await expect(page.getByRole("heading", { level: 1, name: "Leaderboard" })).toBeVisible();
    await expect(page.getByText(/This week · Dec 7 – Dec 1[34]/).locator("visible=true")).toBeVisible();

    await expect(lbRow(page, "Kiran Mehta").getByLabel("Rank 1")).toBeVisible();
    await expect(lbRow(page, "Kiran Mehta")).toContainText("950");
    await expect(lbRow(page, "Kiran Mehta")).toContainText("+1,000");
    await expect(lbRow(page, "Kiran Mehta")).toContainText("12 days");
    await expect(lbRow(page, "Dev Patel").getByLabel("Rank 2")).toBeVisible();
    // Your own row and rank
    await expect(lbRow(page, "Asha Rao").getByLabel("Rank 3")).toBeVisible();
    await expect(lbRow(page, "Asha Rao")).toContainText("@asha.rao");
    await expect(lbRow(page, "Asha Rao")).toContainText("+250");
    // Fourth place: a number, no medal, no reward
    await expect(lbRow(page, "Nina Shah").getByRole("cell").first()).toHaveText("4");
    await expect(lbRow(page, "Nina Shah")).toContainText("1 day");

    // Table order follows the rank
    const names = await page.getByRole("table").first().getByRole("row").allInnerTexts();
    const order = ["Kiran Mehta", "Dev Patel", "Asha Rao", "Nina Shah"].map((n) => names.findIndex((r) => r.includes(n)));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    watch.expectClean();
  });

  test("members without points this week are listed apart, unranked", async ({ page }) => {
    await mockApp(page);
    await page.goto("/leaderboard");
    await expect(page.getByRole("heading", { level: 2, name: /Not eligible\s*\(1\)/ })).toBeVisible();
    await expect(lbRow(page, "Omar Ali").getByRole("cell").first()).toHaveText("–");
  });

  test("clicking a member opens their profile", async ({ page }) => {
    await mockApp(page);
    await page.goto("/leaderboard");
    await lbRow(page, "Dev Patel").click();
    await expect(page).toHaveURL(/\/profile\/u8$/);
  });

  test("an empty week says no one has points yet", async ({ page }) => {
    await mockApp(page, {
      state: (s) => {
        s.leaderboard.entries = [];
        s.leaderboard.notEligibleEntries = [leaderboardEntry("u1", "Asha", "Rao", 0, null, 0)];
      },
    });
    await page.goto("/leaderboard");
    await expect(page.getByText("No one has earned points this week yet.")).toBeVisible();
  });

  test("if the leaderboard fails to load, Try again loads it", async ({ page }) => {
    await mockApp(page);
    let fail = true;
    await page.route("**/api/leaderboard", (r) =>
      fail
        ? r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, message: "Server error" }) })
        : r.fallback(),
    );
    await page.goto("/leaderboard");
    await expect(page.getByText("Couldn't load the leaderboard")).toBeVisible();
    await expect(page.getByText("Server error")).toBeVisible();
    fail = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(lbRow(page, "Kiran Mehta")).toBeVisible();
  });
});
