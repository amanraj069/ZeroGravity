"use client";

import { ReactNode } from "react";
import { BackButton } from "@/components/BackButton";

interface PageHeaderProps {
  title: ReactNode;
  /** A short line about the page. Phone: under the title. Wider: on the right of the title row. */
  subtitle?: ReactNode;
  /** Shown on the right instead of `subtitle` on wider screens, when the two should read differently. */
  wideSubtitle?: ReactNode;
  /** Buttons on the right of the title row. */
  actions?: ReactNode;
  /** Where the back button goes. Defaults to the previous page. */
  backHref?: string;
  className?: string;
}

/** Shared classes for a subtitle shown on the right of a title row (hand-rolled headers use them too). */
export const sideSubtitle = "hidden min-w-0 flex-1 truncate text-right text-sm text-gray-500 dark:text-gray-400 sm:block";

/**
 * The back button + title row every app page starts with. One line on wider screens: the title on
 * the left, then the subtitle and the buttons on the right. The subtitle gives way first when the
 * row is tight (it truncates), so the title and the buttons keep their width.
 */
export default function PageHeader({ title, subtitle, wideSubtitle, actions, backHref, className = "" }: PageHeaderProps) {
  const side = wideSubtitle ?? subtitle;
  return (
    <div className={`mb-4 flex items-center justify-between gap-3 sm:mb-6 sm:gap-4 ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <BackButton href={backHref} />
        <div className="min-w-0">
          <h1 className="truncate text-[22px] max-[345px]:text-xl font-light text-black dark:text-white sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-0.5 truncate text-[13px] text-gray-600 dark:text-gray-400 sm:hidden">{subtitle}</p>}
        </div>
      </div>
      {side && <p className={sideSubtitle}>{side}</p>}
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
