import { test, expect, type Locator, Page } from "@playwright/test";
import { mockApp, watchErrors, notification } from "./app-mock";

// AI credits: the top bar balance, the Settings section, and claiming credit rewards from the
// inbox (the bank's cap warning, expired rewards). Backend mocked; the user is Pro (bank cap 200).

const section = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name });
const pill = (page: Page) => page.getByRole("button", { name: /AI credits available/ });
const row = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });

test("the top bar shows what AI can spend now, with today and the bank on hover", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/dashboard");
  await expect(pill(page)).toHaveAccessibleName("120 AI credits available");
  await pill(page).hover();
  const pop = page.getByRole("dialog", { name: "AI credits" });
  await expect(pop).toContainText("Today80 / 100");
  await expect(pop).toContainText("Bank40 / 200");
  await expect(pop.getByRole("link", { name: "Credit settings" })).toHaveAttribute("href", "/settings#credits");
  watch.expectClean();
});

test("a daily bank limit is marked on the bank's bar, in the pop-up and in Settings", async ({ page }) => {
  await mockApp(page, {
    state: (s) => {
      s.credits.settings.bankDailyLimit = 50;
      Object.assign(s.credits.bank, { balance: 100, spentToday: 10, availableToday: 40 });
      s.credits.spendable = 120;
    },
  });
  /** The mark sits a quarter of the way along: 50 of the 200 the bank holds */
  const checkMark = async (scope: Locator) => {
    const mark = scope.locator("[data-limit-mark]");
    await expect(mark).toBeVisible();
    const at = await mark.evaluate((el) => {
      const [m, bar] = [el.getBoundingClientRect(), el.parentElement!.getBoundingClientRect()];
      return (m.x + m.width / 2 - bar.x) / bar.width;
    });
    expect(at).toBeCloseTo(0.25, 1);
  };
  await page.goto("/dashboard");
  await pill(page).hover();
  const pop = page.getByRole("dialog", { name: "AI credits" });
  await expect(pop).toContainText("Bank100 / 200Daily limit 5040 usable today");
  await expect(pop).toContainText("You can use now120");
  await expect(pop).toContainText("80 from today + 40 from the bank");
  await checkMark(pop);
  // A click straight after hovering keeps it open
  await pill(page).click();
  await expect(pop).toBeVisible();

  await page.goto("/settings#credits");
  await expect(page.getByRole("main").getByText("40 usable today")).toBeVisible();
  await checkMark(page.getByRole("main"));
  // No limit, no mark
  await page.getByRole("tab", { name: "None" }).click();
  await expect(page.locator("[data-limit-mark]")).toHaveCount(0);
  await expect(page.getByRole("main").getByText("Holds up to 200", { exact: true })).toBeVisible();
});

test("the streak, credits and notifications pop-ups all end at the bell's right edge", async ({ page }) => {
  await mockApp(page);
  await page.goto("/dashboard/inbox");
  const bell = page.getByRole("button", { name: "Notifications" });
  const list = page.getByRole("heading", { name: "Notifications" }).locator("xpath=ancestor::div[2]");
  const credits = page.getByRole("dialog", { name: "AI credits" });
  const streak = page.locator(".streak-tooltip-enter").filter({ hasText: "Day Streak" });
  const right = async (l: Locator) => {
    await expect(l).toBeVisible();
    await page.waitForTimeout(250); // they grow into place
    const b = (await l.boundingBox())!;
    return { right: Math.round(b.x + b.width), top: Math.round(b.y) };
  };
  for (const width of [360, 427, 820, 1512]) {
    await page.setViewportSize({ width, height: 800 });
    const edge = (await right(bell)).right;
    await pill(page).click();
    const c = await right(credits);
    await bell.click();
    const n = await right(list);
    // Opening one closes the last
    await page.getByRole("link", { name: /day streak/ }).hover();
    const s = await right(streak);
    expect([c.right, n.right, s.right]).toEqual([edge, edge, edge]);
    expect(Math.abs(c.top - n.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(s.top - n.top)).toBeLessThanOrEqual(1);
    await page.mouse.move(100, 700);
    await expect(streak).toHaveCount(0);
  }
});

test("credit settings save to the server, and the top bar balance can be hidden", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page);
  await page.goto("/settings#credits");
  await expect(section(page, "AI credits")).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Credits can't be bought.")).toBeVisible();

  // Daily bank limit
  await page.getByRole("tab", { name: "25" }).click();
  expect((await api.waitForRequest("PUT", "/api/credits/settings")).body).toEqual({ bankDailyLimit: 25 });
  await expect(page.getByRole("tab", { name: "25" })).toHaveAttribute("aria-selected", "true");

  // Turning bank spending off
  const useBank = page.getByRole("switch", { name: "Use bank credits" });
  await useBank.click();
  await expect.poll(() => api.sent("PUT", "/api/credits/settings").length).toBe(2);
  expect(api.sent("PUT", "/api/credits/settings")[1].body).toEqual({ useBank: false });
  await expect(useBank).toHaveAttribute("aria-checked", "false");
  await expect(pill(page)).toHaveAccessibleName("80 AI credits available");

  // Hiding the balance is a preference on the account
  await page.getByRole("switch", { name: "Show credits in the top bar" }).click();
  expect((await api.waitForRequest("PUT", "/api/auth/update-profile")).body).toEqual({ preferences: { creditsInTopBar: false } });
  await expect(pill(page)).toHaveCount(0);
  watch.expectClean();
});

test("a credit reward that won't fit in the bank asks first, then adds what fits", async ({ page }) => {
  const api = await mockApp(page, {
    state: (s) => {
      s.credits.bank.balance = 190;
      s.notifications.push(notification("b1", "3 badges unlocked", { type: "credit_reward", credits: 25 }));
    },
  });
  await page.goto("/dashboard/inbox");
  await row(page, "3 badges unlocked").getByRole("button", { name: /Claim/ }).click();

  const dialog = page.getByRole("alertdialog", { name: "Your credit bank is almost full" });
  await expect(dialog).toContainText("Claiming adds 10 of these 25 and the other 15 are lost.");
  // Backing out claims nothing
  await dialog.getByRole("button", { name: "Not now" }).click();
  expect(api.state.notifications[0].isClaimed).toBe(false);

  await row(page, "3 badges unlocked").getByRole("button", { name: /Claim/ }).click();
  await page.getByRole("button", { name: "Claim 10, lose 15" }).click();
  await expect.poll(() => api.sent("POST", "/api/notifications/b1/claim").length).toBe(3);
  expect(api.sent("POST", "/api/notifications/b1/claim")[2].body).toEqual({ acceptOverflow: true });
  await expect(page.getByRole("status").filter({ hasText: "10 AI credits earned" })).toBeVisible();
  await expect(row(page, "3 badges unlocked")).toContainText("Claimed");
  expect(api.state.credits.bank.balance).toBe(200);
});

test("leaderboard rewards show coins and credits with their deadline; expired ones can't be claimed", async ({ page }) => {
  const watch = watchErrors(page);
  const soon = new Date(Date.now() + 3 * 86_400_000 - 60_000).toISOString();
  const past = new Date(Date.now() - 60_000).toISOString();
  await mockApp(page, {
    state: (s) => {
      s.notifications.push(
        notification("l1", "Weekly Leaderboard 1st Place!", { type: "leaderboard_reward", points: 1000, credits: 30, expiresAt: soon }),
        notification("l2", "Weekly Leaderboard 4th Place!", { type: "leaderboard_reward", points: 200, credits: 15, expiresAt: past }),
      );
    },
  });
  await page.goto("/dashboard/inbox");
  const live = row(page, "1st Place");
  await expect(live.getByText("3 days left").filter({ visible: true })).toBeVisible();
  await expect(live.getByRole("button", { name: /Claim/ }).first()).toContainText("1,000");
  await expect(live.getByRole("button", { name: /Claim/ }).first()).toContainText("30");
  const old = row(page, "4th Place");
  await expect(old.getByText("Expired").filter({ visible: true })).toBeVisible();
  await expect(old.getByRole("button", { name: /Claim/ })).toHaveCount(0);

  await live.getByRole("button", { name: /Claim/ }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "1,000 Osmic Coins and 30 AI credits earned" })).toBeVisible();
  watch.expectClean();
});

// ── Claiming keeps loading until the points are in ──────────────────────────

/** Holds back answers for the balance until `release` is called */
async function holdBalance(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/shop/points", async (route) => {
    await held;
    await route.fallback();
  });
  return () => release();
}

test("claiming from the bell loads until the points are added, then the pop-up closes", async ({ page }) => {
  await mockApp(page, {
    state: (s) => {
      s.notifications.push(
        notification("l1", "Weekly Leaderboard 2nd Place!", { type: "leaderboard_reward", points: 500, credits: 25 }),
        notification("b1", "Badge unlocked: Warm-Up", { type: "credit_reward", credits: 2 }),
      );
    },
  });
  await page.goto("/dashboard/inbox");
  await expect(row(page, "2nd Place")).toBeVisible();
  const release = await holdBalance(page);

  await page.getByRole("button", { name: "Notifications" }).click();
  const bell = page.getByRole("heading", { name: "Notifications" }).locator("xpath=ancestor::div[3]");
  const rewards = bell.getByRole("listitem");
  await rewards.filter({ hasText: "2nd Place" }).getByRole("button", { name: /^Claim/ }).click();

  // The server has said yes, but the new balance isn't on screen yet
  const claiming = rewards.filter({ hasText: "2nd Place" }).getByRole("button", { name: /^Claiming/ });
  await expect(claiming).toHaveAttribute("aria-busy", "true");
  await expect(rewards.filter({ hasText: "Warm-Up" }).getByRole("button", { name: /^Claim/ })).toBeDisabled();
  await page.mouse.click(400, 600);
  await page.keyboard.press("Escape");
  await expect(claiming).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "earned" })).toHaveCount(0);

  release();
  await expect(page.getByRole("status").filter({ hasText: "500 Osmic Coins and 25 AI credits earned" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Notifications" })).toHaveCount(0);
  // The Inbox behind it follows
  await expect(row(page, "2nd Place")).toContainText("Claimed");
  await expect(row(page, "Warm-Up").getByRole("button", { name: /^Claim/ }).first()).toBeEnabled();
});

test("the login bonus loads until the points are added, then closes", async ({ page }) => {
  await mockApp(page, { state: (s) => void (s.user.loginStreakClaimed = false) });
  let claims = 0;
  await page.route("**/api/auth/claim-streak-bonus", (route) => {
    claims++;
    return route.fulfill({ contentType: "application/json", body: '{"success":true}' });
  });
  await page.goto("/dashboard");
  const bonus = page.getByRole("dialog").filter({ has: page.locator("#streak-bonus-title") });
  const release = await holdBalance(page);
  await bonus.getByRole("button", { name: /^Claim / }).click();
  await expect(bonus.getByRole("button", { name: "Claiming..." })).toBeDisabled();
  await page.waitForTimeout(1800); // it used to close on a timer
  await expect(bonus.getByRole("button", { name: "Claiming..." })).toBeDisabled();
  release();
  await expect(page.getByRole("status").filter({ hasText: "Osmic Coins earned" })).toBeVisible();
  await expect(bonus).toHaveCount(0);
  expect(claims).toBe(1);
});

for (const width of [360, 427]) {
  test(`top bar pop-ups take 60 to 80% of a ${width}px phone and stay on it`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await mockApp(page, { state: (s) => void s.notifications.push(notification("n1", "New feature: AI planner")) });
    await page.goto("/dashboard/inbox");
    const check = async (box: { x: number; width: number } | null) => {
      expect(box!.width / width).toBeGreaterThan(0.59);
      expect(box!.width / width).toBeLessThan(0.81);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    };
    await page.getByRole("button", { name: /AI credits available/ }).click();
    await check(await page.getByRole("dialog", { name: "AI credits" }).boundingBox());
    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByRole("dialog", { name: "AI credits" })).toHaveCount(0);
    const list = page.getByRole("heading", { name: "Notifications" }).locator("xpath=ancestor::div[2]");
    await expect(list.getByRole("listitem").filter({ hasText: "AI planner" })).toBeVisible();
    await page.waitForTimeout(250); // it grows into place
    await check(await list.boundingBox());
  });
}
