"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  FileText,
  Github,
  GraduationCap,
  Linkedin,
  Mail,
  Rocket,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { AnimatedSection } from "@/components/AnimatedSection";
import { StarField } from "@/components/space/SpaceScene";
import { buttonArrow, primaryButton, spaceCard } from "@/components/landing/styles";
import SectionHeader from "@/components/landing/SectionHeader";
import { useAuth } from "@/contexts/AuthContext";

const facts = [
  { label: "First release", value: "Dec 2025" },
  { label: "Current version", value: "1.0.0" },
  { label: "Built at", value: "IIIT Sri City" },
  { label: "Price", value: "Free" },
];

const product: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: "Tasks & goals",
    description:
      "Plan your day, set long-term goals and keep your streak alive, with an AI planner that sequences the work for you.",
    icon: Target,
  },
  {
    title: "Quizzes",
    description:
      "Generate practice quizzes with AI, or host live ones for friends and classmates, and see where you stand.",
    icon: BrainCircuit,
  },
  {
    title: "Notes",
    description: "Write, organise and find your notes, with categories, favourites and search.",
    icon: FileText,
  },
  {
    title: "Academia",
    description:
      "Keep your semesters, grades and attendance in one encrypted place, with your CGPA worked out for you.",
    icon: GraduationCap,
  },
  {
    title: "Leaderboard & badges",
    description: "Earn Osmic Coins for showing up, unlock badges at every milestone and compete on a weekly leaderboard.",
    icon: Trophy,
  },
  {
    title: "Students Hub",
    description: "Free tools and student offers worth knowing about, from developer packs to AI subscriptions.",
    icon: Rocket,
  },
];

const principles = [
  {
    title: "Less, but better",
    description: "Every screen does one job. If a feature adds friction, it doesn't ship.",
  },
  {
    title: "Private by default",
    description: "Academic records are encrypted, and you decide what your profile shows.",
  },
  {
    title: "Progress you can see",
    description: "Streaks, activity graphs and badges turn small daily wins into something visible.",
  },
  {
    title: "Healthy competition",
    description: "Leaderboards and quizzes add a push from friends, without the pressure.",
  },
];

const releases = [
  {
    version: "1.0.0",
    date: "May 28, 2026",
    current: true,
    features: [
      "Interactive personalised quizzes with detailed insights",
      "AI-powered daily planner with dynamic goal sequencing",
      "Achievement badges and milestone showcasing",
      "Academic manager with integrated attendance tracking",
    ],
  },
  {
    version: "Beta 1",
    date: "December 15, 2025",
    current: false,
    features: [
      "Insights dashboard for habits and trends",
      "Privacy controls and workspace settings",
      "Real-time notifications and the global leaderboard",
      "Students Hub with curated, category-based content",
      "Shop and rewards for milestone celebrations",
      "Goal tracking with interactive checklists",
      "Google sign-in and secure authentication",
    ],
  },
];

const roadmap = [
  {
    title: "AI success insights",
    description: "Personalised strategy suggestions and productivity forecasts based on your goal patterns.",
    status: "In development",
  },
  {
    title: "Customisation hub",
    description: "Control over themes, layouts and custom titles to show off your standing.",
    status: "In development",
  },
  {
    title: "Community",
    description: "Social leagues, friend networks and worldwide productivity marathons.",
    status: "Planned",
  },
  {
    title: "Integrations",
    description: "Sync with the tools you already use, like Notion, Google Calendar and Discord.",
    status: "Planned",
  },
];

const founder = {
  name: "Aman Raj",
  role: "Founder & Lead Developer",
  photo: "https://aman-raj.me/home/cover_me.JPG",
  links: [
    { label: "GitHub", href: "https://github.com/amanraj069", icon: Github },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/amanraj-iiits", icon: Linkedin },
    { label: "Email", href: "mailto:amanraj3567@gmail.com", icon: Mail },
  ],
};

const section = "mx-auto max-w-6xl px-6 py-16 sm:px-8 sm:py-24";
const gridCell = "bg-white p-6 dark:bg-[#0a0a0a] sm:p-8";
const gridFrame =
  "grid gap-px overflow-hidden rounded-2xl border border-gray-200 bg-gray-200 dark:border-white/10 dark:bg-white/10";

export default function AboutPage() {
  const { isLoggedIn } = useAuth();

  return (
    <div className="flex-1 bg-white dark:bg-[#0a0a0a]">
      {/* Intro */}
      <div className="px-3 pt-3">
        <div className={`${spaceCard} mx-auto max-w-[1400px]`}>
          <StarField count={60} maxTop={100} seed={11} />
          <AnimatedSection className="relative mx-auto max-w-6xl px-6 pb-12 pt-16 sm:px-8 sm:pb-16 sm:pt-24">
            <h1 className="max-w-3xl text-[2rem] font-light leading-[1.1] tracking-tight sm:text-6xl">
              A calmer way to plan, study and grow.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:mt-6 sm:text-lg">
              ZeroGravity brings your goals, daily tasks, quizzes, notes and courses into one minimal workspace, so you
              spend less time managing your work and more time doing it.
            </p>

            <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] sm:mt-16 sm:grid-cols-4">
              {facts.map((f) => (
                <div key={f.label} className="bg-[#07080c] px-5 py-4 sm:px-6 sm:py-5">
                  <dt className="text-xs text-white/50 sm:text-sm">{f.label}</dt>
                  <dd className="mt-1 text-lg font-light text-white sm:text-2xl">{f.value}</dd>
                </div>
              ))}
            </dl>
          </AnimatedSection>
        </div>
      </div>

      {/* Story, beside the illustration of people lifting a bowl of stars together */}
      <section className={section}>
        <AnimatedSection className="grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:gap-14">
          <div>
            <h2 className="text-2xl font-light tracking-tight text-gray-900 dark:text-white sm:text-4xl">
              Why we built it
            </h2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed sm:mt-6 sm:text-base text-gray-600 dark:text-gray-400">
              <p>
                Most productivity tools add complexity instead of removing it. You end up with one app for tasks,
                another for notes, a spreadsheet for grades and nothing that tells you whether you&apos;re actually
                making progress.
              </p>
              <p>
                ZeroGravity started as a student project at IIIT Sri City to fix that: one place for everything a
                student juggles, designed to stay out of the way. Goal tracking, quizzes and progress you can see, with
                just enough competition to keep you coming back.
              </p>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-gray-200 shadow-[0_30px_60px_-40px_rgba(0,0,0,0.45)] dark:border-white/10">
            <Image
              src="/landing/zerogravity-goal.webp"
              alt="Two people lift a glowing bowl of stars together under a burst of light"
              width={1504}
              height={1128}
              sizes="(min-width: 768px) 560px, 100vw"
              className="h-auto w-full"
            />
          </div>
        </AnimatedSection>
      </section>

      {/* Product */}
      <section className={`${section} pt-0 sm:pt-0`}>
        <SectionHeader
          title="What's inside"
          description="Everything a student juggles, in one workspace that works on your laptop and your phone."
        />
        <AnimatedSection className={`${gridFrame} sm:grid-cols-2 lg:grid-cols-3`}>
          {product.map((p) => (
            <div key={p.title} className={gridCell}>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 dark:border-white/10">
                <p.icon size={18} strokeWidth={1.5} className="text-gray-900 dark:text-white" />
              </div>
              <h3 className="mt-6 text-base font-medium text-gray-900 dark:text-white">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{p.description}</p>
            </div>
          ))}
        </AnimatedSection>
      </section>

      {/* Principles */}
      <section className={`${section} pt-0 sm:pt-0`}>
        <SectionHeader title="What we care about" description="The ideas behind every feature we ship." />
        <AnimatedSection className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((p, i) => (
            <div key={p.title} className="border-t border-gray-200 pt-5 dark:border-white/10">
              <span className="text-sm tabular-nums text-gray-400 dark:text-gray-500">0{i + 1}</span>
              <h3 className="mt-3 text-base font-medium text-gray-900 dark:text-white">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{p.description}</p>
            </div>
          ))}
        </AnimatedSection>
      </section>

      {/* Team */}
      <section className={`${section} pt-0 sm:pt-0`}>
        <SectionHeader title="Who's building it" description="ZeroGravity is designed, built and run by its founder." />
        <AnimatedSection className="grid overflow-hidden rounded-2xl border border-gray-200 dark:border-white/10 md:grid-cols-[320px_1fr]">
          <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[360px]">
            <Image
              src={founder.photo}
              alt={founder.name}
              fill
              sizes="(min-width: 768px) 320px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col p-6 sm:p-10">
            <h3 className="text-[22px] font-light tracking-tight text-gray-900 dark:text-white sm:text-3xl">
              {founder.name}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{founder.role}</p>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-gray-600 sm:mt-6 sm:text-base dark:text-gray-400">
              Third-year B.Tech CSE student at IIIT Sri City. After working with complex task management systems, Aman
              saw that most tools add complexity rather than reduce it, and set out to build one that combines real
              depth with a minimal design: robust goal tracking, competitive elements and detailed progress monitoring.
            </p>
            <div className="mt-8 flex flex-wrap gap-2 md:mt-auto md:pt-8">
              {founder.links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target={l.href.startsWith("http") ? "_blank" : undefined}
                  rel={l.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  className="pressable inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/[0.04]"
                >
                  <l.icon size={15} />
                  {l.label}
                </a>
              ))}
            </div>
          </div>
        </AnimatedSection>
      </section>

      {/* Releases */}
      <section className={`${section} pt-0 sm:pt-0`}>
        <SectionHeader title="Releases" description="What has shipped so far, newest first." />
        <AnimatedSection className="divide-y divide-gray-200 border-y border-gray-200 dark:divide-white/10 dark:border-white/10">
          {releases.map((r) => (
            <div key={r.version} className="grid gap-4 py-8 md:grid-cols-[1fr_2fr] md:gap-16">
              <div>
                <div className="flex items-center gap-3">
                  <h3 className="text-xl font-light text-gray-900 dark:text-white">Version {r.version}</h3>
                  {r.current && (
                    <span className="rounded-md border border-gray-200 px-2 py-0.5 text-xs text-gray-600 dark:border-white/15 dark:text-gray-300">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{r.date}</p>
              </div>
              <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
                {r.features.map((f) => (
                  <li key={f} className="flex gap-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-gray-400 dark:bg-white/30" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </AnimatedSection>
      </section>

      {/* Roadmap */}
      <section className={`${section} pt-0 sm:pt-0`}>
        <SectionHeader title="What's next" description="Planned for Q4 2026. Plans can change as we hear from you." />
        <AnimatedSection className={`${gridFrame} sm:grid-cols-2`}>
          {roadmap.map((r) => (
            <div key={r.title} className={gridCell}>
              <p className="text-xs text-gray-500 dark:text-gray-400">{r.status}</p>
              <h3 className="mt-3 text-base font-medium text-gray-900 dark:text-white">{r.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{r.description}</p>
            </div>
          ))}
        </AnimatedSection>
      </section>

      {/* Closing */}
      <div className="px-3 pb-3">
        <div className={`${spaceCard} mx-auto max-w-[1400px]`}>
          <StarField count={40} maxTop={100} seed={12} />
          <AnimatedSection className="relative mx-auto flex max-w-6xl flex-col gap-8 px-6 py-14 sm:px-8 sm:py-20 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-2xl font-light tracking-tight sm:text-4xl">Help shape what comes next.</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60 sm:mt-3 sm:text-base">
                Ideas, feedback and bug reports go straight to the team, and many of them end up in the next release.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 sm:flex-nowrap sm:gap-3">
              <Link href="/contact" className={primaryButton}>
                Contact us
                <ArrowRight size={16} className={buttonArrow} />
              </Link>
              <Link
                href={isLoggedIn ? "/dashboard" : "/signup"}
                className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-4 text-[13px] font-medium sm:h-11 sm:px-6 sm:text-sm text-white transition-all hover:bg-white/[0.08] active:scale-[0.98]"
              >
                {isLoggedIn ? "Go to dashboard" : "Create a free account"}
              </Link>
            </div>
          </AnimatedSection>
        </div>
      </div>
    </div>
  );
}
