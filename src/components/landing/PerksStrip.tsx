"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { educationBenefits } from "@/data/benefits/education";
import { entertainmentBenefits } from "@/data/benefits/entertainment";
import { fashionBenefits } from "@/data/benefits/fashion";
import { softwareBenefits } from "@/data/benefits/software";
import { technologyBenefits } from "@/data/benefits/technology";
import { travelBenefits } from "@/data/benefits/travel";
import { landingContainer } from "./styles";

/**
 * The strip under the hero, where startups put a logo row: the brands whose student perks
 * Students Hub collects (src/data/benefits), as plain names drifting by. The count comes from
 * the same data, rounded down to a ten. Pauses on hover; still with reduced motion.
 */
const ALL = [
  educationBenefits,
  entertainmentBenefits,
  fashionBenefits,
  softwareBenefits,
  technologyBenefits,
  travelBenefits,
].flat();
const COUNT = Math.floor(ALL.length / 10) * 10;

/**
 * Brands from the data above that students in India know and use (no foreign airlines), biggest
 * names first, with their real marks (Simple Icons; Adobe and Amazon Prime from its v5 release,
 * which still carried them), cropped to their outline in public/landing/brands. Microsoft's four
 * squares are drawn here, in their own colours on hover. `ratio` is the logo's width over height; `word` logos are wordmarks or
 * marks that stand alone, so they show without a name. `color` is the brand's own, shown on hover
 * (left out for near-black brands, which just brighten).
 */
const BRANDS: { slug: string; name: string; ratio: number; h: number; word?: boolean; color?: string }[] = [
  { slug: "microsoft", name: "Microsoft", ratio: 1, h: 19 },
  { slug: "apple", name: "Apple", ratio: 0.816, h: 22 },
  { slug: "spotify", name: "Spotify", ratio: 1, h: 22, color: "#1ED760" },
  { slug: "adobe", name: "Adobe", ratio: 1.128, h: 20, color: "#FF0000" },
  { slug: "amazonprime", name: "Amazon Prime", ratio: 4.989, h: 18, word: true, color: "#00A8E1" },
  { slug: "samsung", name: "Samsung", ratio: 6.257, h: 15, word: true, color: "#1428A0" },
  { slug: "coursera", name: "Coursera", ratio: 1.001, h: 22, color: "#0056D2" },
  { slug: "nike", name: "Nike", ratio: 2.814, h: 18, word: true },
  { slug: "udemy", name: "Udemy", ratio: 0.52, h: 22, color: "#A435F0" },
  { slug: "autodesk", name: "Autodesk", ratio: 1.458, h: 20 },
  { slug: "lenovo", name: "Lenovo", ratio: 2.949, h: 18, word: true, color: "#E2231A" },
  { slug: "hp", name: "HP", ratio: 1, h: 24, word: true, color: "#0096D6" },
  { slug: "khanacademy", name: "Khan Academy", ratio: 0.929, h: 22, color: "#14BF96" },
  { slug: "indigo", name: "IndiGo", ratio: 0.997, h: 22, color: "#09009B" },
  { slug: "airindia", name: "Air India", ratio: 0.963, h: 22, color: "#DA0E29" },
];

/** Microsoft's mark is four coloured squares: drawn as such, so the hover can show all four */
const MICROSOFT = ["#F25022", "#7FBA00", "#00A4EF", "#FFB900"];

function Logo({ b }: { b: (typeof BRANDS)[number] }) {
  const url = `url(/landing/brands/${b.slug}.svg)`;
  const mark =
    b.slug === "microsoft" ? (
      <span aria-hidden className="grid shrink-0 grid-cols-2 gap-[1.5px]" style={{ width: b.h, height: b.h }}>
        {MICROSOFT.map((c) => (
          <span
            key={c}
            className="block bg-current transition-colors duration-300 group-hover/logo:bg-[var(--square)]"
            style={{ "--square": c } as CSSProperties}
          />
        ))}
      </span>
    ) : null;
  return (
    <span
      className={`group/logo flex shrink-0 items-center gap-2 pr-12 text-gray-400 transition-colors duration-300 hover:text-gray-900 dark:text-white/35 dark:hover:text-white sm:pr-14 ${
        b.color ? "[--logo:currentColor] hover:[--logo:var(--brand)]" : "[--logo:currentColor]"
      }`}
      style={{ "--brand": b.color } as CSSProperties}
      title={b.name}
    >
      {mark ?? (
        <span
          aria-hidden
          className="block shrink-0 transition-colors duration-300"
          style={{
            width: Math.round(b.h * b.ratio),
            height: b.h,
            backgroundColor: "var(--logo)",
            WebkitMaskImage: url,
            maskImage: url,
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskPosition: "center",
            maskPosition: "center",
          }}
        />
      )}
      {b.word ? (
        <span className="sr-only">{b.name}</span>
      ) : (
        <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight sm:text-[17px]">{b.name}</span>
      )}
    </span>
  );
}

export default function PerksStrip() {
  return (
    <section className={`${landingContainer} pt-20 sm:pt-24`}>
      <p className="text-balance text-center text-[13px] text-gray-500 sm:text-sm dark:text-gray-400">
        Student perks from {COUNT}+ brands, collected in{" "}
        <Link
          href="/studentsHub"
          className="font-medium text-gray-900 underline decoration-gray-300 underline-offset-4 transition-colors hover:decoration-gray-900 dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
        >
          Students Hub
        </Link>
      </p>
      <div className="group relative mt-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
        <div className="zg-marquee flex w-max items-center group-hover:[animation-play-state:paused]">
          {[...BRANDS, ...BRANDS].map((b, i) => (
            <span key={i} aria-hidden={i >= BRANDS.length} className="flex">
              <Logo b={b} />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
