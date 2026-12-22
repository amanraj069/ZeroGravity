import { test, expect, type Locator, type Page } from "@playwright/test";
import { mockApp, watchErrors, horizontalOverflow, dailyTask, goal, practiceQuiz, hostedQuiz } from "./app-mock";
import { makeNote, type MockNote } from "./notes-mock";

// The sidebar's width: dragged, limited, closed to icons, remembered.
//   npx playwright test e2e/sidebar.spec.ts --workers=1

const NORMAL = 264;
const MIN = 208;
const MAX = 360;
const RAIL = 68;

const sidebar = (page: Page) => page.locator("#app-sidebar");
const edge = (page: Page) => page.getByRole("separator", { name: "Resize sidebar" });
const widthOf = async (page: Page) => Math.round((await sidebar(page).boundingBox())!.width);
/** Where the page starts: always right at the sidebar's edge */
const pageLeft = async (page: Page) => Math.round(await page.locator("[data-shell-main]").evaluate((el) => el.parentElement!.getBoundingClientRect().left));
const expectWidth = async (page: Page, width: number) => {
  await expect.poll(() => widthOf(page)).toBe(width);
  await expect.poll(() => pageLeft(page)).toBe(width);
};
const open = async (page: Page, path = "/dashboard/goals?tab=daily") => {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};
/** Presses the edge and leaves the button down, so a test can go on moving */
const grab = async (page: Page) => {
  const from = (await widthOf(page)) + 0.5;
  await page.mouse.move(from, 420);
  await page.mouse.down();
};
const dragTo = async (page: Page, x: number) => {
  await grab(page);
  await page.mouse.move(x, 430, { steps: 8 });
  await page.mouse.up();
};
/** Every width and look the sidebar has from its very first frame */
const record = (page: Page) =>
  page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { looks: Set<string> }).looks = seen;
    const look = () => {
      const el = document.getElementById("app-sidebar");
      if (el && el.getBoundingClientRect().width > 0) {
        const names = [...el.querySelectorAll<HTMLElement>("nav a")].some((a) => a.innerText.trim().length > 0);
        seen.add(`${Math.round(el.getBoundingClientRect().width)} ${names ? "names" : "icons"}`);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const looks = (page: Page) => page.evaluate(() => [...(window as unknown as { looks: Set<string> }).looks]);

test("the edge follows the pointer, the page goes with it, and a refresh keeps it without a jump", async ({ page }) => {
  const watch = watchErrors(page);
  await record(page);
  await mockApp(page);
  await open(page);
  await expectWidth(page, NORMAL);
  await grab(page);
  for (const x of [280, 301, 333, 290]) {
    await page.mouse.move(x, 300);
    expect(Math.abs((await widthOf(page)) - x), `at ${x}`).toBeLessThanOrEqual(1);
    expect(Math.abs((await pageLeft(page)) - x), `page at ${x}`).toBeLessThanOrEqual(1);
  }
  await page.mouse.up();
  const chosen = await widthOf(page);
  await page.mouse.move(700, 300); // let go: moving on changes nothing
  await expectWidth(page, chosen);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
  expect(await looks(page)).toEqual([`${chosen} names`]);

  // On other pages too, and switching the theme leaves it alone
  await sidebar(page).getByRole("link", { name: "Notes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "All Notes" })).toBeVisible();
  await page.locator("header").getByRole("button", { name: /theme|mode/i }).click();
  await expectWidth(page, chosen);
  watch.expectClean();
});

test("it stops at its limits, closes when pulled in, and opens again in the same drag", async ({ page }) => {
  await mockApp(page);
  await open(page);
  await dragTo(page, 300);
  await grab(page);
  await page.mouse.move(900, 420, { steps: 5 });
  await expectWidth(page, MAX);
  await page.mouse.move(170, 420, { steps: 5 });
  await expectWidth(page, MIN); // a little too far: waits at the narrowest
  await page.mouse.move(90, 420, { steps: 5 });
  await expectWidth(page, RAIL);
  await expect(sidebar(page).getByText("Tasks & goals")).toHaveCount(0);
  await page.mouse.move(142, 420); // between the two points: no flicker
  await expectWidth(page, RAIL);
  await page.mouse.move(240, 420, { steps: 5 });
  await expectWidth(page, 240);
  await expect(sidebar(page).getByText("Tasks & goals")).toBeVisible();
  await page.mouse.move(20, 420, { steps: 5 });
  await page.mouse.up();
  await expectWidth(page, RAIL);

  // Opened again, by the button or by pulling: the width it had before it was closed
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expectWidth(page, 300);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expectWidth(page, RAIL);
  await dragTo(page, 250);
  expect(Math.abs((await widthOf(page)) - 250)).toBeLessThanOrEqual(1);
});

test("a click does nothing, a double-click puts the normal width back, Esc undoes a drag", async ({ page }) => {
  await mockApp(page);
  await open(page);
  await dragTo(page, 320);
  const wide = await widthOf(page);
  await page.mouse.click(wide, 420);
  await expectWidth(page, wide);

  await grab(page);
  await page.mouse.move(220, 420, { steps: 4 });
  await expectWidth(page, 220);
  await page.keyboard.press("Escape");
  await expectWidth(page, wide);
  await page.mouse.move(280, 420);
  await page.mouse.up();
  await expectWidth(page, wide);

  await page.waitForTimeout(600); // not the second click of the one above
  await page.mouse.dblclick(wide, 420);
  await expectWidth(page, NORMAL);
  await page.reload();
  await expectWidth(page, NORMAL);
});

test("the keyboard resizes and closes it, and the button and shortcut still work", async ({ page }) => {
  await mockApp(page);
  await open(page);
  await edge(page).focus();
  await page.keyboard.press("ArrowRight");
  await expectWidth(page, NORMAL + 16);
  await expect(edge(page)).toHaveAttribute("aria-valuenow", String(NORMAL + 16));
  await page.keyboard.press("End");
  await expectWidth(page, MAX);
  await page.keyboard.press("ArrowRight");
  await expectWidth(page, MAX);
  await page.keyboard.press("Home");
  await expectWidth(page, MIN);
  await page.keyboard.press("Enter");
  await expectWidth(page, RAIL);
  await expect(edge(page)).toHaveAttribute("aria-valuetext", "Collapsed");
  await page.keyboard.press("ArrowRight");
  await expectWidth(page, MIN);
  await page.keyboard.press("ControlOrMeta+b");
  await expectWidth(page, RAIL);
  await page.keyboard.press("ControlOrMeta+b");
  await expectWidth(page, MIN);
});

test("a closed sidebar never opens for a moment on a refresh, and a new account starts with it open", async ({ page }) => {
  const watch = watchErrors(page);
  await record(page);
  const app = await mockApp(page);
  await open(page);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expectWidth(page, RAIL);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
  expect(await looks(page)).toEqual([`${RAIL} icons`]);
  watch.expectClean();

  app.state.user.userId = "someone-else";
  await page.reload();
  await expectWidth(page, NORMAL);
});

test("a small window keeps room for the page, and the chosen width comes back with a bigger one", async ({ page }) => {
  await mockApp(page);
  await open(page);
  await dragTo(page, 700);
  await expectWidth(page, MAX);
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectWidth(page, 304);
  await dragTo(page, 330);
  await expectWidth(page, 304);
  await page.setViewportSize({ width: 1440, height: 900 });
  await dragTo(page, 700);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectWidth(page, MAX);
  // Phones and tablets have the menu instead
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(edge(page)).toBeHidden();
  await expect.poll(() => pageLeft(page)).toBe(0);
});

test("dialogs stay centred on the page beside it", async ({ page }) => {
  await mockApp(page);
  await open(page);
  await dragTo(page, 340);
  const left = await widthOf(page);
  await page.getByRole("button", { name: "AI Planner" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect
    .poll(async () => {
      const box = (await dialog.boundingBox())!;
      return Math.abs(box.x + box.width / 2 - (left + (1280 - left) / 2));
    })
    .toBeLessThanOrEqual(8);
});

test("a visitor who isn't logged in can resize it too, and a refresh doesn't open it again", async ({ page }) => {
  await record(page);
  await mockApp(page, { signedIn: false });
  await open(page, "/help");
  await dragTo(page, 310);
  expect(Math.abs((await widthOf(page)) - 310)).toBeLessThanOrEqual(1);
  await dragTo(page, 40);
  await expectWidth(page, RAIL);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
  expect(await looks(page)).toEqual([`${RAIL} icons`]);
});

test("the Notes toolbar keeps a usable search box beside the widest sidebar", async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 760 });
  await page.addInitScript(() => localStorage.setItem("zg-sidebar-width", "360"));
  const note = (id: string, more: Partial<MockNote> = {}) => ({ ...makeNote(id, `Release notes ${id}`, "<p>Tag, build, announce</p>"), ...more });
  await mockApp(page, {
    notes: [note("n1", { favorite: true }), note("n2", { category: "DSA" }), note("n3", { trash: true })],
  });
  await page.route("**/api/notes/categories", (route) =>
    route.fulfill({ json: { success: true, data: [{ _id: "c1", name: "Distributed systems reading", pinned: false, createdAt: "2026-01-01", updatedAt: "2026-01-01" }] } }),
  );
  await open(page, "/dashboard/notes");
  const search = page.getByPlaceholder("Search notes…");
  const category = page.getByRole("button", { name: /all categories|distributed/i }).first();
  const right = async (el: Locator) => { const b = (await el.boundingBox())!; return b.x + b.width; };
  const fits = async () => {
    expect((await search.boundingBox())!.width).toBeGreaterThanOrEqual(85);
    expect(await right(category)).toBeLessThanOrEqual(1080 - 8);
  };
  await fits();
  await category.click();
  await page.getByRole("button", { name: /Distributed systems reading/ }).click();
  await expect(category).toContainText("Distributed");
  await fits();
});

for (const [width, height] of [[1024, 768], [1080, 760], [1280, 800]] as const) {
  test(`every page still fits beside the widest sidebar (${width}px window)`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => localStorage.setItem("zg-sidebar-width", "360"));
    await mockApp(page, {
      state: (s) => {
        s.tasks.push(dailyTask("t1", "Review the open pull requests before the release"));
        s.goals.push(goal("g1", "Ship the side project"));
        s.practiceQuizzes.push(practiceQuiz("p1", "System design basics"));
        s.hostedQuizzes.push(hostedQuiz("h1", "Friday team trivia"));
      },
    });
    for (const path of [
      "/dashboard", "/dashboard/inbox", "/dashboard/goals?tab=daily", "/dashboard/goals?tab=all", "/dashboard/notes",
      "/dashboard/quizzes?type=practice", "/dashboard/quizzes?type=hosted", "/dashboard/quizzes/practice/generate",
      "/dashboard/academia", "/leaderboard", "/studentsHub", "/badges", "/shop", "/help", "/help/goals", "/profile", "/settings",
    ]) {
      await open(page, path);
      await page.waitForTimeout(300);
      expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
      // Nothing is cut off at the right, also not inside a part of the page that clips or scrolls
      const out = await page.locator("[data-shell-main]").evaluate((main) => {
        const right = main.getBoundingClientRect().right + 1;
        return [...main.querySelectorAll<HTMLElement>("a, button, h1, h2, h3, p, input, select")]
          .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().right > right)
          .map((el) => (el.innerText || el.tagName).slice(0, 40));
      });
      expect.soft(out, path).toEqual([]);
    }
  });
}
