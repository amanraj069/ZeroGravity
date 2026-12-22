"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { QUESTIONS } from "./guides";
import { btnSecondary, card, sectionTitle } from "@/lib/ui";

/** Common questions, one open at a time, and the way to a person at the foot */
export default function Questions() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="questions-title">
      <h2 id="questions-title" className={sectionTitle}>Common questions</h2>
      <div className={`${card} mt-3 divide-y divide-gray-100 overflow-hidden dark:divide-white/[0.06] sm:mt-4`}>
        {QUESTIONS.map(({ id, question, answer, link }) => {
          const isOpen = open === id;
          return (
            <div key={id}>
              <h3>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : id)}
                  aria-expanded={isOpen}
                  aria-controls={`answer-${id}`}
                  className="press-none group flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left sm:px-5 sm:py-4"
                >
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{question}</span>
                  <Plus
                    size={16}
                    className={`shrink-0 text-gray-400 transition-[transform,color] duration-300 group-hover:text-gray-700 dark:group-hover:text-gray-200 ${isOpen ? "rotate-45" : ""}`}
                  />
                </button>
              </h3>
              <div
                id={`answer-${id}`}
                // `invisible` keeps a closed answer out of Tab order and screen readers
                className={`grid transition-[grid-template-rows,visibility] duration-300 ease-in-out motion-reduce:transition-none ${
                  isOpen ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="max-w-3xl px-4 pb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400 sm:px-5 sm:pb-5">
                    <p>{answer}</p>
                    {link && (
                      <Link
                        href={link.href}
                        className="mt-2 inline-flex items-center gap-1 font-medium text-gray-900 underline-offset-4 hover:underline dark:text-white"
                      >
                        {link.label} <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex items-center justify-between gap-4 bg-gray-50/70 px-4 py-3 dark:bg-white/[0.02] sm:px-5">
          <p className="text-sm text-gray-600 dark:text-gray-400">Still stuck? Write to us.</p>
          <Link href="/contact" className={btnSecondary}>Contact us</Link>
        </div>
      </div>
    </section>
  );
}
