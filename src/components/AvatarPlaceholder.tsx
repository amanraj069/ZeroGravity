/**
 * What an avatar shows when someone has no profile picture: one neutral person silhouette, the
 * same everywhere (sidebar, profile, borders, leaderboard) instead of initials. It fills its
 * parent, which sets the size, shape and background and clips the shoulders at its bottom edge.
 */
export default function AvatarPlaceholder({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      fill="currentColor"
      className={`block h-full w-full text-gray-400 dark:text-gray-500 ${className}`}
    >
      <circle cx="12" cy="9.4" r="4.2" />
      <path d="M3.5 24c0-4.7 3.8-8.2 8.5-8.2s8.5 3.5 8.5 8.2z" />
    </svg>
  );
}
