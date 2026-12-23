/**
 * Which pages render inside the sidebar shell. Shared by AppLayout (to pick the frame) and the
 * shell's click-to-skeleton (which must not fire for links that leave the shell, e.g. home).
 */

const startsWithAny = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Private ones redirect to login when logged out, so they can show the shell while auth loads.
// Public ones are in the shell when signed in; of those, the ones that are also locked for guests
// (isGuestLockedPath: the leaderboard, profiles) are in the shell either way, so they show it
// while auth loads as well. Only quiz results (/leaderboard/<quiz>) wait to know who you are.
export const PRIVATE_APP_ROUTES = ["/dashboard", "/shop", "/settings", "/badges", "/profileVisitors", "/studentsHub", "/help"];
export const PUBLIC_APP_ROUTES = ["/profile", "/leaderboard"];
// Open to signed-out visitors too, inside the shell, with every other section locked (shareable pages)
export const GUEST_APP_ROUTES = ["/studentsHub", "/badges", "/help"];
// One note: its owner may have opened it to anyone with the link. The page itself shows the locked
// view when they haven't (see notes/[docId]/GuestNote.tsx).
const NOTE_PATH = /^\/dashboard\/notes\/[^/]+\/?$/;

export const isTakeQuizPath = (pathname: string) => pathname.includes("/take");
export const isPrivateAppPath = (pathname: string) => startsWithAny(pathname, PRIVATE_APP_ROUTES);
export const isPublicAppPath = (pathname: string) => startsWithAny(pathname, PUBLIC_APP_ROUTES);
export const isGuestAppPath = (pathname: string) => {
  const path = pathname.split("?")[0];
  return startsWithAny(path, GUEST_APP_ROUTES) || NOTE_PATH.test(path);
};

/**
 * Signed out, these open in the shell with a locked view in place of the page (the sections in the
 * sidebar, profiles and settings). Quiz results (/leaderboard/<quiz>) stay open to quiz players.
 */
export const isGuestLockedPath = (pathname: string) => {
  const path = pathname.split("?")[0];
  if (isGuestAppPath(path) || isTakeQuizPath(path)) return false;
  return isPrivateAppPath(path) || path === "/leaderboard" || startsWithAny(path, ["/profile"]);
};

/** Whether a logged-in user sees this page inside the shell */
export const isShellPath = (pathname: string) =>
  !isTakeQuizPath(pathname) && (isPrivateAppPath(pathname) || isPublicAppPath(pathname));
