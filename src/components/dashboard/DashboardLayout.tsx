"use client";

import { ReactNode } from "react";

interface DashboardLayoutProps {
  children: ReactNode;
  /** Page background classes. Pages moved to the new theme pass the near-black variant. */
  background?: string;
  /** Let the page fill the panel's height, so a footer line can sit at the bottom (mt-auto) */
  fill?: boolean;
}

export default function DashboardLayout({
  children,
  background = "bg-transparent", // the app shell's panel provides the page tone
  fill = false,
}: DashboardLayoutProps) {
  return (
    <div
      className={`${background} flex-1 ${fill ? "pb-4 sm:pb-6" : "pb-12 sm:pb-16"} flex flex-col transition-colors duration-500`}
    >
      <main
        className={`flex-1 max-w-6xl mx-auto lg:px-4 px-4 sm:px-6 py-2 sm:py-4 w-full${fill ? " flex flex-col" : ""}`}
      >
        {children}

        {/* <div className="mt-12 text-center">
          <Link href="/" className="text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white">
            ← Back to home
          </Link>
        </div> */}
      </main>
    </div>
  );
}
