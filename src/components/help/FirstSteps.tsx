"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCredits } from "@/hooks/useCredits";
import BadgeArt from "@/components/badges/BadgeArt";
import { fetchBadgeProgress } from "@/services/badgeService";
import { bodyText, card, cardHover, metaText, sectionTitle } from "@/lib/ui";

/**
 * The five things to try first. Each is a bronze "getting started" badge, so what's done comes from
 * the server's own badge progress and doing one pays out like any other badge. The card goes away
 * once all five are earned.
 */
const STEPS = [
  { badge: "liftoff", label: "Add a daily task", href: "/dashboard/goals?tab=daily" },
  { badge: "first-step", label: "Finish a task", href: "/dashboard/goals?tab=daily" },
  { badge: "north-star", label: "Set a goal", href: "/dashboard/goals?tab=all" },
  { badge: "first-draft", label: "Write a note", href: "/dashboard/notes" },
  { badge: "warm-up", label: "Make a practice quiz", href: "/dashboard/quizzes/practice/generate" },
];

const grid = "mt-3 grid grid-cols-1 gap-2 sm:mt-4 lg:grid-cols-5 lg:gap-3";
const tile = `${card} flex items-center gap-3 p-3 lg:flex-col lg:items-start lg:gap-0 lg:p-4`;
const doneKey = (userId: string) => `zg_first_steps_done_${userId}`;

export default function FirstSteps() {
  const { user, isLoggedIn } = useAuth();
  const userId = user?.userId ?? "";
  const { data: credits } = useCredits();
  const reward = credits?.rewards?.badgeByTier?.bronze ?? 2;
  const { data, isPending } = useQuery({
    queryKey: ["badges", "first-steps", userId],
    queryFn: fetchBadgeProgress,
    enabled: isLoggedIn && !!userId,
    // Coming back from doing a step has to show it done
    refetchOnMount: "always",
  });

  const earned = new Set((data?.badges ?? []).filter((b) => b.unlocked).map((b) => b.id));
  const count = STEPS.filter((s) => earned.has(s.badge)).length;
  const allDone = count === STEPS.length;

  // Remembered, so someone who finished them long ago never sees the placeholder flash by
  const [finished, setFinished] = useState<boolean | null>(null);
  useEffect(() => {
    if (!userId) return;
    try {
      if (allDone) localStorage.setItem(doneKey(userId), "1");
      setFinished(localStorage.getItem(doneKey(userId)) === "1");
    } catch {
      setFinished(allDone);
    }
  }, [userId, allDone]);

  if (!isLoggedIn || finished !== false || allDone) return null;
  if (isPending) return <FirstStepsSkeleton />;
  // Without the server's list there is no telling what is done
  if (!data) return null;

  return (
    <section id="first-steps" aria-labelledby="first-steps-title" className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="first-steps-title" className={sectionTitle}>First steps</h2>
        <span className={`${metaText} shrink-0 tabular-nums`}>
          {count} of {STEPS.length} done
        </span>
      </div>
      <p className={`mt-1 ${bodyText}`}>
        Each one earns a badge and {reward} AI credits, which you claim in your inbox.
      </p>
      <ol className={grid}>
        {STEPS.map(({ badge, label, href }) => {
          const done = earned.has(badge);
          return (
            <li key={badge} className="flex">
              <Link href={href} className={`${tile} group w-full ${cardHover}`}>
                <BadgeArt
                  badgeId={badge}
                  still
                  className={`h-10 w-10 shrink-0 transition-opacity lg:-ml-2.5 lg:h-12 lg:w-12 ${done ? "" : "opacity-45 grayscale"}`}
                />
                <span className="min-w-0 flex-1 text-sm font-medium text-gray-900 dark:text-white lg:mt-3">{label}</span>
                {done ? (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 lg:mt-1">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> Done
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-gray-500 transition-colors group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white lg:mt-1">
                    Start <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function FirstStepsSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-6 w-24 rounded skeleton" />
      <div className="mt-1 h-5 w-80 max-w-full rounded skeleton" />
      <div className={grid}>
        {STEPS.map((s) => (
          <div key={s.badge} className="h-[66px] rounded-xl skeleton lg:h-[134px]" />
        ))}
      </div>
    </div>
  );
}
