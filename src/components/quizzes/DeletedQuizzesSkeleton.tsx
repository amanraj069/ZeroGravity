"use client";

import React from "react";
import { cardPad, pageContainer, pageMain } from "@/lib/ui";
import { QuizListHeaderSkeleton } from "./QuizzesSkeleton";

export function DeletedQuizCardsSkeleton() {
  return (
    <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className={`${cardPad} flex flex-col rounded-xl border border-gray-100 bg-white shadow-sm dark:border-white/10 dark:bg-[#151515]`}
          style={{ minHeight: "192px" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="h-5 w-3/5 rounded-md skeleton" />
            <div className="-mr-1.5 -mt-1.5 flex shrink-0 items-center gap-0.5">
              <div className="h-8 w-8 rounded-lg skeleton" />
              <div className="h-8 w-8 rounded-lg skeleton" />
            </div>
          </div>

          <div className="mb-auto mt-2 flex flex-row flex-wrap items-center gap-1.5">
            <div className="h-5 w-16 rounded-md skeleton" />
            <div className="h-5 w-20 rounded-md skeleton" />
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
            <div className="flex items-center gap-4">
              <div className="h-4 w-12 rounded skeleton" />
              <div className="h-4 w-16 rounded skeleton" />
            </div>
            <div className="h-5 w-16 shrink-0 rounded-md bg-red-100 dark:bg-red-900/20" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DeletedQuizzesSkeleton() {
  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <QuizListHeaderSkeleton buttons={0} titleWidth="w-20 sm:w-24" />
          <DeletedQuizCardsSkeleton />
        </div>
      </main>
    </div>
  );
}
