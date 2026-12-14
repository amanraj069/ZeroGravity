import type { ComponentType, ReactNode } from "react";
import { emptyText, emptyTitle } from "@/lib/ui";

/**
 * The one "nothing here" layout used across the app: a line icon, a title, one short line and,
 * when the user can do something about it, a button underneath.
 *
 *   page     (default) a whole page or tab is empty: 56px icon on a 96px tile, 18px title,
 *            36px button
 *   compact  an empty panel, table or modal inside a page: 32px icon on a 64px tile, 15px title
 *
 * Exceptions kept on purpose: Live Quizzes and Tasks & goals keep their illustrated empty states.
 */
interface EmptyStateProps {
  icon: ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
  title: ReactNode;
  description?: ReactNode;
  /** A button or link, e.g. <button className={btnPrimary}>New note</button> */
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center px-4 text-center ${
        compact ? "py-8" : "py-16 sm:py-20"
      } ${className}`}
    >
      {/* A quiet tile behind the icon: neutral in both themes, no glow */}
      <div
        className={`flex items-center justify-center border border-gray-200 bg-gray-50 dark:border-white/[0.08] dark:bg-white/[0.03] ${
          compact ? "h-16 w-16 rounded-2xl" : "h-24 w-24 rounded-3xl"
        }`}
      >
        <Icon
          aria-hidden
          strokeWidth={compact ? 1.5 : 1.25}
          className={`${compact ? "h-8 w-8" : "h-14 w-14"} text-gray-400 dark:text-gray-500`}
        />
      </div>
      {compact ? (
        <p className="mt-4 text-sm font-medium sm:text-[15px] text-gray-900 dark:text-white">{title}</p>
      ) : (
        <h2 className={`mt-5 ${emptyTitle}`}>{title}</h2>
      )}
      {description && (
        <p
          className={`mt-1.5 max-w-sm text-balance ${
            compact ? "text-[13px] leading-relaxed text-gray-500 dark:text-gray-400" : emptyText
          }`}
        >
          {description}
        </p>
      )}
      {action && <div className={compact ? "mt-4" : "mt-5"}>{action}</div>}
    </div>
  );
}
