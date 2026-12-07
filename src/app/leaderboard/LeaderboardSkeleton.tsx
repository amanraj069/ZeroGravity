import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";

/** Loading state shaped like the leaderboard: same header, table card and rows */
export default function LeaderboardSkeleton() {
  return (
    <DashboardLayout>
      <div className="mt-2 mb-12 sm:mt-4" aria-busy="true">
        <PageHeader
          title="Leaderboard"
          subtitle={<span className="inline-block h-4 w-44 rounded align-middle skeleton sm:w-52" />}
        />
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#131313] dark:shadow-none">
          <div className="flex h-[41px] items-center gap-4 border-b border-gray-200 bg-gray-50/70 px-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-5">
            <div className="h-3 w-8 rounded skeleton sm:ml-1" />
            <div className="ml-4 h-3 w-14 rounded skeleton sm:ml-8" />
            <div className="ml-auto hidden h-3 w-10 rounded skeleton sm:block" />
            <div className="ml-auto h-3 w-10 rounded skeleton sm:ml-0" />
            <div className="hidden h-3 w-12 rounded skeleton sm:block" />
          </div>
          <div className="divide-y divide-gray-100 dark:divide-white/[0.06]">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-3 py-3 sm:px-5 sm:py-3.5">
                <div className="flex w-10 shrink-0 justify-center sm:w-14">
                  <div className={`rounded skeleton ${i < 3 ? "h-7 w-7 rounded-full sm:h-8 sm:w-8" : "h-3.5 w-4"}`} />
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="h-9 w-9 shrink-0 rounded-xl skeleton sm:h-11 sm:w-11" />
                  <div className="min-w-0 space-y-1.5">
                    <div className="h-3.5 w-28 rounded skeleton sm:w-36" />
                    <div className="h-3 w-20 rounded skeleton sm:w-24" />
                  </div>
                </div>
                <div className="hidden h-3.5 w-12 rounded skeleton sm:block" />
                <div className="h-3.5 w-12 rounded skeleton" />
                <div className="hidden h-3.5 w-14 rounded skeleton sm:block" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
