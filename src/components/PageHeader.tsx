"use client";

import { ReactNode } from "react";
import { BackButton } from "@/components/BackButton";

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Buttons on the right of the title row. */
  actions?: ReactNode;
  /** Where the back button goes. Defaults to the previous page. */
  backHref?: string;
  className?: string;
}

/** The back button + title row every app page starts with. */
export default function PageHeader({ title, subtitle, actions, backHref, className = "" }: PageHeaderProps) {
  return (
    <div className={`mb-4 flex items-center justify-between gap-3 sm:mb-8 sm:gap-4 ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <BackButton href={backHref} />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-light text-black dark:text-white sm:text-3xl">{title}</h1>
          {subtitle && (
            <p className="mt-0.5 truncate text-sm text-gray-600 dark:text-gray-400 sm:mt-1 sm:text-base">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
