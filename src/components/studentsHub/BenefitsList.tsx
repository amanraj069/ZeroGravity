"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { hubCard, hubCardArrow } from "./styles";

export interface Benefit {
  title: string;
  description: string;
  image: string;
  url: string;
  backgroundStyle: string;
}

interface BenefitsListProps {
  benefits: Benefit[];
}

export default function BenefitsList({ benefits }: BenefitsListProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {benefits.map((benefit) => (
        <Link
          key={benefit.title}
          href={benefit.url}
          target="_blank"
          rel="noopener noreferrer"
          className={hubCard}
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-medium leading-snug text-gray-900 dark:text-white sm:text-base">
              {benefit.title}
            </h3>
            {/* Shown in full: the conditions (age, ID, promo code) are the point */}
            <p className="mt-1 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
              {benefit.description}
            </p>
          </div>
          <ArrowUpRight className={hubCardArrow} />
        </Link>
      ))}
    </div>
  );
}
