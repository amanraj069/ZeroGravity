"use client";

import { useEffect, useRef, useState } from "react";
import { isShellPath } from "./shellRoutes";

/**
 * The page the user just clicked through to, until it actually arrives (null when nothing is pending).
 * Lets the shell react the moment a link is clicked (highlight, loading bar, skeleton) instead of
 * looking frozen while the next page loads.
 *
 * Watches every same-site link click (sidebar, cards, menus) at the document level, in the capture
 * phase: Next's <Link> cancels the browser's own navigation to route on the client, so the click
 * has to be seen before that. Links can opt out with data-no-pending.
 */
export function usePendingNavigation(pathname: string, samePage: (a: string, b: string) => boolean) {
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null);
  const current = useRef(pathname);

  // Arrived (or went back/forward): nothing pending any more
  useEffect(() => {
    current.current = pathname;
    setPending(null);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download") || a.hasAttribute("data-no-pending") || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (samePage(url.pathname, window.location.pathname)) return;
      // Leaving the shell (home, About, Contact…): the next page has its own frame, so no shell skeleton
      if (!isShellPath(url.pathname)) return;
      setPending({ to: url.pathname, from: current.current });
    };
    const onPop = () => setPending(null);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, [samePage]);

  // Never get stuck showing a skeleton if a navigation is abandoned
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), 30000);
    return () => clearTimeout(t);
  }, [pending]);

  // Only while still on the page the click came from: the effect above clears a render late, and
  // the arriving page must not mount inside the hidden wrapper (anything it measures would read 0)
  return pending && pending.from === pathname ? pending.to : null;
}
