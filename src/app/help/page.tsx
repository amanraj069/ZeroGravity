"use client";

import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import FirstSteps from "@/components/help/FirstSteps";
import Questions from "@/components/help/Questions";
import { GUIDES } from "@/components/help/guides";
import { TOUR_PATH } from "@/components/tour/WelcomeTour";
import { hubCard, hubCardArrowIn, hubIconTile } from "@/components/studentsHub/styles";
import { btnSecondary, cardTitle, sectionTitle } from "@/lib/ui";

/** Help: first steps for new members, a guide per section, and common questions. Open to everyone. */
export default function HelpPage() {
  const { isLoggedIn } = useAuth();
  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        <PageHeader
          title="Help"
          backHref={isLoggedIn ? undefined : "/"}
          actions={
            // The tour points at things on the dashboard, so it needs an account
            isLoggedIn ? (
              <Link href={TOUR_PATH} className={btnSecondary}>
                <Compass className="h-4 w-4" /> Take the tour
              </Link>
            ) : undefined
          }
        />

        <div className="space-y-8 sm:space-y-10">
          <FirstSteps />

          <section aria-labelledby="guides-title">
            <h2 id="guides-title" className={sectionTitle}>Guides</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-4 md:grid-cols-2">
              {GUIDES.map(({ slug, title, summary, icon: Icon }) => (
                <Link key={slug} href={`/help/${slug}`} className={hubCard}>
                  <span className={hubIconTile}>
                    <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${cardTitle}`}>{title}</span>
                    <span className="mt-0.5 block truncate text-sm text-gray-500 dark:text-gray-400">{summary}</span>
                  </span>
                  <ArrowRight className={hubCardArrowIn} />
                </Link>
              ))}
            </div>
          </section>

          <Questions />
        </div>
      </div>
    </DashboardLayout>
  );
}
