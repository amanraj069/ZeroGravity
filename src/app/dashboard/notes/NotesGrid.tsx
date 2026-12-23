"use client";

import { useState, useMemo } from "react";
import { usePreferences } from "@/lib/preferences";
import { isSharedWithMe, Note, NoteCategory, sharingSummary } from "@/services/notesService";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { SidebarView } from "./NotesApp";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import {
  FileText,
  Star,
  Plus,
  Trash2,
  RotateCcw,
  ArrowUpDown,
  ChevronDown,
  Search,
  FolderOpen,
  Globe,
  Check,
  LogOut,
  RefreshCw,
  Users,
} from "lucide-react";
import { btnIcon, btnPrimary } from "@/lib/ui";
import { shortDate } from "@/lib/dates";

type SortOption = "recent" | "title" | "oldest";

interface NotesGridProps {
  allNotes: Note[];
  /** The last load failed: an empty list then isn't "no notes yet" */
  loadFailed: boolean;
  onRefresh: () => Promise<void>;
  view: SidebarView;
  activeCategory: string | null;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onTrashNote: (id: string) => void;
  onRestoreNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onEmptyTrash: () => void;
  onChangeView: (view: SidebarView) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  categories: NoteCategory[];
  onSelectCategory: (name: string | null) => void;
  /** Opens the notes panel: category management, recent notes */
  onOpenPanel: () => void;
}

function formatDate(date: string) {
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return shortDate(d, now);
}

function getPreview(content: string) {
  return content
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/** The view tabs drop their icons on small phones, so all four and their counts fit */
const tabIcon = "h-4 w-4 max-[419px]:hidden";

function sortOptionLabel(opt: SortOption, oldestLabel: string) {
  if (opt === "recent") return "Recent";
  if (opt === "title") return "Title A-Z";
  return oldestLabel;
}

function getViewTitle(view: SidebarView, activeCategory: string | null) {
  if (view === "trash") return "Trash";
  if (view === "favorites") return "Favourites";
  if (view === "shared") return "Shared with you";
  if (activeCategory && activeCategory !== "__uncategorised") return activeCategory;
  if (activeCategory === "__uncategorised") return "Uncategorised";
  return "All notes";
}

export default function NotesGrid({
  allNotes,
  loadFailed,
  onRefresh,
  view,
  activeCategory,
  onSelectNote,
  onCreateNote,
  onTrashNote,
  onRestoreNote,
  onDeleteNote,
  onToggleFavorite,
  onEmptyTrash,
  onChangeView,
  searchQuery,
  onSearchChange,
  categories,
  onSelectCategory,
  onOpenPanel,
}: NotesGridProps) {
  const isTrash = view === "trash";
  const { notesSort } = usePreferences();
  const [sortBy, setSortBy] = useState<SortOption>(notesSort);
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  // Counts for the view tabs and the category filter
  const counts = useMemo(() => {
    const shared = allNotes.filter(isSharedWithMe);
    const live = allNotes.filter((n) => !n.trash && !isSharedWithMe(n));
    const byCategory: Record<string, number> = {};
    let uncategorised = 0;
    for (const n of live) {
      if (n.category) byCategory[n.category] = (byCategory[n.category] || 0) + 1;
      else uncategorised++;
    }
    return {
      notes: live.length,
      favorites: allNotes.filter((n) => !n.trash && n.favorite).length,
      shared: shared.length,
      trash: allNotes.length - live.length - shared.length,
      byCategory,
      uncategorised,
    };
  }, [allNotes]);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name)),
    [categories],
  );
  const categoryLabel =
    activeCategory === "__uncategorised" ? "Uncategorised" : activeCategory || "All categories";

  const viewTitle = getViewTitle(view, activeCategory);

  const sortLabel = sortOptionLabel(sortBy, "Oldest");

  // Filter notes based on current view
  const filteredNotes = useMemo(() => {
    let notes: Note[];
    if (view === "trash") {
      notes = allNotes.filter((n) => n.trash);
    } else if (view === "favorites") {
      notes = allNotes.filter((n) => !n.trash && n.favorite);
    } else if (view === "shared") {
      notes = allNotes.filter(isSharedWithMe);
    } else {
      notes = allNotes.filter((n) => !n.trash && !isSharedWithMe(n));
    }

    // Further filter by category if active
    if (
      activeCategory &&
      activeCategory !== "__uncategorised" &&
      view === "notes"
    ) {
      notes = notes.filter((n) => n.category === activeCategory);
    } else if (activeCategory === "__uncategorised" && view === "notes") {
      notes = notes.filter((n) => !n.category);
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      notes = notes.filter(
        (n) =>
          (n.title || "").toLowerCase().includes(q) ||
          (n.content || "")
            .replace(/<[^>]*>/g, " ")
            .toLowerCase()
            .includes(q),
      );
    }

    // Apply sorting
    return [...notes].sort((a, b) => {
      if (sortBy === "title")
        return (a.title || "").localeCompare(b.title || "");
      if (sortBy === "oldest")
        return (
          new Date(a.lastUpdatedDate).getTime() -
          new Date(b.lastUpdatedDate).getTime()
        );
      return (
        new Date(b.lastUpdatedDate).getTime() -
        new Date(a.lastUpdatedDate).getTime()
      );
    });
  }, [allNotes, view, activeCategory, sortBy, searchQuery]);

  const renderEmptyState = () => {
    if (loadFailed && allNotes.length === 0) {
      return (
        <EmptyState
          icon={RefreshCw}
          title="Couldn't load your notes"
          description="Check your connection and try again. Nothing is lost."
          action={
            <button onClick={() => void refresh()} disabled={refreshing} className={btnPrimary}>
              Try again
            </button>
          }
        />
      );
    }
    if (searchQuery.trim()) {
      return (
        <EmptyState
          icon={Search}
          title="No notes found"
          description={`Nothing matches “${searchQuery.trim()}”. Try a different search.`}
        />
      );
    }
    if (isTrash) {
      return (
        <EmptyState
          icon={Trash2}
          title="Trash is empty"
          description="Notes you delete show up here. You can restore them or delete them for good."
        />
      );
    }
    if (view === "shared") {
      return (
        <EmptyState
          icon={Users}
          title="Nothing shared with you yet"
          description="When someone shares a note with your email, it shows up here."
        />
      );
    }
    if (view === "favorites") {
      return (
        <EmptyState
          icon={Star}
          title="No favourite notes"
          description="Star a note to keep it here."
        />
      );
    }
    return (
      <EmptyState
        icon={FileText}
        title={activeCategory ? "No notes in this category" : "No notes yet"}
        description={"Write down ideas, links and to\u2011dos. Notes save as you type."}
        action={
          <button onClick={onCreateNote} data-tour="notes-empty" className={btnPrimary}>
            <Plus className="h-4 w-4" />
            New note
          </button>
        }
      />
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto bg-transparent">
      {/* Same column as every other app page (see DashboardLayout) */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-2 sm:px-6 sm:py-4 lg:px-4">
        <div className="mt-2 sm:mt-4">
          <PageHeader
            title={viewTitle}
            // Phone: the count sits under the title. Wider: it sits beside the sort control and
            // reads as one line with it: "3 notes · sorted by [Recent]"
            subtitle={<>{filteredNotes.length} {filteredNotes.length === 1 ? "note" : "notes"}</>}
            wideSubtitle={
              <>
                {filteredNotes.length} {filteredNotes.length === 1 ? "note" : "notes"}
                {!isTrash && <span className="hidden md:inline"> · sorted by</span>}
              </>
            }
            actions={
              <>
                {/* Sort dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setShowSortMenu((s) => !s)}
                    className="flex h-9 items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 px-3.5 sm:-ml-4 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    title="Sort by"
                    aria-label={`Sort by: ${sortLabel}`}
                  >
                    <ArrowUpDown size={16} />
                    <span className="hidden sm:inline">{sortLabel}</span>
                    <ChevronDown size={13} className="hidden sm:block" />
                  </button>
                  {showSortMenu && (
                    <>
                      <div
                        className="fixed inset-0 left-[var(--shell-left)] z-10"
                        aria-hidden="true"
                        onClick={() => setShowSortMenu(false)}
                      />
                      <div className="absolute right-0 top-full mt-1 z-20 min-w-[150px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg py-1 rounded-lg">
                        {(["recent", "title", "oldest"] as SortOption[]).map(
                          (opt) => (
                            <button
                              key={opt}
                              onClick={() => {
                                setSortBy(opt);
                                setShowSortMenu(false);
                              }}
                              className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                                sortBy === opt
                                  ? "text-gray-900 dark:text-white font-medium"
                                  : "text-gray-600 dark:text-gray-400"
                              }`}
                            >
                              {sortOptionLabel(opt, "Oldest first")}
                            </button>
                          ),
                        )}
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  disabled={refreshing}
                  className={`${btnIcon} h-9 w-9`}
                  title="Refresh notes"
                  aria-label="Refresh notes"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                </button>
                {isTrash && filteredNotes.length > 0 && (
                  <button
                    onClick={onEmptyTrash}
                    className="flex h-9 items-center gap-1.5 text-sm font-medium text-red-500 hover:text-red-600 px-3.5 rounded-lg border border-red-200 dark:border-red-900/40 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors"
                  >
                    <Trash2 size={16} />
                    Empty Trash
                  </button>
                )}
                {!isTrash && (
                  <button
                    onClick={onCreateNote}
                    aria-label="New note"
                    data-tour="note-new"
                    className="flex h-9 items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:text-gray-900 dark:hover:text-white px-3.5 rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-surface hover:bg-gray-50 dark:hover:bg-raised transition-colors"
                  >
                    <Plus size={16} />
                    <span className="hidden sm:inline">New note</span>
                  </button>
                )}
              </>
            }
          />

          {/* One row while the search box keeps a usable width, else it moves to a second one */}
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
            {/* Views: the same gliding switcher as Goals and Inbox */}
            <SlidingTabs
              size="sm"
              className="md:w-auto"
              dense
              layoutId="notes-view"
              active={view}
              onChange={onChangeView}
              tabs={[
                { id: "notes", label: "All", icon: <FileText className={tabIcon} />, badge: <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{counts.notes}</span> },
                { id: "favorites", label: "Favourites", icon: <Star className={tabIcon} />, badge: counts.favorites ? <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{counts.favorites}</span> : undefined },
                { id: "shared", label: "Shared", icon: <Users className={tabIcon} />, badge: counts.shared ? <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{counts.shared}</span> : undefined },
                { id: "trash", label: "Trash", icon: <Trash2 className={`${tabIcon} text-red-500 dark:text-red-400`} />, badge: counts.trash ? <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{counts.trash}</span> : undefined },
              ]}
            />

            <div className="flex flex-1 items-center gap-2">
              {/* Search */}
              <label className="flex h-9 min-w-0 md:min-w-[8.75rem] sm:h-10 flex-1 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 transition-colors focus-within:border-gray-400 dark:border-white/10 dark:bg-surface dark:focus-within:border-white/25">
                <Search size={15} className="shrink-0 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search notes…"
                  className="w-0 min-w-0 flex-1 !bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
                />
              </label>

              {/* Category filter */}
              {view === "notes" && (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCategoryMenu((o) => !o)}
                    className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 sm:h-10 text-sm transition-colors ${
                      activeCategory
                        ? "border-gray-300 bg-gray-100 text-gray-900 dark:border-white/20 dark:bg-white/[0.08] dark:text-white"
                        : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:bg-surface dark:text-gray-300 dark:hover:bg-raised"
                    }`}
                  >
                    <FolderOpen size={15} className="shrink-0 text-gray-400" />
                    <span className="max-w-[9rem] truncate">{categoryLabel}</span>
                    <ChevronDown size={13} className="shrink-0 text-gray-400" />
                  </button>
                  {showCategoryMenu && (
                    <>
                      <div className="fixed inset-0 left-[var(--shell-left)] z-10" aria-hidden="true" onClick={() => setShowCategoryMenu(false)} />
                      <div className="absolute right-0 top-full z-20 mt-1.5 max-h-80 w-60 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-surface">
                        {[
                          { key: null as string | null, label: "All categories", count: counts.notes },
                          ...(counts.uncategorised ? [{ key: "__uncategorised", label: "Uncategorised", count: counts.uncategorised }] : []),
                          ...sortedCategories.map((c) => ({ key: c.name, label: c.name, count: counts.byCategory[c.name] || 0 })),
                        ].map((opt) => (
                          <button
                            key={opt.key ?? "__all"}
                            type="button"
                            onClick={() => {
                              onSelectCategory(opt.key);
                              setShowCategoryMenu(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/[0.06]"
                          >
                            <span className="flex-1 truncate">{opt.label}</span>
                            <span className="text-xs tabular-nums text-gray-400">{opt.count}</span>
                            {activeCategory === opt.key && <Check size={14} className="text-emerald-500" />}
                          </button>
                        ))}
                        <div className="my-1 h-px bg-gray-100 dark:bg-white/[0.06]" />
                        <button
                          type="button"
                          onClick={() => {
                            setShowCategoryMenu(false);
                            onOpenPanel();
                          }}
                          className="w-full rounded-md px-2.5 py-2 text-left text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                        >
                          Manage categories…
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Grid */}
        <div
          className={`flex-1 pt-4 sm:pt-6 ${filteredNotes.length === 0 ? "flex items-center justify-center" : ""}`}
        >
          {filteredNotes.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {/* New note card: not among binned notes or other people's */}
              {!isTrash && view !== "shared" && (
                <button
                  onClick={onCreateNote}
                  className="group flex flex-col items-center justify-center h-48 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-500 transition-all hover:bg-gray-50 dark:hover:bg-gray-800/30"
                >
                  <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center group-hover:bg-gray-200 dark:group-hover:bg-gray-700 transition-colors">
                    <Plus
                      size={20}
                      className="text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300"
                    />
                  </div>
                  <span className="text-sm text-gray-500 group-hover:text-gray-700 dark:text-gray-400 dark:group-hover:text-gray-200 mt-2.5 font-medium transition-colors">
                    New note
                  </span>
                </button>
              )}

              {/* Note cards */}
              {filteredNotes.map((note) => {
                const preview = getPreview(note.content);
                const shared = isSharedWithMe(note);
                const viewOnlySuffix = note.role === "viewer" ? ", view only" : "";
                return (
                  <div
                    key={note._id}
                    data-tour="note"
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectNote(note._id)}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        onSelectNote(note._id);
                      }
                    }}
                    className="group relative flex flex-col h-48 rounded-xl border border-gray-300 dark:border-gray-700/60 bg-white dark:bg-surface shadow-sm dark:shadow-none hover:border-gray-400 dark:hover:border-gray-600 hover:shadow-md hover:shadow-gray-200/80 dark:hover:shadow-black/30 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer overflow-hidden"
                  >
                    {/* Document icon header */}
                    <div className="flex items-center gap-2.5 px-4 pt-4 pb-2 flex-shrink-0">
                      <div className="w-8 h-9 rounded bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                        <FileText
                          size={16}
                          className="text-gray-400 dark:text-gray-500"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate leading-tight">
                          {note.title || "Untitled"}
                        </h3>
                        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5 tabular-nums">
                          {formatDate(note.lastUpdatedDate)}
                        </p>
                      </div>
                    </div>

                    {/* Preview text */}
                    <div className="flex-1 px-4 overflow-hidden">
                      <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-500 line-clamp-4">
                        {preview || "Empty note"}
                      </p>
                    </div>

                    {/* Bottom bar: category + fav + trash actions */}
                    <div className="flex min-h-[2.5rem] items-center justify-between px-4 py-2 flex-shrink-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {note.category && (
                          <span className="truncate text-[11px] px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded-md font-medium">
                            {note.category}
                          </span>
                        )}
                        {(shared || !!note.sharedCount || !!note.linkRole) && !isTrash && (
                          <span
                            className="flex min-w-0 items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500"
                            title={
                              shared
                                ? `Shared by ${note.owner?.name || "someone"}${viewOnlySuffix}`
                                : sharingSummary(note)
                            }
                          >
                            {!shared && note.linkRole ? <Globe size={12} className="shrink-0" /> : <Users size={12} className="shrink-0" />}
                            <span className="truncate tabular-nums">
                              {shared ? note.owner?.name || "Shared" : note.sharedCount || "Anyone"}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5">
                        {isTrash ? (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onRestoreNote(note._id);
                              }}
                              className="p-1 text-gray-400 hover:text-gray-900 dark:hover:text-white rounded transition-colors"
                              title="Restore"
                            >
                              <RotateCcw size={14} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteNote(note._id);
                              }}
                              className="p-1 text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300 rounded transition-colors"
                              title="Delete permanently"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="hidden sm:block">
                              {note.favorite && (
                                <Star
                                  size={13}
                                  className="text-yellow-500 fill-yellow-500 flex-shrink-0"
                                />
                              )}
                            </div>
                            <div className="flex sm:hidden items-center gap-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite(note._id);
                                }}
                                className="p-1 text-gray-400 hover:text-yellow-500 rounded transition-colors"
                                title={
                                  note.favorite
                                    ? "Remove from favourites"
                                    : "Add to favourites"
                                }
                              >
                                <Star
                                  size={14}
                                  className={
                                    note.favorite
                                      ? "fill-yellow-500 text-yellow-500"
                                      : ""
                                  }
                                />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onTrashNote(note._id);
                                }}
                                className="p-1 text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300 rounded transition-colors"
                                title={shared ? "Remove from your notes" : "Move to trash"}
                              >
                                {shared ? <LogOut size={14} /> : <Trash2 size={14} />}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Hover actions (non-trash only) */}
                    {!isTrash && (
                      <div className="absolute top-2 right-2 hidden sm:group-hover:flex items-center gap-0.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-sm px-0.5 py-0.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(note._id);
                          }}
                          className="p-1 text-gray-400 hover:text-yellow-500 rounded transition-colors"
                          title={
                            note.favorite
                              ? "Remove from favourites"
                              : "Add to favourites"
                          }
                        >
                          <Star
                            size={14}
                            className={
                              note.favorite
                                ? "fill-yellow-500 text-yellow-500"
                                : ""
                            }
                          />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onTrashNote(note._id);
                          }}
                          className="p-1 text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300 rounded transition-colors"
                          title={shared ? "Remove from your notes" : "Move to trash"}
                        >
                          {shared ? <LogOut size={14} /> : <Trash2 size={14} />}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
