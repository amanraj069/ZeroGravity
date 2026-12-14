"use client";

import React from "react";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { pageContainer } from "@/lib/ui";

/**
 * The live quiz screens (the host's control panel and the player's join flow) take the whole
 * window: a slim bar with the wordmark and the theme switch, then the page filling the rest.
 * No site navigation or footer, so nothing competes with the quiz on a shared screen.
 */
export default function LiveQuizFrame({ children, fit = false }: { children: React.ReactNode; fit?: boolean }) {
  // fit: from 1024px the page is exactly the window tall (never under 540px, where the page scrolls
  // instead of squeezing), and long lists scroll or shrink inside their cards
  return (
    <div className={`flex min-h-dvh flex-col ${fit ? "lg:h-dvh lg:min-h-[540px]" : ""}`}>
      <header className="shrink-0 border-b border-gray-200/70 dark:border-white/[0.06]">
        <div className={`${pageContainer} flex h-14 items-center justify-between sm:h-16`}>
          <Link
            href="/"
            className="text-xl font-light text-black transition-colors hover:text-gray-600 dark:text-white dark:hover:text-gray-300 sm:text-2xl"
          >
            ZeroGravity
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className={`${pageContainer} flex flex-1 flex-col py-4 sm:py-6 ${fit ? "lg:min-h-0" : ""}`}>{children}</main>
    </div>
  );
}
