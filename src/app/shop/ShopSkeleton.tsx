import { DashboardLayout } from "@/components/dashboard";
import { BackButton } from "@/components/BackButton";

export const sectionLabel = "text-base font-medium text-gray-900 dark:text-white";

/** Loading state shaped like the shop: two power-up cards, then the border grid. */
export function ShopItemsSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5 md:space-y-6">
      <div className="space-y-3">
        <h2 className={sectionLabel}>Power-Ups</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-5">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#18181b] overflow-hidden">
              <div className="mx-3 mt-3 flex flex-col items-center rounded-lg border border-gray-100 bg-gray-50 p-5 dark:border-white/[0.06] dark:bg-white/[0.03] md:p-6">
                <div className="mb-4 h-16 w-16 rounded-xl skeleton md:h-20 md:w-20" />
                <div className="h-4 w-44 rounded skeleton" />
                <div className="mt-2.5 h-4 w-36 rounded skeleton" />
              </div>
              <div className="space-y-2.5 px-3 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="h-4 w-32 rounded skeleton" />
                    <div className="mt-1.5 h-3 w-24 rounded skeleton" />
                  </div>
                  <div className="h-4 w-12 rounded skeleton" />
                </div>
                <div className="h-9 w-full rounded-lg skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <h2 className={sectionLabel}>Profile Borders</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex min-h-[260px] flex-col items-center rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#18181b] md:min-h-[420px] md:p-8">
              <div className="mb-3 mt-6 h-20 w-20 rounded-full skeleton sm:h-28 sm:w-28 md:mb-6 md:mt-8 md:h-36 md:w-36" />
              <div className="h-4 w-24 rounded skeleton md:h-5" />
              <div className="mt-2 h-3 w-32 max-w-full rounded skeleton md:mt-3" />
              <div className="mt-auto flex w-full justify-between border-t border-gray-200 pt-3 dark:border-white/10 md:pt-4">
                <div className="hidden h-4 w-14 rounded skeleton md:block" />
                <div className="h-7 w-full rounded-lg skeleton md:w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The whole Shop page while it loads */
export default function ShopSkeleton() {
  return (
    <DashboardLayout>
      <div className="mt-2 mb-8 md:mb-12 space-y-5 md:space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BackButton />
            <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white">Shop</h1>
          </div>
          <div className="h-9 w-24 rounded-xl skeleton md:h-10 md:w-28" />
        </div>
        <ShopItemsSkeleton />
      </div>
    </DashboardLayout>
  );
}
