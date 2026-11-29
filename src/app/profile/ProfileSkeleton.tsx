"use client";

import React from "react";

export default function ProfileSkeleton() {
  return (
    <div className="space-y-3 md:space-y-4 pb-12 pt-2 lg:pt-4">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2 lg:mb-6">
        <div className="flex items-center justify-between sm:justify-start sm:gap-3">
          <div className="h-8 w-32 rounded skeleton" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 rounded skeleton" />
            <div className="sm:hidden h-8 w-8 rounded skeleton" />
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 w-full sm:w-auto">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex-1 sm:flex-none h-8 w-16 sm:w-24 rounded skeleton" />
          ))}
        </div>
      </div>

      {/* Top Sections Split Skeleton */}
      <div className="flex flex-col lg:flex-row gap-3 md:gap-4 mb-4">
        {/* Left Section (60%) */}
        <div className="w-full lg:w-[60%] border border-gray-200 dark:border-white/[0.07] p-3 md:p-5 bg-white dark:bg-[#18181b] relative flex flex-col justify-center min-h-[160px] md:min-h-[200px] rounded-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 md:gap-4 w-full h-full relative">
            <div className="flex flex-row items-center gap-3 lg:gap-6 w-full sm:w-auto mt-1 sm:mt-0">
              {/* Profile Picture Skeleton */}
              <div className="w-24 h-24 md:w-32 lg:w-40 md:h-32 lg:h-40 flex-shrink-0 rounded-xl skeleton" />
              
              {/* Name and Username Skeleton */}
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-3">
                <div className="space-y-2">
                  <div className="h-7 md:h-8 w-[70%] rounded skeleton" />
                  <div className="h-4 w-32 rounded skeleton" />
                </div>
                <div className="h-4 w-24 rounded skeleton" />
                
                {/* Stats Skeleton */}
                <div className="hidden sm:flex items-center gap-4 mt-3">
                  <div className="h-14 w-28 bg-gray-50 dark:bg-[#18181b] border border-gray-100 dark:border-white/[0.07] rounded" />
                  <div className="h-14 w-28 bg-gray-50 dark:bg-[#18181b] border border-gray-100 dark:border-white/[0.07] rounded" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Section (40%) */}
        <div className="w-full lg:w-[40%] flex flex-col gap-3 md:gap-4">
          {/* Badges Strip Skeleton */}
          <div className="flex-1 border border-gray-200 dark:border-white/[0.07] p-3 bg-white dark:bg-[#18181b] min-h-[120px] flex flex-col justify-center rounded-xl">
            <div className="flex items-center justify-between mb-2 w-full">
              <div className="h-3 w-12 rounded skeleton" />
              <div className="h-2 w-16 rounded skeleton" />
            </div>
            <div className="flex items-stretch gap-2 h-full">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex-1 min-h-[90px] sm:min-h-[110px] md:min-h-[120px] bg-gray-100 dark:bg-[#18181b] border border-gray-200 dark:border-white/[0.07] rounded-xl" />
              ))}
            </div>
          </div>

          {/* Streaks Skeleton */}
          <div className="grid grid-cols-2 gap-3">
            <div className="h-16 bg-orange-50/30 dark:bg-orange-950/10 border border-orange-100 dark:border-orange-900/30 rounded-xl" />
            <div className="h-16 bg-purple-50/30 dark:bg-purple-950/10 border border-purple-100 dark:border-purple-900/30 rounded-xl" />
          </div>
        </div>
      </div>

      {/* Activity Graph Skeleton */}
      <div className="border border-gray-200 dark:border-white/[0.07] p-4 bg-white dark:bg-[#18181b] min-h-[150px] rounded-xl">
        <div className="h-4 w-48 rounded mb-6 skeleton" />
        <div className="w-full h-24 rounded skeleton" />
      </div>

      {/* Profile Details Card Skeleton */}
      <div className="border border-gray-200 dark:border-white/[0.07] p-4 md:p-6 bg-white dark:bg-[#18181b] space-y-6 rounded-xl">
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="h-3 w-16 rounded skeleton" />
            <div className="h-5 w-48 rounded skeleton" />
          </div>
          <div className="grid grid-cols-2 gap-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-20 rounded skeleton" />
                <div className="h-5 w-full rounded skeleton" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
