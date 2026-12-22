import { test, expect, type Page } from "@playwright/test";
import { mockApp, watchErrors, horizontalOverflow, badge, type AppState } from "./app-mock";
import { GUIDES, QUESTIONS } from "../src/components/help/guides";

// Help (the guides, first steps and questions) and the welcome tour new members get.
//   npx playwright test e2e/help-tour.spec.ts --workers=1

/** An account that signed up a moment ago: the server has marked it for the welcome */
const newMember = (s: AppState) => {
  s.user.createdAt = new Date().toISOString();
  s.user.preferences = { intro: "pending" };
};
const starter = (done: string[]) =>
  [
    ["liftoff", "Liftoff"],
    ["first-step", "First Step"],
    ["north-star", "North Star"],
    ["first-draft", "First Draft"],
    ["warm-up", "Warm-Up"],
  ].map(([id, name]) => {
    const unlocked = done.includes(id);
    return badge(id, name, { category: "start", requirement: 1, current: unlocked ? 1 : 0, progress: unlocked ? 1 : 0, unlocked });
  });

const welcome = (page: Page) => page.getByRole("dialog", { name: /^Welcome, Asha/ });
const tourCard = (page: Page, title: string) => page.getByRole("dialog", { name: title });
const DESKTOP_STOPS = [
  "Plan your day",
  "Keep your grades together",
  "Test yourself",
  "Write it down",
  "Your streak",
  "Your AI credits",
  "Rewards arrive here",
  "Help is always here",
];
const PHONE_STOPS = [...DESKTOP_STOPS.slice(0, -1), "Everything is in this menu"];

/** Where the lit hole and the card ended up, once they've stopped moving */
async function settledTour(page: Page) {
  let before = "";
  for (let i = 0; i < 40; i++) {
    const now = JSON.stringify([await page.locator("[data-tour-light]").boundingBox(), await page.getByRole("dialog").boundingBox()]);
    if (now === before) break;
    before = now;
    await page.waitForTimeout(60);
  }
  return {
    light: (await page.locator("[data-tour-light]").boundingBox())!,
    card: (await page.getByRole("dialog").boundingBox())!,
  };
}

test.describe("welcome tour", () => {
  for (const [name, viewport, stops] of [
    ["desktop", { width: 1280, height: 800 }, DESKTOP_STOPS],
    ["phone", { width: 360, height: 640 }, PHONE_STOPS],
  ] as const) {
    test(`a new member is welcomed once and shown around (${name})`, async ({ page }) => {
      const watch = watchErrors(page);
      await page.setViewportSize(viewport);
      const app = await mockApp(page, { state: newMember });
      await page.goto("/dashboard");
      await expect(welcome(page)).toBeVisible({ timeout: 15000 });
      await page.getByRole("button", { name: "Show me around" }).click();

      for (const [i, title] of stops.entries()) {
        const card = tourCard(page, title);
        await expect(card).toBeVisible();
        await expect(card.getByText(`${i + 1} of ${stops.length}`)).toBeVisible();
        const at = await settledTour(page);
        // The card is fully on screen and never covers what it's talking about
        expect(at.card.x, title).toBeGreaterThanOrEqual(0);
        expect(at.card.y, title).toBeGreaterThanOrEqual(0);
        expect(at.card.x + at.card.width, title).toBeLessThanOrEqual(viewport.width);
        expect(at.card.y + at.card.height, title).toBeLessThanOrEqual(viewport.height);
        const apart =
          at.card.x >= at.light.x + at.light.width || at.light.x >= at.card.x + at.card.width ||
          at.card.y >= at.light.y + at.light.height || at.light.y >= at.card.y + at.card.height;
        expect(apart, `"${title}" covers its own target`).toBe(true);
        expect(at.light.y, title).toBeGreaterThanOrEqual(-6);
        expect(at.light.y + at.light.height, title).toBeLessThanOrEqual(viewport.height + 6);
        if (i < stops.length - 1) await card.getByRole("button", { name: "Next" }).click();
      }
      await page.getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect.poll(() => (app.state.user.preferences as { intro?: string }).intro).toBe("done");
      watch.expectClean(); // before the refresh, which cuts off whatever is still loading

      await page.reload();
      await expect(page.getByRole("main").getByText("Write, organize, and manage your notes")).toBeVisible();
      await page.waitForTimeout(1500);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });
  }

  test("members who joined before the tour are never shown it", async ({ page }) => {
    await mockApp(page); // no `intro` on the account, as stored back then
    await page.goto("/dashboard");
    await expect(page.getByRole("main").getByText("Write, organize, and manage your notes")).toBeVisible();
    await page.waitForTimeout(1800);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the login bonus waits for the welcome, and still comes after a skip", async ({ page }) => {
    await mockApp(page, {
      state: (s) => {
        newMember(s);
        s.user.loginStreakDay = 1;
        s.user.loginStreakClaimed = false;
      },
    });
    await page.goto("/dashboard");
    await expect(welcome(page)).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await welcome(page).getByRole("button", { name: "Skip" }).click();
    await expect(welcome(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /claim/i })).toBeVisible();
  });

  test("leaving for the first steps doesn't use up the login bonus", async ({ page }) => {
    await mockApp(page, {
      state: (s) => {
        newMember(s);
        s.badges = starter([]);
        s.user.loginStreakDay = 1;
        s.user.loginStreakClaimed = false;
      },
    });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Show me around" }).click();
    for (let i = 1; i < DESKTOP_STOPS.length; i++) await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "First steps" }).click();
    await expect(page).toHaveURL(/\/help/);
    await expect(page.getByRole("heading", { name: "First steps" })).toBeVisible();
    await page.getByRole("link", { name: "Dashboard" }).first().click();
    await expect(page.getByRole("button", { name: /claim/i })).toBeVisible({ timeout: 10000 });
  });

  test("the keyboard moves through the tour and Escape ends it, even when saving fails", async ({ page }) => {
    const app = await mockApp(page, { state: newMember });
    app.override("/api/auth/update-profile", () => ({ status: 500, body: { success: false } }));
    await page.goto("/dashboard");
    await expect(welcome(page)).toBeFocused({ timeout: 15000 });
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Skip" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Show me around" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(tourCard(page, "Plan your day")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter"); // Next has the focus
    await expect(tourCard(page, "Test yourself")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(tourCard(page, "Keep your grades together")).toBeVisible();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();
    await page.waitForTimeout(2000);
    await expect(welcome(page)).toHaveCount(0);
  });

  test("Take the tour on the Help page starts it again, once", async ({ page }) => {
    const app = await mockApp(page);
    await page.goto("/help");
    await page.getByRole("link", { name: "Take the tour" }).click();
    await expect(tourCard(page, "Plan your day")).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole("button", { name: "Close the tour" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(app.requests.filter((r) => r.path === "/api/auth/update-profile")).toHaveLength(0);
    await page.reload();
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("a tour without the credits in the top bar skips that stop", async ({ page }) => {
    await mockApp(page, { state: (s) => { s.user.preferences = { intro: "pending", creditsInTopBar: false }; } });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Show me around" }).click();
    await expect(page.getByText(`1 of ${DESKTOP_STOPS.length - 1}`)).toBeVisible();
  });
});

test.describe("help", () => {
  test("Help sits at the foot of the sidebar and in the phone menu", async ({ page }) => {
    await mockApp(page);
    await page.goto("/dashboard");
    const link = page.getByRole("complementary").getByRole("link", { name: "Help" });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page.getByRole("heading", { level: 1, name: "Help" })).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");

    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Open menu" }).click();
    const inMenu = page.getByRole("link", { name: "Help" }).last();
    await expect(inMenu).toBeInViewport();
    await inMenu.click();
    await expect(page.getByRole("heading", { level: 1, name: "Help" })).toBeVisible();
  });

  test("first steps follow the member's own badges and go away when all are done", async ({ page }) => {
    const app = await mockApp(page, { state: (s) => { s.badges = starter(["liftoff", "first-draft"]); } });
    await page.goto("/help");
    const steps = page.getByRole("region", { name: "First steps" });
    await expect(steps.getByText("2 of 5 done")).toBeVisible();
    await expect(steps.getByRole("link", { name: /Add a daily task\s*Done/ })).toBeVisible();
    await expect(steps.getByRole("link", { name: /Set a goal\s*Start/ })).toHaveAttribute("href", "/dashboard/goals?tab=all");

    app.state.badges = starter(["liftoff", "first-step", "north-star", "first-draft", "warm-up"]);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Guides" })).toBeVisible();
    await expect(steps).toHaveCount(0);
  });

  test("questions open one at a time", async ({ page }) => {
    await mockApp(page);
    await page.goto("/help");
    await page.getByRole("button", { name: QUESTIONS[0].question }).click();
    await expect(page.getByText(QUESTIONS[0].answer)).toBeVisible();
    await page.getByRole("button", { name: QUESTIONS[1].question }).click();
    await expect(page.getByText(QUESTIONS[1].answer)).toBeVisible();
    await expect(page.getByText(QUESTIONS[0].answer)).toBeHidden();
  });

  test("every guide opens with its steps, and its button leads to a real page", async ({ page }) => {
    test.setTimeout(90_000);
    const watch = watchErrors(page);
    await mockApp(page);
    for (const guide of GUIDES) {
      await page.goto(`/help/${guide.slug}`);
      await expect(page.getByRole("heading", { level: 1, name: guide.title })).toBeVisible();
      for (const step of guide.steps) await expect(page.getByRole("heading", { level: 2, name: step.title })).toBeVisible();
      await expect(page.getByRole("link", { name: "Help" }).nth(0)).toBeVisible();
      await page.getByRole("link", { name: guide.open.label }).click();
      await expect(page).toHaveURL((url) => url.pathname === guide.open.href.split(/[?#]/)[0]);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    }
    watch.expectClean();
  });

  test("the goals guide opens the Goals tab, the credits guide opens AI credits", async ({ page }) => {
    await mockApp(page);
    await page.goto("/help/goals");
    await page.getByRole("link", { name: "Open goals" }).click();
    await expect(page.getByRole("tab", { name: "Goals", exact: true })).toHaveAttribute("aria-selected", "true");
    await page.goto("/help/ai-credits");
    await page.getByRole("link", { name: "Open AI credits" }).click();
    await expect(page.getByText("Daily bank limit")).toBeVisible();
  });

  test("signed-out visitors can read all of it, without the parts that need an account", async ({ page }) => {
    const watch = watchErrors(page);
    await mockApp(page, { signedIn: false });
    await page.goto("/help");
    await expect(page.getByRole("heading", { level: 1, name: "Help" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "First steps" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Take the tour" })).toHaveCount(0);
    await page.getByRole("link", { name: /^Notes Write/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Notes" })).toBeVisible();
    watch.expectClean();
  });

  test("a guide that doesn't exist is a 404", async ({ page }) => {
    await mockApp(page);
    await page.goto("/help/no-such-guide");
    await expect(page.getByRole("heading", { name: "This page drifted out of orbit" })).toBeVisible();
  });

  test("nothing in Help runs off the side of a phone", async ({ page }) => {
    test.setTimeout(90_000);
    await mockApp(page, { state: (s) => { s.badges = starter([]); } });
    for (const width of [320, 360, 427]) {
      await page.setViewportSize({ width, height: 740 });
      for (const path of ["/help", ...GUIDES.map((g) => `/help/${g.slug}`)]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await horizontalOverflow(page), `${path} at ${width}px`).toBeLessThanOrEqual(0);
        // Cards hide what sticks out, so a picture wider than its frame has to be looked for
        const cut = await page.locator("ol > li").evaluateAll((cards) => cards.filter((c) => c.scrollWidth > c.clientWidth).map((c) => c.textContent?.slice(0, 40)));
        expect(cut, `${path} at ${width}px`).toEqual([]);
        const titleCut = await page.getByRole("heading", { level: 1 }).evaluate((h) => h.scrollWidth > h.clientWidth);
        expect(titleCut, `title of ${path} at ${width}px`).toBe(false);
      }
    }
  });
});
