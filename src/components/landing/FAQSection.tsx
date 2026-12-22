"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AnimatedSection } from "@/components/AnimatedSection";
import { landingContainer, sectionHeading } from "./styles";

const faqs = [
  {
    id: "ai-quizzes",
    question: "How does ZeroGravity generate personalised quizzes?",
    answer:
      "ZeroGravity uses AI to generate quizzes tailored to any topic you choose. Select your difficulty level, from beginner to the legendary GOD mode with multi-answer questions, and get instant, unique practice sets. Each quiz tracks your performance across multiple trials so you can see exactly how you're improving over time.",
  },
  {
    id: "daily-planner",
    question: "What makes the AI Daily Planner different from a regular to-do list?",
    answer:
      "Unlike static to-do lists, ZeroGravity's AI Daily Planner dynamically adapts to your personal pace and productivity patterns. It intelligently schedules study sessions and goal milestones, factors in your streak history, and adjusts recommendations based on how you actually work, not just how you plan to.",
  },
  {
    id: "privacy",
    question: "How does ZeroGravity protect my academic data?",
    answer:
      "Privacy is a core design principle. Your CGPA, grades, and academic records are stored with encryption. Granular privacy toggles let you decide exactly what's visible on your profile and what stays completely private, you're always in full control of your data.",
  },

  {
    id: "free",
    question: "Is ZeroGravity free to use?",
    answer:
      "Yes. Everything you see here is free: AI quizzes, the daily planner, courses and grades, streaks and badges. Pro adds extras on top, and you never need a card to start.",
  },
];

export default function FAQSection() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section id="faq" className="scroll-mt-24 pb-10 sm:pb-28">
      <div className={`${landingContainer} grid gap-5 sm:gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16`}>
        <AnimatedSection>
          <h2 className={sectionHeading}>Questions</h2>
          <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed sm:mt-3 sm:text-base text-gray-600 dark:text-gray-400">
            Anything else? Write to us from the contact page.
          </p>
        </AnimatedSection>

        <AnimatedSection className="divide-y divide-gray-200 border-y border-gray-200 dark:divide-white/10 dark:border-white/10">
          {faqs.map((faq) => {
            const isExpanded = expandedId === faq.id;
            return (
              <div key={faq.id}>
                <button
                  onClick={() => setExpandedId(isExpanded ? null : faq.id)}
                  aria-expanded={isExpanded}
                  className="press-none group flex w-full items-center justify-between gap-6 py-3.5 text-left sm:py-5"
                >
                  <span className="text-[13px] font-medium leading-snug sm:text-[15px] md:text-base text-gray-900 dark:text-white">
                    {faq.question}
                  </span>
                  <Plus
                    size={18}
                    className={`shrink-0 text-gray-400 transition-[transform,color] duration-300 group-hover:text-gray-700 dark:group-hover:text-gray-200 ${isExpanded ? "rotate-45" : ""}`}
                  />
                </button>
                {/* Smooth height animation via grid rows */}
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                    isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-3.5 pr-8 text-[13px] sm:pb-5 sm:pr-10 sm:text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </AnimatedSection>
      </div>
    </section>
  );
}
