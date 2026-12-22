"use client";

import Link from "next/link";
import { landingContainer } from "./styles";

// `short` is the label on phones, where the three columns sit side by side
const COLUMNS: { title: string; links: { label: string; short?: string; href: string; external?: boolean }[] }[] = [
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
      { label: "Terms and Conditions", short: "Terms", href: "/terms" },
      { label: "Shipping Policy", short: "Shipping", href: "/shipping" },
      { label: "Cancellation and Refunds", short: "Refunds", href: "/cancellation" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: "Help & support", href: "/help" },
      { label: "Contact us", href: "/contact" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/amanraj-iiits", external: true },
      { label: "Email", href: "mailto:amanraj3567@gmail.com", external: true },
    ],
  },
];

/** Web links open in a new tab; mailto and other links stay as they are */
const externalLinkProps = (href: string) =>
  href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};

/** Footer of the public pages: the name and line, three link columns, the copyright */
export default function LandingFooter() {
  const link = "text-[13px] sm:text-sm text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white";
  return (
    <footer className="border-t border-gray-200 bg-panel dark:border-white/[0.06] dark:bg-[#0a0a0a]">
      <div
        className={`${landingContainer} grid grid-cols-3 gap-x-4 gap-y-7 pb-7 pt-9 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 sm:py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]`}
      >
        <div className="col-span-3 sm:col-span-2 md:col-span-1">
          <Link href="/" className="text-base font-light sm:text-xl text-gray-900 dark:text-white">
            ZeroGravity
          </Link>
          <p className="mt-1 text-xs leading-relaxed sm:mt-2 sm:max-w-[16rem] sm:text-sm text-gray-500 dark:text-gray-400">
            Plan the day. Practice what matters. Keep the streak.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav
            key={col.title}
            aria-label={col.title}
            className={col.title === "Contact" ? "sm:col-span-2 md:col-span-1" : ""}
          >
            <h3 className="text-[11px] font-medium uppercase tracking-wider text-gray-400 dark:text-gray-500 sm:text-sm sm:normal-case sm:tracking-normal sm:text-gray-900 sm:dark:text-white">{col.title}</h3>
            <ul className="mt-2.5 space-y-2 sm:mt-3 sm:space-y-2.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a
                      href={l.href}
                      className={link}
                      {...externalLinkProps(l.href)}
                    >
                      {l.short ? (
                        <>
                          <span className="sm:hidden">{l.short}</span>
                          <span className="max-sm:hidden">{l.label}</span>
                        </>
                      ) : (
                        l.label
                      )}
                    </a>
                  ) : (
                    <Link href={l.href} className={link}>
                      {l.short ? (
                        <>
                          <span className="sm:hidden">{l.short}</span>
                          <span className="max-sm:hidden">{l.label}</span>
                        </>
                      ) : (
                        l.label
                      )}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className={landingContainer}>
        <p className="border-t border-gray-200 py-4 text-center text-[11px] text-gray-500 sm:py-6 sm:text-left sm:text-xs dark:border-white/[0.06]">
          © {new Date().getFullYear()} ZeroGravity
        </p>
      </div>
    </footer>
  );
}
