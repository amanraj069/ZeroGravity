"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Note,
  NoteCategory,
  fetchNote,
  fetchNotes,
  fetchSharedNotes,
  fetchCategories,
  isSharedWithMe,
  leaveNote,
  noteErrorText,
  NoteRole,
  TAB_ID,
  createNote,
  updateNote as updateNoteApi,
  trashNote,
  restoreNote,
  deleteNote,
  emptyTrash as emptyTrashApi,
  toggleFavorite as toggleFavoriteApi,
  createCategory,
  updateCategory,
  deleteCategory,
  togglePinCategory as togglePinCategoryApi,
  NotesApiError,
} from "@/services/notesService";
import { AnimatePresence, motion } from "framer-motion";
import NotesSidebar from "./NotesSidebar";
import NoteEditor from "./NoteEditor";
import NotesGrid from "./NotesGrid";
import NotesSkeleton from "./NotesSkeleton";
import NoteUnavailable, { problemFrom, type NoteProblem } from "./NoteUnavailable";
import { cleanNoteHtml } from "./extensions";
import { useToast } from "@/contexts/ToastContext";
import { getSocket } from "@/services/socketClient";
import { notificationService } from "@/services/notificationService";

export type SidebarView = "notes" | "favorites" | "shared" | "trash";

const TAB_MAP: Record<string, SidebarView> = {
  all: "notes",
  favorites: "favorites",
  shared: "shared",
  trash: "trash",
};
const VIEW_TO_TAB: Record<SidebarView, string> = {
  notes: "all",
  favorites: "favorites",
  shared: "shared",
  trash: "trash",
};

/** Coming back to the tab reloads the lists, at most this often */
const REFETCH_MS = 30_000;
/** A note being typed in elsewhere is fetched again for its card at most this often */
const PREVIEW_MS = 4000;

const byPinThenName = (a: NoteCategory, b: NoteCategory) =>
  Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name);

/** The address of the notes list for a view (and category) */
function listUrl(view: SidebarView, category: string | null) {
  const params = new URLSearchParams();
  params.set("tab", VIEW_TO_TAB[view]);
  if (category) params.set("category", category);
  return `/dashboard/notes?${params.toString()}`;
}

const NOTE_PATH = /^\/dashboard\/notes\/([^/]+)$/;

interface NotesAppProps {
  initialDocId?: string;
}

export default function NotesApp({ initialDocId }: NotesAppProps = {}) {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const { showToast, showDialog, confirmDelete } = useToast();

  // ─── Map to store pending changes for debounced saves ─────
  const pendingChangesRef = useRef<Map<string, Partial<Note>>>(new Map());
  // Edits on their way to the server
  const inFlightRef = useRef<Map<string, Partial<Note>>>(new Map());
  // The open note, while the live document (fresher than any saved text) is what it shows
  const liveNoteRef = useRef<string | null>(null);

  // ─── State ────────────────────────────────────────────────
  const [allNotes, setAllNotes] = useState<Note[]>([]);
  const [categories, setCategories] = useState<NoteCategory[]>([]);
  // Read by the delete prompts, which name the note or category they ask about
  const allNotesRef = useRef(allNotes);
  allNotesRef.current = allNotes;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const noteTitle = (id: string) =>
    allNotesRef.current.find((n) => n._id === id)?.title?.trim() || "Untitled";
  const [activeNoteId, setActiveNoteId] = useState<string | null>(
    initialDocId ?? null,
  );
  const activeNoteIdRef = useRef(activeNoteId);
  activeNoteIdRef.current = activeNoteId;
  // Why the note in the address isn't on screen, once that is known
  const [blocked, setBlocked] = useState<{ id: string; problem: NoteProblem } | null>(null);
  // Raised to ask for that note again
  const [openAttempt, setOpenAttempt] = useState(0);
  // Shared notes being taken off this list right here, which isn't news when the server says so
  const leavingRef = useRef(new Set<string>());
  const [sidebarView, setSidebarView] = useState<SidebarView>(() => {
    const tab = searchParams.get("tab");
    return (tab && TAB_MAP[tab]) || "notes";
  });
  const [activeCategory, setActiveCategory] = useState<string | null>(() => {
    return searchParams.get("category") || null;
  });
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // The notes panel (categories, recent, note switching) opens on demand; the app shell's sidebar
  // is the main navigation, so this no longer sits open permanently.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Prevent URL updates during initial mount / data load
  const initializedRef = useRef(false);

  // Debounce timer
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ─── Derived ──────────────────────────────────────────────
  const activeNote = allNotes.find((n) => n._id === activeNoteId) ?? null;
  const listedNotes = useMemo(() => allNotes.filter((n) => !n.viaLink), [allNotes]);

  // ─── Data loading ─────────────────────────────────────────
  /** A fetched note, keeping whatever is newer here: edits not saved yet, and the live text */
  const withLocalEdits = useCallback((fetched: Note, here?: Note): Note => {
    const id = fetched._id;
    const note = { ...fetched, ...inFlightRef.current.get(id), ...pendingChangesRef.current.get(id) };
    if (!here) return note;
    if (liveNoteRef.current === id) return { ...note, content: here.content };
    return { ...note, loadedAt: note.content !== here.content ? Date.now() : here.loadedAt };
  }, []);

  const loadedAtRef = useRef(0);
  const loadData = useCallback(async () => {
    loadedAtRef.current = Date.now();
    try {
      const [own, trashed, shared, cats] = await Promise.all([
        fetchNotes({}),
        fetchNotes({ trash: true }),
        fetchSharedNotes(),
        fetchCategories(),
      ]);
      setAllNotes((prev) => {
        const here = new Map(prev.map((n) => [n._id, n]));
        const listed = [...own, ...trashed, ...shared].map((n) => withLocalEdits(n, here.get(n._id)));
        // A note opened by its link is in none of the lists, but stays on screen
        const open = here.get(activeNoteIdRef.current ?? "");
        return open?.viaLink && !listed.some((n) => n._id === open._id) ? [open, ...listed] : listed;
      });
      setCategories(cats);
      setLoadFailed(false);
    } catch (err) {
      setLoadFailed(true);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [withLocalEdits]);

  /** Reload without anyone asking: keeps what is on screen if it fails */
  const reloadQuietly = useCallback(
    () => loadData().catch((err) => console.error("Failed to load notes:", err)),
    [loadData],
  );

  useEffect(() => {
    reloadQuietly().then(() => {
      initializedRef.current = true;
    });
  }, [reloadQuietly]);

  /** Fetch one note again */
  const refetchNote = useCallback(
    async (id: string) => {
      const fetched = await fetchNote(id);
      setAllNotes((prev) =>
        prev.some((n) => n._id === id)
          ? prev.map((n) => (n._id === id ? withLocalEdits({ ...n, ...fetched }, n) : n))
          : [fetched, ...prev],
      );
    },
    [withLocalEdits],
  );

  /** Take a note off this screen: deleted, or not shared any more */
  const dropNote = useCallback((id: string) => {
    pendingChangesRef.current.delete(id);
    setAllNotes((prev) => prev.filter((n) => n._id !== id));
    setActiveNoteId((open) => (open === id ? null : open));
  }, []);

  /** Someone else's note can't be opened any more. If it is open, its place says so. */
  const loseNote = useCallback((id: string) => {
    pendingChangesRef.current.delete(id);
    setAllNotes((prev) => prev.filter((n) => n._id !== id));
    if (activeNoteIdRef.current === id) setBlocked({ id, problem: "ended" });
  }, []);

  // ─── Changes made elsewhere (another tab or device, someone a note is shared with) ───
  useEffect(() => {
    const socket = getSocket();
    const previewTimers = new Map<string, ReturnType<typeof setTimeout>>();

    const onChanged = (msg: { noteId: string; patch: (Partial<Note> & { contentChanged?: boolean }) | null; origin?: string }) => {
      if (msg.origin === TAB_ID) return;
      const id = msg.noteId;
      if (!msg.patch) return dropNote(id);
      const { contentChanged, ...patch } = msg.patch;
      setAllNotes((prev) =>
        prev.map((n) =>
          // What is being typed here wins over the same field from elsewhere
          n._id === id ? { ...n, ...patch, ...inFlightRef.current.get(id), ...pendingChangesRef.current.get(id) } : n,
        ),
      );
      if (contentChanged && liveNoteRef.current !== id && !previewTimers.has(id)) {
        previewTimers.set(
          id,
          setTimeout(() => {
            previewTimers.delete(id);
            if (allNotesRef.current.some((n) => n._id === id)) refetchNote(id).catch(() => {});
          }, PREVIEW_MS),
        );
      }
    };
    const onAccess = ({ noteId, role }: { noteId: string; role: NoteRole | null }) => {
      if (role) {
        refetchNote(noteId).catch(() => {});
        // The message about it lands in the inbox a moment later
        setTimeout(() => void notificationService.getNotificationCount().catch(() => {}), 1500);
        return;
      }
      if (!leavingRef.current.has(noteId)) loseNote(noteId);
    };
    const onRefresh = ({ origin }: { origin?: string } = {}) => {
      if (origin !== TAB_ID) void reloadQuietly();
    };
    // Anything announced while this tab was asleep or offline was missed
    const catchUp = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAtRef.current > REFETCH_MS) void reloadQuietly();
    };

    socket.on("notes:changed", onChanged);
    socket.on("notes:access", onAccess);
    socket.on("notes:refresh", onRefresh);
    socket.io.on("reconnect", catchUp);
    document.addEventListener("visibilitychange", catchUp);
    return () => {
      socket.off("notes:changed", onChanged);
      socket.off("notes:access", onAccess);
      socket.off("notes:refresh", onRefresh);
      socket.io.off("reconnect", catchUp);
      document.removeEventListener("visibilitychange", catchUp);
      previewTimers.forEach(clearTimeout);
    };
  }, [dropNote, loseNote, refetchNote, reloadQuietly]);

  // ─── URL sync ─────────────────────────────────────────────
  // The open note's history entry sits right after the list it was opened from, so the back
  // button can step back to it (like the browser's Back) instead of adding another entry
  const openedFromListRef = useRef(false);

  // The address always says what is on screen:
  //   a note open  → /dashboard/notes/{id}
  //   the list     → /dashboard/notes?tab=all|favorites|trash[&category=...]
  // State → URL: when the open note, tab or category changes here, write the address.
  useEffect(() => {
    if (!initializedRef.current) return;

    if (activeNoteId) {
      if (window.location.pathname !== `/dashboard/notes/${activeNoteId}`) {
        const fromList = window.location.pathname === "/dashboard/notes";
        window.history.pushState(null, "", `/dashboard/notes/${activeNoteId}`);
        openedFromListRef.current = fromList;
      }
    } else {
      const newUrl = listUrl(sidebarView, activeCategory);
      if (window.location.pathname + window.location.search !== newUrl) {
        // Leaving a note is a new history entry; a tab or category change on the grid (or
        // filling in ?tab= after Back) only rewrites it, so Forward still returns to the note.
        if (window.location.pathname === "/dashboard/notes") {
          window.history.replaceState(null, "", newUrl);
        } else {
          window.history.pushState(null, "", newUrl);
        }
      }
    }
  }, [activeNoteId, sidebarView, activeCategory]);

  // URL → state: when the address changes from outside (Back/Forward, the app sidebar's Notes
  // link, the top bar's Notes crumb), show what it names. Next keeps this page mounted for those,
  // so without this the old note stayed open under a list address and Notes links went nowhere.
  // The writes above land here too and find nothing to change.
  const lastPathRef = useRef(pathname);
  useEffect(() => {
    const pathChanged = lastPathRef.current !== pathname;
    lastPathRef.current = pathname;
    const match = pathname.match(NOTE_PATH);
    if (match) {
      setActiveNoteId(decodeURIComponent(match[1]));
    } else if (pathname === "/dashboard/notes") {
      setActiveNoteId(null);
      const tab = searchParams.get("tab");
      setSidebarView((tab && TAB_MAP[tab]) || "notes");
      setActiveCategory(searchParams.get("category") || null);
    } else {
      return;
    }
    if (pathChanged) setSidebarOpen(false);
  }, [pathname, searchParams]);

  // Opening a note by its address: a trashed one opens from Trash and a shared one from Shared (so
  // going back lands there). One that isn't listed yet may have just been shared, or be open to anyone
  // with the link, so it is asked for; if it can't be opened, the page says why (NoteUnavailable).
  useEffect(() => {
    if (loading || !activeNoteId) return;
    const place = (note: Note) => {
      if (note.trash) setSidebarView("trash");
      else if (note.viaLink) return;
      else if (isSharedWithMe(note)) setSidebarView((v) => (v === "favorites" ? v : "shared"));
    };
    const note = allNotesRef.current.find((n) => n._id === activeNoteId);
    if (note) return place(note);
    let left = false;
    fetchNote(activeNoteId)
      .then((found) => {
        if (left) return;
        setAllNotes((prev) => [found, ...prev.filter((n) => n._id !== found._id)]);
        setBlocked(null);
        place(found);
      })
      .catch((err) => {
        if (left) return;
        setBlocked((before) => ({
          id: activeNoteId,
          problem: problemFrom(err, before?.id === activeNoteId ? before.problem : null),
        }));
      });
    return () => {
      left = true;
    };
  }, [loading, activeNoteId, openAttempt]);

  // ─── Note actions ─────────────────────────────────────────
  const handleCreateNoteInCategory = useCallback(
    async (categoryName: string | null) => {
      try {
        const note = await createNote({
          title: "Untitled",
          content: "",
          category: categoryName && categoryName !== "__uncategorised" ? categoryName : null,
        });
        setAllNotes((prev) => [note, ...prev]);
        setActiveNoteId(note._id);
      } catch (err) {
        console.error("Failed to create note:", err);
        showToast(noteErrorText(err, "Couldn't create a note. Please try again."), "error");
      }
    },
    [showToast],
  );
  const handleCreateNote = useCallback(
    () => handleCreateNoteInCategory(activeCategory),
    [activeCategory, handleCreateNoteInCategory],
  );

  // Saving: edits collect per note in pendingChangesRef and go out 400ms after the last keystroke.
  // Every pending note is saved (switching notes mid-debounce used to drop the first note's edit),
  // one save at a time so an older body can never land after a newer one, and a failed save keeps
  // its edit and retries instead of reloading over what was typed.
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const retryTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  const flushSaves = useCallback((): Promise<void> => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const run = async () => {
      const entries = Array.from(pendingChangesRef.current.entries());
      if (entries.length === 0) {
        setSaving(false);
        return;
      }
      pendingChangesRef.current.clear();
      let failed = false;
      inFlightRef.current = new Map(entries);
      for (const [id, changes] of entries) {
        try {
          await updateNoteApi(id, changes);
        } catch (err) {
          console.error("Failed to save note:", err);
          // The server refused this change as invalid (e.g. too many images): retrying would
          // fail forever and hold up every later save of the note, so say why and drop it.
          const status = err instanceof NotesApiError ? err.status : 0;
          if (status >= 400 && status < 500 && ![401, 408, 429].includes(status)) {
            showToast(err instanceof Error ? err.message : "Couldn't save this change.", "error");
            continue;
          }
          failed = true;
          // Put the edit back under anything typed since (newer keys win)
          const newer = pendingChangesRef.current.get(id) || {};
          pendingChangesRef.current.set(id, { ...changes, ...newer });
        } finally {
          inFlightRef.current.delete(id);
        }
      }
      setSaveFailed(failed);
      if (failed) {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => void flushSaves(), 4000);
      } else if (pendingChangesRef.current.size === 0) {
        setSaving(false);
      }
    };
    saveChainRef.current = saveChainRef.current.then(run, run);
    return saveChainRef.current;
  }, [showToast]);

  const handleUpdateNote = useCallback(
    (id: string, changes: Partial<Note>) => {
      // Optimistically update local state
      const lastUpdatedDate = new Date().toISOString();
      setAllNotes((prev) =>
        prev.map((n) => (n._id === id ? { ...n, ...changes, lastUpdatedDate } : n)),
      );
      setSaving(true);
      const currentPending = pendingChangesRef.current.get(id) || {};
      pendingChangesRef.current.set(id, { ...currentPending, ...changes });

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => void flushSaves(), 400);
    },
    [flushSaves],
  );

  // Don't lose the last keystrokes: save when the tab hides or closes, and when leaving Notes
  useEffect(() => {
    const pending = pendingChangesRef.current;
    const onHide = () => {
      if (pending.size === 0) return;
      for (const [id, changes] of Array.from(pending.entries())) {
        updateNoteApi(id, changes, { keepalive: true }).catch(() => {});
      }
      pending.clear();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onHide();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      void flushSaves();
    };
  }, [flushSaves]);

  // ─── The open note, edited live (see lib/liveNote.ts) ─────
  const handleLiveContent = useCallback((id: string, content: string) => {
    const lastUpdatedDate = new Date().toISOString();
    setAllNotes((prev) => prev.map((n) => (n._id === id ? { ...n, content, lastUpdatedDate } : n)));
  }, []);
  const handleLiveChange = useCallback((id: string, live: boolean) => {
    if (live) liveNoteRef.current = id;
    else if (liveNoteRef.current === id) liveNoteRef.current = null;
  }, []);
  const isSaved = useCallback(
    (id: string) => !pendingChangesRef.current.has(id) && !inFlightRef.current.has(id),
    [],
  );
  const handleRefreshNote = useCallback(
    async (id: string) => {
      await flushSaves();
      await refetchNote(id);
    },
    [flushSaves, refetchNote],
  );
  // The server says the note can't be opened: find out whether it was binned or is gone
  const handleGone = useCallback(
    (id: string) => {
      refetchNote(id).catch((err) => {
        if (!(err instanceof NotesApiError) || err.status !== 404) return;
        const note = allNotesRef.current.find((n) => n._id === id);
        if (note && isSharedWithMe(note)) return loseNote(id);
        if (activeNoteIdRef.current === id) showToast("This note was deleted.", "info");
        dropNote(id);
      });
    },
    [refetchNote, dropNote, loseNote, showToast],
  );
  const handleSharing = useCallback((id: string, sharing: Pick<Note, "sharedCount" | "linkRole">) => {
    setAllNotes((prev) => prev.map((n) => (n._id === id ? { ...n, ...sharing } : n)));
  }, []);

  // ─── Moving, deleting, starring ───────────────────────────
  const actionFailed = useCallback(
    (what: string, err: unknown) => {
      console.error(`Couldn't ${what}:`, err);
      showToast(noteErrorText(err, `Couldn't ${what}. Please try again.`), "error");
    },
    [showToast],
  );

  /** Bin one of your notes, or take someone else's off your list */
  const handleTrashNote = useCallback(
    async (id: string) => {
      const note = allNotesRef.current.find((n) => n._id === id);
      if (note && isSharedWithMe(note)) {
        const confirmed = await showDialog({
          title: "Remove this note?",
          name: noteTitle(id),
          message: `It leaves your notes. ${note.owner?.name || "Its owner"} keeps it and can share it with you again.`,
          confirmLabel: "Remove",
          variant: "danger",
        });
        if (!confirmed) return;
        leavingRef.current.add(id);
        try {
          await flushSaves();
          await leaveNote(id);
          dropNote(id);
        } catch (err) {
          actionFailed("remove the note", err);
        } finally {
          leavingRef.current.delete(id);
        }
        return;
      }
      let detail: string | undefined;
      if (note?.linkRole) {
        detail = "Its link will stop working for everyone.";
      } else if (note?.sharedCount) {
        const sharedWith = note.sharedCount === 1 ? "person" : `${note.sharedCount} people`;
        detail = `The ${sharedWith} it is shared with won't be able to open it.`;
      }
      const confirmed = await confirmDelete({
        what: "note",
        name: noteTitle(id),
        toTrash: true,
        detail,
      });
      if (!confirmed) return;
      try {
        // Edits still waiting can't be saved once it is in Trash
        await flushSaves();
        await trashNote(id);
        setAllNotes((prev) => prev.map((n) => (n._id === id ? { ...n, trash: true } : n)));
        setActiveNoteId((open) => (open === id ? null : open));
      } catch (err) {
        actionFailed("move the note to Trash", err);
      }
    },
    // noteTitle reads a ref, so it needs no dependency
    [confirmDelete, showDialog, flushSaves, dropNote, actionFailed],
  );

  const handleRestoreNote = useCallback(
    async (id: string) => {
      try {
        await restoreNote(id);
        setAllNotes((prev) => prev.map((n) => (n._id === id ? { ...n, trash: false } : n)));
      } catch (err) {
        actionFailed("restore the note", err);
      }
    },
    [actionFailed],
  );

  const handleDeleteNote = useCallback(
    async (id: string) => {
      if (!(await confirmDelete({ what: "note", name: noteTitle(id) }))) return;
      try {
        await deleteNote(id);
        dropNote(id);
      } catch (err) {
        actionFailed("delete the note", err);
      }
    },
    // noteTitle reads a ref, so it needs no dependency
    [confirmDelete, dropNote, actionFailed],
  );

  const handleEmptyTrash = useCallback(async () => {
    const count = allNotesRef.current.filter((n) => n.trash).length;
    if (count === 0) return;
    const confirmed = await confirmDelete({
      what: "notes",
      title: "Empty Trash?",
      detail: `${count === 1 ? "The note" : "All " + count + " notes"} in Trash will be deleted.`,
      confirmLabel: "Empty Trash",
    });
    if (!confirmed) return;
    try {
      await emptyTrashApi();
      setAllNotes((prev) => prev.filter((n) => !n.trash));
      setActiveNoteId(null);
    } catch (err) {
      actionFailed("empty Trash", err);
    }
  }, [confirmDelete, actionFailed]);

  const handleToggleFavorite = useCallback(
    async (id: string) => {
      const show = (favorite: boolean) =>
        setAllNotes((prev) => prev.map((n) => (n._id === id ? { ...n, favorite } : n)));
      const before = !!allNotesRef.current.find((n) => n._id === id)?.favorite;
      show(!before);
      try {
        show((await toggleFavoriteApi(id)).favorite);
      } catch (err) {
        show(before);
        actionFailed("update favorites", err);
      }
    },
    [actionFailed],
  );

  // ─── Category actions ─────────────────────────────────────
  const handleCreateCategory = useCallback(
    async (name: string) => {
      try {
        const cat = await createCategory(name);
        setCategories((prev) => [...prev, cat].sort(byPinThenName));
        return true;
      } catch (err) {
        actionFailed("create the category", err);
        return false;
      }
    },
    [actionFailed],
  );

  const handleUpdateCategory = useCallback(
    async (id: string, name: string) => {
      try {
        const cat = await updateCategory(id, name);
        setCategories((prev) => prev.map((c) => (c._id === id ? cat : c)).sort(byPinThenName));
        // Reload notes to ensure they reflect the updated category name (after saving
        // pending edits, so the reload can't put older text back)
        await flushSaves();
        await reloadQuietly();
      } catch (err) {
        actionFailed("rename the category", err);
      }
    },
    [reloadQuietly, flushSaves, actionFailed],
  );

  const handleDeleteCategory = useCallback(
    async (id: string) => {
      const name = categoriesRef.current.find((c) => c._id === id)?.name;
      const inIt = allNotesRef.current.filter((n) => !n.trash && name && n.category === name).length;
      const staying = inIt === 1 ? "note stays" : inIt + " notes stay";
      const confirmed = await confirmDelete({
        what: "category",
        name,
        detail:
          inIt > 0
            ? `Its ${staying}, without a category.`
            : undefined,
      });
      if (!confirmed) return;
      try {
        await deleteCategory(id);
        setCategories((prev) => prev.filter((c) => c._id !== id));
        if (activeCategory) {
          setActiveCategory(null);
        }
        // Reload notes to clear category references from deleted category
        await flushSaves();
        await reloadQuietly();
      } catch (err) {
        actionFailed("delete the category", err);
      }
    },
    [activeCategory, reloadQuietly, flushSaves, confirmDelete, actionFailed],
  );

  const handleTogglePinCategory = useCallback(
    async (id: string) => {
      try {
        const updated = await togglePinCategoryApi(id);
        setCategories((prev) => prev.map((c) => (c._id === id ? updated : c)).sort(byPinThenName));
      } catch (err) {
        actionFailed("pin the category", err);
      }
    },
    [actionFailed],
  );

  // ─── Keyboard shortcuts ───────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key === "n") {
        e.preventDefault();
        handleCreateNote();
      }
      if (isMod && e.key === "s") {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleCreateNote]);

  // ─── Download note ────────────────────────────────
  const handleDownloadNote = useCallback(
    async (id: string, format: "pdf" | "docx" = "docx") => {
      const note = allNotes.find((n) => n._id === id);
      if (!note) return;

      const title = note.title || "Untitled";
      // Shared notes hold other people's text, so only what the editor itself can make goes in a page
      const heading = title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      const body = cleanNoteHtml(note.content);

      if (format === "pdf") {
        try {
          const html2pdf = (await import("html2pdf.js")).default;

          const container = document.createElement("div");
          container.style.position = "absolute";
          container.style.left = "-9999px";
          container.style.top = "0";
          container.style.width = "800px";
          container.style.backgroundColor = "white";
          container.style.color = "black";
          container.style.padding = "40px";

          container.innerHTML = `
            <div style="font-family: sans-serif;">
              <h1 style="font-size: 28px; font-weight: bold; margin-bottom: 24px; border-bottom: 2px solid #eaeaea; padding-bottom: 12px; color: #1a1a1a;">
                ${heading}
              </h1>
              <div class="prose max-w-none text-black prose-headings:text-black prose-p:text-black prose-a:text-blue-600 prose-pre:bg-gray-100 prose-pre:text-gray-900 prose-pre:p-4 prose-pre:rounded-lg prose-code:text-gray-800 prose-table:border-collapse prose-td:border prose-td:border-gray-300 prose-td:p-2 prose-th:border prose-th:border-gray-300 prose-th:p-2 prose-th:bg-gray-100">
                ${body}
              </div>
            </div>
          `;
          document.body.appendChild(container);

          const opt = {
            margin: 15,
            filename: `${title}.pdf`,
            image: { type: "jpeg" as const, quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true, letterRendering: true },
            jsPDF: {
              unit: "mm" as const,
              format: "a4" as const,
              orientation: "portrait" as const,
            },
          };

          await html2pdf().set(opt).from(container).save();
          document.body.removeChild(container);
        } catch (err) {
          console.error("Failed to generate PDF:", err);
        }
      } else {
        const docContent = `
          <html xmlns:o="urn:schemas-microsoft-com:office:office"
                xmlns:w="urn:schemas-microsoft-com:office:word"
                xmlns="http://www.w3.org/TR/REC-html40">
          <head>
            <meta charset="utf-8">
            <title>${heading}</title>
            <!--[if gte mso 9]>
            <xml>
              <w:WordDocument>
                <w:View>Print</w:View>
                <w:Zoom>100</w:Zoom>
                <w:DoNotOptimizeForBrowser/>
              </w:WordDocument>
            </xml>
            <![endif]-->
            <style>
              body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.6; color: #1a1a1a; margin: 1in; }
              h1 { font-size: 20pt; font-weight: bold; margin-bottom: 12pt; border-bottom: 1px solid #ccc; padding-bottom: 6pt; }
              h2 { font-size: 16pt; font-weight: bold; margin-bottom: 10pt; }
              h3 { font-size: 13pt; font-weight: bold; margin-bottom: 8pt; }
              table { border-collapse: collapse; width: 100%; margin: 12pt 0; }
              th, td { border: 1px solid #999; padding: 6pt 8pt; text-align: left; }
              th { background-color: #f0f0f0; font-weight: bold; }
              blockquote { border-left: 3px solid #ccc; padding-left: 12pt; font-style: italic; color: #555; }
              code { font-family: Consolas, monospace; font-size: 10pt; background: #f5f5f5; padding: 2pt 4pt; }
              pre { font-family: Consolas, monospace; font-size: 10pt; background: #f5f5f5; padding: 8pt; border-radius: 4pt; }
              mark { background-color: #fff3a8; }
              a { color: #2563eb; }
              img { max-width: 100%; }
            </style>
          </head>
          <body>
            <h1>${heading}</h1>
            ${body}
          </body>
          </html>
        `;

        const blob = new Blob(["\ufeff", docContent], {
          type: "application/msword",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title}.doc`;
        a.click();
        URL.revokeObjectURL(url);
      }
    },
    [allNotes],
  );

  // The editor's back button: return to the list the note was opened from
  const handleBack = useCallback(() => {
    if (openedFromListRef.current && NOTE_PATH.test(window.location.pathname)) {
      openedFromListRef.current = false;
      window.history.back();
    } else {
      setActiveNoteId(null);
    }
  }, []);

  let backLabel: string;
  if (activeCategory) {
    const categoryLabel = activeCategory === "__uncategorised" ? "Uncategorised" : activeCategory;
    backLabel = `Back to ${categoryLabel}`;
  } else if (sidebarView === "favorites") {
    backLabel = "Back to Favorites";
  } else if (sidebarView === "shared") {
    backLabel = "Back to Shared";
  } else if (sidebarView === "trash") {
    backLabel = "Back to Trash";
  } else {
    backLabel = "Back to all notes";
  }

  // ─── Render ───────────────────────────────────────────────
  if (loading && allNotes.length === 0) {
    return <NotesSkeleton isDocumentView={!!initialDocId} />;
  }

  // The address names a note that isn't here: it is on its way, or can't be opened
  if (activeNoteId && !activeNote) {
    if (blocked?.id !== activeNoteId) return <NotesSkeleton isDocumentView />;
    const askAgain = () => setOpenAttempt((n) => n + 1);
    return (
      <NoteUnavailable
        noteId={activeNoteId}
        problem={blocked.problem}
        onRetry={() => {
          setBlocked(null);
          askAgain();
          if (loadFailed) void reloadQuietly();
        }}
        onRecheck={askAgain}
        onBack={() => {
          // The list takes this address's place, so Back doesn't return to a note that won't open
          window.history.replaceState(null, "", listUrl(sidebarView, activeCategory));
          setActiveNoteId(null);
          setBlocked(null);
        }}
      />
    );
  }

  const refreshLists = async () => {
    await flushSaves();
    try {
      await loadData();
    } catch (err) {
      actionFailed("refresh your notes", err);
    }
  };

  const changeView = (v: SidebarView) => {
    setSidebarView(v);
    setActiveNoteId(null);
    setActiveCategory(null);
  };

  return (
    <div className="relative bg-transparent flex flex-1 h-[calc(100dvh-64px)] overflow-hidden">
      {/* Notes panel: slides over the notes area when opened, closes on any pick */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              key="notes-panel-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 z-30 bg-black/5 dark:bg-black/30"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              key="notes-panel"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              className="absolute inset-y-2 left-2 z-40 w-72 max-w-[85%] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0f0f0f]"
            >
              <NotesSidebar
                view={sidebarView}
                onChangeView={(v: SidebarView) => {
                  changeView(v);
                  setSidebarOpen(false);
                }}
                categories={categories}
                activeCategory={activeCategory}
                onSelectCategory={(name: string | null) => {
                  setActiveCategory(name);
                  setActiveNoteId(null);
                  setSidebarOpen(false);
                }}
                onCreateCategory={handleCreateCategory}
                onUpdateCategory={handleUpdateCategory}
                onDeleteCategory={handleDeleteCategory}
                onTogglePinCategory={handleTogglePinCategory}
                allNotes={listedNotes}
                activeNoteId={activeNoteId}
                onSelectNote={(id: string) => {
                  setActiveNoteId(id);
                  setSidebarOpen(false);
                }}
                onCreateNote={() => {
                  handleCreateNote();
                  setSidebarOpen(false);
                }}
                onTrashNote={handleTrashNote}
                onRestoreNote={handleRestoreNote}
                onDeleteNote={handleDeleteNote}
                onCreateNoteInCategory={(c: string | null) => {
                  handleCreateNoteInCategory(c);
                  setSidebarOpen(false);
                }}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onCloseSidebar={() => setSidebarOpen(false)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main content: Grid or Editor */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeNote ? (
          <NoteEditor
            key={activeNote._id}
            note={activeNote}
            onChange={handleUpdateNote}
            onToggleFavorite={handleToggleFavorite}
            onTrashNote={handleTrashNote}
            onDownloadNote={handleDownloadNote}
            saving={saving}
            saveFailed={saveFailed}
            onLiveContent={handleLiveContent}
            onLiveChange={handleLiveChange}
            isSaved={isSaved}
            onRefresh={handleRefreshNote}
            onGone={handleGone}
            onSharing={handleSharing}
            onToggleSidebar={() => setSidebarOpen((o) => !o)}
            sidebarOpen={sidebarOpen}
            onBack={handleBack}
            backLabel={backLabel}
            categories={categories}
            isTrash={!!activeNote.trash}
            allNotes={allNotes}
            onCreateCategory={handleCreateCategory}
          />
        ) : (
          <NotesGrid
            allNotes={listedNotes}
            loadFailed={loadFailed}
            onRefresh={refreshLists}
            view={sidebarView}
            activeCategory={activeCategory}
            onSelectNote={(id: string) => setActiveNoteId(id)}
            onCreateNote={handleCreateNote}
            onTrashNote={handleTrashNote}
            onRestoreNote={handleRestoreNote}
            onDeleteNote={handleDeleteNote}
            onToggleFavorite={handleToggleFavorite}
            onEmptyTrash={handleEmptyTrash}
            onChangeView={changeView}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            categories={categories}
            onSelectCategory={setActiveCategory}
            onOpenPanel={() => setSidebarOpen(true)}
          />
        )}
      </div>
    </div>
  );
}
