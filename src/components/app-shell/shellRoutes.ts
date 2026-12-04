/**
 * Which pages render inside the sidebar shell. Shared by AppLayout (to pick the frame) and the
 * shell's click-to-skeleton (which must not fire for links that leave the shell, e.g. home).
 */

const startsWithAny = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Private ones redirect to login when logged out, so they can show the shell while auth loads;
// public ones wait until we know you're logged in.
export const PRIVATE_APP_ROUTES = ["/dashboard", "/shop", "/settings", "/badges", "/profileVisitors", "/studentsHub"];
export const PUBLIC_APP_ROUTES = ["/profile", "/leaderboard"];

export const isTakeQuizPath = (pathname: string) => pathname.includes("/take");
export const isPrivateAppPath = (pathname: string) => startsWithAny(pathname, PRIVATE_APP_ROUTES);
export const isPublicAppPath = (pathname: string) => startsWithAny(pathname, PUBLIC_APP_ROUTES);

/** Whether a logged-in user sees this page inside the shell */
export const isShellPath = (pathname: string) =>
  !isTakeQuizPath(pathname) && (isPrivateAppPath(pathname) || isPublicAppPath(pathname));
