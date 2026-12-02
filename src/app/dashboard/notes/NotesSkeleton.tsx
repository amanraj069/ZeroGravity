"use client";

import React from "react";

export default function NotesSkeleton({ isDocumentView = false }: { isDocumentView?: boolean }) {
  return (
    <div className="bg-transparent flex flex-1 h-[calc(100dvh-64px)] overflow-hidden">

      {/* ── Main Content ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-transparent">
        {!isDocumentView ? (
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-6xl px-4 py-2 sm:px-6 sm:py-4 lg:px-4">
              <div className="mt-2 sm:mt-4">
                {/* Page header: back button, title + count, actions (as on the page) */}
                <div className="mb-4 flex items-center justify-between gap-3 sm:mb-8">
                  <div className="flex items-center gap-3">
                    <div className="h-6 w-6 rounded skeleton sm:h-8 sm:w-8" />
                    <div>
                      <div className="h-8 w-28 rounded skeleton sm:h-9 sm:w-36" />
                      <div className="mt-1 h-4 w-40 rounded skeleton" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-[30px] w-[80px] rounded-md skeleton" />
                    <div className="h-[30px] w-[96px] rounded-md skeleton" />
                  </div>
                </div>
                <div className="flex flex-col gap-2 md:flex-row md:items-center">
                  <div className="h-[52px] w-full rounded-xl skeleton md:max-w-md" />
                  <div className="flex flex-1 items-center gap-2">
                    <div className="h-10 flex-1 rounded-lg skeleton" />
                    <div className="h-10 w-36 rounded-lg skeleton" />
                  </div>
                </div>
              </div>

              {/* Note cards grid */}
              <div className="pt-4 sm:pt-6">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">

                  {/* New Note dashed card */}
                  <div className="flex flex-col items-center justify-center h-44 rounded-lg border-2 border-dashed border-gray-300 dark:border-white/[0.07]">
                    <div className="w-10 h-10 rounded-full skeleton" />
                    <div className="h-[11px] w-14 rounded mt-2.5 skeleton" />
                  </div>

                  {/* Note card skeletons */}
                  {[
                    { title: "w-[75%]", lines: ["w-full", "w-[88%]", "w-[60%]"], tag: false },
                    { title: "w-[55%]", lines: ["w-full", "w-[70%]", "w-[82%]"], tag: true  },
                    { title: "w-[85%]", lines: ["w-[90%]", "w-[65%]", "w-[78%]"], tag: false },
                    { title: "w-[65%]", lines: ["w-full", "w-[80%]", "w-[50%]"], tag: true  },
                  ].map((card, i) => (
                    <div
                      key={i}
                      className="flex flex-col h-44 rounded-lg border border-gray-300 dark:border-white/[0.07] bg-white dark:bg-[#141414] overflow-hidden"
                    >
                      <div className="flex items-center gap-2 px-3.5 pt-3.5 pb-2 flex-shrink-0">
                        <div className="w-7 h-8 rounded-sm flex-shrink-0 skeleton" />
                        <div className="flex-1 min-w-0">
                          <div className={`h-[13px] ${card.title} bg-gray-200 dark:bg-gray-700 rounded`} />
                          <div className="h-[10px] w-10 rounded mt-1 skeleton" />
                        </div>
                      </div>
                      <div className="flex-1 px-3.5 space-y-1.5 overflow-hidden">
                        {card.lines.map((lw, li) => (
                          <div key={li} className={`h-[11px] ${lw} bg-gray-100 dark:bg-gray-800/60 rounded`} />
                        ))}
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2 border-t border-gray-100 dark:border-white/[0.07] flex-shrink-0">
                        {card.tag
                          ? <div className="h-[15px] w-16 rounded skeleton" />
                          : <div />
                        }
                        <div />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Editor Header */}
            <div className="h-14 border-b border-gray-200 dark:border-white/[0.07] flex items-center justify-between px-4 sm:px-6 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded skeleton" />
                <div className="h-4 w-40 sm:w-64 rounded skeleton" />
              </div>
              <div className="flex items-center gap-4 hidden sm:flex">
                <div className="w-5 h-5 rounded skeleton" />
                <div className="w-5 h-5 rounded skeleton" />
                <div className="w-5 h-5 rounded skeleton" />
                <div className="w-5 h-5 rounded skeleton" />
              </div>
            </div>

            {/* Editor Toolbar */}
            <div className="h-10 border-b border-gray-200 dark:border-white/[0.07] flex items-center gap-4 px-4 sm:px-6 flex-shrink-0 overflow-hidden">
              <div className="flex items-center gap-3 hidden sm:flex">
                <div className="w-4 h-4 rounded skeleton" />
                <div className="w-4 h-4 rounded skeleton" />
              </div>
              <div className="w-px h-4 hidden sm:block skeleton" />
              <div className="flex items-center gap-3">
                {[1, 2, 3, 4, 5].map(i => <div key={i} className="w-4 h-4 rounded skeleton" />)}
              </div>
              <div className="w-px h-4 hidden sm:block skeleton" />
              <div className="flex items-center gap-3 hidden sm:flex">
                {[1, 2, 3].map(i => <div key={i} className="w-4 h-4 rounded skeleton" />)}
              </div>
              <div className="w-px h-4 hidden sm:block skeleton" />
              <div className="h-4 w-12 rounded hidden sm:block skeleton" />
            </div>

            {/* Editor Content */}
            <div className="flex-1 p-6 sm:p-10 overflow-y-auto">
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="h-8 w-[40%] rounded mb-8 skeleton" />
                
                <div className="space-y-3">
                  <div className="h-3 w-full rounded skeleton" />
                  <div className="h-3 w-[95%] rounded skeleton" />
                  <div className="h-3 w-[85%] rounded skeleton" />
                </div>

                <div className="my-8 h-48 w-full bg-gray-50 dark:bg-[#111111] border border-gray-100 dark:border-white/[0.07] rounded-lg" />

                <div className="space-y-3">
                  <div className="h-3 w-[90%] rounded skeleton" />
                  <div className="h-3 w-[98%] rounded skeleton" />
                  <div className="h-3 w-[60%] rounded skeleton" />
                </div>
              </div>
            </div>

            {/* Status bar */}
            <div className="h-8 border-t border-gray-200 dark:border-white/[0.07] px-4 flex items-center justify-between flex-shrink-0">
              <div className="h-2 w-32 rounded skeleton" />
              <div className="h-2 w-24 rounded skeleton" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
