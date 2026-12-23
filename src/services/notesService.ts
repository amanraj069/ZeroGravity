import { API_ENDPOINTS, apiCallWithAuth } from "@/config/api";

/** What someone may do with a note. A viewer reads; an editor changes its title and text. */
export type NoteRole = "owner" | "editor" | "viewer";
/** What anyone with a note's link may do; null means the link only works for people added to it */
export type LinkRole = "editor" | "viewer" | null;

/** Someone as shown beside a note they own or can open */
export interface NoteUser {
  userId: string;
  username: string;
  name: string;
  profilePicture: string | null;
}

export interface Note {
  _id: string;
  title: string;
  content: string;
  category: string | null;
  favorite: boolean;
  trash: boolean;
  lastUpdatedDate: string;
  createdAt: string;
  updatedAt: string;
  /** Missing means it is your own */
  role?: NoteRole;
  /** Your own notes: how many people it is shared with */
  sharedCount?: number;
  /** Your own notes: what anyone with the link may do */
  linkRole?: LinkRole;
  /** Notes shared with you: whose it is */
  owner?: Pick<NoteUser, "name" | "profilePicture"> | null;
  /** Someone else's note you weren't added to: opened by its link, so it isn't in your lists */
  viaLink?: boolean;
  /** Set on this device when a fetch brought text that differs from what was here */
  loadedAt?: number;
}

/** Someone else's note, shared with you */
export const isSharedWithMe = (note: Pick<Note, "role">) => !!note.role && note.role !== "owner";

/** Who else can open one of your notes, in a few words ("" when nobody can) */
export const sharingSummary = ({ sharedCount, linkRole }: Pick<Note, "sharedCount" | "linkRole">) => {
  const people = sharedCount === 1 ? "person" : "people";
  const anyone = sharedCount ? "anyone" : "Anyone";
  const action = linkRole === "editor" ? "edit" : "view";
  return [
    sharedCount ? `Shared with ${sharedCount} ${people}` : "",
    linkRole ? `${anyone} with the link can ${action}` : "",
  ]
    .filter(Boolean)
    .join(", ");
};

/** Someone a note is shared with. `pending`: invited, but has no account with that email yet. */
export interface NoteAccess extends Partial<NoteUser> {
  email: string;
  role: Exclude<NoteRole, "owner">;
  pending: boolean;
}

/** Changes made here are announced to every open copy; this marks the ones this tab made itself */
export const TAB_ID = Math.random().toString(36).slice(2, 12);
const fromThisTab = (url: string) => `${url}?tab=${TAB_ID}`;

export interface NoteCategory {
  _id: string;
  name: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NotesQuery {
  trash?: boolean;
  favorite?: boolean;
  category?: string;
  search?: string;
}

// ─── Notes ───────────────────────────────────────────────────

/** An API error that keeps the HTTP status, so callers can tell "invalid" (4xx) from "try again" */
export class NotesApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "NotesApiError";
  }
}

async function answer<T extends { success: boolean; message?: string }>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new NotesApiError(data?.message || "Something went wrong. Please try again.", res.status);
  return data;
}

/** What to tell someone when an action failed: the server's reason, or `fallback` if it gave none */
export const noteErrorText = (err: unknown, fallback: string) =>
  err instanceof NotesApiError && err.status >= 400 && err.status < 500 ? err.message : fallback;

/** The server sets checkBadges when a save may have earned a badge ("First Draft") */
function maybeCheckBadges(data: { checkBadges?: boolean }) {
  if (data.checkBadges && typeof window !== "undefined") {
    window.dispatchEvent(new Event("zg:check-badges"));
  }
}

export async function fetchNotes(query: NotesQuery = {}): Promise<Note[]> {
  const params = new URLSearchParams();
  if (query.trash) params.set("trash", "true");
  if (query.favorite) params.set("favorite", "true");
  if (query.category) params.set("category", query.category);
  if (query.search) params.set("search", query.search);

  const queryString = params.toString();
  const url = queryString
    ? `${API_ENDPOINTS.NOTES.LIST}?${queryString}`
    : API_ENDPOINTS.NOTES.LIST;
  const res = await apiCallWithAuth(url);
  return (await answer<{ success: boolean; data: Note[] }>(res)).data;
}

/** Other people's notes shared with you */
export async function fetchSharedNotes(): Promise<Note[]> {
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.SHARED);
  // A server from before sharing has no such list
  if (res.status === 404) return [];
  return (await answer<{ success: boolean; data?: Note[] }>(res)).data || [];
}

export async function fetchNote(id: string): Promise<Note> {
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.GET(id));
  return (await answer<{ success: boolean; data: Note }>(res)).data;
}

export async function createNote(body: Partial<Note>): Promise<Note> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.CREATE), {
    method: "POST",
    body: JSON.stringify(body),
  });
  const data = await answer<{ success: boolean; data: Note; checkBadges?: boolean }>(res);
  maybeCheckBadges(data);
  return data.data;
}

/**
 * keepalive lets the last edit reach the server while the tab is closing. There is no time
 * for the usual 401-then-token retry then, so send the token up front.
 */
function closingTabOptions(keepalive?: boolean) {
  const token = keepalive ? localStorage.getItem("authToken") : null;
  return {
    ...(keepalive ? { keepalive: true } : {}),
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  };
}

export async function updateNote(
  id: string,
  body: Partial<Note> & { live?: { epoch: number; seq: number } },
  opts: { keepalive?: boolean } = {},
): Promise<Note> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.UPDATE(id)), {
    method: "PUT",
    body: JSON.stringify(body),
    ...closingTabOptions(opts.keepalive),
  });
  const data = await answer<{ success: boolean; data: Note; checkBadges?: boolean }>(res);
  maybeCheckBadges(data);
  return data.data;
}

/** Save the text of a note being edited live: `at` says which edits it includes */
export const saveLiveNote = (
  id: string,
  content: string,
  at: { epoch: number; seq: number },
  opts: { keepalive?: boolean } = {},
) => updateNote(id, { content, live: at }, opts);

/** Send live edits over HTTP: the socket is down, or the tab is closing */
export async function pushNoteUpdate(
  id: string,
  epoch: number,
  update: Uint8Array,
  opts: { keepalive?: boolean } = {},
): Promise<{ seq: number }> {
  let binary = "";
  for (let i = 0; i < update.length; i += 0x8000) binary += String.fromCharCode(...Array.from(update.subarray(i, i + 0x8000)));
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.LIVE(id), {
    method: "POST",
    body: JSON.stringify({ epoch, update: btoa(binary) }),
    ...closingTabOptions(opts.keepalive),
  });
  return answer<{ success: boolean; seq: number }>(res);
}

export async function trashNote(id: string): Promise<Note> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.TRASH(id)), {
    method: "PATCH",
  });
  return (await answer<{ success: boolean; data: Note }>(res)).data;
}

export async function restoreNote(id: string): Promise<Note> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.RESTORE(id)), {
    method: "PATCH",
  });
  return (await answer<{ success: boolean; data: Note }>(res)).data;
}

export async function toggleFavorite(id: string): Promise<Note> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.FAVORITE(id)), {
    method: "PATCH",
  });
  return (await answer<{ success: boolean; data: Note }>(res)).data;
}

export async function deleteNote(id: string): Promise<void> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.DELETE(id)), {
    method: "DELETE",
  });
  await answer(res);
}

export async function emptyTrash(): Promise<number> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.EMPTY_TRASH), {
    method: "DELETE",
  });
  return (await answer<{ success: boolean; deletedCount: number }>(res)).deletedCount;
}

// ─── Sharing ─────────────────────────────────────────────────

type PeopleAnswer = { success: boolean; data: NoteAccess[]; linkRole?: LinkRole; invited?: boolean; emailed?: boolean };

async function changePeople(id: string, method: string, body?: { email: string; role?: string }): Promise<PeopleAnswer> {
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.PEOPLE(id), {
    method,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return answer<PeopleAnswer>(res);
}

/** Who can open a note: `data`, the people added to it, and `linkRole`, anyone with the link */
export const fetchNoteAccess = (id: string) => changePeople(id, "GET");

/** `invited`: they have no account yet, so they were sent an email (`emailed` says if it went out) */
export const shareNote = (id: string, email: string, role: NoteAccess["role"]) =>
  changePeople(id, "POST", { email, role });

export const changeNoteRole = async (id: string, email: string, role: NoteAccess["role"]) =>
  (await changePeople(id, "PATCH", { email, role })).data;

export const unshareNote = async (id: string, email: string) => (await changePeople(id, "DELETE", { email })).data;

export async function setNoteLinkRole(id: string, role: LinkRole): Promise<void> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.LINK(id)), { method: "PATCH", body: JSON.stringify({ role }) });
  await answer(res);
}

/** A note its owner opened to anyone with the link, for someone who isn't signed in */
export async function fetchPublicNote(id: string): Promise<Note> {
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.PUBLIC(id));
  const { data } = await answer<{ success: boolean; data: Omit<Note, "category" | "favorite" | "trash" | "createdAt" | "updatedAt"> }>(res);
  return { category: null, favorite: false, trash: false, createdAt: data.lastUpdatedDate, updatedAt: data.lastUpdatedDate, ...data };
}

/** Take someone else's note off your list */
export async function leaveNote(id: string): Promise<void> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.LEAVE(id)), { method: "DELETE" });
  await answer(res);
}

// ─── Categories ──────────────────────────────────────────────

export async function fetchCategories(): Promise<NoteCategory[]> {
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.CATEGORIES);
  return (await answer<{ success: boolean; data: NoteCategory[] }>(res)).data;
}

export async function createCategory(name: string): Promise<NoteCategory> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.CATEGORIES), {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  return (await answer<{ success: boolean; data: NoteCategory }>(res)).data;
}

export async function updateCategory(
  id: string,
  name: string,
): Promise<NoteCategory> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.UPDATE_CATEGORY(id)), {
    method: "PUT",
    body: JSON.stringify({ name }),
  });
  return (await answer<{ success: boolean; data: NoteCategory }>(res)).data;
}

export async function deleteCategory(id: string): Promise<void> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.DELETE_CATEGORY(id)), {
    method: "DELETE",
  });
  await answer(res);
}

export async function togglePinCategory(id: string): Promise<NoteCategory> {
  const res = await apiCallWithAuth(fromThisTab(API_ENDPOINTS.NOTES.PIN_CATEGORY(id)), {
    method: "PATCH",
  });
  return (await answer<{ success: boolean; data: NoteCategory }>(res)).data;
}

// ─── Image Upload ────────────────────────────────────────────────

export async function uploadNoteImage(
  file: File,
): Promise<{ url: string; width: number; height: number }> {
  const formData = new FormData();
  formData.append("image", file);

  // We need to NOT set Content-Type header so the browser sets it with the boundary
  const res = await apiCallWithAuth(API_ENDPOINTS.NOTES.UPLOAD_IMAGE, {
    method: "POST",
    body: formData,
    headers: {
      // Override default JSON content-type — let browser set multipart boundary
      "Content-Type": "",
    },
  });
  return (await answer<{ success: boolean; data: { url: string; width: number; height: number } }>(res)).data;
}
