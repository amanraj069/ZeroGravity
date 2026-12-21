"use client";

import { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard";
import BenefitsList, { Benefit } from "@/components/studentsHub/BenefitsList";
import { BackButton } from "@/components/BackButton";
import { travelBenefits } from "@/data/benefits/travel";
import { technologyBenefits } from "@/data/benefits/technology";
import { softwareBenefits } from "@/data/benefits/software";
import { entertainmentBenefits } from "@/data/benefits/entertainment";
import { fashionBenefits } from "@/data/benefits/fashion";
import { educationBenefits } from "@/data/benefits/education";

const categoryData: Record<
  string,
  { title: string; description: string; benefits: Benefit[] }
> = {
  travel: {
    title: "Travel & Transportation",
    description: "Airlines, Railways, Bus services, Ride-sharing apps",
    benefits: travelBenefits,
  },
  technology: {
    title: "Technology & Electronics",
    description:
      "Laptops, phones, tablets, Audio devices, Computer accessories",
    benefits: technologyBenefits,
  },
  software: {
    title: "Software & Digital Tools",
    description:
      "Operating systems, Design software, Productivity tools, Cloud services",
    benefits: softwareBenefits,
  },
  entertainment: {
    title: "Entertainment & Streaming",
    description: "Music streaming, Video streaming, Gaming platforms",
    benefits: entertainmentBenefits,
  },
  fashion: {
    title: "Fashion & Lifestyle",
    description: "Clothing brands, Footwear, Beauty products, Accessories",
    benefits: fashionBenefits,
  },
  education: {
    title: "Education & Learning",
    description:
      "Online courses, E-learning platforms, Educational software, Books & subscriptions",
    benefits: educationBenefits,
  },
};

export default function CategoryPage() {
  const params = useParams();
  const category = params?.category as string;
  const [searchQuery, setSearchQuery] = useState("");

  const categoryInfo = categoryData[category];

  // Filter benefits based on search query - must be called before any early returns
  const filteredBenefits = useMemo(() => {
    if (!categoryInfo) return [];
    if (!searchQuery.trim()) return categoryInfo.benefits;

    const query = searchQuery.toLowerCase().trim();
    return categoryInfo.benefits.filter(
      (benefit) =>
        benefit.title.toLowerCase().includes(query) ||
        benefit.description.toLowerCase().includes(query)
    );
  }, [categoryInfo, searchQuery]);

  if (!categoryInfo) {
    return (
      <DashboardLayout>
        <div className="mt-2 flex items-center gap-3 sm:mt-4">
          <BackButton href="/studentsHub" />
          <div>
            <h1 className="text-[22px] font-light text-black dark:text-white sm:text-3xl">
              Category not found
            </h1>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400 sm:mt-1 sm:text-base">
              Go back to the Students Hub to pick a category.
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const total = categoryInfo.benefits.length;
  const shown = filteredBenefits.length;
  const query = searchQuery.trim();
  const plural = total === 1 ? "" : "s";
  const offerCount = query ? `${shown} of ${total} offers` : `${total} student offer${plural}`;

  return (
    <DashboardLayout>
      <div className="mt-2 pb-12 sm:mt-4">
        {/* Header: same title block as the Students Hub, search beside it on wide screens */}
        <div className="mb-4 flex flex-col gap-3 sm:mb-6 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex min-w-0 items-center gap-3">
            <BackButton href="/studentsHub" />
            <div className="min-w-0">
              <h1 className="text-[22px] font-light leading-tight text-black dark:text-white sm:text-3xl">
                {categoryInfo.title}
              </h1>
              <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400 md:hidden">{offerCount}</p>
            </div>
          </div>

          {/* Wide screens: the count sits on the right, before the search box */}
          <p className="hidden min-w-0 flex-1 truncate text-right text-sm text-gray-500 dark:text-gray-400 md:block">{offerCount}</p>

          <label className="flex h-10 w-full shrink-0 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 transition-colors focus-within:border-gray-400 dark:border-white/10 dark:bg-[#131313] dark:focus-within:border-white/25 md:w-72">
            <Search size={15} className="shrink-0 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search offers…"
              className="min-w-0 flex-1 !bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="-mr-1 shrink-0 rounded p-1 text-gray-400 transition-colors hover:text-gray-900 dark:hover:text-white"
              >
                <X size={15} />
              </button>
            )}
          </label>
        </div>

        {shown > 0 ? (
          <BenefitsList benefits={filteredBenefits} />
        ) : (
          <div className="rounded-xl border border-gray-200 px-4 py-10 text-center dark:border-white/10">
            <p className="text-lg font-medium text-gray-900 dark:text-white">
              No offers match &ldquo;{query}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-2 text-sm text-gray-500 underline underline-offset-2 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Clear search
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
