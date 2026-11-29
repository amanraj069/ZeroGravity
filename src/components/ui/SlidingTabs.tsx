"use client";

import { motion } from "framer-motion";

export interface SlidingTab<T extends string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  /** Small trailing text, e.g. a count */
  badge?: React.ReactNode;
}

/**
 * Segmented tabs whose active pill glides between options (the Goals page switcher).
 * `layoutId` must be unique per tab group on a page so pills don't jump between groups.
 */
export default function SlidingTabs<T extends string>({
  tabs,
  active,
  onChange,
  layoutId,
  className = "",
}: {
  tabs: SlidingTab<T>[];
  active: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`relative z-0 flex w-full overflow-x-auto rounded-xl border border-gray-200/50 bg-gray-100/80 p-1.5 backdrop-blur-xl dark:border-white/5 dark:bg-[#18181b]/80 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2 text-xs font-medium transition-colors sm:px-8 sm:py-2.5 sm:text-sm ${
              isActive
                ? "text-black dark:text-white"
                : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
            }`}
          >
            {isActive && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 rounded-xl border border-gray-200/50 bg-white shadow-[0_4px_12px_rgba(0,0,0,0.05)] dark:border-white/10 dark:bg-[#232327] dark:shadow-[0_4px_12px_rgba(0,0,0,0.2)]"
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                style={{ zIndex: -1 }}
              />
            )}
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge}
          </button>
        );
      })}
    </div>
  );
}
