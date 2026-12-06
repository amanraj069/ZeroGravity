/**
 * Where to send someone after they log in or sign up, from a `?next=` link (e.g. a locked page
 * they tried to open as a guest). Only same-site paths are accepted, so the link can't be used
 * to bounce people to another site.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  if (/^\/(login|signup|forgot-password)(\/|\?|$)/.test(raw)) return null;
  return raw;
}

/** "/login?next=…" for the page someone is on (or wanted to open) */
export const withNext = (base: "/login" | "/signup", next: string) =>
  `${base}?next=${encodeURIComponent(next)}`;
