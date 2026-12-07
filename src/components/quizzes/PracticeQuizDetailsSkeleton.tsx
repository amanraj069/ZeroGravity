"use client";

import React from "react";
import { BackButton } from "@/components/BackButton";
import { pageMain, pageContainer } from "@/lib/ui";

export function PracticeQuizDetailsSkeleton() {
  return (
    <div className="bg-transparent flex-1 flex flex-col overflow-hidden">
      <main className={pageMain}>
        <div className={pageContainer}>
          {/* Header Skeleton */}
          <div className="mb-4 sm:mb-6 flex flex-col md:flex-row md:items-start justify-between gap-3 sm:gap-4">
            <div className="w-full">
              <div className="flex items-start sm:items-center gap-3">
                <div className="mt-1 sm:mt-0">
                  <BackButton href="/dashboard/quizzes" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white mb-0">
                        Quiz Details
                      </h1>
                      <div className="h-5 sm:h-6 w-32 sm:w-48 mt-0.5 sm:mt-1 rounded skeleton" />
                    </div>
                    
                    <div className="md:hidden flex flex-col items-end gap-1.5 mt-1">
                      <div className="h-[22px] w-16 rounded-md skeleton" />
                      <div className="flex items-center gap-1 mt-1">
                        <div className="h-[22px] w-14 rounded-md skeleton" />
                        <div className="h-[22px] w-14 rounded-md skeleton" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Buttons Skeleton */}
            <div className="flex flex-row sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto sm:ml-[2.75rem] md:ml-0">
              <div className="hidden md:flex items-center">
                <div className="h-[22px] w-16 rounded-md skeleton" />
              </div>
              <div className="flex-1 sm:flex-none h-9 w-full sm:w-32 rounded-lg skeleton" />
              <div className="flex-1 sm:flex-none h-9 w-full sm:w-32 rounded-lg skeleton" />
            </div>
          </div>

          {/* Stats Cards Skeleton */}
          <div className="bg-white dark:bg-[#151515] rounded-xl shadow-sm border border-gray-100 dark:border-white/10 flex flex-col mb-6 sm:mb-8">
            <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-4 sm:gap-5 sm:divide-x divide-gray-100 dark:divide-white/10">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className={`flex flex-col gap-1 ${i === 1 ? 'sm:pr-5' : i === 2 ? 'sm:px-5' : i === 3 ? 'pt-4 sm:pt-0 border-t sm:border-t-0 border-gray-100 dark:border-white/10 sm:px-5' : 'pt-4 sm:pt-0 border-t sm:border-t-0 border-gray-100 dark:border-white/10 sm:pl-5'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-4 h-4 rounded skeleton" />
                    <div className="h-3 w-16 rounded skeleton" />
                  </div>
                  <div className="h-7 sm:h-8 w-12 sm:w-16 rounded skeleton" />
                </div>
              ))}
            </div>

            {/* Bottom Details Footer Strip Skeleton */}
            <div className="hidden md:flex px-4 sm:px-5 py-3 border-t border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-[#131313]/50 rounded-b-xl flex-col md:flex-row items-start md:items-center justify-between gap-4 md:gap-6">
              <div className="flex items-center gap-3">
                <div className="h-3 w-20 rounded skeleton" />
                <div className="flex items-center gap-2">
                  <div className="h-[22px] w-16 rounded-md skeleton" />
                  <div className="h-[22px] w-16 rounded-md skeleton" />
                </div>
              </div>
            </div>
          </div>

          {/* Attempt History Skeleton */}
          <div>
            <h2 className="text-base font-medium text-black dark:text-white mb-3">
              Attempt <span className="text-gray-300 dark:text-gray-700">History</span>
            </h2>
            <div className="bg-white dark:bg-[#151515] rounded-xl shadow-sm border border-gray-100 dark:border-white/10 overflow-hidden">
              <div className="divide-y divide-gray-100 dark:divide-white/10">
                {[1, 2].map((i) => (
                  <div key={i} className="px-4 py-3 sm:px-5 sm:py-4 flex flex-row items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="h-4 w-20 rounded skeleton" />
                        <div className="h-1 w-1 rounded-full skeleton" />
                        <div className="h-4 w-16 rounded skeleton" />
                      </div>
                      <div className="h-5 sm:h-6 w-20 sm:w-24 rounded skeleton" />
                    </div>
                    
                    <div className="flex flex-col items-end sm:items-start">
                      <div className="h-4 w-12 sm:w-16 rounded mb-1.5 skeleton" />
                      <div className="h-5 sm:h-6 w-12 sm:w-16 rounded skeleton" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
