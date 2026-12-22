import { test, expect, Page } from "@playwright/test";
import { mockBackend, makeNote } from "./notes-mock";

// Notes keeps the address in step with what's on screen, and every way back to the list works:
// the app sidebar's Notes link, the top bar's Notes crumb, the editor's back button, Back/Forward.
// Runs against the dev server on :3000 with the backend mocked in memory (e2e/notes-mock.ts).
//   npx playwright test e2e/notes-navigation.spec.ts
// If Playwright's bundled browser isn't installed, point PW_CHROME at a Chromium binary.
test.use({
  launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  viewport: { width: 1280, height: 800 },
});

const editor = (page: Page) => page.locator(".tiptap");
const card = (page: Page, title: string) => page.locator("h3", { hasText: title });
const sidebarNotes = (page: Page) => page.locator("aside").getByRole("link", { name: "Notes" });
const crumbNotes = (page: Page) => page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Notes" });
const back = (page: Page) => page.getByRole("button", { name: /^Back to / });
const path = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search;

async function setup(page: Page, start: string) {
  const fav = makeNote("n2", "Second", "<p>other</p>");
  fav.favorite = true;
  await mockBackend(page, [makeNote("n1", "First", "<p>hello</p>"), fav]);
  await page.goto(start);
}

async function openFromList(page: Page, title: string, id: string) {
  await card(page, title).click();
  await expect(editor(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/dashboard/notes/${id}$`));
}

test("the sidebar's Notes link returns to the list from a note opened in the list", async ({ page }) => {
  await setup(page, "/dashboard/notes");
  await openFromList(page, "First", "n1");
  await expect(crumbNotes(page)).toBeVisible();

  await sidebarNotes(page).click();
  await expect(editor(page)).toBeHidden();
  await expect(card(page, "First")).toBeVisible();
  await expect.poll(() => path(page)).toBe("/dashboard/notes?tab=all");
  // On the list itself the crumb is plain text again
  await expect(crumbNotes(page)).toHaveCount(0);

  // And opening a note again still writes its address
  await openFromList(page, "Second", "n2");
});

test("the top bar's Notes crumb returns to the list", async ({ page }) => {
  await setup(page, "/dashboard/notes");
  await openFromList(page, "First", "n1");
  await crumbNotes(page).click();
  await expect(card(page, "First")).toBeVisible();
  await expect.poll(() => path(page)).toBe("/dashboard/notes?tab=all");
});

test("the sidebar's Notes link works from a note opened by its address", async ({ page }) => {
  await setup(page, "/dashboard/notes/n1");
  await expect(editor(page)).toBeVisible();
  await sidebarNotes(page).click();
  await expect(card(page, "First")).toBeVisible();
  await expect(editor(page)).toBeHidden();
});

test("back returns to the list the note came from, like the browser's Back", async ({ page }) => {
  await setup(page, "/dashboard/notes");
  await page.getByRole("tab", { name: /Favourites/ }).click();
  await expect.poll(() => path(page)).toBe("/dashboard/notes?tab=favorites");
  await openFromList(page, "Second", "n2");

  await expect(back(page)).toHaveAttribute("title", "Back to Favourites");
  await back(page).click();
  await expect(card(page, "Second")).toBeVisible();
  await expect(card(page, "First")).toHaveCount(0);
  await expect.poll(() => path(page)).toBe("/dashboard/notes?tab=favorites");

  // It stepped back rather than adding an entry: Forward reopens the note
  await page.goForward();
  await expect(editor(page)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/notes\/n2$/);
});

test("back from a note opened by its address shows all notes", async ({ page }) => {
  await setup(page, "/dashboard/notes/n1");
  await expect(editor(page)).toBeVisible();
  await expect(back(page)).toHaveAttribute("title", "Back to all notes");
  await back(page).click();
  await expect(card(page, "First")).toBeVisible();
  await expect.poll(() => path(page)).toBe("/dashboard/notes?tab=all");
});

test("browser Back and Forward move between the list and notes", async ({ page }) => {
  await setup(page, "/dashboard/notes");
  await openFromList(page, "First", "n1");
  await page.goBack();
  await expect(card(page, "First")).toBeVisible();
  await expect(editor(page)).toBeHidden();
  await page.goForward();
  await expect(editor(page)).toBeVisible();
  await expect(page.locator('input[placeholder="Untitled"]')).toHaveValue("First");
});

test("an address for a note that no longer exists says so, and leaving it doesn't trap Back", async ({ page }) => {
  await setup(page, "/dashboard/notes");
  await expect(card(page, "First")).toBeVisible();
  await page.goto("/dashboard/notes/gone");
  await expect(page.getByRole("heading", { name: "You don't have access to this note" })).toBeVisible();
  await back(page).click();
  await expect(card(page, "First")).toBeVisible();
  await expect.poll(() => path(page)).toBe("/dashboard/notes?tab=all");
  // Its address was replaced, so Back goes past it
  await page.goBack();
  await expect.poll(() => path(page)).toMatch(/^\/dashboard\/notes(\?|$)/);
});
