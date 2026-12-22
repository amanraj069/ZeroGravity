"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import FirstSteps from "@/components/help/FirstSteps";
import Questions from "@/components/help/Questions";
import Tours from "@/components/help/Tours";
import { GUIDES } from "@/components/help/guides";
import { hubCard, hubCardArrowIn, hubIconTile } from "@/components/studentsHub/styles";
import { bodyText, btnSecondary, cardTitle, sectionTitle } from "@/lib/ui";

/**
 * Help & support: first steps for new members, quick tours on the real pages, guides to
 * read, common questions and a way to write to us. Open to everyone; what needs an account hides.
 */
export default function HelpPage() {
  const { isLoggedIn } = useAuth();
  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        <PageHeader
          title="Help & support"
          backHref={isLoggedIn ? undefined : "/"}
          actions={<Link href="/contact" className={btnSecondary}>Contact us</Link>}
        />

        <div className="space-y-8 sm:space-y-10">
          <FirstSteps />
          {isLoggedIn && <Tours />}

          <section aria-labelledby="guides-title">
            <h2 id="guides-title" className={sectionTitle}>See how it works</h2>
            <p className={`mt-1 ${bodyText}`}>Short guides with pictures, to read at your own pace.</p>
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
