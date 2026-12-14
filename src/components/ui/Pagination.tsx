"use client";

import { useId, type RefObject } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  /** Rows across all pages, for the "N quizzes" line */
  total?: number;
  /** What one row is called, singular and plural: ["practice quiz", "practice quizzes"] */
  noun?: [singular: string, plural: string];
  /** Rows a page holds, for "13–18 of 24" (without it the footer just says "24 …") */
  pageSize?: number;
  /** Another page is loading */
  loading?: boolean;
  /** Top of the list: brought back into view when the page changes, if scrolled past */
  anchorRef?: RefObject<HTMLElement | null>;
  className?: string;
}

// Room for the sticky app header when scrolling the list back into view
const HEADER_OFFSET = 96;

/** Page numbers to show: always the first, last, current and its neighbours; gaps as "…" */
function pageSlots(page: number, totalPages: number): (number | "gap")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const slots: (number | "gap")[] = [1];
  const start = Math.max(2, Math.min(page - 1, totalPages - 4));
  const end = Math.min(totalPages - 1, Math.max(page + 1, 5));
  // A gap that would hide a single page shows that page instead
  if (start > 3) slots.push("gap");
  else if (start === 3) slots.push(2);
  for (let p = start; p <= end; p++) slots.push(p);
  if (end < totalPages - 2) slots.push("gap");
  else if (end === totalPages - 2) slots.push(totalPages - 1);
  slots.push(totalPages);
  return slots;
}

// `scale` is in the list so the shared press (globals.css) eases in and out instead of snapping
const base =
  "group relative inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm tabular-nums transition-[color,background-color,border-color,scale] duration-150 disabled:cursor-not-allowed disabled:opacity-40";
const idle =
  "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white";
const current = "font-medium text-white dark:text-gray-900";
const arrow =
  "border border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-[#131313] dark:text-gray-200 dark:hover:border-white/20 dark:hover:bg-[#1a1a1a] dark:hover:text-white";
// The arrow inside slides 2px toward where it goes, on hover only
const nudge = "transition-transform duration-150 ease-out";

/**
 * The footer of a paged list: which rows are showing on the left, page numbers on the right.
 * It sits at the bottom of its flex-column parent (mt-auto), so with a page frame that fills the
 * panel (pageMainPaged) it stays at the page's foot even when the last page holds two cards.
 * Renders nothing when everything fits on one page.
 * Phones get "Page 2 of 9" between the arrows instead of the row of numbers, with the count under.
 */
export default function Pagination({
  page,
  totalPages,
  onChange,
  total,
  noun,
  pageSize,
  loading = false,
  anchorRef,
  className = "",
}: PaginationProps) {
  // One sliding highlight per pager: the dark pill glides from the old page number to the new one
  const pillId = useId();
  const reduceMotion = useReducedMotion();
  if (totalPages <= 1) return null;

  const go = (next: number) => {
    if (next < 1 || next > totalPages || next === page) return;
    onChange(next);
    const top = anchorRef?.current?.getBoundingClientRect().top;
    if (top !== undefined && top < HEADER_OFFSET) {
      window.scrollBy({ top: top - HEADER_OFFSET, behavior: "smooth" });
    }
  };

  const first = pageSize && total !== undefined ? Math.min((page - 1) * pageSize + 1, total) : null;
  const last = pageSize && total !== undefined ? Math.min(page * pageSize, total) : null;

  return (
    <div className={`mt-auto pt-6 sm:pt-8 ${className}`}>
      <nav
        aria-label="Pagination"
        className="flex flex-col items-center gap-2.5 border-t border-gray-200 pt-4 dark:border-white/[0.06] sm:flex-row sm:justify-between sm:gap-4"
      >
        {total !== undefined && noun && (
          <p
            aria-live="polite"
            className="order-2 flex items-center gap-2 text-xs tabular-nums text-gray-500 dark:text-gray-400 sm:order-1 sm:text-[13px]"
          >
            <span>
              {first !== null && last !== null && (
                <>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {first === last ? first : `${first}–${last}`}
                  </span>{" "}
                  of{" "}
                </>
              )}
              {total.toLocaleString()} {total === 1 ? noun[0] : noun[1]}
            </span>
            {loading && (
              <span
                aria-hidden
                className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            )}
          </p>
        )}

        <div className="order-1 flex items-center gap-1 sm:order-2 sm:ml-auto">
          <button
            type="button"
            onClick={() => go(page - 1)}
            disabled={page <= 1}
            className={`${base} ${arrow} mr-1 sm:mr-2`}
            aria-label="Previous page"
          >
            <ChevronLeft className={`h-4 w-4 ${nudge} group-enabled:group-hover:-translate-x-0.5`} />
          </button>

          <ul className="hidden items-center gap-1 sm:flex">
            {pageSlots(page, totalPages).map((slot, i) =>
              slot === "gap" ? (
                <li key={`gap-${i}`} aria-hidden className="w-6 text-center text-sm text-gray-400 dark:text-gray-500">
                  …
                </li>
              ) : (
                <li key={slot}>
                  <button
                    type="button"
                    onClick={() => go(slot)}
                    aria-current={slot === page ? "page" : undefined}
                    aria-label={`Page ${slot}`}
                    className={`${base} ${slot === page ? current : idle}`}
                  >
                    {slot === page && (
                      <motion.span
                        layoutId={pillId}
                        aria-hidden
                        className="absolute inset-0 rounded-lg bg-gray-900 shadow-sm dark:bg-white"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38 }}
                      />
                    )}
                    <span className="relative">{slot}</span>
                  </button>
                </li>
              ),
            )}
          </ul>

          <span className="min-w-[96px] text-center text-sm tabular-nums text-gray-600 dark:text-gray-400 sm:hidden">
            Page{" "}
            <motion.span
              key={page}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="inline-block font-medium text-gray-900 dark:text-white"
            >
              {page}
            </motion.span>{" "}
            of {totalPages}
          </span>

          <button
            type="button"
            onClick={() => go(page + 1)}
            disabled={page >= totalPages}
            className={`${base} ${arrow} ml-1 sm:ml-2`}
            aria-label="Next page"
          >
            <ChevronRight className={`h-4 w-4 ${nudge} group-enabled:group-hover:translate-x-0.5`} />
          </button>
        </div>
      </nav>
    </div>
  );
}
