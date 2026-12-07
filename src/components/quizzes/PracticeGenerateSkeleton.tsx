"use client";

import React from "react";
import { BackButton } from "@/components/BackButton";
import { pageMain, pageContainer } from "@/lib/ui";

export function PracticeGenerateSkeleton() {
  return (
    <div className="flex-1 flex flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <div className="flex items-center justify-between gap-3 mb-4 sm:mb-6">
            <div className="flex min-w-0 items-center gap-3">
              <BackButton href="/dashboard/quizzes" />
              <div>
                <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white">
                  Generate AI Quiz
                </h1>
                <p className="hidden sm:block text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Enter a topic to generate a personalized practice quiz.
                </p>
              </div>
            </div>
            {/* Agent Mode toggle */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <div className="h-3.5 w-20 rounded skeleton sm:h-4 sm:w-24" />
              <div className="h-6 w-11 rounded-full skeleton" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#131313] p-4 sm:p-5 rounded-xl shadow-sm border border-gray-100 dark:border-white/10">
            <div className="space-y-5 sm:space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {/* Topic Skeleton */}
                <div className="md:col-span-2">
                  <div className="h-5 w-48 rounded mb-1.5 skeleton" />
                  <div className="w-full h-10 bg-gray-50 dark:bg-[#1a1a1a]/50 rounded-lg border border-gray-100 dark:border-white/10" />
                </div>

                {/* Quiz Name and Time Per Question Row Skeleton */}
                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-5 gap-4 sm:gap-6">
                  <div className="md:col-span-2">
                    <div className="h-5 w-24 rounded mb-1.5 skeleton" />
                    <div className="w-full h-10 bg-gray-50 dark:bg-[#1a1a1a]/50 rounded-lg border border-gray-100 dark:border-white/10" />
                  </div>
                  <div className="md:col-span-3">
                    <div className="h-5 w-32 rounded mb-1.5 skeleton" />
                    <div className="flex items-center gap-3 sm:gap-4 h-10">
                      <div className="flex-1 h-2.5 sm:h-3 rounded-full skeleton" />
                      <div className="w-12 h-7 sm:h-8 rounded-lg skeleton" />
                    </div>
                  </div>
                </div>

                {/* Categories Skeleton */}
                <div className="md:col-span-2">
                  <div className="h-5 w-24 rounded mb-1.5 skeleton" />
                  <div className="flex flex-wrap gap-2">
                    <div className="h-8 w-24 rounded-full skeleton" />
                    <div className="h-8 w-20 rounded-full skeleton" />
                    <div className="h-8 w-28 bg-gray-50 dark:bg-[#1a1a1a]/50 border-2 border-dashed border-gray-200 dark:border-white/15 rounded-full" />
                  </div>
                </div>

                {/* Difficulty Skeleton */}
                <div>
                  <div className="h-5 w-20 rounded mb-1.5 skeleton" />
                  <div className="flex h-10 bg-gray-100/80 dark:bg-[#131313]/80 p-1 rounded-lg border border-gray-200/50 dark:border-white/5">
                    <div className="flex-1 rounded-md shadow-sm skeleton" />
                    <div className="flex-1" />
                    <div className="flex-1" />
                    <div className="flex-1" />
                  </div>
                </div>

                {/* Number of Questions Skeleton */}
                <div>
                  <div className="h-5 w-36 rounded mb-1.5 skeleton" />
                  <div className="flex h-10 bg-gray-100/80 dark:bg-[#131313]/80 p-1 rounded-lg border border-gray-200/50 dark:border-white/5">
                    <div className="flex-1 rounded-md shadow-sm skeleton" />
                    <div className="flex-1" />
                    <div className="flex-1" />
                  </div>
                </div>
              </div>

              {/* Footer Skeleton */}
              <div className="pt-4 sm:pt-5 flex items-center justify-between gap-3 border-t border-gray-100 dark:border-white/10">
                <div className="h-5 w-32 rounded skeleton" />
                <div className="h-9 w-28 sm:w-36 rounded-lg skeleton" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
