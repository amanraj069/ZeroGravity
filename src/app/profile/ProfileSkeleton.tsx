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

      {/* Photo card (60%) + badges and streaks (40%) */}
      <div className="mb-4 flex flex-col gap-3 md:gap-4 lg:flex-row">
        <div className={`${card} relative flex w-full flex-col justify-center p-4 sm:p-5 lg:w-[60%]`}>
          <div className="absolute right-4 top-4 h-8 w-8 rounded-lg skeleton sm:right-5 sm:top-5" />
          <div className="flex items-center gap-4 md:gap-6 lg:gap-8">
            <div className="h-24 w-24 shrink-0 rounded-xl skeleton md:h-36 md:w-36 lg:h-52 lg:w-52" />
            <div className="min-w-0 flex-1 pr-10">
              <div className="h-7 w-40 max-w-full rounded skeleton md:w-56 lg:h-8" />
              <div className="mt-2.5 h-6 w-32 rounded-full skeleton" />
              <div className="mt-2 h-4 w-32 rounded skeleton" />
              <div className="mt-5 hidden h-4 w-48 rounded skeleton sm:block" />
            </div>
          </div>
        </div>

        <div className="flex w-full flex-col gap-3 md:gap-4 lg:w-[40%]">
          <div className={`${card} flex-1 p-3 sm:p-4`}>
            <div className="mb-2 flex items-center justify-between">
              <div className="h-3 w-12 rounded skeleton" />
              {own && <div className="h-3 w-12 rounded skeleton" />}
            </div>
            <div className="flex gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="min-h-[90px] flex-1 rounded-xl skeleton sm:min-h-[110px] md:min-h-[120px]" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <div key={i} className={`${card} flex h-[58px] items-center justify-between p-3 sm:h-[66px] sm:p-4`}>
                <div className="h-4 w-14 rounded skeleton md:w-24" />
                <div className="h-6 w-10 rounded skeleton" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity graph */}
      <div className={`${card} p-3 md:p-4`}>
        <div className="mb-4 flex items-center justify-between">
          <div className="h-4 w-56 max-w-[60%] rounded skeleton" />
          <div className="hidden h-3 w-24 rounded skeleton sm:block" />
        </div>
        <div className="h-[110px] w-full rounded skeleton" />
      </div>

      {/* Details */}
      <div className={`${card} space-y-4 p-4 sm:p-5`}>
        {own && (
          <div className="space-y-1.5">
            <div className="h-3 w-10 rounded skeleton" />
            <div className="h-4 w-48 max-w-full rounded skeleton" />
          </div>
        )}
        {[0, 1].map((row) => (
          <div key={row} className="grid grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-1.5">
                <div className="h-3 w-20 rounded skeleton" />
                <div className="h-5 w-24 rounded skeleton" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
