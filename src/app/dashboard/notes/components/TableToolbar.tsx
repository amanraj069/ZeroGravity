"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { Editor } from "@tiptap/react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Check,
  Columns2,
  Merge,
  PanelTop,
  Rows2,
  Split,
  Trash2,
} from "lucide-react";

interface TableMenuProps {
  editor: Editor;
  /** Viewport point the menu opens from (under the toolbar button, or at a right-click) */
  anchor: { top: number; left: number };
  onClose: () => void;
}

type Item =
  | { kind: "divider" }
  | {
      kind: "item";
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
      run: () => boolean;
      enabled: boolean;
      danger?: boolean;
      active?: boolean;
    };

/**
 * Table actions, as a menu: opened from the table button in the toolbar while the cursor is in a
 * table, or by right-clicking a cell (like Google Docs). A menu never covers the table or shifts
 * the page the way a bar above it did.
 */
export const TableMenu: React.FC<TableMenuProps> = ({ editor, anchor, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(anchor);

  // Keep the whole menu on screen
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = Math.max(8, Math.min(anchor.top, window.innerHeight - r.height - 8));
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - r.width - 8));
    setPos({ top, left });
  }, [anchor]);

  const c = () => editor.chain().focus();
  const can = editor.can();
  const items: Item[] = [
    { kind: "item", label: "Insert row above", icon: ArrowUpToLine, run: () => c().addRowBefore().run(), enabled: can.addRowBefore() },
    { kind: "item", label: "Insert row below", icon: ArrowDownToLine, run: () => c().addRowAfter().run(), enabled: can.addRowAfter() },
    { kind: "item", label: "Insert column left", icon: ArrowLeftToLine, run: () => c().addColumnBefore().run(), enabled: can.addColumnBefore() },
    { kind: "item", label: "Insert column right", icon: ArrowRightToLine, run: () => c().addColumnAfter().run(), enabled: can.addColumnAfter() },
    { kind: "divider" },
    { kind: "item", label: "Merge cells", icon: Merge, run: () => c().mergeCells().run(), enabled: can.mergeCells() },
    { kind: "item", label: "Split cell", icon: Split, run: () => c().splitCell().run(), enabled: can.splitCell() },
    {
      kind: "item",
      label: "Header row",
      icon: PanelTop,
      run: () => c().toggleHeaderRow().run(),
      enabled: can.toggleHeaderRow(),
      active: isFirstRowHeader(editor),
    },
    { kind: "divider" },
    { kind: "item", label: "Delete row", icon: Rows2, run: () => c().deleteRow().run(), enabled: can.deleteRow(), danger: true },
    { kind: "item", label: "Delete column", icon: Columns2, run: () => c().deleteColumn().run(), enabled: can.deleteColumn(), danger: true },
    { kind: "item", label: "Delete table", icon: Trash2, run: () => c().deleteTable().run(), enabled: can.deleteTable(), danger: true },
  ];

  return (
    <>
      <div
        role="presentation"
        className="fixed inset-0 left-[var(--shell-left)] z-40"
        onMouseDown={(e) => {
          e.preventDefault();
          onClose();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        ref={ref}
        role="menu"
        aria-label="Table"
        data-table-menu
        className="fixed z-50 w-[210px] rounded-lg border border-gray-200 bg-white p-1 shadow-xl dark:border-gray-700 dark:bg-gray-800"
        style={{ top: pos.top, left: pos.left }}
        // Keep the cursor (and any selected cells) in the table while clicking
        onMouseDown={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        {items.map((it, i) =>
          it.kind === "divider" ? (
            <div key={`d${i}`} className="my-1 h-px bg-gray-100 dark:bg-gray-700" />
          ) : (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              disabled={!it.enabled}
              onClick={() => {
                it.run();
                onClose();
              }}
              className={`flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                it.danger
                  ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
              } disabled:hover:bg-transparent`}
            >
              <it.icon size={13} className="shrink-0" />
              <span className="flex-1">{it.label}</span>
              {it.active && <Check size={13} className="shrink-0 text-green-600 dark:text-green-500" aria-label="On" />}
            </button>
          ),
        )}
      </div>
    </>
  );
};

/** Whether the table around the cursor has a header row */
function isFirstRowHeader(editor: Editor) {
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "table") {
      const firstRow = node.firstChild;
      return !!firstRow && firstRow.childCount > 0 && firstRow.firstChild?.type.name === "tableHeader";
    }
  }
  return false;
}
