"use client";

import { dangerTint } from "@/lib/ui";
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { AlertCircle, Check, CheckCircle, Info, X, AlertTriangle, Trash2, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useHoldOverlay } from "@/lib/overlayLock";

export type ToastType = "success" | "error" | "info";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface DialogOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "default";
  /** The thing being acted on ("OS revision"), shown on its own line under the title */
  name?: string;
  /** Icon in the corner tile; danger dialogs default to a warning sign */
  icon?: "delete" | "restore" | "warning" | "info";
}

/**
 * Every delete on the platform asks through this, so the question always reads the same:
 * "Delete practice quiz?", the item's name, and whether it can come back from Trash.
 */
export interface ConfirmDeleteOptions {
  /** What kind of thing, lower case and singular: "practice quiz", "note", "goal" */
  what: string;
  /** Its name, when it has one: "OS revision" */
  name?: string;
  /** True when it goes to a Trash it can be restored from; false (default) when it is gone for good */
  toTrash?: boolean;
  /** What else goes with it, as a sentence: "Its 6 courses are deleted with it." */
  detail?: string;
  /** Button text; defaults to "Delete" (to Trash) or "Delete forever" */
  confirmLabel?: string;
  /** Title override, for collections: "Empty Trash?" */
  title?: string;
}

interface AlertOptions {
  title?: string;
  message: string;
  variant?: "error" | "info" | "success";
}

interface DialogState extends DialogOptions {
  id: string;
  resolve: (value: boolean) => void;
}

interface AlertState extends AlertOptions {
  id: string;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
  showErrorToast: (error: unknown) => void;
  /** Resolves to true if user confirmed, false if cancelled */
  showDialog: (options: DialogOptions) => Promise<boolean>;
  /** The one way to ask before deleting anything. Resolves to true if the user confirmed. */
  confirmDelete: (options: ConfirmDeleteOptions) => Promise<boolean>;
  /** Shows an in-app alert modal (no confirm needed) */
  showAlert: (options: AlertOptions | string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

// How long a toast stays up; hovering pauses it
const TOAST_DURATION_MS = 4000;

const TOAST_ICON: Record<ToastType, React.ReactNode> = {
  success: (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  ),
  error: (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
      <span className="text-[13px] font-bold leading-none">!</span>
    </span>
  ),
  info: (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900">
      <Info className="h-3 w-3" strokeWidth={2.5} />
    </span>
  ),
};

function ToastItem({
  toast,
  onRemove,
}: {
  toast: Toast;
  onRemove: (id: string) => void;
}) {
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 500, damping: 34 }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={(e, { offset, velocity }) => {
        if (Math.abs(offset.x) > 75 || Math.abs(velocity.x) > 500) onRemove(toast.id);
      }}
      role={toast.type === "error" ? "alert" : "status"}
      className="group pointer-events-auto relative flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-white py-3 pl-4 pr-2.5 shadow-lg shadow-black/[0.06] dark:border-white/10 dark:bg-surface dark:shadow-black/50 max-sm:max-w-[80vw] sm:w-auto sm:min-w-[300px] sm:max-w-[420px]"
    >
      {TOAST_ICON[toast.type]}
      <p className="min-w-0 flex-1 text-sm font-medium text-gray-900 dark:text-gray-100">{toast.message}</p>
      <button
        onClick={() => onRemove(toast.id)}
        className="shrink-0 rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-white"
        aria-label="Dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      {/* Invisible timer: closes the toast when it ends; paused while hovered */}
      <span
        aria-hidden
        className="toast-timer invisible absolute group-hover:[animation-play-state:paused]"
        style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}
        onAnimationEnd={() => onRemove(toast.id)}
      />
    </motion.div>
  );
}

const DIALOG_CLOSE_MS = 150; // matches zg-dialog-out in globals.css

const DIALOG_ICON = {
  delete: Trash2,
  restore: RotateCcw,
  warning: AlertTriangle,
  info: Info,
} as const;

/**
 * The confirm pop-up. Same frame, position and entrance as every other dialog (`.zg-dialog`,
 * centred in the content area right of the sidebar). Esc or a click outside cancels; Enter
 * presses the focused button. A danger dialog focuses Cancel first, so a stray Enter never
 * deletes anything; the default dialog focuses its confirm button.
 */
function DialogModal({
  dialog,
  onAnswer,
  onGone,
}: {
  dialog: DialogState;
  /** The user chose: tell the caller now, so its work starts while the dialog fades */
  onAnswer: (confirmed: boolean) => void;
  /** The exit animation is over: remove the dialog */
  onGone: () => void;
}) {
  const isDanger = dialog.variant === "danger";
  const Icon = DIALOG_ICON[dialog.icon ?? (isDanger ? "warning" : "info")];
  const [closing, setClosing] = useState(false);
  const answered = useRef(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // Auto pop-ups (badges, login bonus) wait until this one is gone
  useHoldOverlay("confirm-dialog");

  const onAnswerRef = useRef(onAnswer);
  const onGoneRef = useRef(onGone);
  onAnswerRef.current = onAnswer;
  onGoneRef.current = onGone;
  const close = useCallback((confirmed: boolean) => {
    if (answered.current) return;
    answered.current = true;
    setClosing(true);
    onAnswerRef.current(confirmed);
    // A timer, not animationend: reduced motion has no animation to end
    setTimeout(() => onGoneRef.current(), DIALOG_CLOSE_MS);
  }, []);

  useEffect(() => {
    (isDanger ? cancelRef : confirmRef).current?.focus({ preventScroll: true });
  }, [isDanger]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(false);
      } else if (e.key === "Tab") {
        // Keep focus on the two buttons while the dialog is open
        e.preventDefault();
        (document.activeElement === cancelRef.current ? confirmRef : cancelRef).current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div
      role="presentation"
      // Covers the top bar too (full-screen quiz pages have none), but centres the panel in the
      // content area below it, where every other dialog sits
      className={`zg-dialog-backdrop fixed inset-0 left-[var(--shell-left)] z-[200] flex items-center justify-center bg-scrim px-[10vw] pb-4 pt-[88px] backdrop-blur-sm sm:px-4 sm:pt-[80px] ${closing ? "zg-dialog-closing" : ""}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close(false);
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`dialog-title-${dialog.id}`}
        aria-describedby={`dialog-message-${dialog.id}`}
        className="zg-dialog w-full max-w-sm overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-surface"
      >
        <div className="px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3.5">
            <div
              className={`zg-dialog-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger
                  ? "bg-red-50 text-red-600 ring-1 ring-inset ring-red-100 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20"
                  : "bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-200/70 dark:bg-white/[0.06] dark:text-gray-300 dark:ring-white/10"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              {dialog.title && (
                <h2
                  id={`dialog-title-${dialog.id}`}
                  className="text-balance text-[15px] font-medium leading-snug text-gray-900 dark:text-white"
                >
                  {dialog.title}
                </h2>
              )}
              {dialog.name && (
                <p
                  className="mt-1 line-clamp-2 break-words text-sm font-medium text-gray-700 dark:text-gray-200"
                  title={dialog.name}
                >
                  &ldquo;{dialog.name}&rdquo;
                </p>
              )}
              <p
                id={`dialog-message-${dialog.id}`}
                className="mt-1.5 text-pretty text-sm leading-relaxed text-gray-500 dark:text-gray-400"
              >
                {dialog.message}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-100 bg-gray-50/70 px-5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => close(false)}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-raised dark:text-gray-300 dark:hover:border-white/20 dark:hover:bg-raised dark:hover:text-white"
          >
            {dialog.cancelLabel || "Cancel"}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => close(true)}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium shadow-sm transition-colors ${
              isDanger
                ? `${dangerTint} shadow-none`
                : "bg-gray-900 text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
            }`}
          >
            {dialog.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

function AlertModal({
  alert,
  onClose,
}: {
  alert: AlertState;
  onClose: () => void;
}) {
  // Same tile, title and footer strip as the confirm dialog above, so the two read as one family
  const iconMap = {
    error: {
      icon: <AlertCircle className="h-[18px] w-[18px]" strokeWidth={2} />,
      tile: "bg-red-50 text-red-600 ring-red-100 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20",
    },
    success: {
      icon: <CheckCircle className="h-[18px] w-[18px]" strokeWidth={2} />,
      tile: "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20",
    },
    info: {
      icon: <Info className="h-[18px] w-[18px]" strokeWidth={2} />,
      tile: "bg-gray-100 text-gray-700 ring-gray-200/70 dark:bg-white/[0.06] dark:text-gray-300 dark:ring-white/10",
    },
  };
  const variant = alert.variant || "info";
  const { icon, tile } = iconMap[variant];

  return (
    <motion.div
      key={alert.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 left-[var(--shell-left)] z-[200] flex items-center justify-center bg-scrim px-[10vw] pb-4 pt-[88px] backdrop-blur-sm sm:px-4 sm:pt-[80px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.92, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        className="w-full max-w-sm overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-surface"
      >
        <div className="px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3.5">
            <div className={`zg-dialog-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${tile}`}>
              {icon}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              {alert.title && (
                <h2 className="text-[15px] font-medium leading-snug text-gray-900 dark:text-white">{alert.title}</h2>
              )}
              <p className={`text-sm leading-relaxed text-gray-500 dark:text-gray-400 ${alert.title ? "mt-1.5" : "pt-2"}`}>
                {alert.message}
              </p>
            </div>
          </div>
        </div>
        <div className="flex justify-end border-t border-gray-100 bg-gray-50/70 px-5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-gray-900 px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
          >
            OK
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [alertModal, setAlertModal] = useState<AlertState | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    // Newest on top, at most 4 at once; each closes itself when its timer bar runs out.
    // Repeating the same message (e.g. a double click) replaces it and restarts its timer.
    setToasts((prev) =>
      [{ id, message, type }, ...prev.filter((t) => t.message !== message || t.type !== type)].slice(0, 4),
    );
  }, []);

  const showErrorToast = useCallback(
    (error: unknown) => {
      let message = "An unexpected error occurred. Please try again.";
      if (error instanceof Error) {
        if (
          error.message.includes("Failed to fetch") ||
          error.message.includes("fetch") ||
          error.message.includes("Failed to connect to backend server")
        ) {
          message = "Failed to connect to the backend server.";
        } else if (
          error.message.includes("http") ||
          error.message.includes("api/")
        ) {
          message = "The API request failed.";
        } else {
          message = error.message;
        }
      } else if (typeof error === "string") {
        message = error;
      }
      showToast(message, "error");
    },
    [showToast],
  );

  const showDialog = useCallback((options: DialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      const id = Math.random().toString(36).substring(2, 9);
      // A dialog still waiting for an answer is replaced: it counts as cancelled
      resolveRef.current?.(false);
      resolveRef.current = resolve;
      setDialog({ ...options, id, resolve });
    });
  }, []);

  const confirmDelete = useCallback(
    ({ what, name, toTrash = false, detail, confirmLabel, title }: ConfirmDeleteOptions) =>
      showDialog({
        title: title ?? `Delete ${what}?`,
        name,
        message: [
          detail,
          toTrash ? "It moves to Trash, where you can restore it." : "This can't be undone.",
        ]
          .filter(Boolean)
          .join(" "),
        confirmLabel: confirmLabel ?? (toTrash ? "Delete" : "Delete forever"),
        variant: "danger",
        icon: "delete",
      }),
    [showDialog],
  );

  const handleDialogAnswer = useCallback((confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
  }, []);

  // Only the dialog that finished closing is removed: one opened right after it stays
  const handleDialogGone = useCallback((id: string) => {
    setDialog((current) => (current?.id === id ? null : current));
  }, []);

  const showAlert = useCallback((options: AlertOptions | string) => {
    const id = Math.random().toString(36).substring(2, 9);
    if (typeof options === "string") {
      setAlertModal({ id, message: options });
    } else {
      setAlertModal({ id, ...options });
    }
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider
      value={{ showToast, showErrorToast, showDialog, confirmDelete, showAlert }}
    >
      {children}

      {/* Global Toast Container */}
      {/* Top-right stack, just under the top bar (56px phone / 64px desktop) */}
      <div className="pointer-events-none fixed inset-x-3 top-[68px] z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:top-[76px]">
        <AnimatePresence>
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
          ))}
        </AnimatePresence>
      </div>

      {/* Confirm Dialog: plays its own exit before it is removed */}
      {dialog && (
        <DialogModal
          key={dialog.id}
          dialog={dialog}
          onAnswer={handleDialogAnswer}
          onGone={() => handleDialogGone(dialog.id)}
        />
      )}

      {/* Alert Modal */}
      <AnimatePresence>
        {alertModal && (
          <AlertModal alert={alertModal} onClose={() => setAlertModal(null)} />
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
