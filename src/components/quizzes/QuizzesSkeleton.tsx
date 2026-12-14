"use client";

import React from "react";
import { cardPad, pageContainer, pageMain, toolbarRow } from "@/lib/ui";

/** Header row (back arrow, title, buttons) and toolbar (tabs, search) of a quiz list page. */
export function QuizListHeaderSkeleton({ buttons = 2, titleWidth = "w-36 sm:w-44" }: { buttons?: number; titleWidth?: string }) {
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6 sm:gap-4">
        <div className="flex items-center gap-3">
          <div className="h-6 w-6 rounded skeleton sm:h-8 sm:w-8" />
          <div className={`h-8 rounded-lg skeleton sm:h-9 ${titleWidth}`} />
        </div>
        <div className="flex items-center gap-2">
          {Array.from({ length: buttons }, (_, i) => (
            <div key={i} className={`h-9 rounded-lg skeleton ${i === 0 ? "w-14 sm:w-24" : "w-24 sm:w-28"} ${i > 1 ? "max-sm:hidden" : ""}`} />
          ))}
        </div>
      </div>
      <div className={toolbarRow}>
        <div className="h-11 w-full rounded-lg skeleton md:max-w-md" />
        <div className="h-11 w-full flex-1 rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-[#131313]" />
      </div>
    </>
  );
}

export function QuizCardsSkeleton({ type = "hosted" }: { type?: "hosted" | "practice" }) {
  return (
    <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {/* "New quiz" tile */}
      <div
        className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#151515]/40"
        style={{ minHeight: "192px" }}
      >
        <div className="mb-2.5 h-10 w-10 rounded-full skeleton" />
        <div className="h-4 w-24 rounded skeleton" />
      </div>

      {/* The quizzes of one page */}
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className={`${cardPad} flex flex-col rounded-xl border border-gray-100 bg-white shadow-sm dark:border-white/10 dark:bg-[#151515]`}
          style={{ minHeight: "192px" }}
        >
          <div className="mb-auto flex items-start justify-between gap-3">
            <div className="h-5 w-3/5 rounded-md skeleton" />
            <div className="-mr-1.5 -mt-1.5 h-8 w-8 shrink-0 rounded-lg skeleton" />
          </div>

          {type === "hosted" ? (
            <div className="mb-3 mt-1.5 flex items-center justify-between gap-2">
              <div className="h-3 w-24 rounded skeleton" />
              <div className="h-3 w-24 rounded skeleton" />
            </div>
          ) : (
            <div className="mb-auto mt-2 flex flex-row flex-wrap items-center gap-1.5">
              <div className="h-5 w-16 rounded-md skeleton" />
              <div className="h-5 w-20 rounded-md skeleton" />
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
            <div className="flex items-center gap-4">
              <div className="h-4 w-12 rounded skeleton" />
              {type === "practice" && <div className="h-4 w-16 rounded skeleton" />}
            </div>
            <div className="h-5 w-16 shrink-0 rounded-md skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function QuizzesSkeleton() {
  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <QuizListHeaderSkeleton buttons={3} />
          <QuizCardsSkeleton />
        </div>
      </main>
    </div>
  );
}
