import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";

/** Loading state of Help & support: the guide cards, two across */
export default function HelpSkeleton() {
  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        <PageHeader title="Help & support" />
        <div className="h-6 w-20 rounded skeleton" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-4 md:grid-cols-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-[70px] rounded-xl skeleton sm:h-[86px]" />
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

/** Loading state of one guide: its steps, text beside a picture */
export function GuideSkeleton() {
  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        <div className="mb-4 h-8 w-48 rounded-lg skeleton sm:mb-6 sm:h-9" />
        <div className="space-y-3 sm:space-y-4">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-[340px] rounded-xl skeleton md:h-[242px]" />
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
