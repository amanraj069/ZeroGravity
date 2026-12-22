import React from "react";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";

export function CoursesListSkeleton() {
  return (
    <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 md:grid-cols-2">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="border border-gray-200 dark:border-white/10 bg-white dark:bg-[#101010] shadow-sm rounded-xl px-4 py-5 sm:px-5 sm:py-6"
        >
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3">
                {/* Course Name Skeleton */}
                <div className="w-40 sm:w-64 h-[21px] sm:h-[22px] rounded-md skeleton" />
              </div>
              <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
                {/* Grade Skeleton */}
                <div className="flex items-center gap-2">
                  <div className="w-10 h-3 rounded skeleton" />
                  <div className="w-8 h-5 rounded skeleton" />
                </div>
                {/* Credits Skeleton */}
                <div className="flex items-center gap-2">
                  <div className="w-12 h-3 rounded skeleton" />
                  <div className="w-4 h-5 rounded skeleton" />
                </div>
              </div>
            </div>
            
            {/* Actions Skeleton */}
            <div className="flex gap-1 shrink-0">
              <div className="w-8 h-8 rounded-lg skeleton" />
              <div className="w-8 h-8 rounded-lg skeleton" />
              <div className="w-8 h-8 rounded-lg skeleton" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SemesterDetailSkeleton() {
  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        {/* Header Skeleton: the page's own header, with bars for the name and the Add course button */}
        <PageHeader
          backHref="/dashboard/academia"
          title={<span className="inline-block h-6 w-40 rounded-lg align-middle skeleton sm:h-7 sm:w-56" />}
          subtitle="Manage your Courses"
          actions={<div className="h-9 w-[70px] rounded-lg skeleton sm:w-[118px]" />}
        />

        <CoursesListSkeleton />
      </div>
    </DashboardLayout>
  );
}
