"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Note,
  NoteCategory,
  fetchNotes,
  fetchCategories,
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
import { useToast } from "@/contexts/ToastContext";

export type SidebarView = "notes" | "favorites" | "trash";

const TAB_MAP: Record<string, SidebarView> = {
  all: "notes",
  favorites: "favorites",
  trash: "trash",
};
const VIEW_TO_TAB: Record<SidebarView, string> = {
  notes: "all",
  favorites: "favorites",
  trash: "trash",
};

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
  const { showToast, confirmDelete } = useToast();

  // ─── Map to store pending changes for debounced saves ─────
  const pendingChangesRef = useRef<Map<string, Partial<Note>>>(new Map());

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
  const [sidebarView, setSidebarView] = useState<SidebarView>(() => {
    const tab = searchParams.get("tab");
    return (tab && TAB_MAP[tab]) || "notes";
  });
  const [activeCategory, setActiveCategory] = useState<string | null>(() => {
    return searchParams.get("category") || null;
  });
  const [loading, setLoading] = useState(true);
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

  // ─── Data loading ─────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      // Fetch both non-trash and trash notes, plus categories
      const [nonTrashNotes, trashNotes, catsData] = await Promise.all([
        fetchNotes({}),
        fetchNotes({ trash: true }),
        fetchCategories(),
      ]);
      setAllNotes([...nonTrashNotes, ...trashNotes]);
      setCategories(catsData);
    } catch (err) {
      console.error("Failed to load notes:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData().then(() => {
      initializedRef.current = true;
    });
  }, [loadData]);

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

  // Opening a note by its address: a trashed one opens from Trash (so going back lands there);
  // one that no longer exists (deleted, or an old link) shows the list instead, replacing the dead
  // address so Back doesn't keep returning to it
  useEffect(() => {
    if (loading || !activeNoteId) return;
    const note = allNotes.find((n) => n._id === activeNoteId);
    if (note) {
      if (note.trash) setSidebarView("trash");
      return;
    }
    window.history.replaceState(null, "", listUrl(sidebarView, activeCategory));
    setActiveNoteId(null);
  }, [loading, activeNoteId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Note actions ─────────────────────────────────────────
  const handleCreateNote = useCallback(async () => {
    try {
      const body: Partial<Note> = {
        title: "Untitled",
        content: "",
        category:
          activeCategory && activeCategory !== "__uncategorised"
            ? activeCategory
            : null,
      };
      const note = await createNote(body);
      setAllNotes((prev) => [note, ...prev]);
      setActiveNoteId(note._id);
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create note.";
      console.error("Failed to create note:", err);
      showToast(errorMessage, "error");
    }
  }, [activeCategory, showToast]);

  const handleCreateNoteInCategory = useCallback(
    async (categoryName: string | null) => {
      try {
        const body: Partial<Note> = {
          title: "Untitled",
          content: "",
          category:
            categoryName && categoryName !== "__uncategorised"
              ? categoryName
              : null,
        };
        const note = await createNote(body);
        setAllNotes((prev) => [note, ...prev]);
        setActiveNoteId(note._id);
      } catch (err: unknown) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to create note.";
        console.error("Failed to create note:", err);
        showToast(errorMessage, "error");
      }
    },
    [showToast],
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
      setAllNotes((prev) =>
        prev.map((n) => (n._id === id ? { ...n, ...changes } : n)),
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

  const handleTrashNote = useCallback(
    async (id: string) => {
      if (!(await confirmDelete({ what: "note", name: noteTitle(id), toTrash: true }))) return;
      try {
        await trashNote(id);
        setAllNotes((prev) =>
          prev.map((n) => (n._id === id ? { ...n, trash: true } : n)),
        );
        if (activeNoteId === id) setActiveNoteId(null);
      } catch (err) {
        console.error("Failed to trash note:", err);
      }
    },
    // noteTitle reads a ref, so it needs no dependency
    [activeNoteId, confirmDelete],
  );

  const handleRestoreNote = useCallback(async (id: string) => {
    try {
      await restoreNote(id);
      setAllNotes((prev) =>
        prev.map((n) => (n._id === id ? { ...n, trash: false } : n)),
      );
    } catch (err) {
      console.error("Failed to restore note:", err);
    }
  }, []);

  const handleDeleteNote = useCallback(
    async (id: string) => {
      if (!(await confirmDelete({ what: "note", name: noteTitle(id) }))) return;
      try {
        await deleteNote(id);
        setAllNotes((prev) => prev.filter((n) => n._id !== id));
        if (activeNoteId === id) setActiveNoteId(null);
      } catch (err) {
        console.error("Failed to delete note:", err);
      }
    },
    // noteTitle reads a ref, so it needs no dependency
    [activeNoteId, confirmDelete],
  );

  const handleEmptyTrash = useCallback(async () => {
    const count = allNotesRef.current.filter((n) => n.trash).length;
    if (count === 0) return;
    const confirmed = await confirmDelete({
      what: "notes",
      title: "Empty Trash?",
      detail: `${count === 1 ? "The note" : `All ${count} notes`} in Trash will be deleted.`,
      confirmLabel: "Empty Trash",
    });
    if (!confirmed) return;
    try {
      await emptyTrashApi();
      setAllNotes((prev) => prev.filter((n) => !n.trash));
      setActiveNoteId(null);
    } catch (err) {
      console.error("Failed to empty trash:", err);
    }
  }, [confirmDelete]);

  const handleToggleFavorite = useCallback(async (id: string) => {
    try {
      const updated = await toggleFavoriteApi(id);
      setAllNotes((prev) =>
        prev.map((n) =>
          n._id === id ? { ...n, favorite: updated.favorite } : n,
        ),
      );
    } catch (err) {
      console.error("Failed to toggle favorite:", err);
    }
  }, []);

  // ─── Category actions ─────────────────────────────────────
  const handleCreateCategory = useCallback(async (name: string) => {
    try {
      const cat = await createCategory(name);
      setCategories((prev) =>
        [...prev, cat].sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return a.name.localeCompare(b.name);
        }),
      );
    } catch (err) {
      console.error("Failed to create category:", err);
    }
  }, []);

  const handleUpdateCategory = useCallback(
    async (id: string, name: string) => {
      try {
        const cat = await updateCategory(id, name);
        setCategories((prev) =>
          prev
            .map((c) => (c._id === id ? cat : c))
            .sort((a, b) => {
              if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
              return a.name.localeCompare(b.name);
            }),
        );
        // Reload notes to ensure they reflect the updated category name (after saving
        // pending edits, so the reload can't put older text back)
        await flushSaves();
        await loadData();
      } catch (err) {
        console.error("Failed to update category:", err);
      }
    },
    [loadData, flushSaves],
  );

  const handleDeleteCategory = useCallback(
    async (id: string) => {
      const name = categoriesRef.current.find((c) => c._id === id)?.name;
      const inIt = allNotesRef.current.filter((n) => !n.trash && name && n.category === name).length;
      const staying = inIt === 1 ? "note stays" : `${inIt} notes stay`;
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
        await loadData();
      } catch (err) {
        console.error("Failed to delete category:", err);
      }
    },
    [activeCategory, loadData, flushSaves, confirmDelete],
  );

  const handleTogglePinCategory = useCallback(async (id: string) => {
    try {
      const updated = await togglePinCategoryApi(id);
      setCategories((prev) =>
        prev
          .map((c) => (c._id === id ? updated : c))
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            return a.name.localeCompare(b.name);
          }),
      );
    } catch (err) {
      console.error("Failed to toggle pin category:", err);
    }
  }, []);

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
                ${title}
              </h1>
              <div class="prose max-w-none text-black prose-headings:text-black prose-p:text-black prose-a:text-blue-600 prose-pre:bg-gray-100 prose-pre:text-gray-900 prose-pre:p-4 prose-pre:rounded-lg prose-code:text-gray-800 prose-table:border-collapse prose-td:border prose-td:border-gray-300 prose-td:p-2 prose-th:border prose-th:border-gray-300 prose-th:p-2 prose-th:bg-gray-100">
                ${note.content}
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
            <title>${title}</title>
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
            <h1>${title}</h1>
            ${note.content}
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

  let backLabel = "Back to all notes";
  if (activeCategory) {
    backLabel = `Back to ${activeCategory === "__uncategorised" ? "Uncategorised" : activeCategory}`;
  } else if (sidebarView === "favorites") {
    backLabel = "Back to Favorites";
  } else if (sidebarView === "trash") {
    backLabel = "Back to Trash";
  }

  // ─── Render ───────────────────────────────────────────────
  if (loading && allNotes.length === 0) {
    return <NotesSkeleton isDocumentView={!!initialDocId} />;
  }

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
                allNotes={allNotes}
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
            note={activeNote}
            onChange={handleUpdateNote}
            onToggleFavorite={handleToggleFavorite}
            onTrashNote={handleTrashNote}
            onDownloadNote={handleDownloadNote}
            saving={saving}
            saveFailed={saveFailed}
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
            allNotes={allNotes}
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
