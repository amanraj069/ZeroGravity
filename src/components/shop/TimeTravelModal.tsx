"use client";

import { useCallback, useState } from "react";
import { X } from "lucide-react";
import ActivityGraph, { ActivityDay } from "@/components/ActivityGraph";

interface TimeTravelModalProps {
  ticketsOwned: number;
  using: boolean;
  onClose: () => void;
  onUse: (dates: string[]) => void;
}

// Local YYYY-MM-DD, matching the dates the activity graph renders
const toDateString = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// A ticket can fix any past day that was not fully completed
const needsTicket = (day: ActivityDay, today: string) =>
  day.count >= 0 && day.date < today && (day.count === 0 || (day.pending ?? 0) > 0);

const formatShortDate = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default function TimeTravelModal({ ticketsOwned, using, onClose, onUse }: TimeTravelModalProps) {
  const [today] = useState(() => toDateString(new Date()));
  const [selected, setSelected] = useState<string[]>([]);

  // Preselect the most recent day that still has unfinished tasks
  const handleDataLoaded = useCallback(
    (days: ActivityDay[]) => {
      const lastUnfinished = [...days].reverse().find((d) => needsTicket(d, today));
      setSelected((prev) => (prev.length === 0 && lastUnfinished ? [lastUnfinished.date] : prev));
    },
    [today],
  );

  const toggleDate = (date: string) =>
    setSelected((prev) => {
      if (prev.includes(date)) return prev.filter((d) => d !== date);
      if (ticketsOwned === 1) return [date]; // one ticket: clicking just moves the selection
      if (prev.length >= ticketsOwned) return prev;
      return [...prev, date].sort();
    });

  const atLimit = selected.length >= ticketsOwned;

  return (
    <div className="fixed top-[53px] sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xl p-4">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#141821] rounded-xl border border-gray-200 dark:border-gray-700 shadow-2xl max-h-[85dvh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white dark:bg-[#141821] border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between rounded-t-xl">
          <h3 className="text-sm md:text-base font-semibold text-black dark:text-white">Activity Calendar</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-black dark:hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <ActivityGraph
            className="border-0"
            showPartialDays
            selectedDates={selected}
            isDateSelectable={(day) => needsTicket(day, today)}
            onDateClick={toggleDate}
            onDataLoaded={handleDataLoaded}
          />

          <p className="text-center text-xs md:text-sm text-gray-500 dark:text-gray-400">
            Tap the days you want to fix. You have {ticketsOwned} ticket{ticketsOwned !== 1 ? "s" : ""}, one per day.
            {atLimit && ticketsOwned > 1 && " Unselect a day to pick another."}
          </p>

          {selected.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {selected.map((date) => (
                <button
                  key={date}
                  onClick={() => toggleDate(date)}
                  className="flex items-center gap-1 pl-2.5 pr-1.5 py-1 text-xs md:text-sm rounded-md border border-emerald-500/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
                >
                  {formatShortDate(date)}
                  <X size={12} />
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => onUse(selected)}
            disabled={using || selected.length === 0}
            className="w-full py-2.5 text-sm font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
          >
            {using
              ? "Using..."
              : selected.length === 0
                ? "Select a day"
                : `Use ${selected.length} Ticket${selected.length !== 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
