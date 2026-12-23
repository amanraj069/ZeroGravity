"use client";

import SlidingTabs from "@/components/ui/SlidingTabs";
import type { CoveredDay, CoveredDaysChoice as Choice } from "@/services/dailyTasksService";

const parts = (date: string) => {
  const d = new Date(`${date}T00:00:00`);
  return {
    day: `${d.toLocaleDateString("en-US", { weekday: "short" })} ${d.getDate()}`,
    month: d.toLocaleDateString("en-US", { month: "short" }),
  };
};

/** "Thu 24 Dec", "Thu 24 and Fri 25 Dec", "Wed 30, Thu 31 Dec and Fri 1 Jan" */
const listDays = (dates: string[]) => {
  const names = dates.map((date, i) => {
    const { day, month } = parts(date);
    // The month is said once, after the last day it applies to
    const next = dates[i + 1];
    return next && parts(next).month === month ? day : `${day} ${month}`;
  });
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};

/**
 * Shown while saving tasks onto days a Future Voyager covers: do they count as done, like
 * everything else on those days, or does the user want to do them?
 */
export default function CoveredDaysChoice({
  days,
  tasks = 1,
  value,
  onChange,
}: {
  /** The covered days the new tasks land on, in order */
  days: CoveredDay[];
  /** How many tasks land there */
  tasks?: number;
  value: Choice;
  onChange: (choice: Choice) => void;
}) {
  const one = days.length === 1;
  const when = one ? "that day" : "those days";
  let consequence = `If you don't finish ${tasks === 1 ? "it" : "them"} on ${when}, your streak will break.`;
  if (value === "done") {
    const subject = tasks === 1 ? "The task" : `The ${tasks} tasks`;
    consequence = `${subject} on ${when} will be marked done`;
    // Not when something kept to do earlier is still waiting there
    consequence += days.every((d) => d.open === 0) ? ", so your streak carries on." : ".";
  }

  return (
    <div
      role="group"
      aria-label="Days covered by a Future Voyager"
      className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:gap-5"
    >
      <div className="min-w-0 text-[13px] leading-relaxed sm:text-sm">
        <p className="font-medium text-gray-900 dark:text-white">
          {listDays(days.map((d) => d.date))} {one ? "is" : "are"} covered by your Future Voyager{one ? "" : "s"}
        </p>
        <p
          aria-live="polite"
          className={value === "open" ? "text-amber-700 dark:text-amber-300" : "text-gray-600 dark:text-gray-400"}
        >
          {consequence}
        </p>
      </div>
      <SlidingTabs<Choice>
        className="shrink-0 sm:!w-auto"
        active={value}
        onChange={onChange}
        tabs={[
          { id: "done", label: "Mark as done" },
          { id: "open", label: "Keep to do" },
        ]}
      />
    </div>
  );
}
