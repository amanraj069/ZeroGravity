import { test, expect, Page } from "@playwright/test";
import { mockBackend, makeNote } from "./notes-mock";

// Sharing a note by email, and refreshing it. The live part (sockets) is covered by the backend's
// test/notesLive.test.js; here there is no socket server, so notes save the plain way.
type Person = { email: string; name?: string; userId?: string; role: string; pending?: boolean };

async function setup(page: Page) {
  const mock = await mockBackend(page, [makeNote("n1", "Trip", "<p>hello</p>")]);
  const people: Person[] = [];
  await page.route("**/api/notes/n1/people*", (route) => {
    const req = route.request();
    const body = (req.postDataJSON() || {}) as Person;
    const reply = (extra = {}, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ success: status < 400, data: people, ...extra }) });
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
  return { ...mock, people };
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
  await expect(dialog.getByText("Invited, hasn't joined yet")).toBeVisible();
  expect(people.map((p) => [p.email, p.role])).toEqual([["ben@example.com", "editor"], ["new@example.com", "viewer"]]);

  await dialog.getByRole("button", { name: "Remove Ben Shah" }).click();
  await expect(dialog.getByText("Ben Shah")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();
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
