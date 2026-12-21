"use client";

interface LoadMoreProps {
  /** Rows on screen */
  shown: number;
  /** Rows on the server */
  total: number;
  hasMore: boolean;
  loading: boolean;
  /** Why the last "Load more" failed, if it did. The rows on screen are kept. */
  error?: string | null;
  onLoadMore: () => void;
  /** Lists shorter than this never needed paging and get no "All N shown" line */
  pageSize: number;
  className?: string;
}

/**
 * The foot of a paged list: a "Load more" button while the server has more, and a count that
 * says how much of the list is on screen. Renders nothing for a list that fits on one page.
 */
export default function LoadMore({
  shown,
  total,
  hasMore,
  loading,
  error,
  onLoadMore,
  pageSize,
  className = "",
}: LoadMoreProps) {
  const showButton = hasMore || Boolean(error);
  const showCount = shown > 0 && (hasMore || total > pageSize);
  if (!showButton && !showCount) return null;

  let buttonLabel = "Load more";
  if (loading) {
    buttonLabel = "Loading…";
  } else if (error) {
    buttonLabel = "Try again";
  }

  return (
    <div className={`flex flex-col items-center gap-2 ${className}`}>
      {error && (
        <p role="alert" className="text-center text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {showButton && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-[#131313] dark:text-gray-200 dark:hover:bg-[#1a1a1a]"
        >
          {loading && (
            <span
              aria-hidden
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
          )}
          {buttonLabel}
        </button>
      )}
      {showCount && (
        <p aria-live="polite" className="text-center text-xs tabular-nums text-gray-500 dark:text-gray-400">
          {hasMore
            ? `Showing ${shown.toLocaleString()} of ${total.toLocaleString()}`
            : `All ${total.toLocaleString()} shown`}
        </p>
      )}
    </div>
  );
}
