"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * One "loading" navigation for the whole app, for buttons that navigate with router.push.
 * The latest click always wins: clicking another button, any link (sidebar, cards) or going
 * back/forward drops the earlier spinner, and Next's router abandons the earlier navigation.
 * Nothing is disabled while a page loads, so the user can always change their mind.
 */
let target: string | null = null;
let from: string | null = null; // the page the click happened on
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: string | null, fromPath: string | null = null) {
  if (target === next && from === fromPath) return;
  target = next;
  from = fromPath;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => set(null), 15000); // never stay stuck
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

if (typeof window !== "undefined") {
  document.addEventListener(
    "click",
    (e) => {
      if (target && (e.target as Element | null)?.closest?.("a[href]")) set(null);
    },
    true,
  );
  window.addEventListener("popstate", () => set(null));
}

export function useNavigateTo() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useSyncExternalStore(
    subscribe,
    () => target,
    () => null,
  );

  // Arrived somewhere else: done (seen by anything that stays mounted across pages)
  useEffect(() => {
    if (target && from !== pathname) set(null);
  }, [pathname]);

  // The page the click happened on went away: done. Without this, a destination that does not use
  // this hook left the spinner pending, and coming straight back showed it again on the old card.
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);
  useEffect(
    () => () => {
      if (target && from === pathRef.current) set(null);
    },
    [],
  );

  const navigate = useCallback(
    (path: string) => {
      set(path, pathname);
      // Tell link spinners (InteractiveLink) that a newer navigation started
      window.dispatchEvent(new Event("zg:navigate"));
      router.push(path);
    },
    [router, pathname],
  );

  return { navigatingTo: current && from === pathname ? current : null, navigate };
}
