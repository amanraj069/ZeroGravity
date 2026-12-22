import { test, expect, Page } from "@playwright/test";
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

test("a daily bank limit set in Settings shows in the top bar's pop-up", async ({ page }) => {
  await mockApp(page, {
    state: (s) => {
      s.credits.settings.bankDailyLimit = 25;
      Object.assign(s.credits.bank, { spentToday: 10, availableToday: 15 });
      s.credits.spendable = 95;
    },
  });
  await page.goto("/dashboard");
  await pill(page).hover();
  const pop = page.getByRole("dialog", { name: "AI credits" });
  await expect(pop).toContainText("Your daily bank limit15 / 25");
  await expect(pop).toContainText("You can use now95");
  await expect(pop).toContainText("80 from today + 15 from the bank");
  // A click straight after hovering keeps it open
  await pill(page).click();
  await expect(pop).toBeVisible();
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
