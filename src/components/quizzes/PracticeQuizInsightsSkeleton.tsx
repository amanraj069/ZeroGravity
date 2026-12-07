"use client";

import React from "react";
import { BackButton } from "@/components/BackButton";
import { pageMain, pageContainer } from "@/lib/ui";

export function PracticeQuizInsightsSkeleton() {
  return (
    <div className="bg-transparent flex-1 flex flex-col overflow-hidden">
      <main className={pageMain}>
        <div className={pageContainer}>
          {/* Header Skeleton */}
          <div className="mb-4 sm:mb-6 flex flex-wrap items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-[180px] order-1">
              <BackButton href="/dashboard/quizzes" />
              <div>
                <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white mb-0.5 sm:mb-1">
                  Quiz Insights
                </h1>
                <div className="h-5 sm:h-6 w-32 sm:w-48 rounded skeleton" />
              </div>
            </div>

            <div className="shrink-0 order-2 sm:order-3 self-start sm:self-auto mt-0.5 sm:mt-0">
              <div className="h-9 w-[112px] sm:w-[176px] rounded-lg skeleton" />
            </div>

          </div>

          <div className="space-y-3 sm:space-y-6">
            {/* Analytics Dashboard Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
              
              <div className="md:col-span-2 grid grid-cols-[40%_60%] md:grid-cols-2 gap-0 md:gap-4 bg-white dark:bg-[#151515] md:bg-transparent md:dark:bg-transparent rounded-xl border border-gray-100 dark:border-white/10 md:border-none shadow-sm md:shadow-none p-4 sm:p-5 md:p-0">
                {/* Main Stats Card Skeleton */}
                <div className="flex flex-col justify-center pr-3 sm:pr-4 border-r border-gray-100 dark:border-white/10 md:border-none md:bg-white md:dark:bg-[#151515] md:rounded-xl md:p-5 md:px-5 md:border md:dark:border-white/10 md:shadow-sm md:h-full md:justify-between">
                  <div className="hidden md:block">
                    <div className="h-6 w-36 rounded mb-1 skeleton" />
                    <div className="h-4 w-24 rounded mb-0 sm:mb-4 skeleton" />
                  </div>
                  <div className="flex flex-col gap-4 mt-0 md:mt-4 h-full md:h-auto justify-center">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                      <div className="h-4 w-16 rounded mb-1 md:mb-0 skeleton" />
                      <div className="flex items-baseline gap-1 mt-auto md:mt-0">
                        <div className="h-5 sm:h-6 w-12 rounded skeleton" />
                        <div className="h-4 sm:h-5 w-8 rounded skeleton" />
                      </div>
                    </div>
                    <div className="flex flex-col pt-4 border-t border-gray-100 dark:border-white/10 md:flex-row md:items-center md:justify-between">
                      <div className="h-4 w-20 rounded mb-1 md:mb-0 skeleton" />
                      <div className="flex items-baseline gap-1 mt-auto md:mt-0">
                        <div className="h-5 sm:h-6 w-10 rounded skeleton" />
                        <div className="h-4 sm:h-5 w-8 rounded ml-1 skeleton" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Accuracy Chart Skeleton */}
                <div className="flex flex-col items-center justify-center pl-2 sm:pl-4 md:bg-white md:dark:bg-[#151515] md:rounded-xl md:p-5 md:px-5 md:border md:dark:border-white/10 md:shadow-sm md:min-h-[280px]">
                  <div className="hidden md:block h-6 w-32 rounded w-full mb-4 self-start skeleton" />
                  <div className="w-full min-h-[140px] md:h-full md:min-h-[180px] flex items-center justify-center">
                    <div className="w-32 h-32 md:w-40 md:h-40 rounded-full border-[16px] border-gray-100 dark:border-white/10" />
                  </div>
                  <div className="flex gap-2 sm:gap-4 justify-between md:justify-center w-full md:w-auto mt-2 px-1 md:px-0">
                    <div className="h-4 w-16 rounded skeleton" />
                    <div className="h-4 w-16 rounded skeleton" />
                  </div>
                </div>
              </div>

              {/* Progression Chart Skeleton */}
              <div className="bg-white dark:bg-[#151515] rounded-xl p-4 sm:p-5 border border-gray-100 dark:border-white/10 shadow-sm flex flex-col items-center justify-center min-h-[240px] sm:min-h-[280px]">
                <div className="h-6 w-40 rounded w-full mb-4 self-start skeleton" />
                <div className="w-full h-full min-h-[160px] sm:min-h-[180px] rounded-lg skeleton" />
              </div>
            </div>

            {/* Detailed Breakdown Skeleton */}
            <div className="space-y-2 sm:space-y-3 pt-2 pb-4 sm:pb-8">
              <div className="h-6 w-40 rounded mb-3 skeleton" />
              
              {[1, 2].map((i) => (
                <div key={i} className="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-white/10 overflow-hidden">
                  <div className="w-full p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 text-left">
                    <div className="flex items-start gap-3 w-full">
                      <div className="mt-0.5 shrink-0">
                        <div className="w-5 h-5 rounded-full skeleton" />
                      </div>
                      <div className="w-full">
                        <div className="h-4 w-20 rounded mb-1 skeleton" />
                        <div className="h-5 w-3/4 sm:w-full max-w-2xl rounded skeleton" />
                      </div>
                    </div>
                    <div className="shrink-0">
                      <div className="w-4 h-4 rounded skeleton" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
