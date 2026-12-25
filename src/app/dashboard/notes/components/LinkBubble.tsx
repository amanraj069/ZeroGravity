"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { getMarkRange } from "@tiptap/core";
import { Check, Copy, Globe, Pencil, Unlink } from "lucide-react";

/**
 * Google Docs-style link pop-up for the notes editor.
 *
 * - Cursor inside a link: a small card under it with the address (opens in a new tab), Copy, Edit
 *   and Remove. Clicking a link never navigates away by itself.
 * - Link button / ⌘K: the same card turns into a form with "Text" and "Link" fields.
 *
 * It is absolutely positioned inside the editor's scroll container, so it scrolls with the text.
 */

type Mode = "hidden" | "view" | "edit";
type Range = { from: number; to: number };

const BUBBLE_GAP = 6;

/** Turn what the user typed into a safe href, or null when it can't be one. */
export function normalizeHref(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^(javascript|data|vbscript):/i.test(v)) return null;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (v.startsWith("#") || v.startsWith("/")) return v;
  // Bare email address
  if (/^[^\s@/]+@[^\s@/][^\s@/.]*\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
  // Some other scheme (ftp:, etc.) — keep it as typed
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) return v;
  if (/\s/.test(v)) return null;
  return `https://${v}`;
}

/** Address as shown in the card: no scheme, no trailing slash. */
function displayHref(href: string) {
  return href.replace(/^https?:\/\//i, "").replace(/^mailto:/i, "").replace(/\/$/, "");
}

interface LinkBubbleProps {
  editor: Editor;
  /** The scroll container the editor sits in; the card is positioned inside it. */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Bumped by the toolbar button or ⌘K to open the edit form. */
  editRequest: number;
}

export default function LinkBubble({ editor, containerRef, editRequest }: LinkBubbleProps) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [range, setRange] = useState<Range | null>(null);
  const [href, setHref] = useState("");
  const [textValue, setTextValue] = useState("");
  const [urlValue, setUrlValue] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [wasLink, setWasLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [urlError, setUrlError] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const bubbleRef = useRef<HTMLDivElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const modeRef = useRef<Mode>("hidden");
  modeRef.current = mode;
  // After Apply/Remove the cursor sits at the end of the link; don't pop the card straight back
  // up there. Cleared as soon as the cursor moves.
  const quietAtRef = useRef<number | null>(null);

  /** Range of the link mark around the cursor, if any. */
  const linkRangeAtCursor = useCallback((): Range | null => {
    const { state } = editor;
    const type = state.schema.marks.link;
    if (!type) return null;
    const { $from, from, to } = state.selection;
    const r = getMarkRange($from, type);
    if (!r) return null;
    // A selection that runs past the link isn't "inside" it
    if (from < r.from || to > r.to) return null;
    return r;
  }, [editor]);

  // ─── Follow the cursor: show the card while it is inside a link ────────
  useEffect(() => {
    const sync = () => {
      if (modeRef.current === "edit") return;
      if (!editor.isEditable || !editor.isFocused) {
        setMode("hidden");
        return;
      }
      const { empty, from } = editor.state.selection;
      if (quietAtRef.current !== null) {
        if (empty && from === quietAtRef.current) {
          setMode("hidden");
          return;
        }
        quietAtRef.current = null;
      }
      const r = linkRangeAtCursor();
      if (!r) {
        setMode("hidden");
        return;
      }
      setRange(r);
      setHref(editor.getAttributes("link").href || "");
      setCopied(false);
      setMode("view");
    };
    const onBlur = ({ event }: { event: FocusEvent }) => {
      const next = event.relatedTarget as Node | null;
      if (next && bubbleRef.current?.contains(next)) return;
      if (modeRef.current === "view") setMode("hidden");
    };
    editor.on("selectionUpdate", sync);
    editor.on("focus", sync);
    editor.on("blur", onBlur);
    return () => {
      editor.off("selectionUpdate", sync);
      editor.off("focus", sync);
      editor.off("blur", onBlur);
    };
  }, [editor, linkRangeAtCursor]);

  // ─── Open the edit form on request (toolbar button / ⌘K) ───────────────
  useEffect(() => {
    if (!editRequest || !editor.isEditable) return;
    const r = linkRangeAtCursor();
    const { from, to } = editor.state.selection;
    const target = r ?? { from, to };
    const text = editor.state.doc.textBetween(target.from, target.to, " ");
    const existing = r ? editor.getAttributes("link").href || "" : "";
    setRange(target);
    setWasLink(!!r);
    setOriginalText(text);
    setTextValue(text);
    // Selecting a bare address and pressing ⌘K should prefill it
    setUrlValue(existing || (/^\S[^\s.]*\.\S+$/.test(text.trim()) ? text.trim() : ""));
    setUrlError(false);
    setMode("edit");
    // editRequest is the trigger; the rest is read fresh at that moment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRequest]);

  useEffect(() => {
    if (mode === "edit") {
      requestAnimationFrame(() => {
        urlInputRef.current?.focus();
        urlInputRef.current?.select();
      });
    }
  }, [mode]);

  // ─── Close the edit form on a click anywhere else ──────────────────────
  useEffect(() => {
    if (mode !== "edit") return;
    const onDown = (e: MouseEvent) => {
      if (bubbleRef.current?.contains(e.target as Node)) return;
      setMode("hidden");
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [mode]);

  // ─── Position under the link (or above it near the bottom edge) ────────
  const place = useCallback(() => {
    const container = containerRef.current;
    const bubble = bubbleRef.current;
    if (!container || !bubble || !range) return;
    const docSize = editor.state.doc.content.size;
    const anchor = Math.min(Math.max(range.from, 0), docSize);
    let start: { top: number; bottom: number; left: number };
    try {
      start = editor.view.coordsAtPos(anchor);
    } catch {
      return;
    }
    const c = container.getBoundingClientRect();
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    let left = start.left - c.left + container.scrollLeft;
    left = Math.max(8, Math.min(left, container.clientWidth - w - 8));
    let top = start.bottom - c.top + container.scrollTop + BUBBLE_GAP;
    const visibleBottom = container.scrollTop + container.clientHeight;
    if (top + h > visibleBottom - 8) {
      const above = start.top - c.top + container.scrollTop - h - BUBBLE_GAP;
      if (above >= container.scrollTop) top = above;
    }
    setPos({ top, left });
  }, [containerRef, editor, range]);

  useLayoutEffect(() => {
    if (mode === "hidden") {
      setPos(null);
      return;
    }
    place();
  }, [mode, range, place, textValue, urlError]);

  useEffect(() => {
    if (mode === "hidden") return;
    const container = containerRef.current;
    const ro = new ResizeObserver(() => place());
    if (container) ro.observe(container);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [mode, place, containerRef]);

  // ─── Actions ───────────────────────────────────────────────────────────
  /** Hide the card and put the cursor back in the note right away (so the next key lands) */
  const finish = useCallback(() => {
    quietAtRef.current = editor.state.selection.from;
    setMode("hidden");
    editor.view.focus();
  }, [editor]);

  const close = useCallback(() => {
    if (modeRef.current === "edit" && range) {
      // Cancel: back to where the cursor was
      editor.commands.setTextSelection(range);
    }
    finish();
  }, [editor, range, finish]);

  const apply = useCallback(() => {
    if (!range) return;
    const next = normalizeHref(urlValue);
    if (!next) {
      if (!urlValue.trim() && wasLink) {
        editor.chain().setTextSelection(range).unsetLink().setTextSelection(range.to).run();
        finish();
        return;
      }
      setUrlError(true);
      urlInputRef.current?.focus();
      return;
    }
    const text = textValue.length ? textValue : displayHref(next);
    const chain = editor.chain();
    if (range.from !== range.to && text === originalText) {
      // Same words: keep their other formatting and only change the link
      chain.setTextSelection(range).setLink({ href: next }).setTextSelection(range.to);
    } else {
      chain
        .insertContentAt(range, { type: "text", text, marks: [{ type: "link", attrs: { href: next } }] })
        .setTextSelection(range.from + text.length)
        // Typing right after the link shouldn't extend it
        .unsetMark("link");
    }
    chain.run();
    finish();
  }, [editor, range, urlValue, textValue, originalText, wasLink, finish]);

  const removeLink = useCallback(() => {
    if (!range) return;
    editor.chain().setTextSelection(range).unsetLink().setTextSelection(range.to).run();
    finish();
  }, [editor, range, finish]);

  const startEdit = useCallback(() => {
    if (!range) return;
    const text = editor.state.doc.textBetween(range.from, range.to, " ");
    setWasLink(true);
    setOriginalText(text);
    setTextValue(text);
    setUrlValue(href);
    setUrlError(false);
    setMode("edit");
  }, [editor, range, href]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked: nothing useful to do */
    }
  }, [href]);

  if (mode === "hidden") return null;

  const iconBtn =
    "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white";
  const input =
    "h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 dark:border-white/10 dark:bg-surface dark:text-white dark:focus:border-white/25";

  return (
    <div
      ref={bubbleRef}
      data-link-bubble
      role="dialog"
      aria-label={mode === "edit" ? "Edit link" : "Link"}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
      className="absolute z-40 rounded-xl border border-gray-200 bg-white shadow-lg dark:border-white/10 dark:bg-surface"
      style={{
        top: pos?.top ?? 0,
        left: pos?.left ?? 0,
        visibility: pos ? "visible" : "hidden",
        maxWidth: "calc(100% - 16px)",
      }}
    >
      {mode === "view" ? (
        <div className="flex items-center gap-1 py-1 pl-3 pr-1">
          <Globe className="h-4 w-4 shrink-0 text-gray-400" />
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-1 max-w-[280px] truncate text-sm text-blue-600 hover:underline dark:text-blue-400"
            title={href}
          >
            {displayHref(href)}
          </a>
          <div className="mx-0.5 h-5 w-px shrink-0 bg-gray-200 dark:bg-white/10" />
          <button type="button" onClick={copy} className={iconBtn} title={copied ? "Copied" : "Copy link"} aria-label="Copy link">
            {copied ? <Check className="h-4 w-4 text-green-600 dark:text-green-500" /> : <Copy className="h-4 w-4" />}
          </button>
          <button type="button" onClick={startEdit} className={iconBtn} title="Edit link" aria-label="Edit link">
            <Pencil className="h-4 w-4" />
          </button>
          <button type="button" onClick={removeLink} className={iconBtn} title="Remove link" aria-label="Remove link">
            <Unlink className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <form
          className="flex w-[340px] max-w-full flex-col gap-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-xs text-gray-500 dark:text-gray-400">Text</span>
            <input
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              placeholder="Text to show"
              className={input}
              aria-label="Link text"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-gray-500 dark:text-gray-400">Link</span>
            <input
              ref={urlInputRef}
              value={urlValue}
              onChange={(e) => {
                setUrlValue(e.target.value);
                setUrlError(false);
              }}
              placeholder="Paste or type a link"
              className={`${input} ${urlError ? "!border-red-400 dark:!border-red-500/60" : ""}`}
              aria-label="Link address"
              aria-invalid={urlError}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
            />
            {urlError && <span className="text-xs text-red-500">Enter a valid link</span>}
          </label>
          <div className="mt-1 flex items-center justify-end gap-2">
            {wasLink && (
              <button
                type="button"
                onClick={removeLink}
                className="mr-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <Unlink className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={() => close()}
              className="inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!urlValue.trim()}
              className="inline-flex h-8 items-center rounded-lg bg-gray-900 px-3 text-[13px] font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
            >
              Apply
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
