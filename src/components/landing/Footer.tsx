"use client";

import Link from "next/link";
import { landingContainer } from "./styles";

const COLUMNS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Leaderboard", href: "/leaderboard" },
      { label: "Shop", href: "/shop" },
      { label: "About", href: "/about" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms and Conditions", href: "/terms" },
      { label: "Shipping Policy", href: "/shipping" },
      { label: "Cancellation and Refunds", href: "/cancellation" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: "Contact us", href: "/contact" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/amanraj-iiits", external: true },
      { label: "Email", href: "mailto:amanraj3567@gmail.com", external: true },
    ],
  },
];

/** Footer of the public pages: the name and line, three link columns, the copyright */
export default function LandingFooter() {
  const link = "text-sm text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white";
  return (
    <footer className="border-t border-gray-200 bg-[#f7f7f8] dark:border-white/[0.06] dark:bg-[#0a0a0a]">
      <div
        className={`${landingContainer} grid grid-cols-2 gap-x-6 gap-y-10 py-12 sm:py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]`}
      >
        <div className="col-span-2 md:col-span-1">
          <Link href="/" className="text-xl font-light text-gray-900 dark:text-white">
            ZeroGravity
          </Link>
          <p className="mt-2 max-w-[16rem] text-sm leading-relaxed text-gray-500 dark:text-gray-400">
            Plan the day. Practice what matters. Keep the streak.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav
            key={col.title}
            aria-label={col.title}
            className={col.title === "Contact" ? "col-span-2 sm:col-span-1" : ""}
          >
            <h3 className="text-sm font-medium text-gray-900 dark:text-white">{col.title}</h3>
            <ul className="mt-3 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a
                      href={l.href}
                      className={link}
                      {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    >
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} className={link}>
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className={landingContainer}>
        <p className="border-t border-gray-200 py-6 text-xs text-gray-500 dark:border-white/[0.06]">
          © {new Date().getFullYear()} ZeroGravity
        </p>
      </div>
    </footer>
  );
}
