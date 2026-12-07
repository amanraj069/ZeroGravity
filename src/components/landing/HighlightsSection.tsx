"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, Variants } from "framer-motion";
import { ArrowRight, BrainCircuit, GraduationCap, Medal, Puzzle } from "lucide-react";
import { AnimatedFeatureGrid } from "@/components/AnimatedSection";
import { useAuth } from "@/contexts/AuthContext";
import SectionHeader from "./SectionHeader";
import { PromoGiftButton, PromoModal, usePromo } from "./PromoModal";

const highlights = [
  {
    title: "Interactive quizzes",
    description: "Practice with AI-generated quizzes, test your knowledge in real time, and track your progress.",
    icon: Puzzle,
    href: "/dashboard/quizzes",
  },
  {
    title: "AI daily planner",
    description: "Study and goal planning that adapts to your own pace and productivity patterns.",
    icon: BrainCircuit,
    href: "/dashboard/goals?tab=daily",
  },
  {
    title: "Achievement badges",
    description: "Unlock badges that mark your milestones and celebrate your journey.",
    icon: Medal,
    href: "/badges",
  },
  {
    title: "Academic manager",
    description: "Manage your courses in one place, now with built-in attendance tracking.",
    icon: GraduationCap,
    href: "/dashboard/academia",
  },
];

export default function HighlightsSection() {
  const { isLoggedIn } = useAuth();
  const promo = usePromo(!isLoggedIn); // logged-in users never see the offer
  const [showPromo, setShowPromo] = useState(false);

  const cardVariants: Variants = useMemo(
    () => ({
      hidden: { opacity: 0, y: 16 },
      visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
    }),
    [],
  );

  return (
    <section className="bg-[#f7f7f8] dark:bg-[#0a0a0a] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <SectionHeader
          title={
            <span className="inline-flex items-center gap-3">
              The evolution of ZeroGravity
              {!isLoggedIn && promo.available && (
                <PromoGiftButton onClick={() => setShowPromo(true)} className="h-6 w-6 sm:h-7 sm:w-7 text-gray-900 dark:text-white" />
              )}
            </span>
          }
          description="Upgrades built to lift your productivity, from quizzes to course management."
        />

        <AnimatedFeatureGrid className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-gray-200 bg-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.05)] dark:border-white/10 dark:bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((item) => (
            <motion.div key={item.title} variants={cardVariants}>
              <Link
                href={item.href}
                className="group flex h-full flex-col bg-white p-6 transition-colors hover:bg-gray-50 dark:bg-[#0a0a0a] dark:hover:bg-[#0f0f0f] sm:p-8"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-gray-400 group-hover:shadow-sm dark:border-white/10 dark:group-hover:border-white/30">
                  <item.icon
                    size={18}
                    strokeWidth={1.5}
                    className="text-gray-900 transition-transform duration-300 group-hover:-rotate-6 dark:text-white"
                  />
                </div>
                <h3 className="mt-6 text-base font-medium text-gray-900 dark:text-white">{item.title}</h3>
                <p className="mt-2 mb-6 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{item.description}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-white">
                  Explore
                  <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </motion.div>
          ))}
        </AnimatedFeatureGrid>
      </div>

      <PromoModal
        open={showPromo}
        onClose={() => setShowPromo(false)}
        count={promo.count}
        claiming={promo.claiming}
        onClaim={promo.claim}
      />
    </section>
  );
}
