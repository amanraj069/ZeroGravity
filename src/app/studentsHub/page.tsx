"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import { BackButton } from "@/components/BackButton";
import { sideSubtitle } from "@/components/PageHeader";
import { hubCard as card, hubCardArrow } from "@/components/studentsHub/styles";
import { sectionTitle } from "@/lib/ui";
import {
  AppWindow,
  ArrowUpRight,
  ChevronRight,
  Clapperboard,
  GraduationCap,
  Laptop,
  Plane,
  Shirt,
  type LucideIcon,
} from "lucide-react";

interface Category {
  title: string;
  description: string;
  url: string;
  icon: LucideIcon;
}

const categories: Category[] = [
  {
    title: "Travel & Transportation",
    description: "Airlines, Railways, Bus services, Ride-sharing apps",
    url: "/studentsHub/travel",
    icon: Plane,
  },
  {
    title: "Technology & Electronics",
    description:
      "Laptops, phones, tablets, Audio devices, Computer accessories",
    url: "/studentsHub/technology",
    icon: Laptop,
  },
  {
    title: "Software & Digital Tools",
    description:
      "Operating systems, Design software, Productivity tools, Cloud services",
    url: "/studentsHub/software",
    icon: AppWindow,
  },
  {
    title: "Entertainment & Streaming",
    description: "Music streaming, Video streaming, Gaming platforms",
    url: "/studentsHub/entertainment",
    icon: Clapperboard,
  },
  {
    title: "Fashion & Lifestyle",
    description: "Clothing brands, Footwear, Beauty products, Accessories",
    url: "/studentsHub/fashion",
    icon: Shirt,
  },
  {
    title: "Education & Learning",
    description:
      "Online courses, E-learning platforms, Educational software, Books & subscriptions",
    url: "/studentsHub/education",
    icon: GraduationCap,
  },
];

const studentPacks = [
  {
    name: "GitHub Student Developer Pack",
    description: "Exclusive developer tools and resources",
    href: "https://education.github.com/pack",
    logo: "https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png",
    // A black mark on white: in dark mode it is flipped to white on black and
    // blended, so only the mark shows on the tile
    mono: true,
  },
  {
    name: "Gemini Pro for Students",
    description: "Advanced AI assistance for students",
    href: "https://gemini.google/students/",
    logo: "/benifits/gemini.png",
  },
  {
    name: "Perplexity Pro",
    description: "AI-powered research and answer engine",
    href: "https://plex.it/referrals/OGC3S7CZ",
    logo: "/benifits/perp.png",
    // This logo is a full square with its own background: it fills the tile
    fill: true,
  },
  {
    name: "Notion Plus",
    description: "Free workspace for students and educators",
    href: "https://www.notion.so/students",
    logo: "https://upload.wikimedia.org/wikipedia/commons/4/45/Notion_app_logo.png",
    mono: true,
  },
  {
    name: "JetBrains Pack",
    description: "Free professional developer tools and IDEs",
    href: "https://www.jetbrains.com/community/education/",
    logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/jetbrains/jetbrains-original.svg",
  },
  {
    name: "Figma for Education",
    description: "Free professional design software",
    href: "https://www.figma.com/education/",
    logo: "https://upload.wikimedia.org/wikipedia/commons/3/33/Figma-logo.svg",
  },
];

const verificationPlatforms = [
  { name: "UNiDAYS", domain: "myunidays.com", href: "https://www.myunidays.com/IN/en-IN" },
  { name: "StudentPeeps", domain: "studentpeeps.club", href: "https://studentpeeps.club/" },
  { name: "StudentBeans", domain: "studentbeans.com", href: "https://www.studentbeans.com/" },
];

const tileSize =
  "flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px]";

// Dark enamel in a thin metal rim, the material of the badges and power-ups
const enamel =
  "bg-[linear-gradient(145deg,#34343a,#17171a_55%,#09090b)] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.35)]";
const enamelDark =
  "dark:bg-[linear-gradient(145deg,#34343a,#17171a_55%,#09090b)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.35)]";

// Brand logos sit on a white tile in light mode and on the enamel tile in dark
// mode, where a white tile glares. Logos that are a plain black mark are
// flipped to white there (see `mono`).
// The rim is drawn again on top (`after`), so a logo that fills the tile keeps it.
const logoTile = `${tileSize} relative bg-white ring-1 ring-inset ring-black/10 dark:ring-0 ${enamelDark} dark:after:pointer-events-none dark:after:absolute dark:after:inset-0 dark:after:rounded-[10px] dark:after:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(255,255,255,0.08)] dark:after:content-['']`;

// Category icons: enamel in both themes
const enamelTile = `${tileSize} ${enamel} text-zinc-100`;

// Hover stays quiet: the card border lightens (shared by every hub card) and
// the arrow moves two pixels the way it points. Student packs and verification
// links leave the app, so theirs moves up and out; categories open a page, so
// theirs moves right.
const arrowOut = `${hubCardArrow} !transition-all duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5`;
const arrowIn = `${hubCardArrow} !transition-all duration-200 motion-safe:group-hover:translate-x-0.5`;

export default function StudentsHub() {
  // Open to everyone: a shared link shows the hub inside the app, other sections locked
  const { isLoggedIn } = useAuth();

  return (
    <DashboardLayout>
      <div className="mt-2 pb-12 sm:mt-4">
        {/* Same spacing as PageHeader; kept by hand because the back button is optional */}
        <div className="mb-4 flex items-center gap-3 sm:mb-6">
          {/* Guests have no dashboard to go back to */}
          {isLoggedIn && <BackButton href="/dashboard" />}
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-light text-black dark:text-white sm:text-3xl">
              Students Hub
            </h1>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400 sm:hidden">
              Free tools and student discounts you can claim.
            </p>
          </div>
          <p className={sideSubtitle}>Free tools and student discounts you can claim.</p>
        </div>

        <div className="space-y-8 sm:space-y-10">
        {/* Student packs */}
        <section className="space-y-3">
          <h2 className={sectionTitle}>Student packs</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {studentPacks.map((pack) => (
              <Link
                key={pack.name}
                href={pack.href}
                target="_blank"
                rel="noopener noreferrer"
                className={card}
              >
                <div className={logoTile}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pack.logo}
                    alt=""
                    className={
                      pack.fill
                        ? "h-full w-full object-cover"
                        : `h-6 w-6 object-contain sm:h-[26px] sm:w-[26px] ${pack.mono ? "dark:invert dark:mix-blend-screen" : ""}`
                    }
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[15px] font-medium leading-snug text-gray-900 dark:text-white sm:text-base">
                    {pack.name}
                  </h3>
                  <p className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">
                    {pack.description}
                  </p>
                </div>
                <ArrowUpRight className={arrowOut} />
              </Link>
            ))}
          </div>
        </section>

        {/* Verification platforms */}
        <section className="space-y-3">
          <div>
            <h2 className={sectionTitle}>Verification platforms</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Verify your student status once on any of these to unlock discounts from many brands.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {verificationPlatforms.map((platform) => (
              <Link
                key={platform.name}
                href={platform.href}
                target="_blank"
                rel="noopener noreferrer"
                className={card}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[15px] font-medium leading-snug text-gray-900 dark:text-white sm:text-base">
                    {platform.name}
                  </h3>
                  <p className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">
                    {platform.domain}
                  </p>
                </div>
                <ArrowUpRight className={arrowOut} />
              </Link>
            ))}
          </div>
        </section>

        {/* Categories */}
        <section className="space-y-3">
          <h2 className={sectionTitle}>Categories</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <Link
                  key={category.url}
                  href={category.url}
                  className={card}
                  data-testid="students-hub-category-card"
                >
                  <div className={enamelTile}>
                    <Icon className="h-5 w-5" strokeWidth={1.6} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-medium leading-snug text-gray-900 dark:text-white sm:text-base">
                      {category.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">
                      {category.description}
                    </p>
                  </div>
                  <ChevronRight className={arrowIn} />
                </Link>
              );
            })}
          </div>
        </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
