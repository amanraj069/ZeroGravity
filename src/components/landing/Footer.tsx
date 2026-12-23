"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { StarField } from "@/components/space/SpaceScene";
import { FooterMark } from "./FooterMark";
import { HorizonLine } from "./HorizonLine";
import { Stardust } from "./Stardust";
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

// Pages that paint their own background (the rest sit on the window's): the gap above the
// footer continues it
const SKY: Record<string, string> = {
  "/": "bg-panel dark:bg-[#0a0a0a]",
  "/about": "bg-white dark:bg-[#0a0a0a]",
  "/contact": "bg-white dark:bg-[#0a0a0a]",
};

/** Web links open in a new tab; mailto and other links stay as they are */
const externalLinkProps = (href: string) =>
  href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};

/**
 * Footer of the public pages: the name and line, three link columns, the copyright. Its top edge
 * is a fine horizon line with light rising behind it, and everything under that line is one
 * stretch of open space: stars and slow dust run behind the links and thicken around the name
 * rising over the bottom of the page. Nothing in it has weight: with a
 * mouse, the line bends towards the pointer, the dust gives way to it and the letters of the name
 * rise under it; a click or tap sends a ripple along the line.
 */
export default function LandingFooter() {
  const link = "text-[13px] sm:text-sm text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white";
  // The horizon is green for visitors and white once you are signed in
  const { isLoggedIn } = useAuth();
  const pathname = usePathname();
  return (
    <footer>
      {/* Clear sky above the horizon, in the colour of the page it follows, so no edge shows
          where the page ends; the footer's own colour starts at the line. */}
      <div className={`h-16 sm:h-28 ${SKY[(pathname ?? "").replace(/(.)\/$/, "$1")] ?? ""}`} aria-hidden="true" />
      {/* One sky from the horizon to the end of the page: the links and the name share it */}
      <div className="relative isolate bg-panel dark:bg-[#0a0a0a]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none overflow-hidden">
          {/* A faint light from below, behind the name */}
          <div className="absolute inset-x-0 bottom-0 h-[clamp(150px,24vw,330px)]">
            <div className="footer-glow absolute bottom-[-40%] left-1/2 h-[120%] w-[80%] -translate-x-1/2 rounded-[50%]" />
          </div>
          {/* Stars thin out towards the horizon: a few behind the links, more around the name.
              Phones keep about a third of them, so the links stay easy to read. */}
          <div className="absolute inset-x-0 bottom-0 top-[10%] hidden opacity-70 dark:block">
            <StarField count={48} maxTop={100} seed={23} className="max-sm:[&>span:nth-child(n+15)]:hidden" />
          </div>
          <div className="absolute inset-x-0 bottom-0 top-[52%] hidden dark:block">
            <StarField count={56} maxTop={86} seed={11} className="max-sm:[&>span:nth-child(n+25)]:hidden" />
          </div>
          <Stardust count={64} />
        </div>
        <HorizonLine tone={isLoggedIn ? "plain" : "green"} />
        <div
          className={`${landingContainer} relative grid grid-cols-3 gap-x-4 gap-y-7 pb-7 pt-9 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 sm:py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]`}
        >
          <div className="col-span-3 sm:col-span-2 md:col-span-1 md:col-start-1 md:row-start-1">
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
          {/* Part of the footer itself, not a row of its own: on wide screens it closes the
              name's column, level with the last link; on narrow ones it follows the links. */}
          <p className="col-span-3 text-[11px] text-gray-500 sm:col-span-2 sm:text-xs md:col-span-1 md:col-start-1 md:row-start-1 md:self-end md:leading-5">
            © {new Date().getFullYear()} ZeroGravity
          </p>
        </div>
        <div aria-hidden="true" className="relative select-none">
          <FooterMark />
        </div>
      </div>
    </footer>
  );
}
