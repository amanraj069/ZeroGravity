"use client";

import React from "react";
import PageHeader from "@/components/PageHeader";
import { pageMain, pageContainer } from "@/lib/ui";

// Same frame as the practice quiz generator: the prompt card, then the settings card with Generate
const fieldBox = "w-full rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-[#131313]";
const label = "mb-1.5 h-4 rounded skeleton";
const card = "rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131313] dark:shadow-none";

export function PracticeGenerateSkeleton() {
  return (
    <div className="flex-1 flex flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <PageHeader title="Generate AI Quiz" subtitle="Turn any topic into a practice quiz" />
          <div className="space-y-4">
            {/* The prompt */}
            <div className={`${card} p-4 sm:p-5`}>
              <div className="mb-2 h-4 w-48 rounded skeleton" />
              <div className={`h-[90px] ${fieldBox}`} />
              <div className="mt-3 h-10 w-[220px] rounded-lg skeleton" />
            </div>
            {/* Quiz settings */}
            <div className={card}>
              <div className="px-4 pt-4 sm:px-5">
                <div className="h-4 w-24 rounded skeleton" />
              </div>
              <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 md:grid-cols-2">
                {["w-24", "w-32", "w-20", "w-36"].map((w, i) => (
                  <div key={i}>
                    <div className={`${label} ${w}`} />
                    <div className={i === 0 ? `h-10 ${fieldBox}` : "h-10 rounded-lg skeleton"} />
                  </div>
                ))}
                <div className="md:col-span-2">
                  <div className={`${label} w-24`} />
                  <div className="flex gap-2">
                    <div className="h-8 w-24 rounded-lg skeleton" />
                    <div className="h-8 w-16 rounded-lg skeleton" />
                    <div className="h-8 w-28 rounded-lg skeleton" />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-gray-100 px-4 py-3.5 dark:border-white/[0.06] sm:px-5">
                <div className="h-4 w-36 rounded skeleton" />
                <div className="h-9 w-36 rounded-lg skeleton" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
