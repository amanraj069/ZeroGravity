import type { Page, Route } from "@playwright/test";

// In-memory stand-in for the notes backend so editor tests never touch real data.
// Every request to a backend /api/ path (anything not served by the Next dev server) is answered here.
export type MockNote = {
  _id: string; title: string; content: string; category: string | null;
  favorite: boolean; trash: boolean; lastUpdatedDate: string; createdAt: string; updatedAt: string;
};

export function makeNote(id: string, title: string, content: string): MockNote {
  const now = new Date().toISOString();
  return { _id: id, title, content, category: null, favorite: false, trash: false, lastUpdatedDate: now, createdAt: now, updatedAt: now };
}

export async function mockBackend(page: Page, notes: MockNote[]) {
  const store = new Map(notes.map((n) => [n._id, { ...n }]));
  const saves: Array<{ id: string; body: Partial<MockNote> }> = [];
  // failSaves: the next N saves fail with a 500 (retried); rejectSaves: with a 400 (not retried)
  const control = { failSaves: 0, rejectSaves: 0 };
  const categories = [{ _id: "c1", name: "DSA", pinned: false, createdAt: "2026-01-01", updatedAt: "2026-01-01" }];
  // Same rule as the server's "First Draft" badge: visible text or an image
  const written = (h: string) => /(^|>)(?:\s|&nbsp;|&#160;|\u00a0)*(?!&nbsp;|&#160;)[^\s<\u00a0]|<img\b/i.test(h || "");
  let nextId = 100;
  const user = {
    _id: "u1", userId: "u1", username: "tester", email: "t@example.com", firstName: "Test", lastName: "User",
    role: "student", subscription: "pro", isActive: true, isVerified: true, createdAt: "2026-01-01", updatedAt: "2026-01-01",
  };
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

  await page.addInitScript(() => localStorage.setItem("authToken", "test-token"));
  await page.route(
    (url) => url.pathname.startsWith("/api/") && url.port !== "3000",
    async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const p = url.pathname;
      const m = req.method();
      if (p.endsWith("/auth/session-status")) return json(route, { success: true, isLoggedIn: true, user, userId: "u1" });
      if (p === "/api/notes" && m === "GET") {
        const trash = url.searchParams.get("trash") === "true";
        return json(route, { success: true, data: [...store.values()].filter((n) => n.trash === trash) });
      }
      if (p === "/api/notes/categories" && m === "GET") return json(route, { success: true, data: categories });
      if (p === "/api/notes" && m === "POST") {
        const body = req.postDataJSON() || {};
        const n = makeNote(`new${nextId++}`, body.title || "Untitled", body.content || "");
        store.set(n._id, n);
        return json(route, { success: true, data: n, checkBadges: written(n.content) }, 201);
      }
      const one = p.match(/^\/api\/notes\/([^/]+)$/);
      if (one && m === "PUT") {
        if (control.failSaves > 0) {
          control.failSaves--;
          return json(route, { success: false, message: "Server error" }, 500);
        }
        if (control.rejectSaves > 0) {
          control.rejectSaves--;
          return json(route, { success: false, message: "A note can have at most 15 images." }, 400);
        }
        const body = req.postDataJSON();
        if (body.category != null && !categories.some((c) => c.name === body.category)) {
          return json(route, { success: false, message: "Invalid category. Please select a valid category." }, 400);
        }
        saves.push({ id: one[1], body });
        const n = store.get(one[1]);
        const firstText = !!n && body.content !== undefined && !written(n.content) && written(body.content);
        if (n) Object.assign(n, body);
        return json(route, { success: true, data: n, checkBadges: firstText });
      }
      if (p === "/api/notes/shared") return json(route, { success: true, data: [] });
      if (one && m === "GET") {
        const n = store.get(one[1]);
        return n ? json(route, { success: true, data: n }) : json(route, { success: false, message: "Note not found" }, 404);
      }
      if (p === "/api/notes/upload-image") return json(route, { success: true, data: { url: "https://example.com/x.png" } });
      // Everything else the app shell asks for: an empty success.
      return json(route, { success: true, data: [] });
    },
  );
  return { store, saves, control };
}
