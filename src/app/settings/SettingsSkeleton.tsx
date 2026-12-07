import PageHeader from "@/components/PageHeader";

/** Loading state shaped like Settings (render inside DashboardLayout) */
export default function SettingsSkeleton() {
  return (
    <div className="mt-2 pb-10 sm:mt-4">
      <PageHeader title="Settings" subtitle="Manage your profile, account and preferences" />
      <div className="mb-4 h-10 rounded-lg skeleton lg:hidden" />
      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <div className="hidden space-y-0.5 lg:block">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 rounded-lg skeleton" />
          ))}
        </div>
        <div className="mx-auto w-full max-w-3xl rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#131313] sm:p-5 lg:mx-0">
          <div className="h-5 w-20 rounded skeleton" />
          <div className="mt-2 h-4 w-64 max-w-full rounded skeleton" />
          <div className="mt-6 flex items-center gap-4">
            <div className="h-16 w-16 rounded-full skeleton" />
            <div className="space-y-2">
              <div className="h-4 w-32 rounded skeleton" />
              <div className="h-3.5 w-24 rounded skeleton" />
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-[66px] rounded-lg skeleton" />
            <div className="h-[66px] rounded-lg skeleton" />
          </div>
          <div className="mt-5 h-[66px] rounded-lg skeleton" />
          <div className="mt-5 h-[66px] rounded-lg skeleton" />
        </div>
      </div>
    </div>
  );
}
