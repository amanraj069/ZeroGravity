"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { AnimatedFeatureItem } from "@/components/AnimatedSection";
import SectionHeader from "./SectionHeader";

const features = [
  {
    id: "goals",
    title: "Master your goals",
    description: "Transform ambitious dreams into achievable milestones with our AI-based daily planner that adapts to your unique journey.",
    bullets: ["Achievement streaks", "Daily planning", "Progress visualization"],
    image: "/landing/zerogravity-goal.webp",
    size: "lg:col-span-7"
  },
  {
    id: "quizzes",
    title: "AI-powered quizzes",
    description: "Practice with AI-generated quizzes, test your knowledge in real-time, and track your progress seamlessly over time.",
    bullets: ["Personalised quizzes", "Live multiplayer", "Detailed analytics"],
    image: "/landing/zerogravity-icecream.webp",
    size: "lg:col-span-5"
  },
  {
    id: "academia",
    title: "Academic manager",
    description: "Comprehensive academic management featuring integrated attendance tracking for all your courses.",
    bullets: ["Encrypted CGPA store","Attendance tracking", "Course management"],
    image: "/landing/zerogravity-meditate.webp",
    size: "lg:col-span-5"
  },
  {
    id: "privacy",
    title: "Complete privacy",
    description: "Granular control lets you decide exactly what to share and what to keep protected in your encrypted workspace.",
    bullets: ["Encrypted storage", "One-click toggle", "Granular settings"],
    image: "/landing/zerogravity-flex.webp",
    size: "lg:col-span-7"
  }
];

export default function FeaturesSection() {
  return (
    <section className="bg-[#f7f7f8] dark:bg-[#0a0a0a] pb-20 sm:pb-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <SectionHeader
          title="Everything you need to reach your goals"
          description="Tools for clarity, motivation and full control of your journey."
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
          {features.map((feature) => (
            <AnimatedFeatureItem
              key={feature.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.05)] transition-all duration-300 hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-[0_20px_40px_-24px_rgba(0,0,0,0.25)] dark:border-white/10 dark:bg-white/[0.02] dark:hover:border-white/20 sm:p-8 ${feature.size}`}
            >
              <div className="mb-8 flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
                <div className="max-w-md">
                  <h3 className="text-xl font-medium tracking-tight text-gray-900 dark:text-white">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">
                    {feature.description}
                  </p>
                </div>
                <ul className="shrink-0 space-y-2">
                  {feature.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                      <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-auto overflow-hidden rounded-xl border border-gray-200 dark:border-white/10">
                <Image
                  src={feature.image}
                  alt={feature.title}
                  width={800}
                  height={500}
                  loading="lazy"
                  className="h-auto w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                />
              </div>
            </AnimatedFeatureItem>
          ))}
        </div>
      </div>
    </section>
  );
}
