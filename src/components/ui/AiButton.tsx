"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Sparkles } from "lucide-react";

/**
 * The one look for an AI action: the solid primary button with Sparkles and the soft violet glow
 * behind it (`.ai-glow` in globals.css), as on Tasks & goals' AI Planner. Sized like
 * every header button (lib/ui.ts): 32px on phones, 36px from there up. `busy` swaps the icon for a spinner while a navigation or request runs.
 */
export default function AiButton({
  children,
  busy = false,
  className = "",
  wrapperClassName = "",
  ...button
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; busy?: boolean; wrapperClassName?: string }) {
  return (
    <div className={`group relative ${wrapperClassName}`}>
      <div className="ai-glow" aria-hidden />
      <button
        type="button"
        {...button}
        className={`relative inline-flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-black px-3 text-[13px] font-medium sm:h-9 sm:px-3.5 sm:text-sm text-white transition-colors hover:bg-gray-900 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-gray-100 ${className}`}
      >
        {busy ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        {children}
      </button>
    </div>
  );
}
