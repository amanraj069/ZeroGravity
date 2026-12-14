"use client";

const card = "rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#131313]";

/**
 * Loading state shaped like the profile page, inside the app frame (render it in DashboardLayout).
 * `own`: your profile (points + History/Shop/Edit Card/Settings); otherwise someone else's (back arrow + title).
 */
export default function ProfileSkeleton({ own = true }: { own?: boolean }) {
  return (
    <div className="space-y-3 md:space-y-4 pb-12 pt-2 sm:pt-4" aria-busy="true" aria-label="Loading profile">
      {/* Header */}
      {own ? (
        <div className="mb-1 flex flex-col gap-3 sm:mb-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between md:justify-start md:gap-3">
            <div className="h-8 w-24 rounded skeleton sm:h-9 sm:w-28" />
            <div className="flex items-center gap-2">
              <div className="h-8 w-24 rounded-lg skeleton" />
              <div className="h-8 w-8 rounded-lg skeleton md:hidden" />
            </div>
          </div>
          <div className="flex w-full items-center gap-1.5 sm:gap-2 md:w-auto">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`h-9 flex-1 rounded-lg skeleton md:w-24 md:flex-none ${i === 1 ? "hidden md:block" : ""}`}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="mb-1 flex items-center gap-3 sm:mb-4">
          <div className="h-6 w-6 rounded skeleton sm:h-8 sm:w-8" />
          <div className="h-8 w-24 rounded skeleton sm:h-9 sm:w-28" />
        </div>
      )}

      {/* Profile card (photo, name, details, streaks) + badge showcase */}
      <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-5">
        <div className={`${card} relative flex items-stretch gap-4 p-4 sm:p-5 md:gap-6 lg:col-span-3`}>
          <div className="absolute right-4 top-4 h-8 w-8 rounded-lg skeleton sm:right-5 sm:top-5" />
          <div className="h-24 w-24 shrink-0 self-center rounded-xl skeleton md:h-40 md:w-40 lg:h-52 lg:w-52" />
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 py-1">
            <div className="pr-10">
              <div className="h-7 w-44 max-w-full rounded skeleton md:w-60 lg:h-8" />
              <div className="mt-2 flex gap-3">
                <div className="h-5 w-24 rounded skeleton" />
                <div className="h-5 w-24 rounded-full skeleton" />
              </div>
              <div className="mt-4 hidden h-4 w-80 max-w-full rounded skeleton md:block" />
            </div>
            <div className="hidden h-[68px] w-full rounded-2xl skeleton md:block" />
          </div>
        </div>

        <div className={`${card} flex flex-col p-4 sm:p-5 lg:col-span-2`}>
          <div className="mb-3 flex items-center justify-between">
            <div className="h-4 w-14 rounded skeleton" />
            {own && <div className="h-3 w-12 rounded skeleton" />}
          </div>
          <div className="grid flex-1 grid-cols-3 gap-2 sm:gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="min-h-[150px] rounded-xl skeleton sm:min-h-[180px]" />
            ))}
          </div>
        </div>
      </div>

      {/* Activity graph */}
      <div className={`${card} p-3 md:p-4`}>
        <div className="mb-4 flex items-center justify-between">
          <div className="h-4 w-56 max-w-[60%] rounded skeleton" />
          <div className="flex items-center gap-3">
            <div className="hidden h-3 w-24 rounded skeleton sm:block" />
            <div className="h-8 w-24 rounded-lg skeleton" />
          </div>
        </div>
        <div className="h-[110px] w-full rounded skeleton" />
      </div>
    </div>
  );
}
