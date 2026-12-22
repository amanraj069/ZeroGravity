"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { NAV_GROUPS } from "@/components/app-shell/navigation";

/** The zero of "404", drawn as an orbit with one small body travelling along it. */
function OrbitZero({ still }: { still: boolean }) {
  // Sized in em so it lines up with the numerals around it at every breakpoint
  const ring = "M30 3 A25.5 33 0 1 1 29.99 3 Z";
  return (
    <svg
      viewBox="0 0 60 72"
      className="mx-[0.02em] inline-block h-[0.72em] w-[0.6em] overflow-visible"
      aria-hidden
    >
      <path d={ring} fill="none" stroke="currentColor" strokeWidth={4} />
      <circle
        r={5.5}
        fill="currentColor"
        {...(still ? { cx: 51, cy: 17 } : {})}
      >
        {!still && (
          <animateMotion
            dur="9s"
            repeatCount="indefinite"
            path={ring}
            rotate="auto"
          />
        )}
      </circle>
    </svg>
  );
}

export default function NotFound() {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const reduceMotion = useReducedMotion() ?? false;
  const [canGoBack, setCanGoBack] = useState(false);
  const [path, setPath] = useState("");

  // Read after mount so the server and browser render the same first frame: this page is built
  // once for every address, so the server doesn't know which one was asked for
  useEffect(() => setCanGoBack(window.history.length > 1), []);
  useEffect(() => setPath(pathname), [pathname]);

  // The page covers the whole window, so the navbar, footer or sidebar underneath shouldn't scroll
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, []);

  const shortcuts = isLoggedIn
    ? NAV_GROUPS.flatMap((g) => g.items).filter((i) =>
        ["Notes", "Tasks & goals", "Quizzes", "Leaderboard"].includes(i.label),
      )
    : [];

  return (
    // Drawn over the app's own chrome (navbar, footer or sidebar) so the 404 fills the window
    <div
      data-fullscreen-page
      className="fixed inset-0 z-[150] flex flex-col overflow-y-auto bg-[#f9fafb] dark:bg-[#0a0a0a]"
    >
      <div className="px-5 py-4 sm:px-8 sm:py-5">
        <Link
          href={isLoggedIn ? "/dashboard" : "/"}
          className="text-xl font-light text-black transition-colors hover:text-gray-600 dark:text-white dark:hover:text-gray-300 sm:text-2xl"
        >
          ZeroGravity
        </Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-24 pt-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md text-center"
        >
          <p
            aria-label="404"
            className="flex items-center justify-center text-[7.5rem] font-extralight leading-none tracking-tight text-gray-900 dark:text-white sm:text-[10rem]"
          >
            <span aria-hidden>4</span>
            <OrbitZero still={reduceMotion} />
            <span aria-hidden>4</span>
          </p>

          <h1 className="mt-8 text-2xl font-light text-black dark:text-white sm:text-3xl">
            This page drifted out of orbit
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed [text-wrap:balance] text-gray-600 dark:text-gray-400 sm:text-base">
            There&apos;s nothing{" "}
            {path ? (
              <>
                at{" "}
                <code className="break-all rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[0.85em] text-gray-800 dark:bg-white/[0.06] dark:text-gray-200">
                  {path}
                </code>
              </>
            ) : (
              "here"
            )}
            . The link may be broken, or the page may have moved.
          </p>

          <div className="mt-8 flex items-center justify-center gap-2">
            {canGoBack && (
              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.04] dark:hover:text-white"
              >
                <ArrowLeft size={15} />
                Go back
              </button>
            )}
            <Link
              href={isLoggedIn ? "/dashboard" : "/"}
              className="inline-flex h-9 items-center rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
            >
              {isLoggedIn ? "Go to dashboard" : "Go home"}
            </Link>
          </div>

          {shortcuts.length > 0 && (
            <nav
              aria-label="Other places"
              className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-gray-200 pt-6 dark:border-white/[0.08]"
            >
              {shortcuts.map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="inline-flex items-center gap-1.5 text-sm text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                >
                  <Icon size={14} strokeWidth={1.75} />
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </motion.div>
      </div>
    </div>
  );
}
