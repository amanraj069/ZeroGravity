import React from "react";
import { DashboardLayout } from "@/components/dashboard";
import { BackButton } from "@/components/BackButton";

export function AcademiaGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-6">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="border border-gray-200 dark:border-white/10 bg-white dark:bg-[#101010] shadow-sm p-4 sm:p-5 relative rounded-xl"
        >
          {/* Courses Count Skeleton */}
          <div className="absolute top-4 sm:top-5 right-4 sm:right-5">
            <div className="w-16 h-3 rounded skeleton" />
          </div>

          {/* Same line heights as the real card: title 21/22, SGPA 20, link 16 */}
          <div className="flex flex-col h-full">
            {/* Title Skeleton */}
            <div className="mb-3">
              <div className="w-28 sm:w-36 h-[21px] sm:h-[22px] rounded-md skeleton" />
            </div>
            
            {/* SGPA / No Grades Skeleton */}
            <div className="mb-2">
              <div className="w-24 sm:w-28 h-5 rounded-md skeleton" />
            </div>
            
            {/* View Details Skeleton */}
            <div className="mt-auto">
              <div className="w-20 h-4 rounded skeleton" />
            </div>
          </div>
        </div>
      ))}
      {/* "Add semester" card, as it closes the real grid */}
      <div className="flex min-h-[111px] items-center justify-center rounded-xl border-2 border-dashed border-gray-200 dark:border-white/10 sm:min-h-[120px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-10 w-10 rounded-full skeleton" />
          <div className="h-5 w-24 rounded skeleton" />
        </div>
      </div>
    </div>
  );
}

export default function AcademiaSkeleton() {
  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        {/* Header Skeleton */}
        <div className="mb-4 sm:mb-6">
          <div>
            <div className="flex items-center gap-3">
              <BackButton />
              <div className="min-w-0 flex-1">
                <div className="h-8 w-32 rounded-lg skeleton sm:h-9 sm:w-40" />
              </div>
              <div className="h-9 w-[116px] shrink-0 rounded-lg skeleton" />
            </div>
          </div>
        </div>
        
        <AcademiaGridSkeleton />
      </div>
    </DashboardLayout>
  );
}
