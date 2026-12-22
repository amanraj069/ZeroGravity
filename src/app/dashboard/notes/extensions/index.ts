import { createDocument, getHTMLFromFragment, getSchema, type Extensions } from "@tiptap/core";
import type { Schema } from "@tiptap/pm/model";
import { columnResizing, tableEditing } from "@tiptap/pm/tables";
import { prosemirrorToYDoc, yXmlFragmentToProseMirrorRootNode } from "@tiptap/y-tiptap";
import * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TLink from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Color from "@tiptap/extension-color";
import { TextStyle, FontSize } from "@tiptap/extension-text-style";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import CustomCodeBlock from "./customCodeBlock";
import LineHeight from "./lineHeight";
import ResizableImage from "./resizableImage";
import { Superscript, Subscript } from "./scriptMarks";

/** The part of the shared document that holds the note's text */
const FIELD = "default";

/** Someone working on a note, as their cursor and picture show them */
export interface NotePerson {
  userId: string;
  name: string;
  color: string;
  picture: string | null;
}

/** A table cell that remembers its vertical alignment */
const verticalAlign = {
  default: "top",
  parseHTML: (element: HTMLElement) => element.style.verticalAlign || "top",
  renderHTML: (attributes: Record<string, unknown>) =>
    attributes.verticalAlign ? { style: `vertical-align: ${attributes.verticalAlign}` } : {},
};

/**
 * The stock table only becomes resizable if the editor could be typed in the moment it was built.
 * A note is on screen a little before that, and a viewer's never can be, so this always adds it:
 * it does nothing while a note is read-only, and it is also what lets a wide table scroll sideways.
 */
const NoteTable = Table.extend({
  addProseMirrorPlugins() {
    const { handleWidth, cellMinWidth, View, lastColumnResizable, allowTableNodeSelection } = this.options;
    return [
      columnResizing({ handleWidth, cellMinWidth, defaultCellMinWidth: cellMinWidth, View, lastColumnResizable }),
      tableEditing({ allowTableNodeSelection }),
    ];
  },
});

/**
 * Everything a note can contain. With `live`, the editor shows and edits the shared document:
 * undo then only takes back your own changes, and other people's cursors are drawn in the text.
 */
export function noteExtensions(live?: { doc: Y.Doc; awareness: Awareness; me: NotePerson }): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      codeBlock: false, // We use CustomCodeBlock instead
      // Configured separately below; StarterKit's own copies would load twice, and its link
      // opens the page on a plain click.
      link: false,
      underline: false,
      // The shared document keeps its own undo history
      ...(live ? { undoRedo: false } : {}),
    }),
    CustomCodeBlock,
    Underline,
    Highlight.configure({ multicolor: true }),
    TextStyle,
    Color,
    FontSize,
    Superscript,
    Subscript,
    TLink.configure({
      // A click puts the cursor in the link and shows the link card (LinkBubble);
      // ⌘/Ctrl-click opens it, as in Google Docs.
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      defaultProtocol: "https",
      HTMLAttributes: { class: "text-blue-500 underline cursor-pointer" },
    }),
    ResizableImage.configure({ inline: false }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder: "Start writing…" }),
    NoteTable.configure({ resizable: true }),
    TableRow,
    TableCell.extend({
      addAttributes() {
        return { ...this.parent?.(), verticalAlign };
      },
    }),
    TableHeader.extend({
      addAttributes() {
        return { ...this.parent?.(), verticalAlign };
      },
    }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    LineHeight,
    ...(live
      ? [
          Collaboration.configure({ document: live.doc, field: FIELD }),
          CollaborationCaret.configure({ provider: { awareness: live.awareness }, user: live.me }),
        ]
      : []),
  ];
}

let cachedSchema: Schema | null = null;
const schema = () => (cachedSchema ??= getSchema(noteExtensions()));

/** Saved HTML as an update that creates a note's shared document */
export function htmlToUpdate(html: string): Uint8Array {
  const doc = prosemirrorToYDoc(createDocument(html, schema()), FIELD);
  try {
    return Y.encodeStateAsUpdate(doc);
  } finally {
    doc.destroy();
  }
}

/**
 * The HTML saved for a shared document (what lists, search and older app versions read). An image
 * still uploading only exists in the tab that added it, so it is left out until it has an address.
 */
export function docToHtml(doc: Y.Doc): string {
  const root = yXmlFragmentToProseMirrorRootNode(doc.getXmlFragment(FIELD), schema());
  return getHTMLFromFragment(root.content, schema()).replace(/<img\b[^>]*\bsrc="blob:[^>]*>/gi, "");
}

/** Note HTML with anything the editor itself couldn't have made (scripts, event handlers) dropped */
export function cleanNoteHtml(html: string): string {
  return getHTMLFromFragment(createDocument(html, schema()).content, schema());
}
