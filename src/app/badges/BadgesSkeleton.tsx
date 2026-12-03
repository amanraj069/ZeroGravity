import { DashboardLayout } from "@/components/dashboard";
import { BackButton } from "@/components/BackButton";

/** Loading state shaped like the page: same header, tabs and badge cards. */
export default function BadgesSkeleton() {
  return (
    <DashboardLayout>
      <div className="space-y-4 pb-12 pt-2 lg:pt-4" aria-busy="true">
        <div className="flex items-center justify-between gap-3 mb-2 lg:mb-6">
          <div className="flex items-center gap-3">
            <BackButton />
            <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white">Badges</h1>
          </div>
          <div className="h-9 w-[88px] rounded-lg skeleton" />
        </div>
        <div className="mt-6 h-[46px] rounded-xl skeleton" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="flex flex-col items-center rounded-2xl bg-white shadow-sm ring-1 ring-gray-200/80 px-3 pb-4 pt-5 dark:bg-white/[0.025] dark:shadow-none dark:ring-0 sm:px-5 sm:pb-5 sm:pt-6"
            >
              <div className="h-28 w-28 rounded-full skeleton sm:h-40 sm:w-40" />
              <div className="mt-3 h-4 w-20 rounded skeleton sm:mt-4 sm:w-24" />
              <div className="mt-2 h-3 w-28 rounded skeleton sm:w-32" />
              <div className="mt-1.5 hidden h-3 w-20 rounded skeleton sm:block" />
              <div className="mt-auto w-full pt-4 sm:pt-5">
                <div className="h-1.5 w-full rounded-full skeleton" />
                <div className="mt-2 flex justify-between">
                  <div className="h-3 w-8 rounded skeleton" />
                  <div className="h-3 w-12 rounded skeleton" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
