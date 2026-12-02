"use client";

import React from "react";

export default function GoalsSkeleton({ 
  includeTabs = true,
  mode = 'daily'
}: { 
  includeTabs?: boolean;
  mode?: 'daily' | 'goals';
}) {
  return (
    <div className={`${includeTabs ? "max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-4 pt-4 sm:pt-8" : ""} space-y-2 sm:space-y-4`}>
      {/* Page header: back button + title */}
      {includeTabs && (
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-8">
          <div className="flex items-center gap-3">
            <div className="h-6 w-6 rounded skeleton sm:h-8 sm:w-8" />
            <div className="h-8 w-40 rounded skeleton sm:h-9 sm:w-52" />
          </div>
          {/* Title-row buttons: icons on phone, labelled from md */}
          <div className="flex shrink-0 items-center gap-2">
            {mode === 'daily' && (
              <>
                <div className="h-9 w-9 rounded-lg border border-gray-200 dark:border-white/15 md:w-32" />
                <div className="h-9 w-9 rounded-lg skeleton md:w-28" />
              </>
            )}
            <div className="h-9 w-9 rounded-lg border border-gray-200 dark:border-white/15 md:w-24" />
          </div>
        </div>
      )}

      {/* Main Navigation Tabs Skeleton */}
      {includeTabs && (
        <div className="flex bg-gray-100/50 dark:bg-[#18181b]/80 p-1 rounded-xl border border-gray-200/50 dark:border-white/10 relative overflow-hidden backdrop-blur-sm w-full">
          <div className={`flex-1 py-2 sm:py-2.5 flex items-center justify-center rounded-lg ${mode === 'daily' ? 'bg-gray-200 dark:bg-[#202024] shadow-sm' : 'bg-transparent'}`}>
            <div className={`h-4 w-20 sm:w-24 ${mode === 'daily' ? 'bg-gray-400 dark:bg-gray-500' : 'bg-gray-300 dark:bg-[#2a2a2f]/50'} rounded`} />
          </div>
          <div className={`flex-1 py-2 sm:py-2.5 flex items-center justify-center rounded-lg ${mode === 'goals' ? 'bg-gray-200 dark:bg-[#202024] shadow-sm' : 'bg-transparent'}`}>
            <div className={`h-4 w-12 sm:w-16 ${mode === 'goals' ? 'bg-gray-400 dark:bg-gray-500' : 'bg-gray-300 dark:bg-[#2a2a2f]/50'} rounded`} />
          </div>
        </div>
      )}

      {mode === 'daily' ? (
        /* Date picker + 7-day switcher skeleton (Daily Tasks) */
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="h-10 w-full shrink-0 rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-[#18181b] md:w-40" />
          <div className="flex h-10 w-full gap-1 rounded-lg border border-gray-200/50 bg-gray-100/80 p-1 dark:border-white/5 dark:bg-[#18181b]/80">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className={`flex flex-1 items-center justify-center rounded-md ${i === 0 ? "bg-white shadow-sm dark:bg-[#232327]" : ""}`}>
                <div className="h-3 w-8 sm:w-16 rounded skeleton" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Filter switcher skeleton (Goals) */
        <div className="flex h-10 w-full gap-1 rounded-lg border border-gray-200/50 bg-gray-100/80 p-1 dark:border-white/5 dark:bg-[#18181b]/80">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`flex flex-1 items-center justify-center rounded-md ${i === 0 ? "bg-white shadow-sm dark:bg-[#232327]" : ""}`}>
              <div className="h-3 w-10 sm:w-14 rounded skeleton" />
            </div>
          ))}
        </div>
      )}

      {/* Tasks List Skeleton */}
      <div className="space-y-2 sm:space-y-4 mt-2 sm:mt-4">
        {[1, 2].map((i) => (
          <div key={i} className="bg-white dark:bg-[#1f1f23] p-4 sm:p-5 shadow-sm border border-gray-100 dark:border-white/10 flex items-stretch gap-3 sm:gap-4 min-h-[90px] sm:min-h-[110px] rounded-xl relative">
            <div className="flex flex-col justify-between items-center shrink-0">
              <div className="w-5 h-5 sm:w-6 sm:h-6 border-2 border-gray-300 dark:border-gray-600 mt-0.5 rounded-md" />
              {/* Mobile Edit/Delete Buttons Skeleton */}
              <div className="md:hidden flex flex-col gap-1 mt-auto pb-0.5">
                <div className="w-7 h-7 rounded-md skeleton" />
                <div className="w-7 h-7 rounded-md skeleton" />
              </div>
            </div>
            <div className="flex-1 space-y-3 sm:space-y-4 py-0.5">
              <div className="flex items-start justify-between">
                <div className="space-y-1 sm:space-y-2.5 flex-1 min-w-0">
                  <div className="h-3.5 sm:h-5 w-[60%] sm:w-[40%] rounded skeleton" />
                  <div className="space-y-1 sm:space-y-1.5 mt-1">
                    <div className="h-2.5 sm:h-4 w-[90%] sm:w-[85%] rounded skeleton" />
                    <div className="h-2.5 sm:h-4 w-[75%] sm:w-[65%] rounded skeleton" />
                  </div>
                </div>
                {/* Desktop Edit/Delete Buttons Skeleton */}
                <div className="hidden md:flex items-center gap-1 ml-2 shrink-0">
                  <div className="w-8 h-8 rounded-lg skeleton" />
                  <div className="w-8 h-8 rounded-lg skeleton" />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="h-3 sm:h-3.5 w-32 sm:w-40 rounded skeleton" />
                  <div className="absolute bottom-4 right-4 md:static md:bottom-auto md:right-auto h-4 sm:h-5 w-14 sm:w-20 bg-gray-100 dark:bg-[#1f1f23]/30 border border-gray-200 dark:border-white/15 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

