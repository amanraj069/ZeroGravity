/**
 * Recovering from a script that failed to download.
 *
 * Next.js loads each page's code in chunks as you navigate. A chunk can fail on a flaky connection
 * (the request times out) or after a deploy (the open tab asks for a file the new build replaced).
 * Either way the page can't run, and a fresh load fixes it: the browser fetches the current build.
 * The reload is guarded so a chunk that keeps failing shows the error screen instead of looping.
 */

const KEY = "zg:chunk-reload";
const GUARD_MS = 10_000;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const e = error as { name?: string; message?: string };
  const text = `${e.name ?? ""} ${e.message ?? String(error)}`;
  return /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    text,
  );
}

/** Reload the page, unless this page already reloaded for a chunk in the last few seconds. Returns whether it reloads. */
export function reloadOnceForChunk(): boolean {
  try {
    const last = JSON.parse(sessionStorage.getItem(KEY) || "null") as { path: string; at: number } | null;
    if (last && last.path === location.pathname && Date.now() - last.at < GUARD_MS) return false;
    sessionStorage.setItem(KEY, JSON.stringify({ path: location.pathname, at: Date.now() }));
  } catch {
    // No sessionStorage (private mode): reload anyway, the browser's own cache keeps it cheap
  }
  location.reload();
  return true;
}
