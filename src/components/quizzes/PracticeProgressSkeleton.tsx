"use client";

import React from "react";
import { BackButton } from "@/components/BackButton";
import { card, cardPad, pageContainer, pageMain } from "@/lib/ui";

/** Practice progress while it loads: title row with category tabs, then the bento's tiles */
export function PracticeProgressSkeleton() {
  return (
    <div className="flex flex-1 flex-col overflow-x-hidden bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <div className="mb-4 flex flex-col justify-between gap-3 sm:mb-6 sm:gap-4 md:flex-row md:items-center">
            <div className="flex items-center gap-3">
              <BackButton href="/dashboard/quizzes" />
              <h1 className="text-[22px] font-light text-black dark:text-white sm:text-3xl">Practice progress</h1>
            </div>
            <div className="skeleton h-10 w-full rounded-lg md:w-56" />
          </div>

          {/* The bento: insights (five topic bars), score chart and four numbers, category donut and accuracy chart */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
            <div className={`${card} p-5 sm:p-7 lg:col-span-5`}>
              <div className="skeleton mb-6 h-5 w-40 rounded sm:mb-7" />
              <InsightSkeleton />
            </div>

            <ChartSkeleton className="lg:col-span-3" />

            <div className={`${card} flex flex-col lg:col-span-2`}>
              <div className="flex min-h-8 items-center px-4 pt-4 sm:px-5 sm:pt-5">
                <div className="skeleton h-4 w-24 rounded" />
              </div>
              <div className="mt-2 flex flex-1 flex-col divide-y divide-gray-100 pb-1 dark:divide-white/[0.06]">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex flex-1 items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="skeleton h-4 w-28 rounded" />
                    <div className="skeleton h-6 w-12 rounded" />
                  </div>
                ))}
              </div>
            </div>

            <div className={`${card} ${cardPad} flex flex-col lg:col-span-2`}>
              <div className="skeleton mb-4 h-4 w-36 rounded" />
              <div className="flex flex-1 items-center gap-4 sm:gap-5 lg:flex-col lg:items-stretch lg:justify-center xl:flex-row xl:items-center">
                <div className="skeleton h-28 w-28 shrink-0 rounded-full sm:h-36 sm:w-36 lg:h-28 lg:w-28 lg:self-center xl:h-36 xl:w-36 xl:self-auto" />
                <div className="flex-1 space-y-3 px-2 lg:flex-none xl:flex-1">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="skeleton h-3.5 w-full rounded" />
                  ))}
                </div>
              </div>
            </div>

            <ChartSkeleton className="lg:col-span-3" />
          </div>
        </div>
      </main>
    </div>
  );
}

function ChartSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`${card} ${cardPad} ${className}`}>
      <div className="mb-4 flex h-8 items-center">
        <div className="skeleton h-4 w-32 rounded" />
      </div>
      <div className="skeleton h-[220px] w-full rounded-lg sm:h-[240px]" />
    </div>
  );
}

/** The insights card while it loads: the same two columns, five bars and a filled summary */
export function InsightSkeleton({ label }: { label?: string }) {
  return (
    <div className="grid grid-cols-1 gap-7 xl:grid-cols-2 xl:gap-12" aria-label={label}>
      <div className="flex flex-col">
        <div className="space-y-2.5">
          {["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-10/12", "w-full", "w-2/3"].map((w, i) => (
            <div key={i} className={`skeleton h-3.5 rounded ${w} ${i > 3 ? "hidden sm:block" : ""}`} />
          ))}
        </div>
        <div className="skeleton mt-5 h-9 w-48 rounded-lg xl:mt-auto" />
      </div>
      <div className="flex flex-col">
        <div className="skeleton mb-4 h-3.5 w-28 rounded" />
        <div className="flex flex-1 flex-col justify-between gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i}>
              <div className="skeleton mb-2 h-3.5 w-1/2 rounded" />
              <div className="skeleton h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
