"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AnimatedSection } from "@/components/AnimatedSection";

const faqs = [
  {
    id: "ai-quizzes",
    question: "How does ZeroGravity generate personalized quizzes?",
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
      "Yes! ZeroGravity is completely free during our launch period. All core features - AI quizzes, daily planner, academic management, and achievement tracking - are available to every registered user at no cost. We're focused on building the best student productivity platform.",
  },
];

export default function FAQSection() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section className="border-t border-gray-200 bg-white py-20 dark:border-white/10 dark:bg-[#0a0a0a] sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 sm:px-8 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <AnimatedSection>
          <h2 className="text-3xl font-light tracking-tight text-gray-900 dark:text-white sm:text-4xl">
            Frequently asked questions
          </h2>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">
            Everything you need to know about ZeroGravity.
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
                  className="flex w-full items-center justify-between gap-6 py-5 text-left"
                >
                  <span className="text-sm font-medium text-gray-900 dark:text-white sm:text-base">{faq.question}</span>
                  <Plus
                    size={18}
                    className={`shrink-0 text-gray-400 transition-transform duration-300 ${isExpanded ? "rotate-45" : ""}`}
                  />
                </button>
                {/* Smooth height animation via grid rows */}
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                    isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-5 pr-10 text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">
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
