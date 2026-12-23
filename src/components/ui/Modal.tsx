"use client";

import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

/** Shared look for form dialogs, so every modal matches the app shell. */
export const modalField =
  "min-h-9 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm sm:min-h-10 sm:py-2 text-gray-900 placeholder-gray-400 outline-none transition-colors focus:border-gray-400 disabled:opacity-60 dark:border-white/10 dark:bg-panel dark:text-white dark:placeholder-gray-500 dark:[color-scheme:dark] dark:focus:border-white/30";
export const modalFieldError = "!border-red-400 dark:!border-red-500/60";
export const modalLabel = "mb-1.5 flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300";
export const modalButtonPrimary =
  "inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-gray-900 px-3.5 text-[13px] font-medium sm:h-10 sm:px-4 sm:text-sm text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100";
export const modalButtonSecondary =
  "inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-gray-200 px-3.5 text-[13px] font-medium sm:h-10 sm:px-4 sm:text-sm text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]";

interface ModalProps {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  /** Tailwind max-width class for the panel */
  size?: string;
  /** Disable closing (e.g. while saving) */
  busy?: boolean;
  /** Close on a click outside the panel. Off by default so forms don't lose input. */
  closeOnBackdrop?: boolean;
  /** Buttons along the bottom, always in view: the first at the left edge, the last at the right */
  footer?: React.ReactNode;
}

const CLOSE_MS = 150; // matches zg-dialog-out in globals.css

const ModalCloseContext = createContext<(() => void) | null>(null);
/** For buttons inside a Modal ("Done", "Cancel"): closes it with the same fade as the X. Null outside one. */
export const useModalClose = () => useContext(ModalCloseContext);

/**
 * Centred dialog over the page content (below the top bar, right of the sidebar). It pops in
 * (`.zg-dialog` in globals.css) and, when closed with the X or a click outside, fades out first.
 */
export default function Modal({ title, onClose, children, size = "max-w-md", busy, closeOnBackdrop, footer }: ModalProps) {
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);

  // Plays the exit, then tells the parent. A timer, not animationend: reduced motion has no animation to end.
  const close = () => {
    if (busy || closing) return;
    setClosing(true);
    closeTimer.current = setTimeout(() => onCloseRef.current(), CLOSE_MS);
  };

  return (
    <div
      role="presentation"
      className={`zg-dialog-backdrop fixed top-14 sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-50 flex items-center justify-center bg-scrim px-6 py-4 sm:p-4 backdrop-blur-sm ${closing ? "zg-dialog-closing" : ""}`}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`zg-dialog flex max-h-full w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-surface ${size}`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-gray-200 px-5 py-3.5 dark:border-white/10 sm:px-6">
          <h2 id={titleId} className="min-w-0 text-base font-medium text-gray-900 dark:text-white sm:text-lg">{title}</h2>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label="Close"
            className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
        <ModalCloseContext.Provider value={close}>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
              {footer}
            </div>
          )}
        </ModalCloseContext.Provider>
      </div>
    </div>
  );
}
