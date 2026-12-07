"use client";

import React from "react";
import { BackButton } from "@/components/BackButton";
import { pageMain, pageContainer } from "@/lib/ui";

export function PracticeProgressSkeleton() {
  return (
    <div className="flex-1 flex flex-col bg-transparent overflow-x-hidden">
      <main className={`${pageMain} ${pageContainer} flex flex-col`}>
        {/* Header Skeleton */}
        <div className="mb-4 sm:mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <BackButton href="/dashboard/quizzes" />
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white mb-0.5 sm:mb-1">
                Practice Progress
              </h1>
            </div>
          </div>

          {/* Categories Capsule Tabs Skeleton */}
          <div className="flex h-10 bg-gray-100/80 dark:bg-[#131313]/80 backdrop-blur-xl p-1 rounded-lg border border-gray-200/50 dark:border-white/5 w-full md:w-auto shrink-0 overflow-hidden relative z-0">
            {/* Active tab */}
            <div className="flex-1 relative flex items-center justify-center px-3 sm:px-5 rounded-md">
              <div className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_4px_12px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md" />
              <div className="relative h-4 w-16 sm:w-20 mx-auto rounded skeleton" />
            </div>
            {/* Inactive tab */}
            <div className="flex-1 flex items-center justify-center px-3 sm:px-5 rounded-md">
              <div className="h-4 w-10 sm:w-14 rounded skeleton" />
            </div>
          </div>
        </div>

        {/* AI Insights Section Skeleton */}
        <div className="bg-white dark:bg-[#131313] border border-gray-200 dark:border-white/5 rounded-xl p-4 sm:p-5 mb-3 sm:mb-4">
          <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
            <div className="h-6 w-48 sm:w-64 rounded skeleton" />
            <div className="hidden sm:block w-8 h-8 rounded-lg skeleton" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {/* Performance Summary Skeleton */}
            <div>
              <div className="h-5 w-40 rounded mb-2 skeleton" />
              <div className="space-y-2 mb-4 sm:mb-5">
                <div className="h-4 w-full rounded skeleton" />
                <div className="h-4 w-full rounded skeleton" />
                <div className="h-4 w-5/6 rounded skeleton" />
                <div className="h-4 w-4/6 rounded hidden sm:block skeleton" />
                <div className="h-4 w-3/6 rounded hidden sm:block skeleton" />
              </div>
              {/* "Improve this category" button skeleton */}
              <div className="h-9 w-48 rounded-lg opacity-30 skeleton" />
            </div>

            {/* Topic Mastery Skeleton */}
            <div>
              <div className="h-5 w-32 rounded mb-3 skeleton" />
              <div className="space-y-4">
                {[85, 65, 70, 50, 40].map((width, i) => (
                  <div key={i}>
                    <div className="flex justify-between mb-1.5">
                      <div className="h-4 bg-gray-100 dark:bg-[#1a1a1a] rounded" style={{ width: `${120 + i * 20}px` }} />
                      <div className="h-4 w-8 rounded skeleton" />
                    </div>
                    <div className="w-[85%] h-1.5 bg-gray-100 dark:bg-[#1a1a1a]/80 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gray-200 dark:bg-[#252525] rounded-full"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 mb-4">
          {/* Bar Chart Skeleton */}
          <div className="lg:col-span-3 bg-white dark:bg-[#131313] border border-gray-200 dark:border-white/5 rounded-xl p-4 sm:p-5">
            <div className="flex flex-row items-center justify-between gap-3 mb-4">
              <div className="h-5 sm:h-6 w-36 sm:w-48 rounded skeleton" />
              {/* Quiz filter tabs skeleton */}
              <div className="hidden sm:flex gap-1 bg-gray-100 dark:bg-[#1a1a1a] p-1 rounded-lg">
                <div className="h-6 w-20 rounded-md shadow-sm skeleton" />
                <div className="h-6 w-14 bg-transparent rounded-md" />
                <div className="h-6 w-14 bg-transparent rounded-md" />
              </div>
              {/* Mobile dropdown skeleton */}
              <div className="block sm:hidden h-8 w-24 bg-gray-100 dark:bg-[#1a1a1a] rounded-lg border border-gray-200 dark:border-white/10" />
            </div>
            <div className="h-[250px] w-full rounded-lg skeleton" />
          </div>

          {/* Category Stats Overview Skeleton */}
          <div className="lg:col-span-2 bg-white dark:bg-[#131313] border border-gray-200 dark:border-white/5 rounded-xl p-4 sm:p-5 flex flex-col">
            <div className="h-5 sm:h-6 w-32 sm:w-40 rounded mb-3 sm:mb-4 skeleton" />
            <div className="flex-1 grid grid-rows-3 gap-2 sm:gap-3">
              {["Category Attempts", "Average Accuracy", "Topics Covered"].map((label) => (
                <div key={label} className="bg-gray-50 dark:bg-[#1a1a1a] rounded-lg px-3 py-2 sm:p-4 flex items-center justify-between border border-gray-100 dark:border-white/5">
                  <div className="h-4 sm:h-5 w-24 sm:w-32 rounded skeleton" />
                  <div className="h-7 w-10 sm:w-14 rounded skeleton" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 mb-8">
          {/* Pie Chart Skeleton */}
          <div className="lg:col-span-2 bg-white dark:bg-[#131313] border border-gray-200 dark:border-white/5 rounded-xl p-4 sm:p-5">
            <div className="h-5 sm:h-6 w-40 sm:w-48 rounded mb-4 skeleton" />
            <div className="h-[250px] w-full flex items-center justify-center">
              <div className="w-32 h-32 md:w-40 md:h-40 rounded-full border-[20px] border-gray-100 dark:border-[#1a1a1a]" />
            </div>
          </div>

          {/* Line Chart Skeleton */}
          <div className="lg:col-span-3 bg-white dark:bg-[#131313] border border-gray-200 dark:border-white/5 rounded-xl p-4 sm:p-5">
            <div className="flex flex-row items-center justify-between gap-3 mb-4">
              <div className="h-5 sm:h-6 w-36 sm:w-48 rounded skeleton" />
              <div className="hidden sm:flex gap-1 bg-gray-100 dark:bg-[#1a1a1a] p-1 rounded-lg">
                <div className="h-6 w-20 rounded-md shadow-sm skeleton" />
                <div className="h-6 w-14 bg-transparent rounded-md" />
                <div className="h-6 w-14 bg-transparent rounded-md" />
              </div>
              <div className="block sm:hidden h-8 w-24 bg-gray-100 dark:bg-[#1a1a1a] rounded-lg border border-gray-200 dark:border-white/10" />
            </div>
            <div className="h-[250px] w-full rounded-lg skeleton" />
          </div>
        </div>
      </main>
    </div>
  );
}
