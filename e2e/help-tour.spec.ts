import { test, expect, type Page } from "@playwright/test";
import {
  mockApp, watchErrors, horizontalOverflow, badge, border, dailyTask, goal, hostedQuiz, notification, practiceQuiz, type AppState,
} from "./app-mock";
import { makeNote } from "./notes-mock";
import { GUIDES, QUESTIONS } from "../src/components/help/guides";
import { TOURS, tourPath } from "../src/components/tour/tours";

// Help & support (tours, guides, first steps and questions), the welcome tour new members get and
// the tour of each section.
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
const DESKTOP_STOPS = ["Your streak", "Your AI credits", "Help is always here"];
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

type Placed = Awaited<ReturnType<typeof settledTour>>;
/** The card is fully on screen and never covers what it's talking about */
function expectWellPlaced(at: Placed, viewport: { width: number; height: number }, title: string) {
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
        expectWellPlaced(await settledTour(page), viewport, title);
        if (i < stops.length - 1) await card.getByRole("button", { name: "Next", exact: true }).click();
      }
      await page.getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect.poll(() => (app.state.user.preferences as { intro?: string }).intro).toBe("done");
      watch.expectClean(); // before the refresh, which cuts off whatever is still loading

      await page.reload();
      await expect(page.getByRole("main").getByText("Write, organise, and manage your notes")).toBeVisible();
      await page.waitForTimeout(1500);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });
  }

  test("members who joined before the tour are never shown it", async ({ page }) => {
    await mockApp(page); // no `intro` on the account, as stored back then
    await page.goto("/dashboard");
    await expect(page.getByRole("main").getByText("Write, organise, and manage your notes")).toBeVisible();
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

  test("carrying on to the next section doesn't use up the login bonus", async ({ page }) => {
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
    for (let i = 1; i < DESKTOP_STOPS.length; i++) await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "Tasks & goals" }).click();
    await expect(tourCard(page, "Let AI plan it")).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/\/dashboard\/goals\?tab=daily$/);
    await page.keyboard.press("Escape");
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
    await expect(tourCard(page, "Your streak")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter"); // Next has the focus
    await expect(tourCard(page, "Help is always here")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(tourCard(page, "Your AI credits")).toBeVisible();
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

  test("the dashboard's tour can be taken again from Help & support, once", async ({ page }) => {
    const app = await mockApp(page);
    await page.goto("/help");
    await page.getByRole("link", { name: "Tour of Dashboard" }).click();
    await expect(tourCard(page, "Your streak")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(`1 of ${DESKTOP_STOPS.length}`)).toBeVisible();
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

// ── one pop-up at a time ────────────────────────────────────────────────────

// Two pop-ups waiting for the same moment used to open, see each other and close, over and over
test.describe("pop-ups that wait for each other", () => {
  const aboard = badge("welcome-aboard", "Welcome Aboard", { category: "start", requirement: 1, current: 1, progress: 1, unlocked: true });
  const earned = (page: Page) => page.getByRole("dialog", { name: "You earned Welcome Aboard" });
  /** Every pop-up that shows up from now on, in order; a flicker shows as the same one again */
  const record = (page: Page) =>
    page.addInitScript(() => {
      const log: string[] = ((window as unknown as { popups: string[] }).popups = []);
      let open = "";
      const look = () => {
        const now = [...document.querySelectorAll('[role="dialog"]')].map((d) => document.getElementById(d.getAttribute("aria-labelledby") || "")?.textContent).join(" + ");
        if (now !== open && now) log.push(now);
        open = now;
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  const recorded = (page: Page) => page.evaluate(() => (window as unknown as { popups: string[] }).popups);
  /** It has come to rest: fully opaque, and still there a second later */
  async function expectSteady(page: Page, dialog: ReturnType<typeof earned>) {
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect.poll(() => dialog.evaluate((d) => Number(getComputedStyle(d).opacity) * Number(getComputedStyle(d.parentElement!).opacity))).toBe(1);
    await page.waitForTimeout(1000);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(dialog).toHaveCSS("opacity", "1");
  }

  test("a badge waits until a new member has finished the tours", async ({ page }) => {
    const watch = watchErrors(page);
    await record(page);
    await mockApp(page, { freshBrowser: true, state: (s) => { newMember(s); empty(s); s.badges = [aboard]; } });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Show me around" }).click({ timeout: 15000 });
    const card = page.getByRole("dialog");
    for (const [i, tour] of TOURS.slice(0, 3).entries()) {
      for (const title of tour.id === "dashboard" ? DESKTOP_STOPS : tour.stops.map((s) => s.title)) {
        await expect(tourCard(page, title)).toBeVisible({ timeout: 12000 });
        const next = card.getByRole("button", { name: "Next", exact: true });
        if (await next.count()) await next.click();
      }
      if (i < 2) await card.getByRole("button", { name: TOURS[i + 1].label }).click();
    }
    expect((await recorded(page)).join()).not.toContain("You earned");
    await card.getByRole("button", { name: "Done" }).click();
    await expectSteady(page, earned(page));
    expect((await recorded(page)).filter((p) => p.includes("You earned"))).toEqual(["You earned Welcome Aboard"]);
    watch.expectClean();
  });

  test("the login bonus, a broken streak and a badge take turns", async ({ page }) => {
    const watch = watchErrors(page);
    await record(page);
    await mockApp(page, {
      freshBrowser: true,
      state: (s) => {
        s.badges = [];
        s.user.loginStreakDay = 2;
        s.user.loginStreakClaimed = false;
        s.powerups.streakStatus = { canUse: true, missedDays: 1, previousStreak: 6, missedDates: ["2026-12-21"] } as typeof s.powerups.streakStatus;
      },
    }).then((app) => page.exposeFunction("earnBadge", () => app.state.badges.push(aboard)));
    // The bonus has to be the first one up: the others are told to wait until it's there
    let bonusUp = false;
    await page.route("**/api/shop/powerups*", async (route) => {
      while (!bonusUp) await new Promise((r) => setTimeout(r, 50));
      await route.fallback();
    });
    await page.goto("/dashboard");
    const bonus = page.getByRole("dialog", { name: /Day 2 of 7/ });
    await expect(bonus).toBeVisible({ timeout: 15000 });
    bonusUp = true;
    await page.evaluate(() => (window as unknown as { earnBadge: () => Promise<void> }).earnBadge());
    await page.evaluate(() => window.dispatchEvent(new Event("zg:check-badges")));
    await page.waitForTimeout(1200);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await bonus.getByRole("button", { name: "Close" }).click();

    const broken = page.getByRole("dialog", { name: "Save your 6-day streak" });
    await expectSteady(page, broken);
    await broken.getByRole("button", { name: "Close" }).click();
    await expectSteady(page, earned(page));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect((await recorded(page)).length).toBe(3);
    watch.expectClean();
  });
});

// ── a tour of each section ──────────────────────────────────────────────────

/** Someone who has been using the app: something on every page */
const busy = (s: AppState) => {
  s.tasks.push(dailyTask("t1", "Review the open pull requests"), dailyTask("t2", "Write tests for the export job"));
  s.goals.push(goal("g1", "Ship the side project"));
  s.practiceQuizzes.push(practiceQuiz("p1", "System design basics"));
  s.hostedQuizzes.push(hostedQuiz("h1", "Friday team trivia"));
  s.borders.push(border("silver", "Silver", 800));
  s.notifications.push(
    notification("n1", "You placed 3rd this week", { type: "leaderboard_reward", points: 250, isClaimed: false }),
    notification("n2", "A note was shared with you"),
  );
};
/** Someone who signed up today: nothing anywhere */
const empty = (s: AppState) => {
  s.tasks = [];
  s.goals = [];
  s.practiceQuizzes = [];
  s.hostedQuizzes = [];
  s.semesters = [];
  s.notifications = [];
};
const SECTIONS = TOURS.filter((t) => t.id !== "dashboard");

test.describe("section tours", () => {
  for (const [name, viewport, state] of [
    ["desktop", { width: 1280, height: 800 }, busy],
    ["phone", { width: 360, height: 640 }, busy],
    ["a new account, desktop", { width: 1440, height: 900 }, empty],
    ["a new account, phone", { width: 360, height: 740 }, empty],
  ] as const) {
    test(`every section shows its own page, from the first to the last (${name})`, async ({ page }) => {
      test.setTimeout(120_000);
      const watch = watchErrors(page);
      await page.setViewportSize(viewport);
      await mockApp(page, { state, notes: state === busy ? [makeNote("n1", "Release checklist", "<p>Tag, build, announce</p>")] : [] });
      await page.goto(tourPath(SECTIONS[0]));
      for (const [n, section] of SECTIONS.entries()) {
        const card = page.getByRole("dialog");
        await expect(card, section.id).toBeVisible({ timeout: 12000 });
        await expect(page).toHaveURL((url) => url.pathname === section.href.split("?")[0] && !url.searchParams.has("tour"));
        const total = section.stops.length;
        const seen: string[] = [];
        for (let i = 1; i <= total; i++) {
          // One thing to show isn't a "1 of 1"
          if (total === 1) await expect(card.getByText(/\d of \d/)).toHaveCount(0);
          else await expect(card.getByText(`${i} of ${total}`), `${section.id}: ${seen.at(-1)} leads on`).toBeVisible();
          const title = (await card.getByRole("heading").textContent())!;
          seen.push(title);
          expectWellPlaced(await settledTour(page), viewport, `${section.id}: ${title}`);
          expect(await horizontalOverflow(page), `${section.id}: ${title}`).toBeLessThanOrEqual(0);
          if (i < total) await card.getByRole("button", { name: "Next", exact: true }).click();
        }
        // Every stop is there, on a new account's empty pages too
        expect(seen, section.id).toEqual(section.stops.map((s) => s.title));
        const next = SECTIONS[n + 1];
        await expect(card.getByRole("button", { name: "Done" })).toBeVisible();
        await card.getByRole("button", { name: next?.label ?? "First steps" }).click();
      }
      await expect(page).toHaveURL(/\/help#first-steps$/);
      watch.expectClean();
    });
  }

  test("a tour moves to the other tab and back again", async ({ page }) => {
    await mockApp(page, { state: busy });
    await page.goto(tourPath(TOURS.find((t) => t.id === "quizzes")!));
    const hostedTab = page.getByRole("tab", { name: /Hosted/ });
    const card = page.getByRole("dialog");
    await expect(tourCard(page, "Practice any topic")).toBeVisible({ timeout: 12000 });
    await card.getByRole("button", { name: "Next", exact: true }).click();
    await expect(tourCard(page, "Or host one live")).toBeVisible();
    await expect(hostedTab).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(tourCard(page, "Practice any topic")).toBeVisible();
    await expect(hostedTab).toHaveAttribute("aria-selected", "false");
    await settledTour(page);
    await expect(card.getByRole("button", { name: "Next", exact: true })).toBeFocused();
  });

  test("Done stays on the page, and a refresh or the back button doesn't start it again", async ({ page }) => {
    await mockApp(page, { state: busy });
    await page.goto("/help");
    await page.getByRole("link", { name: "Tour of Academia" }).click();
    await expect(tourCard(page, "Your grades add themselves up")).toBeVisible({ timeout: 12000 });
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\/academia$/);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Academia" })).toBeVisible();
    await page.waitForTimeout(1200);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/help");
    await page.goBack();
    await page.waitForTimeout(1200);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("leaving the page ends its tour", async ({ page }) => {
    await mockApp(page, { state: busy });
    await page.goto("/help");
    await page.getByRole("link", { name: "Tour of Notes" }).click();
    await expect(tourCard(page, "Just start typing")).toBeVisible({ timeout: 12000 });
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: "Help & support" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the tour card is solid from the moment it appears", async ({ page }) => {
    await mockApp(page, { state: busy });
    await page.addInitScript(() => {
      const seen: number[] = ((window as unknown as { cardOpacity: number[] }).cardOpacity = []);
      const watch = () => {
        const card = document.querySelector<HTMLElement>('[role="dialog"].tour-card');
        if (card) {
          let opacity = 1;
          for (let el: HTMLElement | null = card; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
          seen.push(opacity);
        }
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    await page.goto("/dashboard/academia?tour=1");
    await expect(tourCard(page, "Your grades add themselves up")).toBeVisible({ timeout: 12000 });
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => (window as unknown as { cardOpacity: number[] }).cardOpacity);
    expect(seen.length).toBeGreaterThan(5);
    expect(Math.min(...seen)).toBe(1);
  });

  test("a page without a tour ignores the request for one, and holds nothing up", async ({ page }) => {
    await mockApp(page, { state: busy });
    await page.goto("/shop?tour=1");
    await expect(page.getByRole("heading", { level: 1, name: "Shop" })).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("help", () => {
  test("Help & support sits at the foot of the sidebar and in the phone menu", async ({ page }) => {
    await mockApp(page);
    await page.goto("/dashboard");
    const link = page.getByRole("complementary").getByRole("link", { name: "Help & support" });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page.getByRole("heading", { level: 1, name: "Help & support" })).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");

    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Open menu" }).click();
    const inMenu = page.getByRole("link", { name: "Help & support" }).last();
    await expect(inMenu).toBeInViewport();
    await inMenu.click();
    await expect(page.getByRole("heading", { level: 1, name: "Help & support" })).toBeVisible();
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
    await expect(page.getByRole("heading", { name: "See how it works" })).toBeVisible();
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
      await expect(page.getByRole("link", { name: "Help & support" }).nth(0)).toBeVisible();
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
    await expect(page.getByRole("heading", { level: 1, name: "Help & support" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "First steps" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Take a tour" })).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("link", { name: "Contact us" }).first()).toHaveAttribute("href", "/contact");
    await page.getByRole("link", { name: /^Notes Write/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Notes" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Take the tour" })).toHaveCount(0);
    watch.expectClean();
  });

  test("a guide offers the tour of its section", async ({ page }) => {
    await mockApp(page, { state: busy });
    await page.goto("/help/academia");
    await page.getByRole("link", { name: "Take the tour" }).click();
    await expect(tourCard(page, "Your grades add themselves up")).toBeVisible({ timeout: 12000 });
    await expect(page).toHaveURL(/\/dashboard\/academia$/);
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
