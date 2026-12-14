"use client";

import React from "react";
import { BackButton } from "@/components/BackButton";
import { card, cardPad, pageContainer, pageMain } from "@/lib/ui";

/** The practice quiz page while it loads: title row, the overview bento, answers */
export function PracticeQuizDetailsSkeleton() {
  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <div className="mb-4 sm:mb-6">
            <div className="flex items-center justify-between gap-3 sm:gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <BackButton href="/dashboard/quizzes" />
                <div>
                  <div className="skeleton h-7 w-48 rounded sm:h-9 sm:w-64" />
                  <div className="skeleton mt-1.5 h-4 w-32 rounded sm:hidden" />
                </div>
              </div>
              <div className="hidden items-center gap-2 sm:flex">
                <div className="skeleton h-4 w-36 rounded" />
                <div className="skeleton h-9 w-40 rounded-lg" />
                <div className="skeleton h-9 w-24 rounded-lg" />
              </div>
            </div>
            <div className="mt-3 flex gap-2 sm:hidden">
              <div className="skeleton h-9 flex-1 rounded-lg" />
              <div className="skeleton h-9 flex-1 rounded-lg" />
            </div>
          </div>

          {/* The overview bento: trial result, trial picker, the two numbers as rows, the details strip */}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div
              className={`${card} col-span-2 grid grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-5 gap-y-4 p-4 sm:gap-x-6 sm:p-5`}
            >
              <div className="skeleton h-24 w-24 rounded-full sm:h-32 sm:w-32" />
              <div className="min-w-0">
                <div className="skeleton h-4 w-16 rounded" />
                <div className="skeleton mt-2 h-3 w-36 rounded" />
                <div className="mt-3 hidden grid-cols-3 gap-2 sm:grid">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="skeleton h-[54px] rounded-lg" />
                  ))}
                </div>
              </div>
              <div className="col-span-2 grid grid-cols-3 gap-2 sm:hidden">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-[54px] rounded-lg" />
                ))}
              </div>
            </div>
            <div className={`${card} ${cardPad} flex flex-col`}>
              <div className="skeleton h-3.5 w-14 rounded" />
              <div className="flex flex-1 gap-2 pt-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="h-[14px]" />
                    <div className="skeleton min-h-10 w-full flex-1 rounded-md" />
                    <div className="skeleton h-3 w-5 rounded" />
                  </div>
                ))}
              </div>
            </div>
            <div className={`${card} flex flex-col divide-y divide-gray-100 dark:divide-white/[0.06]`}>
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex flex-1 flex-col justify-center gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5"
                >
                  <div className="skeleton h-3.5 w-20 rounded" />
                  <div className="skeleton h-7 w-14 rounded" />
                </div>
              ))}
            </div>
            <div className={`${card} col-span-2 grid grid-cols-2 overflow-hidden sm:grid-cols-4 xl:col-span-4`}>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`${cardPad} border-gray-100 dark:border-white/[0.06] ${i % 2 === 1 ? "border-l" : ""} ${
                    i >= 2 ? "border-t sm:border-t-0" : ""
                  } ${i === 2 ? "sm:border-l" : ""}`}
                >
                  <div className="skeleton h-3.5 w-20 rounded" />
                  <div className="skeleton mt-2 h-[22px] w-16 rounded" />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 sm:mt-8">
            <div className="skeleton mb-3 h-5 w-24 rounded" />
            <div className={`${card} flex items-center gap-5 p-5`}>
              <div className="skeleton h-16 w-14 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-40 rounded" />
                <div className="skeleton h-3 w-full max-w-md rounded" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
