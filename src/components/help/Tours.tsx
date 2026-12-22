import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TOURS, tourPath } from "@/components/tour/tours";
import { bodyText, card, cardHover, sectionTitle } from "@/lib/ui";

/** The tours. Each opens its section and shows a thing or two on the real page. */
export default function Tours() {
  return (
    <section aria-labelledby="tours-title">
      <h2 id="tours-title" className={sectionTitle}>Take a tour</h2>
      <p className={`mt-1 ${bodyText}`}>A tip or two on the real page. Pick a section.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3 lg:grid-cols-5">
        {TOURS.map((tour) => (
          <li key={tour.id} className="flex max-lg:first:col-span-2">
            <Link
              href={tourPath(tour)}
              aria-label={`Tour of ${tour.label}`}
              className={`${card} ${cardHover} group flex w-full items-center gap-2.5 px-3 py-3 sm:px-3.5`}
            >
              <tour.icon className="h-4 w-4 shrink-0 text-gray-500 dark:text-gray-400" strokeWidth={1.75} />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-gray-900 dark:text-white sm:text-sm">{tour.label}</span>
              <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-gray-400 transition-colors group-hover:text-gray-900 dark:text-gray-500 dark:group-hover:text-white sm:block" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
