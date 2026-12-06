"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import { BackButton } from "@/components/BackButton";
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
  },
  {
    name: "Notion Plus",
    description: "Free workspace for students and educators",
    href: "https://www.notion.so/students",
    logo: "https://upload.wikimedia.org/wikipedia/commons/4/45/Notion_app_logo.png",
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

// Same card surface as the rest of the app: 1px border, rounded-xl, border lightens on hover
const card =
  "group flex items-center gap-3 sm:gap-4 rounded-xl border border-gray-200 bg-white p-3 sm:p-4 transition-colors hover:border-gray-400 hover:bg-gray-50 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/20 dark:hover:bg-white/[0.03] pressable";
const iconTile =
  "flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 dark:bg-white/[0.06]";
const sectionTitle = "text-base font-medium text-gray-900 dark:text-white";

export default function StudentsHub() {
  // Open to everyone: a shared link shows the hub inside the app, other sections locked
  const { isLoggedIn } = useAuth();

  return (
    <DashboardLayout>
      <div className="mt-2 space-y-8 pb-12 sm:mt-4 sm:space-y-10">
        <div className="flex items-center gap-3">
          {/* Guests have no dashboard to go back to */}
          {isLoggedIn && <BackButton href="/dashboard" />}
          <div>
            <h1 className="mb-1 text-2xl font-light text-black dark:text-white sm:text-3xl">
              Students Hub
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Free tools and student discounts you can claim.
            </p>
          </div>
        </div>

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
                <div className={iconTile}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pack.logo} alt="" className="h-6 w-6 object-contain" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-medium text-gray-900 dark:text-white sm:text-base">
                    {pack.name}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                    {pack.description}
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-gray-400 transition-colors group-hover:text-gray-900 dark:text-gray-500 dark:group-hover:text-white" />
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
                  <h3 className="truncate text-sm font-medium text-gray-900 dark:text-white sm:text-base">
                    {platform.name}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                    {platform.domain}
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-gray-400 transition-colors group-hover:text-gray-900 dark:text-gray-500 dark:group-hover:text-white" />
              </Link>
            ))}
          </div>
        </section>

        {/* Categories */}
        <section className="space-y-3">
          <h2 className={sectionTitle}>Categories</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <Link
                  key={category.url}
                  href={category.url}
                  className={`${card} items-start`}
                  data-testid="students-hub-category-card"
                >
                  <div className={iconTile}>
                    <Icon className="h-5 w-5 text-gray-600 dark:text-gray-300" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium text-gray-900 dark:text-white sm:text-base">
                      {category.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                      {category.description}
                    </p>
                  </div>
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-gray-400 transition-colors group-hover:text-gray-900 dark:text-gray-500 dark:group-hover:text-white" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
