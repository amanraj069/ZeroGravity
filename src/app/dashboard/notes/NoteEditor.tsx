"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isSharedWithMe, Note, NoteCategory, noteErrorText, NotesApiError, sharingSummary, uploadNoteImage } from "@/services/notesService";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import { TableMenu } from "./components/TableToolbar";
import LinkBubble from "./components/LinkBubble";

import PersonPicture from "./components/PersonPicture";
import ShareNoteModal from "./ShareNoteModal";
import { noteExtensions } from "./extensions";
import { ownUploads } from "./extensions/ownUploads";
import { useLiveNote } from "@/hooks/useLiveNote";
import { useToast } from "@/contexts/ToastContext";
import {
  Star,
  Trash2,
  PanelLeftClose,
  PanelLeft,
  ChevronLeft,
  Loader2,
  Check,
  Bold,
  Italic,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Link,
  Image,
  Quote,
  Heading1,
  Heading2,
  Heading3,
  Minus,
  CheckSquare,
  Table,
  Underline as UnderlineIcon,
  Highlighter,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  RemoveFormatting,
  ChevronDown,
  Type,
  Palette,
  ALargeSmall,
  CodeXml,
  Plus,
  X,
  FolderOpen,
  Globe,
  Undo2,
  Redo2,
  Superscript as SuperscriptIcon,
  Subscript as SubscriptIcon,
  RefreshCw,
  LogOut,
  UserPlus,
} from "lucide-react";

// ─── Line spacing options ───────────────────────────────────
const LINE_SPACING_OPTIONS = [
  { label: "1.0", value: "1" },
  { label: "1.15", value: "1.15" },
  { label: "1.5", value: "1.5" },
  { label: "2.0", value: "2" },
  { label: "2.5", value: "2.5" },
  { label: "3.0", value: "3" },
];

// ─── Font sizes (px). 14 is the note's normal text size. ────
const FONT_SIZES = [10, 11, 12, 14, 16, 18, 20, 24, 30, 36];
const DEFAULT_FONT_SIZE = 14;
/** Rendered size of each heading level in the editor (prose-sm) */
const HEADING_SIZES: Record<number, number> = { 1: 30, 2: 20, 3: 18 };

// ─── Highlight colours ──────────────────────────────────────
const HIGHLIGHT_COLORS = [
  { name: "Yellow", color: "rgba(254, 240, 138, 0.4)" },
  { name: "Green", color: "rgba(187, 247, 208, 0.4)" },
  { name: "Blue", color: "rgba(191, 219, 254, 0.45)" },
  { name: "Pink", color: "rgba(254, 205, 211, 0.45)" },
  { name: "Purple", color: "rgba(233, 213, 255, 0.45)" },
  { name: "Orange", color: "rgba(254, 215, 170, 0.45)" },
  { name: "Red", color: "rgba(254, 202, 202, 0.45)" },
  { name: "Cyan", color: "rgba(165, 243, 252, 0.4)" },
];

const TEXT_COLORS = [
  { name: "Default", color: "" },
  { name: "Red", color: "#ef4444" },
  { name: "Orange", color: "#f97316" },
  { name: "Yellow", color: "#eab308" },
  { name: "Green", color: "#22c55e" },
  { name: "Blue", color: "#3b82f6" },
  { name: "Purple", color: "#a855f7" },
  { name: "Pink", color: "#ec4899" },
  { name: "Gray", color: "#6b7280" },
];



/** Google Docs' "Clear formatting" (⌘\): drop text styles, alignment and spacing; headings
 *  become normal text, lists stay lists. */
function clearFormatting(ed: Editor) {
  ed.chain()
    .focus()
    .unsetAllMarks()
    .unsetTextAlign()
    .unsetLineHeight()
    .command(({ tr, state }) => {
      const { from, to } = tr.selection;
      tr.doc.nodesBetween(from, to, (node, pos) => {
        if (node.type.name === "heading") {
          tr.setNodeMarkup(pos, state.schema.nodes.paragraph);
        }
      });
      return true;
    })
    .run();
}

interface NoteEditorProps {
  /** Mounted fresh for each note (keyed by its id) */
  note: Note;
  onChange: (id: string, changes: Partial<Note>) => void;
  onToggleFavorite: (id: string) => void;
  onTrashNote: (id: string) => void;
  onDownloadNote: (id: string, format: "pdf" | "docx") => void;
  saving: boolean;
  /** The last save failed; it is retried automatically */
  saveFailed?: boolean;
  /** The text changed in the live document, which saves itself. `mine`: typed in this tab. */
  onLiveContent: (id: string, html: string, mine: boolean) => void;
  /** Whether the live document (rather than the saved text) is what the editor shows */
  onLiveChange: (id: string, live: boolean) => void;
  /** True when every edit to the note made here has been saved */
  isSaved: (id: string) => boolean;
  /** Fetch the note again, after saving what is typed */
  onRefresh: (id: string) => Promise<void>;
  /** The note can't be opened any more: deleted, or no longer shared */
  onGone: (id: string) => void;
  /** Who can open the note was changed here */
  onSharing: (id: string, sharing: Pick<Note, "sharedCount" | "linkRole">) => void;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
  /** Back to the list the note was opened from */
  onBack: () => void;
  /** Says where back goes, e.g. "Back to Favourites" */
  backLabel: string;
  categories: NoteCategory[];
  isTrash: boolean;
  allNotes: Note[];
  /** Resolves to false when it couldn't be made */
  onCreateCategory: (name: string) => Promise<boolean>;
  /** Signed out, reading a note by its link: there are no lists to go back to */
  guest?: boolean;
}

export default function NoteEditor({
  note,
  onChange,
  onToggleFavorite,
  onTrashNote,
  saving,
  saveFailed = false,
  onLiveContent,
  onLiveChange,
  isSaved,
  onRefresh,
  onGone,
  onSharing,
  onToggleSidebar,
  sidebarOpen,
  onBack,
  backLabel,
  categories,
  isTrash,
  allNotes,
  onCreateCategory,
  guest = false,
}: NoteEditorProps) {
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [addingCatInEditor, setAddingCatInEditor] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [showTextColorPicker, setShowTextColorPicker] = useState(false);
  const [pickerPos, setPickerPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const [textColorPos, setTextColorPos] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 0 });
  const [showLineSpacing, setShowLineSpacing] = useState(false);
  const [lineSpacingPos, setLineSpacingPos] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 0 });
  const [titleError, setTitleError] = useState<string | null>(null);
  const [prevTitle, setPrevTitle] = useState<string>("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [tablePos, setTablePos] = useState({ top: 0, left: 0 });
  const tableRef = useRef<HTMLDivElement>(null);
  const [hoveredTableGrid, setHoveredTableGrid] = useState({ rows: 0, cols: 0 });
  // Table actions menu: opened from the table button or by right-clicking a cell
  const [tableMenuAt, setTableMenuAt] = useState<{ top: number; left: number } | null>(null);
  const [showFontSize, setShowFontSize] = useState(false);
  const [fontSizePos, setFontSizePos] = useState({ top: 0, left: 0 });
  const fontSizeRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  const [showVerticalAlign, setShowVerticalAlign] = useState(false);
  const [verticalAlignPos, setVerticalAlignPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const verticalAlignRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const textColorRef = useRef<HTMLDivElement>(null);
  const lineSpacingRef = useRef<HTMLDivElement>(null);
  const titleErrorTimerRef = useRef<NodeJS.Timeout | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Bumped to open the link form (toolbar button, ⌘K)
  const [linkEditRequest, setLinkEditRequest] = useState(0);
  // Editor props are created once; they read the current editor through this ref
  const editorRef = useRef<Editor | null>(null);
  const uploadRef = useRef<(file: File) => Promise<void>>(async () => {});
  const [showShare, setShowShare] = useState(false);
  const [refreshing, setRefreshing] = useState<"no" | "yes" | "done">("no");

  // ─── Live editing ─────────────────────────────────────────
  const sharedWithMe = isSharedWithMe(note);
  const live = useLiveNote(note._id, !isTrash, {
    onHtml: (html, mine) => onLiveContent(note._id, html, mine),
    onError: (message) => showToast(message, "error"),
    isIdle: () => isSaved(note._id),
  });
  const { doc, awareness, mode } = live;
  const role = live.role ?? note.role ?? "owner";
  const canEdit = !isTrash && role !== "viewer";
  /** Typing waits a moment while the live document loads, so nothing is typed into a stale copy */
  const canType = canEdit && (mode === "plain" || (mode === "live" && !!doc));
  // A click into the note while it was still loading: the cursor goes there once it can
  const focusWhenReady = useRef<number | "start" | null>(null);

  useEffect(() => {
    onLiveChange(note._id, !!doc);
    return () => onLiveChange(note._id, false);
  }, [note._id, doc, onLiveChange]);

  useEffect(() => {
    if (mode === "gone") onGone(note._id);
  }, [mode, note._id, onGone]);

  // Only worth saying when it lasts: a phone switching networks is back within a second or two
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (live.online) return setOffline(false);
    const t = setTimeout(() => setOffline(true), 2500);
    return () => clearTimeout(t);
  }, [live.online]);

  const editor = useEditor({
    extensions: noteExtensions(doc && awareness ? { doc, awareness, me: live.me } : undefined),
    editable: canType,
    // The live document brings its own text
    ...(doc ? {} : { content: note.content }),
    onUpdate: ({ editor: ed }) => {
      if (mode === "plain" && canType) onChange(note._id, { content: ed.getHTML() });
    },
    editorProps: {
      attributes: {
        class:
          "prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-full px-6 py-4 " +
          "prose-headings:font-semibold prose-a:text-blue-500 prose-img:rounded-lg " +
          "prose-pre:bg-gray-100 dark:prose-pre:bg-gray-800 prose-code:text-sm " +
          "prose-code:before:content-none prose-code:after:content-none " +
          "prose-table:border-collapse prose-td:border prose-td:border-gray-300 dark:prose-td:border-gray-600 prose-td:p-2 " +
          "prose-th:border prose-th:border-gray-300 dark:prose-th:border-gray-600 prose-th:p-2 prose-th:bg-gray-100 dark:prose-th:bg-gray-800",
      },
      handleKeyDown: (_view, event) => {
        const ed = editorRef.current;
        if (!ed) return false;
        const mod = event.metaKey || event.ctrlKey;

        // ⌘K — insert or edit a link
        if (mod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") {
          event.preventDefault();
          setLinkEditRequest((n) => n + 1);
          return true;
        }
        // ⌘. superscript, ⌘, subscript (as in Google Docs)
        if (mod && !event.shiftKey && !event.altKey && (event.key === "." || event.key === ",")) {
          event.preventDefault();
          if (event.key === ".") ed.chain().focus().toggleSuperscript().run();
          else ed.chain().focus().toggleSubscript().run();
          return true;
        }
        // ⌘\ — clear formatting
        if (mod && event.key === "\\") {
          event.preventDefault();
          clearFormatting(ed);
          return true;
        }

        // The list item type the cursor is in (task items and bullets nest differently)
        let itemType: "taskItem" | "listItem" | null = null;
        if (ed.isActive("taskItem")) {
          itemType = "taskItem";
        } else if (ed.isActive("listItem")) {
          itemType = "listItem";
        }

        if (event.key === "Backspace" && itemType) {
          const { selection } = ed.state;
          if (
            selection.empty &&
            selection.$anchor.parentOffset === 0 &&
            selection.$anchor.parent.textContent.length === 0
          ) {
            event.preventDefault();
            ed.chain().focus().liftListItem(itemType).run();
            return true;
          }
        }

        if (event.key === "Tab" && !mod && !event.altKey) {
          if (itemType) {
            event.preventDefault();
            if (event.shiftKey) ed.chain().focus().liftListItem(itemType).run();
            else ed.chain().focus().sinkListItem(itemType).run();
            // Keep focus in the note even when the item can't move further
            return true;
          }
          // Tables move between cells, code blocks indent: let their own keymaps run
          if (ed.isActive("table") || ed.isActive("codeBlock")) return false;
          event.preventDefault();
          if (!event.shiftKey) {
            ed.chain().focus().insertContent("\u00A0\u00A0\u00A0\u00A0").run();
          }
          return true;
        }
        return false;
      },
      handleClick: (_view, _pos, event) => {
        // ⌘/Ctrl-click on a link opens it in a new tab
        if (!(event.metaKey || event.ctrlKey)) return false;
        const a = (event.target as HTMLElement | null)?.closest?.("a");
        const href = a?.getAttribute("href");
        if (!href) return false;
        window.open(href, "_blank", "noopener,noreferrer");
        return true;
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            event.preventDefault();
            const file = item.getAsFile();
            if (file) void uploadRef.current(file);
            return true;
          }
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFile = Array.from(files).find((f) =>
          f.type.startsWith("image/"),
        );
        if (imageFile) {
          event.preventDefault();
          void uploadRef.current(imageFile);
          return true;
        }
        return false;
      },
    },
    immediatelyRender: false,
    // Re-render on every transaction so toolbar buttons follow the cursor (bold, lists, …)
    shouldRerenderOnTransaction: true,
    // A new editor when the note turns live (or back): the document is part of how it is built
  }, [doc]);
  editorRef.current = editor;

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(canType, false);
    if (canType && focusWhenReady.current !== null) {
      editor.commands.focus(focusWhenReady.current);
      focusWhenReady.current = null;
    }
  }, [editor, canType]);

  // The saved text was fetched again and had changed somewhere else
  useEffect(() => {
    if (!note.loadedAt || doc || !editor || editor.isDestroyed) return;
    editor.commands.setContent(note.content, { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.loadedAt]);

  const refresh = async () => {
    if (refreshing === "yes") return;
    setRefreshing("yes");
    try {
      await Promise.all([doc ? live.refresh() : undefined, onRefresh(note._id)]);
      setRefreshing("done");
      setTimeout(() => setRefreshing("no"), 1400);
    } catch (err) {
      setRefreshing("no");
      if (err instanceof NotesApiError && err.status === 404) return onGone(note._id);
      showToast("Couldn't refresh. Check your connection.", "error");
    }
  };

  // Track previous title for duplicate detection
  useEffect(() => {
    setPrevTitle(note.title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?._id]);

  // Handle title changes with duplicate detection
  const handleTitleChange = useCallback(
    (newTitle: string) => {
      // Allow typing freely - save optimistically
      onChange(note._id, { title: newTitle });
    },
    [note, onChange],
  );

  // On blur: check for duplicates and revert if needed
  const handleTitleBlur = useCallback(() => {
    const trimmed = note.title.trim();
    if (trimmed === "") return; // Allow empty
    // Your own notes need different names; whose names someone else's note may clash with isn't known
    const duplicate =
      !sharedWithMe &&
      allNotes.find((n) => n._id !== note._id && !isSharedWithMe(n) && n.title.trim() === trimmed);
    if (duplicate) {
      setTitleError("A note with this name already exists");
      if (titleErrorTimerRef.current) clearTimeout(titleErrorTimerRef.current);
      titleErrorTimerRef.current = setTimeout(() => setTitleError(null), 2500);
      onChange(note._id, { title: prevTitle });
    } else {
      setPrevTitle(trimmed);
    }
  }, [note, allNotes, prevTitle, onChange, sharedWithMe]);

  // Close pickers on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        highlightRef.current &&
        !highlightRef.current.contains(e.target as Node)
      ) {
        setShowHighlightPicker(false);
      }
      if (
        textColorRef.current &&
        !textColorRef.current.contains(e.target as Node)
      ) {
        setShowTextColorPicker(false);
      }
      if (
        lineSpacingRef.current &&
        !lineSpacingRef.current.contains(e.target as Node)
      ) {
        setShowLineSpacing(false);
      }

      if (
        tableRef.current &&
        !tableRef.current.contains(e.target as Node)
      ) {
        setShowTablePicker(false);
      }
      if (
        fontSizeRef.current &&
        !fontSizeRef.current.contains(e.target as Node)
      ) {
        setShowFontSize(false);
      }
      if (
        verticalAlignRef.current &&
        !verticalAlignRef.current.contains(e.target as Node)
      ) {
        setShowVerticalAlign(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Shows the picture straight away from this device, then swaps in its address once uploaded.
  // The note may turn live meanwhile, so the editor is looked up each time.
  const handleImageUpload = useCallback(
    async (file: File) => {
      if (!editorRef.current?.isEditable || !file.type.startsWith("image/")) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast("Images must be smaller than 5 MB.", "error");
        return;
      }

      const localUrl = URL.createObjectURL(file);
      ownUploads.add(localUrl);
      editorRef.current.chain().focus().setImage({ src: localUrl, uploading: true } as unknown as { src: string }).run();
      setUploadingImage(true);

      // Change the picture's place in the note; not a step Undo should stop at
      const replaceLocal = (url: string | null) =>
        editorRef.current?.commands.command(({ tr }) => {
          tr.setMeta("addToHistory", false);
          let found = false;
          tr.doc.descendants((node, pos) => {
            if (found || node.type.name !== "image" || node.attrs.src !== localUrl) return !found;
            if (url) tr.setNodeMarkup(pos, undefined, { ...node.attrs, src: url, uploading: false });
            else tr.delete(pos, pos + node.nodeSize);
            found = true;
            return false;
          });
          return found;
        });

      try {
        const { url } = await uploadNoteImage(file);
        replaceLocal(url);
      } catch (err) {
        console.error("Couldn't upload an image:", err);
        showToast(noteErrorText(err, "Couldn't upload the image. Please try again."), "error");
        replaceLocal(null);
      } finally {
        setUploadingImage(false);
        ownUploads.delete(localUrl);
        URL.revokeObjectURL(localUrl);
      }
    },
    [showToast],
  );
  uploadRef.current = handleImageUpload;

  const addLink = useCallback(() => {
    setLinkEditRequest((n) => n + 1);
  }, []);

  const addImage = useCallback(() => {
    if (!editor) return;
    // Open file picker for local images
    imageInputRef.current?.click();
  }, [editor]);

  const handleImageFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void handleImageUpload(file);
      // Reset input so same file can be re-selected
      e.target.value = "";
    },
    [handleImageUpload],
  );



  const insertCodeBlock = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().toggleCodeBlock({ language: "cpp" }).run();
  }, [editor]);



  // Word / char count
  const text = editor?.getText() || "";
  const charCount = text.length;
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  // ─── Toolbar ──────────────────────────────────────────────
  type TBBtn =
    | { type: "divider" }
    | { type: "highlight-picker" }
    | { type: "text-color-picker" }
    | { type: "line-spacing-picker" }
    | { type: "vertical-align-picker" }
    | { type: "table-picker" }
    | { type: "font-size-picker" }
    | {
        icon: React.ComponentType<{ size: number }>;
        action: () => void;
        title: string;
        isActive?: boolean;
        disabled?: boolean;
      };

  const toolbarButtons: TBBtn[] = useMemo(() => {
    if (!editor) return [];
    return [
      {
        icon: Undo2,
        action: () => editor.chain().focus().undo().run(),
        title: "Undo (⌘Z)",
        disabled: !editor.can().undo(),
      },
      {
        icon: Redo2,
        action: () => editor.chain().focus().redo().run(),
        title: "Redo (⇧⌘Z)",
        disabled: !editor.can().redo(),
      },
      { type: "divider" as const },
      { type: "font-size-picker" as const },
      { type: "divider" as const },
      {
        icon: Bold,
        action: () => editor.chain().focus().toggleBold().run(),
        title: "Bold — Make text bold (⌘B)",
        isActive: editor.isActive("bold"),
      },
      {
        icon: Italic,
        action: () => editor.chain().focus().toggleItalic().run(),
        title: "Italic — Emphasize text (⌘I)",
        isActive: editor.isActive("italic"),
      },
      {
        icon: UnderlineIcon,
        action: () => editor.chain().focus().toggleUnderline().run(),
        title: "Underline — Underline text (⌘U)",
        isActive: editor.isActive("underline"),
      },
      {
        icon: Strikethrough,
        action: () => editor.chain().focus().toggleStrike().run(),
        title: "Strikethrough — Cross out text (⇧⌘S)",
        isActive: editor.isActive("strike"),
      },
      {
        icon: SuperscriptIcon,
        action: () => editor.chain().focus().toggleSuperscript().run(),
        title: "Superscript — Raise text, e.g. x² (⌘.)",
        isActive: editor.isActive("superscript"),
      },
      {
        icon: SubscriptIcon,
        action: () => editor.chain().focus().toggleSubscript().run(),
        title: "Subscript — Lower text, e.g. H₂O (⌘,)",
        isActive: editor.isActive("subscript"),
      },
      { type: "highlight-picker" as const },
      { type: "text-color-picker" as const },
      {
        icon: Code,
        action: () => editor.chain().focus().toggleCode().run(),
        title: "Inline code — Format as code snippet",
        isActive: editor.isActive("code"),
      },
      { type: "divider" as const },
      {
        icon: Heading1,
        action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
        title: "Heading 1 — Main section title",
        isActive: editor.isActive("heading", { level: 1 }),
      },
      {
        icon: Heading2,
        action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        title: "Heading 2 — Sub-section title",
        isActive: editor.isActive("heading", { level: 2 }),
      },
      {
        icon: Heading3,
        action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        title: "Heading 3 — Minor section title",
        isActive: editor.isActive("heading", { level: 3 }),
      },
      { type: "divider" as const },
      {
        icon: List,
        action: () => editor.chain().focus().toggleBulletList().run(),
        title: "Bullet list — Unordered list of items",
        isActive: editor.isActive("bulletList"),
      },
      {
        icon: ListOrdered,
        action: () => editor.chain().focus().toggleOrderedList().run(),
        title: "Numbered list — Ordered list of items",
        isActive: editor.isActive("orderedList"),
      },
      {
        icon: CheckSquare,
        action: () => editor.chain().focus().toggleTaskList().run(),
        title: "Task list — Checklist with checkboxes",
        isActive: editor.isActive("taskList"),
      },
      { type: "divider" as const },
      {
        icon: Quote,
        action: () => editor.chain().focus().toggleBlockquote().run(),
        title: "Blockquote — Indent as a quote",
        isActive: editor.isActive("blockquote"),
      },
      {
        icon: Minus,
        action: () => editor.chain().focus().setHorizontalRule().run(),
        title: "Horizontal rule — Visual divider line",
      },
      {
        icon: Link,
        action: addLink,
        title: "Link — Add or edit a hyperlink (⌘K)",
        isActive: editor.isActive("link"),
      },
      { icon: Image, action: addImage, title: "Image — Insert image from file" },
      { type: "table-picker" as const },
      {
        icon: CodeXml,
        action: insertCodeBlock,
        title: "Code block — Insert a code section with syntax highlighting",
        isActive: editor.isActive("codeBlock"),
      },
      { type: "divider" as const },
      {
        icon: AlignLeft,
        action: () => editor.chain().focus().setTextAlign("left").run(),
        title: "Align left — Left-align text",
        isActive: editor.isActive({ textAlign: "left" }),
      },
      {
        icon: AlignCenter,
        action: () => editor.chain().focus().setTextAlign("center").run(),
        title: "Align centre — Centre-align text",
        isActive: editor.isActive({ textAlign: "center" }),
      },
      {
        icon: AlignRight,
        action: () => editor.chain().focus().setTextAlign("right").run(),
        title: "Align right — Right-align text",
        isActive: editor.isActive({ textAlign: "right" }),
      },
      { type: "vertical-align-picker" as const },
      { type: "line-spacing-picker" as const },
      { type: "divider" as const },
      {
        icon: RemoveFormatting,
        action: () => clearFormatting(editor),
        title: "Clear formatting — Remove all styles from selected text (⌘\\)",
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, editor?.state]);

  const saveProblem = saveFailed || (offline && live.unsaved);
  const createCategoryHere = async () => {
    const name = newCatName.trim();
    if (!name) return;
    setNewCatName("");
    setAddingCatInEditor(false);
    setShowCategoryDropdown(false);
    if (await onCreateCategory(name)) onChange(note._id, { category: name });
  };

  // ─── Render ───────────────────────────────────────────────
  return (
    <div className="flex flex-col flex-1 h-full min-h-0">
      <input
        type="file"
        ref={imageInputRef}
        onChange={handleImageFileSelect}
        accept="image/*"
        className="hidden"
      />
      {/* Top toolbar */}
      <div className="flex items-center justify-between px-3 min-h-[42px] border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-panel flex-shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {/* Back to the list, then the notes panel: a tight pair, apart from the title */}
          {!guest && <div className="flex items-center flex-shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="group p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/[0.06] dark:hover:text-white rounded-md transition-colors"
              title={backLabel}
              aria-label={backLabel}
            >
              <ChevronLeft
                size={16}
                className="transition-transform duration-150 group-hover:-translate-x-px group-active:-translate-x-0.5"
              />
            </button>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/[0.06] dark:hover:text-white rounded-md transition-colors"
              title={sidebarOpen ? "Close notes panel" : "Browse notes and categories"}
              aria-label={sidebarOpen ? "Close notes panel" : "Browse notes and categories"}
            >
              {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
            </button>
          </div>}

          <div className="relative min-w-0 flex-1 pr-2">
            <input
              type="text"
              value={note.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              onFocus={() => setPrevTitle(note.title)}
              onBlur={handleTitleBlur}
              onKeyDown={(e) => {
                // Enter or ↓ moves from the title into the note, like a document
                if (e.key === "Enter" || e.key === "ArrowDown") {
                  e.preventDefault();
                  if (canType) editor?.commands.focus("start");
                  else focusWhenReady.current = "start";
                }
              }}
              className="text-sm font-medium bg-transparent text-gray-900 dark:text-white focus:outline-none border-none min-w-0 w-full text-ellipsis"
              placeholder="Untitled"
              aria-label="Note title"
              maxLength={500}
              disabled={!canEdit}
            />
            {titleError && (
              <span className="absolute left-0 top-full mt-0.5 text-[11px] text-red-500 font-medium whitespace-nowrap animate-pulse">
                {titleError}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {uploadingImage && (
            <span className="flex items-center gap-1 text-[11px] text-blue-400 mr-2">
              <Loader2 size={12} className="animate-spin" />
              <span className="hidden sm:inline">Uploading...</span>
            </span>
          )}
          {saveProblem ? (
            <span
              className="mr-1 text-[11px] text-red-500 dark:text-red-400 sm:mr-2"
              title="Your changes are kept here and will be saved when the connection is back"
            >
              Not saved<span className="hidden sm:inline">, retrying…</span>
            </span>
          ) : offline ? (
            <span className="mr-1 text-[11px] text-gray-400 sm:mr-2" title="Changes made elsewhere will show when the connection is back">
              Reconnecting…
            </span>
          ) : (saving || live.unsaved) && (
            <span className="mr-1 flex items-center gap-1 text-[11px] text-gray-400 sm:mr-2" title="Saving">
              <Loader2 size={12} className="animate-spin" />
              <span className="hidden sm:inline">Saving</span>
            </span>
          )}

          {/* Other people with this note open */}
          {live.people.length > 0 && (
            <div
              className="mr-1 flex items-center -space-x-1.5"
              title={`${live.people.map((p) => p.name).join(", ")} ${live.people.length === 1 ? "has" : "have"} this note open`}
            >
              {live.people.slice(0, 3).map((p) => (
                <PersonPicture key={p.userId} picture={p.picture} color={p.color} size={24} />
              ))}
              {live.people.length > 3 && (
                <span className="pl-2.5 text-[11px] tabular-nums text-gray-500 dark:text-gray-400">+{live.people.length - 3}</span>
              )}
            </div>
          )}

          {!isTrash && (
            <button
              type="button"
              onClick={() => void refresh()}
              className="p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/[0.06] dark:hover:text-white rounded-md transition-colors"
              title="Refresh this note"
              aria-label="Refresh this note"
            >
              {refreshing === "done" ? <Check size={15} /> : <RefreshCw size={15} className={refreshing === "yes" ? "animate-spin" : ""} />}
            </button>
          )}

          {!isTrash && !sharedWithMe && (
            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="flex items-center gap-1.5 rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
              title={sharingSummary(note) || "Share this note"}
              aria-label="Share this note"
            >
              {note.linkRole ? <Globe size={15} /> : <UserPlus size={15} />}
              <span className="hidden text-xs font-medium sm:inline">Share</span>
              {!!note.sharedCount && <span className="text-xs tabular-nums">{note.sharedCount}</span>}
            </button>
          )}

          {!isTrash && !sharedWithMe && (
            <div className="relative">
              <button
                onClick={() => setShowCategoryDropdown((s) => !s)}
                className={`flex items-center gap-1 px-2 py-1 text-[11px] border rounded transition-colors ${
                  note.category
                    ? "border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                    : "border-gray-200 dark:border-gray-700 text-gray-400"
                } hover:border-gray-400 dark:hover:border-gray-500`}
                title={note.category || "No category"}
              >
                <FolderOpen size={11} />
                <span className="hidden max-w-[80px] truncate sm:inline">
                  {note.category || "—"}
                </span>
              </button>
              {showCategoryDropdown && (
                <>
                  <div
                    role="presentation"
                    className="fixed inset-0 left-[var(--shell-left)] z-10"
                    onClick={() => setShowCategoryDropdown(false)}
                  />
                  <div className="absolute right-0 top-full mt-1 z-20 min-w-[140px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg py-1 rounded-md">
                    <button
                      onClick={() => {
                        onChange(note._id, {
                          category: null,
                        });
                        setShowCategoryDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      No category
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat._id}
                        onClick={() => {
                          onChange(note._id, { category: cat.name });
                          setShowCategoryDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-gray-100 dark:hover:bg-gray-700 ${
                          note.category === cat.name
                            ? "text-gray-900 dark:text-white font-medium"
                            : "text-gray-700 dark:text-gray-300"
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                    <div className="border-t border-gray-200 dark:border-gray-700 mt-1 pt-1">
                      {addingCatInEditor ? (
                        <div className="flex items-center gap-1 px-2 py-1">
                          <input
                            type="text"
                            value={newCatName}
                            onChange={(e) => setNewCatName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void createCategoryHere();
                              if (e.key === "Escape") {
                                setNewCatName("");
                                setAddingCatInEditor(false);
                              }
                            }}
                            autoFocus
                            placeholder="Category name"
                            className="flex-1 min-w-0 text-xs px-2 py-1 bg-white dark:bg-raised border border-gray-300 dark:border-gray-600 rounded text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                          />
                          <button
                            onClick={() => void createCategoryHere()}
                            className="p-1 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            onClick={() => {
                              setNewCatName("");
                              setAddingCatInEditor(false);
                            }}
                            className="p-1 text-gray-400 hover:text-gray-600"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setAddingCatInEditor(true)}
                          className="w-full text-left px-3 py-1.5 text-xs text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 flex items-center gap-1.5"
                        >
                          <Plus size={12} />
                          New category
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Not on a note opened by its link: that one isn't in your lists */}
          {!isTrash && !note.viaLink && (
            <button
              onClick={() => onToggleFavorite(note._id)}
              className="p-1.5 text-gray-400 hover:text-yellow-500 rounded transition-colors"
              title={
                note.favorite ? "Remove from favourites" : "Add to favourites"
              }
            >
              <Star
                size={15}
                className={
                  note.favorite ? "fill-yellow-500 text-yellow-500" : ""
                }
              />
            </button>
          )}

          {/* <div className="relative" ref={downloadRef}>
            <button
              onClick={() => setShowDownloadDropdown((s) => !s)}
              className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded transition-colors"
              title="Download note"
            >
              <Download size={15} />
            </button>
            {showDownloadDropdown && (
              <div className="absolute right-0 top-full mt-1 z-20 w-32 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg py-1 rounded-md">
                <button
                  onClick={() => {
                    onDownloadNote(note._id, "pdf");
                    setShowDownloadDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  Download PDF
                </button>
                <button
                  onClick={() => {
                    onDownloadNote(note._id, "docx");
                    setShowDownloadDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  Download DOCX
                </button>
              </div>
            )}
          </div> */}

          {!isTrash && !note.viaLink && (
            <button
              onClick={() => onTrashNote(note._id)}
              className="p-1.5 text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300 rounded transition-colors"
              title={sharedWithMe ? "Remove from your notes" : "Move to trash"}
            >
              {sharedWithMe ? <LogOut size={15} /> : <Trash2 size={15} />}
            </button>
          )}
        </div>
      </div>

      {/* Formatting toolbar */}
      {canEdit && (
        <div
          role="presentation"
          className={`flex items-center gap-0.5 px-3 min-h-[38px] border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-surface flex-shrink-0 overflow-x-auto ${canType ? "" : "pointer-events-none"}`}
          // Like Google Docs: clicking a toolbar button (or a swatch in its menus) keeps the cursor
          // and selection in the note, so shortcuts right after a click still reach the note
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) e.preventDefault();
          }}
        >
          {toolbarButtons.map((btn, idx) => {
            if ("type" in btn && btn.type === "divider") {
              return (
                <div
                  key={`div-${idx}`}
                  className="w-px h-4 bg-gray-300 dark:bg-gray-700 mx-1 flex-shrink-0"
                />
              );
            }

            // Table Grid Picker
            if ("type" in btn && btn.type === "table-picker") {
              const isTableActive = editor?.isActive("table");
              return (
                <div key="table-picker" className="relative" ref={tableRef}>
                  <button
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      if (isTableActive) {
                        setTableMenuAt((m) => (m ? null : { top: rect.bottom + 4, left: rect.left }));
                        return;
                      }
                      setTablePos({ top: rect.bottom + 4, left: rect.left });
                      setShowTablePicker((s) => !s);
                      setShowHighlightPicker(false);
                      setShowTextColorPicker(false);
                      setShowLineSpacing(false);
                      setHoveredTableGrid({ rows: 0, cols: 0 });
                    }}
                    className={`p-1.5 rounded transition-colors flex-shrink-0 flex items-center gap-0.5 ${
                      isTableActive || showTablePicker
                        ? "text-blue-500 bg-blue-50 dark:bg-blue-900/20"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800"
                    }`}
                    title={isTableActive ? "Table options — rows, columns, merge, delete (or right-click a cell)" : "Insert table — Hover to choose dimensions"}
                  >
                    <Table size={14} />
                    <ChevronDown size={10} />
                  </button>
                  {showTablePicker && !isTableActive && (
                    <>
                      <div
                        role="presentation"
                        className="fixed inset-0 left-[var(--shell-left)] z-40"
                        onClick={() => setShowTablePicker(false)}
                      />
                      <div
                        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-2.5 w-[210px] select-none"
                        style={{ top: tablePos.top, left: tablePos.left }}
                      >
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 px-1 pb-2">
                          Insert table
                        </p>
                        <div className="flex flex-col gap-1.5 p-1 bg-gray-50 dark:bg-gray-900/50 rounded-md border border-gray-100 dark:border-gray-800/80">
                          {Array.from({ length: 10 }).map((_, rIdx) => (
                            <div key={rIdx} className="flex gap-1.5 justify-center">
                              {Array.from({ length: 10 }).map((_, cIdx) => {
                                const isHighlighted =
                                  rIdx < hoveredTableGrid.rows &&
                                  cIdx < hoveredTableGrid.cols;
                                return (
                                  <div
                                    key={cIdx}
                                    role="presentation"
                                    onMouseEnter={() =>
                                      setHoveredTableGrid({
                                        rows: rIdx + 1,
                                        cols: cIdx + 1,
                                      })
                                    }
                                    onClick={() => {
                                      editor
                                        ?.chain()
                                        .focus()
                                        .insertTable({
                                          rows: rIdx + 1,
                                          cols: cIdx + 1,
                                          withHeaderRow: true,
                                        })
                                        .run();
                                      setShowTablePicker(false);
                                    }}
                                    className={`w-3 h-3 border rounded-sm transition-all duration-75 cursor-pointer ${
                                      isHighlighted
                                        ? "bg-blue-500 border-blue-600 scale-105"
                                        : "bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500"
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>
                        <div className="text-center text-[11px] font-medium text-gray-500 dark:text-gray-400 pt-2 mt-1.5 border-t border-gray-100 dark:border-gray-700">
                          {hoveredTableGrid.rows > 0 && hoveredTableGrid.cols > 0
                            ? `Insert ${hoveredTableGrid.rows} × ${hoveredTableGrid.cols} table`
                            : "Hover grid to set size"}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            }

            // Font size picker
            if ("type" in btn && btn.type === "font-size-picker") {
              const setSize = editor?.getAttributes("textStyle").fontSize as string | undefined;
              const headingLevel = editor?.getAttributes("heading").level as number | undefined;
              let current: number;
              if (setSize) {
                current = Number.parseInt(setSize, 10);
              } else if (editor?.isActive("heading") && headingLevel) {
                current = HEADING_SIZES[headingLevel];
              } else {
                current = DEFAULT_FONT_SIZE;
              }
              return (
                <div key="font-size-picker" className="relative" ref={fontSizeRef}>
                  <button
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setFontSizePos({ top: rect.bottom + 4, left: rect.left });
                      setShowFontSize((v) => !v);
                      setShowHighlightPicker(false);
                      setShowTextColorPicker(false);
                      setShowLineSpacing(false);
                    }}
                    className={`h-7 px-1.5 rounded transition-colors flex-shrink-0 flex items-center gap-1 text-xs tabular-nums ${
                      showFontSize
                        ? "text-gray-900 bg-gray-200 dark:text-white dark:bg-gray-800"
                        : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800"
                    }`}
                    title="Font size"
                    aria-label={`Font size ${current}`}
                  >
                    <span className="w-5 text-center">{current}</span>
                    <ChevronDown size={10} />
                  </button>
                  {showFontSize && (
                    <>
                      <div
                        role="presentation"
                        className="fixed inset-0 left-[var(--shell-left)] z-40"
                        onClick={() => setShowFontSize(false)}
                      />
                      <div
                        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-1 w-[96px] max-h-[320px] overflow-y-auto"
                        style={{ top: fontSizePos.top, left: fontSizePos.left }}
                        data-font-size-menu
                      >
                        {FONT_SIZES.map((size) => (
                          <button
                            key={size}
                            onClick={() => {
                              if (size === DEFAULT_FONT_SIZE) {
                                editor?.chain().focus().unsetFontSize().run();
                              } else {
                                editor?.chain().focus().setFontSize(`${size}px`).run();
                              }
                              setShowFontSize(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded tabular-nums transition-colors ${
                              current === size
                                ? "bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white font-medium"
                                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            }`}
                          >
                            {size}
                            {current === size && <Check size={12} />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            }

            // Highlight color picker
            if ("type" in btn && btn.type === "highlight-picker") {
              return (
                <div
                  key="highlight-picker"
                  className="relative"
                  ref={highlightRef}
                >
                  <button
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setPickerPos({ top: rect.bottom + 4, left: rect.left });
                      setShowHighlightPicker((s) => !s);
                      setShowTextColorPicker(false);
                      setShowLineSpacing(false);
                    }}
                    className={`p-1.5 rounded transition-colors flex-shrink-0 flex items-center gap-0.5 ${
                      editor?.isActive("highlight")
                        ? "text-blue-500 bg-blue-50 dark:bg-blue-900/20"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800"
                    }`}
                    title="Highlight colour — Add background colour to text"
                  >
                    <Highlighter size={14} />
                    <ChevronDown size={10} />
                  </button>
                  {showHighlightPicker && (
                    <>
                      <div
                        role="presentation"
                        className="fixed inset-0 left-[var(--shell-left)] z-40"
                        onClick={() => setShowHighlightPicker(false)}
                      />
                      <div
                        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-2.5 w-[200px]"
                        style={{ top: pickerPos.top, left: pickerPos.left }}
                      >
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 px-1 pb-2">
                          Highlight colour
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {HIGHLIGHT_COLORS.map((c) => (
                            <button
                              key={c.name}
                              onClick={() => {
                                editor
                                  ?.chain()
                                  .focus()
                                  .toggleHighlight({ color: c.color })
                                  .run();
                                setShowHighlightPicker(false);
                              }}
                              className="w-9 h-9 rounded-md border-2 border-transparent hover:border-gray-400 dark:hover:border-gray-300 hover:scale-110 transition-all relative"
                              style={{ backgroundColor: c.color }}
                              title={c.name}
                            >
                              {editor?.isActive("highlight", {
                                color: c.color,
                              }) && (
                                <Check
                                  size={16}
                                  className="absolute inset-0 m-auto text-gray-800"
                                  strokeWidth={3}
                                />
                              )}
                            </button>
                          ))}
                        </div>
                        {editor?.isActive("highlight") && (
                          <button
                            onClick={() => {
                              editor?.chain().focus().unsetHighlight().run();
                              setShowHighlightPicker(false);
                            }}
                            className="w-full mt-2 text-[11px] text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded border border-gray-200 dark:border-gray-600"
                          >
                            Remove highlight
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            }

            // Text color picker
            if ("type" in btn && btn.type === "text-color-picker") {
              return (
                <div
                  key="text-color-picker"
                  className="relative"
                  ref={textColorRef}
                >
                  <button
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTextColorPos({
                        top: rect.bottom + 4,
                        left: rect.left,
                      });
                      setShowTextColorPicker((s) => !s);
                      setShowHighlightPicker(false);
                      setShowLineSpacing(false);
                    }}
                    className={`p-1.5 rounded transition-colors flex-shrink-0 flex items-center gap-0.5 ${
                      editor?.getAttributes("textStyle").color
                        ? "text-blue-500 bg-blue-50 dark:bg-blue-900/20"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800"
                    }`}
                    title="Text colour — Change text colour"
                  >
                    <Palette size={14} />
                    <ChevronDown size={10} />
                  </button>
                  {showTextColorPicker && (
                    <>
                      <div
                        role="presentation"
                        className="fixed inset-0 left-[var(--shell-left)] z-40"
                        onClick={() => setShowTextColorPicker(false)}
                      />
                      <div
                        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-2.5 w-[200px]"
                        style={{
                          top: textColorPos.top,
                          left: textColorPos.left,
                        }}
                      >
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 px-1 pb-2">
                          Text colour
                        </p>
                        <div className="grid grid-cols-5 gap-1.5">
                          {TEXT_COLORS.map((c) => (
                            <button
                              key={c.name}
                              onClick={() => {
                                if (c.color === "") {
                                  editor?.chain().focus().unsetColor().run();
                                } else {
                                  editor
                                    ?.chain()
                                    .focus()
                                    .setColor(c.color)
                                    .run();
                                }
                                setShowTextColorPicker(false);
                              }}
                              className="w-9 h-9 rounded-md border-2 border-transparent hover:border-gray-400 dark:hover:border-gray-300 hover:scale-110 transition-all relative flex items-center justify-center"
                              style={{
                                backgroundColor:
                                  c.color === ""
                                    ? "transparent"
                                    : c.color + "20",
                              }}
                              title={c.name}
                            >
                              <Type
                                size={16}
                                style={{
                                  color: c.color === "" ? undefined : c.color,
                                }}
                                className={
                                  c.color === ""
                                    ? "text-gray-600 dark:text-gray-300"
                                    : ""
                                }
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            }

            // Vertical alignment picker
            if ("type" in btn && btn.type === "vertical-align-picker") {
              const isTableActive = editor?.isActive("table");
              const currentVal =
                editor?.getAttributes("tableCell").verticalAlign ||
                editor?.getAttributes("tableHeader").verticalAlign ||
                "top";
              let verticalAlignButtonClass: string;
              if (!isTableActive) {
                verticalAlignButtonClass = "text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50";
              } else if (showVerticalAlign) {
                verticalAlignButtonClass = "text-blue-500 bg-blue-50 dark:bg-blue-900/20";
              } else {
                verticalAlignButtonClass = "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800";
              }
                
              return (
                <div key="vertical-align-picker" className="relative" ref={verticalAlignRef}>
                  <button
                    onClick={(e) => {
                      if (!isTableActive) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setVerticalAlignPos({
                        top: rect.bottom + 4,
                        left: rect.left,
                      });
                      setShowVerticalAlign((s) => !s);
                      setShowHighlightPicker(false);
                      setShowTextColorPicker(false);
                      setShowLineSpacing(false);
                    }}
                    disabled={!isTableActive}
                    className={`p-1.5 rounded transition-colors flex-shrink-0 flex items-center gap-0.5 ${verticalAlignButtonClass}`}
                    title={
                      isTableActive
                        ? "Vertical alignment — Align cell content (Top, Middle, Bottom)"
                        : "Vertical alignment (Only available inside tables)"
                    }
                  >
                    <AlignCenterVertical size={14} />
                    {isTableActive && <ChevronDown size={10} />}
                  </button>
                  {showVerticalAlign && isTableActive && (
                    <>
                      <div
                        role="presentation"
                        className="fixed inset-0 left-[var(--shell-left)] z-40"
                        onClick={() => setShowVerticalAlign(false)}
                      />
                      <div
                        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-2 w-[140px]"
                        style={{
                          top: verticalAlignPos.top,
                          left: verticalAlignPos.left,
                        }}
                      >
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 px-2 pb-1.5">
                          Vertical alignment
                        </p>
                        {[
                          { label: "Align top", value: "top", icon: AlignStartVertical },
                          { label: "Align middle", value: "middle", icon: AlignCenterVertical },
                          { label: "Align bottom", value: "bottom", icon: AlignEndVertical },
                        ].map((opt) => {
                          const Icon = opt.icon;
                          return (
                            <button
                              key={opt.value}
                              onClick={() => {
                                editor
                                  ?.chain()
                                  .focus()
                                  .setCellAttribute("verticalAlign", opt.value)
                                  .run();
                                setShowVerticalAlign(false);
                              }}
                              className={`w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs rounded transition-colors ${
                                currentVal === opt.value
                                  ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium"
                                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                              }`}
                            >
                              <Icon size={13} />
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              );
            }
 
            // Line spacing picker
            if ("type" in btn && btn.type === "line-spacing-picker") {
              const currentLineHeight =
                editor?.getAttributes("paragraph").lineHeight ||
                editor?.getAttributes("heading").lineHeight ||
                null;
              return (
                <div key="line-spacing-picker" className="relative" ref={lineSpacingRef}>
                  <button
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setLineSpacingPos({
                        top: rect.bottom + 4,
                        left: rect.left,
                      });
                      setShowLineSpacing((s) => !s);
                      setShowHighlightPicker(false);
                      setShowTextColorPicker(false);
                    }}
                    className={`p-1.5 rounded transition-colors flex-shrink-0 flex items-center gap-0.5 ${
                      currentLineHeight
                        ? "text-blue-500 bg-blue-50 dark:bg-blue-900/20"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800"
                    }`}
                    title="Line spacing — Adjust distance between lines"
                  >
                    <ALargeSmall size={14} />
                    <ChevronDown size={10} />
                  </button>
                  {showLineSpacing && (
                    <>
                      <div
                        role="presentation"
                        className="fixed inset-0 left-[var(--shell-left)] z-40"
                        onClick={() => setShowLineSpacing(false)}
                      />
                      <div
                        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-2 w-[140px]"
                        style={{
                          top: lineSpacingPos.top,
                          left: lineSpacingPos.left,
                        }}
                      >
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 px-2 pb-1.5">
                          Line spacing
                        </p>
                        {LINE_SPACING_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => {
                              editor
                                ?.chain()
                                .focus()
                                .setLineHeight(opt.value)
                                .run();
                              setShowLineSpacing(false);
                            }}
                            className={`w-full text-left px-3 py-1.5 text-xs rounded transition-colors ${
                              currentLineHeight === opt.value
                                ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium"
                                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        {currentLineHeight && (
                          <button
                            onClick={() => {
                              editor?.chain().focus().unsetLineHeight().run();
                              setShowLineSpacing(false);
                            }}
                            className="w-full mt-1.5 text-[11px] text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded border border-gray-200 dark:border-gray-600"
                          >
                            Reset to default
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            }

            // Regular button
            if (!("type" in btn)) {
              const Icon = btn.icon;
              let buttonStateClass: string;
              if (btn.isActive) {
                buttonStateClass = "text-blue-500 bg-blue-50 dark:bg-blue-900/20";
              } else if (btn.disabled) {
                buttonStateClass = "text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50";
              } else {
                buttonStateClass = "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-800";
              }
              return (
                <button
                  key={idx}
                  onClick={btn.action}
                  disabled={btn.disabled}
                  className={`p-1.5 rounded transition-colors flex-shrink-0 ${buttonStateClass}`}
                  title={btn.title}
                >
                  <Icon size={14} />
                </button>
              );
            }

            return null;
          })}
        </div>
      )}



      {editor && tableMenuAt && canType && (
        <TableMenu
          editor={editor}
          anchor={tableMenuAt}
          onClose={() => setTableMenuAt(null)}
        />
      )}

      {/* Main content area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Editor area flex container */}
        <div className="flex flex-col flex-1 overflow-hidden">
          <div
            ref={scrollRef}
            role="presentation"
            className="flex-1 overflow-y-auto relative"
            onMouseDown={(e) => {
              if (canType || !canEdit || !editor) return;
              focusWhenReady.current = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? "start";
            }}
            onContextMenu={(e) => {
              // Right-click in a table cell opens the table menu
              if (!editor || !canType) return;
              const cell = (e.target as HTMLElement).closest("td, th");
              if (!cell || !editor.view.dom.contains(cell)) return;
              e.preventDefault();
              const { selection } = editor.state;
              const inCellSelection = "$anchorCell" in selection;
              const hit = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
              // Move the cursor to the clicked cell unless several cells are selected
              if (hit && !inCellSelection) {
                editor.chain().focus().setTextSelection(hit.pos).run();
              }
              setTableMenuAt({ top: e.clientY + 2, left: e.clientX + 2 });
            }}
          >
            {editor && !isTrash && (
              <LinkBubble
                // Follows its editor, which is a new one once the note turns live
                key={doc ? "live" : "plain"}
                editor={editor}
                containerRef={scrollRef}
                editRequest={linkEditRequest}
              />
            )}
            <EditorContent editor={editor} className="h-full" />
          </div>
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-6 h-[33px] border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-panel text-[11px] text-gray-400 flex-shrink-0">
        <div className="flex min-w-0 items-center gap-2 whitespace-nowrap">
          {/* Phones: whose note it is matters more than its length */}
          <span className={`items-center gap-2 ${sharedWithMe ? "hidden sm:flex" : "flex"}`}>
            <span>{charCount} chars</span>
            <span className="text-gray-300 dark:text-gray-600">·</span>
            <span>{wordCount} words</span>
          </span>
          {sharedWithMe && (
            <>
              <span className="hidden text-gray-300 dark:text-gray-600 sm:inline">·</span>
              <span className="truncate">
                {note.owner ? `Shared by ${note.owner.name}` : "Shared with you"}
                {role === "viewer" && (guest && note.linkRole === "editor" ? ", log in to edit" : ", view only")}
              </span>
            </>
          )}
        </div>
        <span className="shrink-0 pl-3">
          {new Date(note.lastUpdatedDate).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </span>
      </div>

      {showShare && (
        <ShareNoteModal
          note={note}
          onClose={() => setShowShare(false)}
          onChange={(sharing) => onSharing(note._id, sharing)}
        />
      )}
    </div>
  );
}
