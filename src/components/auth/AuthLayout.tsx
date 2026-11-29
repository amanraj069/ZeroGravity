"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import ThemeToggle from "@/components/ThemeToggle";
import { HeatmapPreview, PlanetHorizon, StarField } from "@/components/space/SpaceScene";

interface AuthLayoutProps {
  children: React.ReactNode;
  heading: React.ReactNode;
  subheading: string;
}

const FEATURES = [
  {
    title: "Daily streaks",
    body: "Finish your tasks every day and watch the streak grow.",
  },
  {
    title: "Quizzes and power-ups",
    body: "Test yourself, then spend points to protect your streak.",
  },
];

export default function AuthLayout({
  children,
  heading,
  subheading,
}: AuthLayoutProps) {
  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full grid lg:grid-cols-2 bg-white dark:bg-[#0a0a0a]">
      {/* Form column (right on desktop) */}
      <div className="flex flex-col px-6 sm:px-10 py-6 sm:py-8 lg:order-2 lg:min-h-0 lg:overflow-y-auto">
        <div className="flex items-center justify-between">
          {/* On desktop the wordmark lives in the brand panel instead */}
          <Link
            href="/"
            className="text-lg font-light tracking-tight text-gray-900 dark:text-white lg:invisible"
          >
            ZeroGravity
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              aria-label="Home"
              className="text-gray-900 dark:text-white hover:opacity-70 transition-opacity"
            >
              {/* Solid house with a door cut-out, to match the filled theme toggle */}
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M11.47 3.841a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.061l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 1 0 1.061 1.06l8.69-8.689Z" />
                <path d="m12 5.432 8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.432Z" />
              </svg>
            </Link>
            <ThemeToggle />
          </div>
        </div>

        <main className="flex-1 flex items-center justify-center py-10">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full max-w-sm"
          >
            {children}
          </motion.div>
        </main>

        <footer className="flex items-center justify-between gap-4 text-xs text-gray-500 dark:text-gray-500">
          <span>© {new Date().getFullYear()} ZeroGravity</span>
          <div className="flex gap-4">
            <Link
              href="/terms"
              className="hover:text-gray-900 dark:hover:text-gray-300 transition-colors"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="hover:text-gray-900 dark:hover:text-gray-300 transition-colors"
            >
              Privacy
            </Link>
          </div>
        </footer>
      </div>

      {/* Brand panel (desktop only, left) */}
      <aside className="hidden lg:flex lg:min-h-0 p-3">
        <div className="relative flex-1 flex flex-col rounded-2xl bg-[#07080c] border border-white/[0.08] p-12 xl:p-16 [@media(max-height:860px)]:py-8 text-white overflow-hidden">
          {/* A quiet space scene behind the content */}
          <StarField />

          {/* Content column centred in the panel */}
          <div className="relative flex-1 mx-auto w-full max-w-lg flex flex-col justify-between gap-12 [@media(max-height:860px)]:gap-6">
            <div>
              <Link
                href="/"
                className="inline-block mb-16 [@media(max-height:860px)]:mb-8 text-lg font-light tracking-tight text-white"
              >
                ZeroGravity
              </Link>
              <h2 className="text-4xl xl:text-5xl font-light tracking-tight leading-[1.1]">
                {heading}
              </h2>
              <p className="mt-4 max-w-sm text-sm text-white/60 leading-relaxed">
                {subheading}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0b0d12]/80 backdrop-blur-sm p-5">
              <HeatmapPreview />
              <p className="mt-3 text-xs text-white/50">
                Every finished day shows up on your activity map.
              </p>
            </div>

            <ul className="space-y-5">
              {FEATURES.map((f) => (
                <li key={f.title} className="flex gap-3">
                  <span className="mt-[9px] h-px w-4 bg-white/40 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-white">{f.title}</p>
                    <p className="text-sm text-white/55">{f.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Planet horizon, full-bleed at the bottom of the panel, below all text.
              It shrinks (down to min-h-16) on short screens so the page never scrolls. */}
          <div className="relative -mx-12 xl:-mx-16 -mb-12 xl:-mb-16 [@media(max-height:860px)]:-mb-8 mt-12 [@media(max-height:860px)]:mt-6 h-56 min-h-16 shrink pointer-events-none" aria-hidden>
            <PlanetHorizon />
          </div>
        </div>
      </aside>
    </div>
  );
}
