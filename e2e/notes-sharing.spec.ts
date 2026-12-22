import { test, expect, Page } from "@playwright/test";
import { mockBackend, makeNote, type MockNote } from "./notes-mock";

// Sharing a note by email, and refreshing it. The live part (sockets) is covered by the backend's
// test/notesLive.test.js; here there is no socket server, so notes save the plain way.
type Person = { email: string; name?: string; userId?: string; role: string; pending?: boolean };

async function setup(page: Page) {
  const note: MockNote & { linkRole: string | null } = { ...makeNote("n1", "Trip", "<p>hello</p>"), linkRole: null };
  const mock = await mockBackend(page, [note]);
  const people: Person[] = [];
  const link = { role: null as string | null, fail: false };
  await page.route("**/api/notes/n1/link*", (route) => {
    if (link.fail) return route.fulfill({ status: 500, contentType: "application/json", body: '{"success":false}' });
    link.role = route.request().postDataJSON().role;
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, data: people, linkRole: link.role }) });
  });
  await page.route("**/api/notes/n1/people*", (route) => {
    const req = route.request();
    const body = (req.postDataJSON() || {}) as Person;
    const reply = (extra = {}, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ success: status < 400, data: people, linkRole: link.role, ...extra }) });
    if (req.method() === "POST") {
      if (body.email === "t@example.com") return reply({ message: "That's you. You already have this note." }, 400);
      const known = body.email === "ben@example.com";
      people.push({ ...body, pending: !known, ...(known ? { name: "Ben Shah", userId: "u2" } : {}) });
      return reply({ invited: !known, emailed: !known });
    }
    if (req.method() === "PATCH") people.find((p) => p.email === body.email)!.role = body.role;
    if (req.method() === "DELETE") people.splice(people.findIndex((p) => p.email === body.email), 1);
    return reply();
  });
  await page.goto("/dashboard/notes/n1");
  await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "true");
  return { ...mock, people, link };
}

test("a note is shared by email, access changes, and is taken away again", async ({ page }) => {
  const { people } = await setup(page);
  await page.getByRole("button", { name: "Share this note" }).click();
  const dialog = page.getByRole("dialog", { name: "Share note" });
  const email = dialog.getByPlaceholder("name@example.com");

  await email.fill("ben");
  await email.press("Enter");
  await expect(dialog.getByText("Enter their email address, like name@example.com.")).toBeVisible();
  await email.fill("t@example.com");
  await email.press("Enter");
  await expect(dialog.getByText("That's you. You already have this note.")).toBeVisible();

  await email.fill("ben@example.com");
  await email.press("Enter");
  await expect(dialog.getByText("Ben Shah")).toBeVisible();
  await expect(email).toHaveValue("");

  await email.fill("new@example.com");
  await dialog.getByLabel("What they can do").selectOption("viewer");
  await email.press("Enter");
  await expect(dialog.getByText("Hasn't joined yet")).toBeVisible();
  expect(people.map((p) => [p.email, p.role])).toEqual([["ben@example.com", "editor"], ["new@example.com", "viewer"]]);

  await dialog.getByLabel("What Ben Shah can do").selectOption("remove");
  await expect(dialog.getByText("Ben Shah")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Share this note" })).toHaveAttribute("title", "Shared with 1 person");
});

test("Refresh brings in what changed somewhere else, in the note and in the list", async ({ page }) => {
  const { store } = await setup(page);
  store.get("n1")!.content = "<p>hello from my phone</p>";
  await page.getByRole("button", { name: "Refresh this note" }).click();
  await expect(page.locator(".tiptap")).toHaveText("hello from my phone");

  await page.getByRole("button", { name: /^Back to / }).click();
  store.set("n2", makeNote("n2", "Made elsewhere", "<p>x</p>"));
  await page.getByRole("button", { name: "Refresh notes" }).click();
  await expect(page.locator("h3", { hasText: "Made elsewhere" })).toBeVisible();
});

test("the owner opens a note's link to anyone, and closes it again", async ({ page }) => {
  const { link } = await setup(page);
  await page.getByRole("button", { name: "Share this note" }).click();
  const dialog = page.getByRole("dialog", { name: "Share note" });
  const who = dialog.getByLabel("Who the link works for");
  const can = dialog.getByLabel("What anyone with the link can do");
  await expect(who).toHaveValue("restricted");
  await expect(can).toHaveCount(0);

  // Opening it to anyone starts with reading only
  await who.selectOption("anyone");
  await expect(can).toHaveValue("viewer");
  await expect.poll(() => link.role).toBe("viewer");
  await can.selectOption("editor");
  await expect(dialog.getByText("edit it once logged in")).toBeVisible();
  await expect.poll(() => link.role).toBe("editor");

  // A change that couldn't be saved goes back to what the server has
  link.fail = true;
  await who.selectOption("restricted");
  await expect(page.getByText("Couldn't change who the link works for. Please try again.")).toBeVisible();
  await expect(who).toHaveValue("anyone");
  await expect(can).toHaveValue("editor");

  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Share this note" })).toHaveAttribute("title", "Anyone with the link can edit");
  await page.getByRole("button", { name: /^Back to / }).click();
  await expect(page.getByTitle("Anyone with the link can edit")).toBeVisible();
});

test("a note opened by its link stays open through a reload of the lists, and isn't added to them", async ({ page }) => {
  await setup(page);
  const theirs = { ...makeNote("n9", "Ana's plan", "<p>from ana</p>"), role: "viewer", viaLink: true, owner: { name: "Ana", profilePicture: null } };
  await page.route("**/api/notes/n9", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, data: theirs }) }),
  );
  await page.goto("/dashboard/notes/n9");
  await expect(page.locator(".tiptap")).toHaveText("from ana");
  await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "false");
  await expect(page.getByText("Shared by Ana, view only")).toBeVisible();
  await expect(page.getByTitle("Add to favourites")).toHaveCount(0);
  await expect(page.getByTitle("Remove from your notes")).toHaveCount(0);

  await page.getByRole("button", { name: "Refresh this note" }).click();
  await expect(page.locator(".tiptap")).toHaveText("from ana");
  await page.getByRole("button", { name: "Back to all notes" }).click();
  await expect(page.locator("h3", { hasText: "Trip" })).toBeVisible();
  await expect(page.locator("h3", { hasText: "Ana's plan" })).toHaveCount(0);
});

/** Signed out, with one note whose link may be open */
async function asGuest(page: Page, note: object | null) {
  // A backend running on this machine would answer for real that it has no such note
  await page.route("**/socket.io/**", (route) => route.abort());
  await page.routeWebSocket(/socket\.io/, (ws) => ws.close());
  await page.route(
    (url) => url.pathname.startsWith("/api/") && url.port !== "3000",
    (route) => {
      const { pathname } = new URL(route.request().url());
      const reply = (body: object, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
      if (pathname.endsWith("/auth/session-status")) return reply({ success: true, isLoggedIn: false });
      if (pathname === "/api/notes/n1/public" && note) return reply({ success: true, data: note });
      if (pathname.startsWith("/api/notes")) return reply({ success: false, message: "Note not found" }, 404);
      return reply({ success: true, data: [] });
    },
  );
  await page.goto("/dashboard/notes/n1");
}

test("signed out, an open link shows the note to read and nothing to change it with", async ({ page }) => {
  await asGuest(page, {
    _id: "n1", title: "Trip", content: "<h2>Day one</h2><p>Pack light</p>", lastUpdatedDate: new Date().toISOString(),
    role: "viewer", viaLink: true, linkRole: "editor", owner: { name: "Ana Rao", profilePicture: null },
  });
  await expect(page.locator(".tiptap")).toContainText("Pack light");
  await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "false");
  await expect(page.getByLabel("Note title")).toHaveValue("Trip");
  await expect(page.getByText("Shared by Ana Rao, log in to edit")).toBeVisible();
  for (const name of ["Share this note", "Back to all notes", "Browse notes and categories"]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
  await expect(page.getByTitle("Bold")).toHaveCount(0);
  // Logging in comes back to this note
  await expect(page.locator("header").getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login?next=%2Fdashboard%2Fnotes%2Fn1");
});

test("signed out, a link that isn't open asks for a login instead", async ({ page }) => {
  await asGuest(page, null);
  await expect(page.getByRole("heading", { name: "You need access to this note" })).toBeVisible();
  await expect(page.locator(".tiptap")).toHaveCount(0);
  // Both ways in come back to this note
  const next = "?next=%2Fdashboard%2Fnotes%2Fn1";
  await expect(page.getByRole("main").getByRole("link", { name: "Log in" })).toHaveAttribute("href", `/login${next}`);
  await expect(page.getByRole("main").getByRole("link", { name: "Create an account" })).toHaveAttribute("href", `/signup${next}`);
});

test("signed out, a link closed while the note is being read says so", async ({ page }) => {
  await asGuest(page, {
    _id: "n1", title: "Trip", content: "<p>Pack light</p>", lastUpdatedDate: new Date().toISOString(),
    role: "viewer", viaLink: true, linkRole: "viewer", owner: { name: "Ana Rao", profilePicture: null },
  });
  await expect(page.locator(".tiptap")).toContainText("Pack light");
  await page.route("**/api/notes/n1/public", (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: '{"success":false,"message":"Note not found"}' }),
  );
  await page.getByRole("button", { name: "Refresh this note" }).click();
  await expect(page.getByRole("heading", { name: "This note is no longer open to everyone" })).toBeVisible();
  await expect(page.locator(".tiptap")).toHaveCount(0);
});

/** Signed in, where `n9` belongs to someone else. `reply.status` is how the server answers for it. */
async function withTheirNote(page: Page, status: number) {
  await setup(page);
  const theirs = { ...makeNote("n9", "Ana's plan", "<p>from ana</p>"), role: "viewer", viaLink: true, owner: { name: "Ana", profilePicture: null } };
  const reply = { status };
  await page.route("**/api/notes/n9", (route) =>
    route.fulfill({
      status: reply.status,
      contentType: "application/json",
      body: JSON.stringify(reply.status === 200 ? { success: true, data: theirs } : { success: false, message: "Note not found" }),
    }),
  );
  await page.goto("/dashboard/notes/n9");
  return reply;
}

test("signed in without access: the page says which account this is, and opens once access is given", async ({ page }) => {
  const reply = await withTheirNote(page, 404);
  await expect(page.getByRole("heading", { name: "You don't have access to this note" })).toBeVisible();
  await expect(page.getByRole("main").getByText("t@example.com")).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/notes\/n9$/);

  // Coming back to the tab looks again, without anything to press
  reply.status = 200;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".tiptap")).toHaveText("from ana");
});

test("signed in without access: back to my notes, or switch account and return to the note", async ({ page }) => {
  await withTheirNote(page, 404);
  await page.getByRole("button", { name: "Back to my notes" }).click();
  await expect(page.locator("h3", { hasText: "Trip" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/notes\?tab=all$/);

  await page.goto("/dashboard/notes/n9");
  await page.getByRole("button", { name: "Switch account" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fnotes%2Fn9$/);
});

test("access taken away while the note is open says so in its place", async ({ page }) => {
  const reply = await withTheirNote(page, 200);
  await expect(page.locator(".tiptap")).toHaveText("from ana");
  reply.status = 404;
  await page.getByRole("button", { name: "Refresh this note" }).click();
  await expect(page.getByRole("heading", { name: "You no longer have access to this note" })).toBeVisible();
  await expect(page.locator(".tiptap")).toHaveCount(0);
});

test("a note that couldn't be reached keeps its address and can be tried again", async ({ page }) => {
  const reply = await withTheirNote(page, 500);
  await expect(page.getByRole("heading", { name: "Couldn't open this note" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/notes\/n9$/);
  reply.status = 200;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".tiptap")).toHaveText("from ana");
});
