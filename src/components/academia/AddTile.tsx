import { Plus } from "lucide-react";

/**
 * The dashed "Add semester" / "Add course" tile that closes the Academia lists. It fills whatever
 * space it is given: the plus sits over the words, or beside them where the tile is slim.
 */
export default function AddTile({
  label,
  onClick,
  busy = false,
  disabled = false,
  className = "",
  tour,
}: {
  label: string;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** Its size; the tile has none of its own */
  className?: string;
  /** Marks it for the guided tours (components/tour/tours.ts) */
  tour?: string;
}) {
  return (
    <button
      type="button"
      data-tour={tour}
      onClick={onClick}
      disabled={disabled || busy}
      className={`group/add flex items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-white px-4 shadow-sm transition-colors duration-300 press-soft [container-type:size] hover:border-gray-400 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-surface/40 dark:hover:border-white/25 dark:hover:bg-raised ${className}`}
    >
      {busy ? (
        <span className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          <span className="text-sm font-medium">Adding...</span>
        </span>
      ) : (
        <span className="flex flex-col items-center gap-2 text-gray-400 transition-colors group-hover/add:text-black dark:text-gray-500 dark:group-hover/add:text-white [@container(max-height:88px)]:flex-row">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-colors group-hover/add:border-gray-400 dark:border-white/15 dark:bg-raised dark:group-hover/add:border-white/30 [@container(max-height:88px)]:h-auto [@container(max-height:88px)]:w-auto [@container(max-height:88px)]:border-0 [@container(max-height:88px)]:!bg-transparent">
            <Plus className="h-5 w-5 [@container(max-height:88px)]:h-4 [@container(max-height:88px)]:w-4" />
          </span>
          <span className="text-sm font-medium">{label}</span>
        </span>
      )}
    </button>
  );
}
