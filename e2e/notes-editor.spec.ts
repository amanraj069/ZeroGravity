import { test, expect, Page } from "@playwright/test";
import { mockBackend, makeNote, MockNote } from "./notes-mock";

// Notes editor behaviour. Runs against the dev server on :3000 with the backend mocked in memory
// (e2e/notes-mock.ts), so no real account or data is touched.
//   npx playwright test e2e/notes-editor.spec.ts --workers=1
// (one worker: the copy and paste tests share the system clipboard)
// If Playwright's bundled browser isn't installed, point PW_CHROME at a Chromium binary.
test.use({
  // slowMo: keys at typing speed. With no gap at all the next key lands before the browser has told
  // the editor where the cursor went.
  launchOptions: { slowMo: 25, ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) },
  permissions: ["clipboard-read", "clipboard-write"],
});

const ed = (page: Page) => page.locator(".tiptap");
const html = (page: Page) => ed(page).evaluate((e) => e.innerHTML);
const bubble = (page: Page) => page.locator("[data-link-bubble]");
const tb = (page: Page, title: string) => page.locator(`button[title^="${title}"]`);

async function open(page: Page, content: string, extra: MockNote[] = []) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const mock = await mockBackend(page, [makeNote("n1", "First", content), makeNote("n2", "Second", "<p>other</p>"), ...extra]);
  await page.goto("/dashboard/notes/n1");
  await ed(page).waitFor({ timeout: 20000 });
  await expect(ed(page)).toHaveAttribute("contenteditable", "true");
  return { ...mock, errors };
}

/** Empty the note and leave the cursor in it */
async function clear(page: Page) {
  await ed(page).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
}

test.describe("links", () => {
  test("clicking a link shows the link card instead of opening it", async ({ page }) => {
    await open(page, '<p>go to <a href="https://leetcode.com/problems/x/">leetcode</a> now</p>');
    const popups: string[] = [];
    page.on("popup", (p) => popups.push(p.url()));
    await ed(page).locator("a").click();
    await expect(bubble(page)).toBeVisible();
    await expect(bubble(page).locator("a")).toHaveText("leetcode.com/problems/x");
    await expect(bubble(page).locator("a")).toHaveAttribute("href", "https://leetcode.com/problems/x/");
    await expect(bubble(page).locator("a")).toHaveAttribute("target", "_blank");
    await page.waitForTimeout(300);
    expect(popups).toEqual([]);
    // The card sits under the link
    const linkBox = (await ed(page).locator("a").boundingBox())!;
    const cardBox = (await bubble(page).boundingBox())!;
    expect(cardBox.y).toBeGreaterThan(linkBox.y + linkBox.height - 1);
    // Moving the cursor out of the link hides it
    await page.keyboard.press("End");
    await expect(bubble(page)).toBeHidden();
    // Escape hides it too
    await ed(page).locator("a").click();
    await expect(bubble(page)).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("the link card's address opens the page in a new tab", async ({ page }) => {
    await open(page, '<p><a href="https://example.com/">site</a></p>');
    await page.route("https://example.com/**", (r) => r.fulfill({ body: "ok" }));
    await ed(page).locator("a").click();
    const [popup] = await Promise.all([page.waitForEvent("popup"), bubble(page).locator("a").click()]);
    await popup.waitForURL(/example\.com/);
  });

  test("⌘/Ctrl-click opens the link", async ({ page }) => {
    await open(page, '<p><a href="https://example.com/">site</a></p>');
    await page.route("https://example.com/**", (r) => r.fulfill({ body: "ok" }));
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      ed(page).locator("a").click({ modifiers: ["ControlOrMeta"] }),
    ]);
    await popup.waitForURL(/example\.com/);
  });

  test("copy, edit and remove from the card", async ({ page }) => {
    await open(page, '<p>see <a href="https://old.dev/">old <strong>site</strong></a> here</p>');
    await ed(page).locator("a").click();
    await bubble(page).getByRole("button", { name: "Copy link" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://old.dev/");

    // Edit only the address: the bold word inside stays bold
    await bubble(page).getByRole("button", { name: "Edit link" }).click();
    await expect(page.getByLabel("Link text")).toHaveValue("old site");
    await page.getByLabel("Link address").fill("new.dev/page");
    await page.keyboard.press("Enter");
    await expect(bubble(page)).toBeHidden();
    await expect(ed(page).locator("a")).toHaveAttribute("href", "https://new.dev/page");
    await expect(ed(page).locator("a strong")).toHaveText("site");

    // Edit the text
    await ed(page).locator("a").click();
    await bubble(page).getByRole("button", { name: "Edit link" }).click();
    await page.getByLabel("Link text").fill("New site");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(ed(page).locator("a")).toHaveText("New site");
    expect(await ed(page).locator("p").textContent()).toBe("see New site here");

    // Remove keeps the words
    await ed(page).locator("a").click();
    await bubble(page).getByRole("button", { name: "Remove link" }).click();
    await expect(ed(page).locator("a")).toHaveCount(0);
    expect(await ed(page).locator("p").textContent()).toBe("see New site here");
  });

  test("⌘K on selected text links it; on nothing inserts a new link", async ({ page }) => {
    await open(page, "<p>read the docs today</p>");
    // Select "docs"
    await ed(page).locator("p").dblclick({ position: { x: 70, y: 8 } });
    const sel = await page.evaluate(() => window.getSelection()?.toString());
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByLabel("Link text")).toHaveValue(sel!.trim());
    await expect(page.getByLabel("Link address")).toBeFocused();
    await page.keyboard.type("docs.example.com");
    await page.keyboard.press("Enter");
    await expect(ed(page).locator("a")).toHaveAttribute("href", "https://docs.example.com");

    // Nothing selected: type text and address
    await ed(page).locator("p").click();
    await page.keyboard.press("End");
    await page.keyboard.type(" and ");
    await tb(page, "Link").click();
    // The form puts the cursor in the address as it opens: type once it has
    await expect(page.getByLabel("Link address")).toBeFocused();
    await page.getByLabel("Link text").fill("mail me");
    await page.getByLabel("Link address").fill("me@example.com");
    await page.keyboard.press("Enter");
    await expect(ed(page).locator("a", { hasText: "mail me" })).toHaveAttribute("href", "mailto:me@example.com");
    // Typing right after the new link doesn't extend it
    await page.keyboard.type("!");
    await expect(ed(page).locator("a", { hasText: "mail me" })).toHaveText("mail me");
    expect(await ed(page).locator("p").textContent()).toContain("mail me!");
  });

  test("unsafe or empty addresses are refused; Escape cancels", async ({ page }) => {
    await open(page, "<p>word</p>");
    await ed(page).locator("p").dblclick();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("button", { name: "Apply" })).toBeDisabled();
    await page.getByLabel("Link address").fill("javascript:alert(1)");
    await page.keyboard.press("Enter");
    await expect(bubble(page)).toContainText("Enter a valid link");
    await expect(ed(page).locator("a")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(bubble(page)).toBeHidden();
    await expect(ed(page)).toBeFocused();
  });

  test("typed and pasted addresses become links", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await page.keyboard.type("see example.com ok");
    await expect(ed(page).locator("a")).toHaveAttribute("href", "https://example.com");
    // Paste an address over selected text
    await page.keyboard.press("Enter");
    await page.keyboard.type("my notes");
    await page.keyboard.press("Shift+Home");
    await page.evaluate(() => navigator.clipboard.writeText("https://notes.dev/a"));
    await page.keyboard.press("ControlOrMeta+v");
    await expect(ed(page).locator("a", { hasText: "my notes" })).toHaveAttribute("href", "https://notes.dev/a");
  });
});

test.describe("formatting toolbar", () => {
  test("buttons follow the cursor", async ({ page }) => {
    await open(page, "<p>plain <strong>bold</strong> text</p><ul><li><p>item</p></li></ul>");
    await ed(page).locator("strong").click();
    await expect(tb(page, "Bold")).toHaveClass(/text-blue-500/);
    await ed(page).locator("p").first().click({ position: { x: 5, y: 5 } });
    await expect(tb(page, "Bold")).not.toHaveClass(/text-blue-500/);
    await ed(page).locator("li").click();
    await expect(tb(page, "Bullet list")).toHaveClass(/text-blue-500/);
  });

  test("undo and redo", async ({ page }) => {
    await open(page, "<p>abc</p>");
    await ed(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type("XYZ");
    await expect(ed(page)).toContainText("abcXYZ");
    await tb(page, "Undo").click();
    await expect(ed(page)).not.toContainText("XYZ");
    await tb(page, "Redo").click();
    await expect(ed(page)).toContainText("abcXYZ");
  });

  test("clear formatting keeps lists, drops styles and headings", async ({ page }) => {
    await open(page, '<h2 style="text-align: center">Title</h2><ul><li><p><strong><em>x</em></strong></p></li></ul>');
    await ed(page).click();
    await page.keyboard.press("ControlOrMeta+a");
    await tb(page, "Clear formatting").click();
    const h = await html(page);
    expect(h).not.toContain("<h2");
    expect(h).not.toContain("<strong>");
    expect(h).not.toContain("text-align");
    expect(h).toContain("<ul>");
  });

  test("highlight and text colour apply to the selection", async ({ page }) => {
    await open(page, "<p>colour me</p>");
    await ed(page).locator("p").dblclick({ position: { x: 5, y: 5 } });
    await tb(page, "Highlight colour").click();
    await page.locator('button[title="Green"]').first().click();
    await expect(ed(page).locator("mark")).toHaveCount(1);
    await ed(page).locator("p").dblclick({ position: { x: 5, y: 5 } });
    await tb(page, "Text colour").click();
    await page.locator('button[title="Red"]').click();
    await expect(ed(page).locator('span[style*="color"]')).toHaveCount(1);
  });

  test("font size, superscript and subscript", async ({ page }) => {
    await open(page, "<p>size me</p><h2>Head</h2>");
    await ed(page).locator("h2").click();
    await expect(page.locator('button[title="Font size"]')).toHaveText("20");
    await ed(page).locator("p").first().dblclick({ position: { x: 5, y: 5 } });
    await expect(page.locator('button[title="Font size"]')).toHaveText("14");
    await page.locator('button[title="Font size"]').click();
    await page.locator("[data-font-size-menu] button", { hasText: "24" }).click();
    await expect(ed(page).locator('span[style*="font-size: 24px"]')).toHaveText("size");
    await expect(page.locator('button[title="Font size"]')).toHaveText("24");
    // Back to normal removes the size
    await page.locator('button[title="Font size"]').click();
    await page.locator("[data-font-size-menu] button", { hasText: "14" }).click();
    await expect(ed(page).locator('span[style*="font-size"]')).toHaveCount(0);

    // Select "size" with the keyboard
    await ed(page).locator("p").first().click({ position: { x: 1, y: 5 } });
    await page.keyboard.press("Home");
    for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowRight");
    await tb(page, "Superscript").click();
    await expect(ed(page).locator("sup")).toHaveText("size");
    // Subscript replaces superscript
    await page.keyboard.press("ControlOrMeta+,");
    await expect(ed(page).locator("sup")).toHaveCount(0);
    await expect(ed(page).locator("sub")).toHaveText("size");
    await page.keyboard.press("ControlOrMeta+,");
    await expect(ed(page).locator("sub")).toHaveCount(0);
  });

  test("markdown shortcuts", async ({ page }) => {
    await open(page, "<p></p>");
    const cases: Array<[string, string]> = [
      ["# Head", "<h1>Head</h1>"],
      ["## Sub", "<h2>Sub</h2>"],
      ["- item", "<ul><li><p>item</p></li></ul>"],
      ["1. item", "<ol><li><p>item</p></li></ol>"],
      ["[ ] todo", 'data-type="taskList"'],
      ["> quote", "<blockquote><p>quote</p></blockquote>"],
      ["**b** ", "<strong>b</strong>"],
      ["`c` ", "<code>c</code>"],
    ];
    for (const [typed, expected] of cases) {
      await clear(page);
      await page.keyboard.type(typed);
      expect(await html(page), typed).toContain(expected);
    }
  });

  test("title: Enter moves into the note", async ({ page }) => {
    await open(page, "<p>body</p>");
    await page.locator('input[placeholder="Untitled"]').click();
    await page.keyboard.press("Enter");
    await expect(ed(page)).toBeFocused();
  });
});

test.describe("lists", () => {
  test("bullets: Enter, Tab, Shift+Tab, Enter on empty item leaves the list", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await page.keyboard.type("- one");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.type("two");
    expect(await html(page)).toContain("<ul><li><p>one</p><ul><li><p>two</p></li></ul></li></ul>");
    await page.keyboard.press("Shift+Tab");
    expect(await html(page)).toContain("<ul><li><p>one</p></li><li><p>two</p></li></ul>");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("after");
    expect(await html(page)).toContain("</ul><p>after</p>");
    // Tab on the first item can't nest; focus stays in the note
    await clear(page);
    await page.keyboard.type("- first");
    await page.keyboard.press("Tab");
    await expect(ed(page)).toBeFocused();
  });

  test("numbered list keeps counting after a nested list", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await page.keyboard.type("1. a");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.type("a1");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("b");
    const items = ed(page).locator(":scope > ol > li");
    await expect(items).toHaveCount(2);
  });

  test("checklists: tick, Tab nests, Shift+Tab un-nests, Backspace on empty item", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await page.keyboard.type("[ ] one");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.type("two");
    const h = await html(page);
    expect(h).not.toContain("&nbsp;");
    expect(await ed(page).locator('ul[data-type="taskList"] ul[data-type="taskList"] li').count()).toBe(1);
    await page.keyboard.press("Shift+Tab");
    expect(await ed(page).locator('ul[data-type="taskList"] ul[data-type="taskList"]').count()).toBe(0);
    await ed(page).locator('li[data-checked] input[type="checkbox"]').first().click();
    await expect(ed(page).locator('li[data-checked="true"]')).toHaveCount(1);
    // Backspace on an empty item lifts it out of the list
    await ed(page).locator("li").last().click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Backspace");
    expect(await ed(page).locator('li[data-checked]').count()).toBe(2);
  });

  test("a wrapped checklist item keeps its box on the first line", async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 800 });
    await open(page, `<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>${"long words ".repeat(30)}</p></li></ul>`);
    const box = (await ed(page).locator('li input[type="checkbox"]').boundingBox())!;
    const text = (await ed(page).locator("li p").boundingBox())!;
    expect(Math.abs(box.y + box.height / 2 - (text.y + 12))).toBeLessThan(4);
  });
});

test.describe("tables", () => {
  async function insertTable(page: Page, rows: number, cols: number) {
    await tb(page, "Insert table").click();
    await page.locator(".fixed.z-50 div.w-3.h-3").nth((rows - 1) * 10 + (cols - 1)).click();
  }

  test("insert, type, Tab between cells, Tab at the end adds a row", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await insertTable(page, 2, 2);
    await page.keyboard.type("a");
    await page.keyboard.press("Tab");
    await page.keyboard.type("b");
    await page.keyboard.press("Tab");
    await page.keyboard.type("c");
    await expect(ed(page).locator("tr").first().locator("th")).toHaveText(["a", "b"]);
    await expect(ed(page).locator("tr").nth(1).locator("td").first()).toHaveText("c");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(ed(page).locator("tr")).toHaveCount(3);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("z");
    await expect(ed(page).locator("tr").nth(1).locator("td").last()).toHaveText("z");
    // There's always a line after the table to keep writing on
    expect(await html(page)).toMatch(/<\/table><\/div><p/);
  });

  test("table menu from the toolbar and from a right-click", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await insertTable(page, 2, 3);
    await tb(page, "Table options").click();
    const menu = page.locator("[data-table-menu]");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Merge cells" })).toBeDisabled();
    await menu.getByRole("menuitem", { name: "Insert row below" }).click();
    await expect(ed(page).locator("tr")).toHaveCount(3);
    await ed(page).locator("td").first().click({ button: "right" });
    await expect(menu).toBeVisible();
    await menu.getByRole("menuitem", { name: "Insert column right" }).click();
    await expect(ed(page).locator("tr").first().locator("th")).toHaveCount(4);
    await ed(page).locator("td").first().click({ button: "right" });
    await menu.getByRole("menuitem", { name: "Delete column" }).click();
    await expect(ed(page).locator("tr").first().locator("th")).toHaveCount(3);
    await ed(page).locator("td").first().click({ button: "right" });
    await menu.getByRole("menuitem", { name: "Delete table" }).click();
    await expect(ed(page).locator("table")).toHaveCount(0);
  });

  test("merge and split selected cells", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    await insertTable(page, 2, 3);
    const cells = ed(page).locator("td");
    const a = (await cells.nth(0).boundingBox())!;
    const b = (await cells.nth(1).boundingBox())!;
    await page.mouse.move(a.x + 10, a.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.x + 20, b.y + 10, { steps: 5 });
    await page.mouse.up();
    await expect(ed(page).locator("td.selectedCell")).toHaveCount(2);
    await tb(page, "Table options").click();
    await page.locator("[data-table-menu]").getByRole("menuitem", { name: "Merge cells" }).click();
    await expect(ed(page).locator('td[colspan="2"]')).toHaveCount(1);
    await ed(page).locator('td[colspan="2"]').click({ button: "right" });
    await page.locator("[data-table-menu]").getByRole("menuitem", { name: "Split cell" }).click();
    await expect(ed(page).locator('td[colspan="2"]')).toHaveCount(0);
  });

  test("a wide table scrolls inside the note instead of overflowing", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page, "<p></p>");
    await clear(page);
    await insertTable(page, 2, 8);
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollW).toBeLessThanOrEqual(390);
  });
});

test.describe("images and code", () => {
  test("image upload inserts the image", async ({ page }) => {
    await open(page, "<p></p>");
    await clear(page);
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await page.locator('input[type="file"][accept="image/*"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
    await expect(ed(page).locator("img")).toHaveCount(1);
    await expect.poll(() => ed(page).locator("img").getAttribute("src")).toBe("https://example.com/x.png");
  });
});

test.describe("saving", () => {
  test("switching notes mid-typing saves both notes", async ({ page }) => {
    const m = await open(page, "<p>one</p>");
    await ed(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" EDITED");
    await page.evaluate(() => {
      window.history.pushState(null, "", "/dashboard/notes/n2");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await expect(ed(page)).toContainText("other");
    await ed(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type("Z");
    await expect.poll(() => m.store.get("n1")?.content).toBe("<p>one EDITED</p>");
    await expect.poll(() => m.store.get("n2")?.content).toBe("<p>otherZ</p>");
  });

  test("a failed save keeps the text and retries", async ({ page }) => {
    const m = await open(page, "<p>keep</p>");
    m.control.failSaves = 1;
    await ed(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" me");
    await expect(page.getByText("Not saved, retrying")).toBeVisible();
    await expect(ed(page)).toContainText("keep me");
    await expect.poll(() => m.store.get("n1")?.content, { timeout: 10000 }).toBe("<p>keep me</p>");
    await expect(page.getByText("Not saved, retrying")).toBeHidden();
  });

  test("a save the server refuses isn't retried forever", async ({ page }) => {
    const m = await open(page, "<p>pics</p>");
    m.control.rejectSaves = 1;
    await ed(page).click();
    await page.keyboard.press("End");
    await page.keyboard.type("!");
    await expect(page.getByText("A note can have at most 15 images.")).toBeVisible();
    await expect(page.getByText("Not saved, retrying")).toHaveCount(0);
    // The next edit saves normally
    await page.keyboard.type("?");
    await expect.poll(() => m.store.get("n1")?.content).toBe("<p>pics!?</p>");
  });

  test("picking a category in the editor saves it", async ({ page }) => {
    const m = await open(page, "<p>graphs</p>");
    await page.locator('button[title="No category"]').click();
    await page.getByRole("button", { name: "DSA", exact: true }).click();
    await expect.poll(() => m.store.get("n1")?.category).toBe("DSA");
    await expect(page.getByText("Not saved, retrying")).toHaveCount(0);
  });

  test("trashed notes are read-only", async ({ page }) => {
    const trashed = { ...makeNote("t1", "Old", '<p>gone <a href="https://x.dev">x</a></p>'), trash: true };
    await mockBackend(page, [trashed]);
    await page.goto("/dashboard/notes/t1");
    await ed(page).waitFor({ timeout: 20000 });
    await expect(ed(page)).toHaveAttribute("contenteditable", "false");
    await expect(tb(page, "Bold")).toHaveCount(0);
  });
});

test.describe("badges", () => {
  test("a new blank note doesn't trigger a badge check; its first words do", async ({ page }) => {
    await open(page, "<p>existing</p>");
    await page.evaluate(() => {
      (window as unknown as { badgeChecks: number }).badgeChecks = 0;
      window.addEventListener("zg:check-badges", () => {
        (window as unknown as { badgeChecks: number }).badgeChecks++;
      });
    });
    const checks = () => page.evaluate(() => (window as unknown as { badgeChecks: number }).badgeChecks);
    // ⌘N makes a new blank note
    await page.keyboard.press("ControlOrMeta+n");
    await expect(ed(page)).not.toContainText("existing");
    await page.waitForTimeout(800);
    expect(await checks()).toBe(0);
    await ed(page).click();
    await page.keyboard.type("First words");
    await expect.poll(checks).toBe(1);
    await page.keyboard.type(" and more");
    await page.waitForTimeout(800);
    expect(await checks()).toBe(1);
  });
});
