"use client";

import React from "react";
import { pageContainer } from "@/lib/ui";

export default function CreateQuizSkeleton() {
  return (
    <div className="bg-transparent flex-1 flex flex-col overflow-hidden">
      {/* Header Skeleton */}
      <div className="bg-transparent shrink-0">
        <div className={`${pageContainer} py-4 sm:py-8`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center text-gray-200 dark:text-gray-800 rounded-lg">
                <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-l-2 border-t-2 rotate-[-45deg] bg-transparent" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-2xl sm:text-3xl font-light text-gray-300 dark:text-gray-600 border-b-2 border-gray-200 dark:border-white/15 pb-1 w-full max-w-[300px]">
                    Enter Quiz Title...
                  </div>
                  {/* Mobile Top Actions Skeleton */}
                  <div className="flex sm:hidden items-center gap-2 shrink-0">
                    <div className="w-9 h-9 border border-gray-200 dark:border-white/10 rounded-lg" />
                    <div className="w-9 h-9 rounded-lg skeleton" />
                  </div>
                </div>
                <div className="text-sm mt-1 text-gray-300 dark:text-gray-600">
                  Add a description (optional)
                </div>
              </div>
            </div>
            {/* Desktop Actions Skeleton */}
            <div className="hidden sm:flex sm:ml-4 items-center gap-2">
              <div className="w-32 h-9 border border-gray-200 dark:border-white/10 rounded-lg" />
              <div className="w-32 h-9 rounded-lg skeleton" />
            </div>
          </div>
        </div>
      </div>

      <main className="flex-1 pb-24 sm:pb-8 overflow-hidden">
        <div className={`${pageContainer} grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6`}>
          
          {/* Sidebar Skeleton (Question Panel) - Desktop Only */}
          <aside className="hidden md:block md:col-span-3">
            <div className="bg-white dark:bg-[#1a1a1a] shadow-sm border border-gray-100 dark:border-white/15 h-[600px] flex flex-col rounded-xl">
              <div className="p-4 sm:p-5 pb-3 sm:pb-4 border-b border-gray-100 dark:border-white/15 flex-shrink-0">
                <div className="h-5 w-24 rounded skeleton" />
              </div>
              <div className="flex-1 p-4 sm:p-5 pt-3 sm:pt-4 overflow-hidden">
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-10 border-2 border-gray-100 dark:border-white/15 bg-gray-50/50 dark:bg-[#252525]/30 rounded-lg" />
                  ))}
                </div>
              </div>
              <div className="p-4 border-t border-gray-100 dark:border-white/15 space-y-2 mt-auto">
                <div className="h-9 w-full bg-gray-50 dark:bg-[#252525] border border-dashed border-gray-200 dark:border-gray-600 rounded-lg" />
                <div className="h-9 w-full bg-gray-50 dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/15 rounded-lg" />
              </div>
            </div>
          </aside>

          {/* Main Content Skeleton */}
          <section className="md:col-span-9">
            <div className="bg-white dark:bg-[#1a1a1a] shadow-sm border border-gray-100 dark:border-white/15 flex flex-col overflow-hidden h-[calc(100dvh-180px)] md:h-[600px] rounded-xl">
              {/* Question Header Skeleton */}
              <div className="px-3 sm:px-5 py-2.5 sm:py-3 bg-gray-50 dark:bg-[#131313] border-b border-gray-100 dark:border-white/15 flex items-center justify-between">
                <div className="h-6 w-24 rounded skeleton" />
                <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                  <div className="h-8 w-20 sm:w-28 rounded-lg skeleton" />
                  <div className="h-8 w-20 sm:w-28 rounded-lg skeleton" />
                </div>
              </div>

              {/* Question Input Section */}
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-4 sm:p-5 space-y-3 sm:space-y-4">
                  <div className="space-y-1.5">
                    <div className="h-5 w-24 rounded skeleton" />
                    <div className="h-10 w-full rounded-lg skeleton" />
                  </div>

                  <div className="space-y-2">
                    <div className="h-5 w-32 rounded skeleton" />
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-10 w-full bg-white dark:bg-[#252525]/40 border border-gray-200 dark:border-gray-600 flex items-center px-3 gap-2 sm:gap-3 rounded-lg">
                          <div className="w-3.5 h-3.5 rounded-full shrink-0 skeleton" />
                          <div className="h-3 w-1/2 rounded skeleton" />
                        </div>
                      ))}
                      <div className="h-10 w-full border border-dashed border-gray-200 dark:border-white/15 rounded-lg" />
                    </div>
                  </div>
                </div>

                {/* Bottom Actions Skeleton - Fixed at bottom of section */}
                <div className="mt-auto p-4 lg:px-5 border-t border-gray-100 dark:border-white/15 bg-white dark:bg-[#1a1a1a] space-y-3 sm:space-y-0">
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end sm:gap-2">
                    {/* AI Button Skeleton */}
                    <div className="col-span-2 sm:w-40 sm:mr-auto h-9 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-white/10 dark:via-white/20 dark:to-white/10 border border-gray-300 dark:border-white/20 rounded-lg" />
                    {/* Regular Button Skeletons */}
                    <div className="h-9 sm:w-44 border border-gray-200 dark:border-white/15 rounded-lg" />
                    <div className="h-9 sm:w-36 border border-gray-200 dark:border-white/15 rounded-lg" />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Mobile Sticky Question Panel Skeleton */}
      <div className="fixed bottom-0 left-0 right-0 z-40 md:hidden px-3 pb-3">
        <div className="border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] shadow-lg px-4 py-3 flex items-center justify-between rounded-xl">
          <div className="h-4 w-28 rounded skeleton" />
          <div className="w-4 h-4 border-b-2 border-r-2 rotate-[-135deg] border-gray-400 mt-1" />
        </div>
      </div>
    </div>
  );
}

