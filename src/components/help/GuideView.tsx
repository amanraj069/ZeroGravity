"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import { tourById, tourPath } from "@/components/tour/tours";
import { btnPrimary, btnSecondary, card, cardHover, cardTitle, metaText, sectionTitle } from "@/lib/ui";
import { GUIDES, guideBySlug } from "./guides";
import Sketch from "./Sketches";

/** One guide: numbered steps, each beside a picture of the screen it's about */
export default function GuideView({ slug }: { slug: string }) {
  const { isLoggedIn } = useAuth();
  const guide = guideBySlug(slug);
  if (!guide) return null;
  // A tour runs on the section's real page, so it needs an account
  const tour = isLoggedIn && guide.tour ? tourById(guide.tour) : undefined;
  const index = GUIDES.indexOf(guide);
  const previous = GUIDES[index - 1];
  const next = GUIDES[index + 1];

  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        <PageHeader
          title={guide.title}
          backHref="/help"
          actions={
            <>
              {tour && (
                <Link href={tourPath(tour)} aria-label="Take the tour" className={`${btnSecondary} max-[340px]:hidden max-sm:w-9 max-sm:px-0`}>
                  <Compass className="h-4 w-4" />
                  <span className="max-sm:hidden">Take the tour</span>
                </Link>
              )}
              <Link href={guide.open.href} className={btnPrimary}>
                <span className="sm:hidden">Open</span>
                <span className="max-sm:hidden">{guide.open.label}</span>
              </Link>
            </>
          }
        />

        <ol className="space-y-3 sm:space-y-4">
          {guide.steps.map((step, i) => (
            <li key={step.title} className={`${card} grid grid-cols-1 overflow-hidden md:grid-cols-2`}>
              <div className="flex gap-3.5 p-4 sm:p-6 md:self-center">
                <span
                  aria-hidden
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-200 text-[13px] font-medium tabular-nums text-gray-600 dark:border-white/15 dark:text-gray-300"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 pt-0.5">
                  <h2 className={cardTitle}>{step.title}</h2>
                  <p className="mt-1.5 max-w-md text-sm leading-relaxed text-gray-600 dark:text-gray-400">{step.text}</p>
                </div>
              </div>
              {/* Every picture sits in the same frame, so the steps read as one column */}
              <div className="flex items-center border-t border-gray-200 bg-gray-100 px-4 py-6 dark:border-white/[0.06] dark:bg-panel md:min-h-[240px] md:border-l md:border-t-0 md:px-8">
                <Sketch id={step.sketch} />
              </div>
            </li>
          ))}
        </ol>

        <section aria-labelledby="good-to-know" className="mt-8 sm:mt-10">
          <h2 id="good-to-know" className={sectionTitle}>Good to know</h2>
          <ul className={`${card} mt-3 divide-y divide-gray-100 dark:divide-white/[0.06] sm:mt-4`}>
            {guide.notes.map((note) => (
              <li key={note} className="px-4 py-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400 sm:px-5 sm:py-3.5">
                {note}
              </li>
            ))}
          </ul>
        </section>

        <nav aria-label="Other guides" className="mt-8 grid grid-cols-2 gap-3 sm:mt-10">
          <Link href={previous ? `/help/${previous.slug}` : "/help"} className={`${card} ${cardHover} flex items-center gap-3 p-3.5 sm:p-4`}>
            <ArrowLeft className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0">
              <span className={`block ${metaText}`}>{previous ? "Previous" : "Back to"}</span>
              <span className="block text-sm font-medium leading-snug text-gray-900 dark:text-white">{previous?.title ?? "All guides"}</span>
            </span>
          </Link>
          <Link
            href={next ? `/help/${next.slug}` : "/help"}
            className={`${card} ${cardHover} flex items-center justify-end gap-3 p-3.5 text-right sm:p-4`}
          >
            <span className="min-w-0">
              <span className={`block ${metaText}`}>{next ? "Next" : "Back to"}</span>
              <span className="block text-sm font-medium leading-snug text-gray-900 dark:text-white">{next?.title ?? "All guides"}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-gray-400" />
          </Link>
        </nav>
      </div>
    </DashboardLayout>
  );
}
