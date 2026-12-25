"use client";

import { useCallback, useState } from "react";
import { Ticket, X } from "lucide-react";
import Modal, { modalButtonPrimary } from "@/components/ui/Modal";
import ActivityGraph, { ActivityDay } from "@/components/ActivityGraph";
import { PowerUpUseBody, type PowerUpUseResult } from "@/components/shop/PowerUpUsed";

interface TimeTravelModalProps {
  ticketsOwned: number;
  using: boolean;
  /** Set once tickets have been used: the popup shows that in place of the picker */
  result?: PowerUpUseResult | null;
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

export default function TimeTravelModal({ ticketsOwned, using, result, onClose, onUse }: TimeTravelModalProps) {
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
      return [...prev, date].sort((a, b) => a.localeCompare(b));
    });

  const atLimit = selected.length >= ticketsOwned;

  let title = "Choose days to fix";
  if (result) {
    title = result.count > 1 ? "Tickets used" : "Ticket used";
  }

  const ticketPlural = selected.length !== 1 ? "s" : "";
  let useButtonLabel = `Use ${selected.length} Ticket${ticketPlural}`;
  if (using) {
    useButtonLabel = "Using...";
  } else if (selected.length === 0) {
    useButtonLabel = "Select a day";
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      size="max-w-3xl"
      busy={using}
      closeOnBackdrop
    >
      <PowerUpUseBody kind="timeTravelTicket" result={result} onDone={onClose}>
        <div className="space-y-5 p-5 sm:p-6">
          <ActivityGraph
            className="border-0"
            showPartialDays
            selectedDates={selected}
            isDateSelectable={(day) => needsTicket(day, today)}
            onDateClick={toggleDate}
            onDataLoaded={handleDataLoaded}
          />

          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Tap the days you want to fix. You have {ticketsOwned} ticket{ticketsOwned !== 1 ? "s" : ""}, one per day.
            {atLimit && ticketsOwned > 1 && " Unselect a day to pick another."}
          </p>

          {selected.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {selected.map((date) => (
                <button
                  key={date}
                  onClick={() => toggleDate(date)}
                  className="flex h-8 items-center gap-1 rounded-lg border border-gray-300 pl-2.5 pr-1.5 text-[13px] text-gray-900 transition-colors hover:bg-gray-100 dark:border-white/20 dark:text-white dark:hover:bg-white/[0.06]"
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
            className={`${modalButtonPrimary} w-full`}
          >
            <Ticket size={16} />
            {useButtonLabel}
          </button>
        </div>
      </PowerUpUseBody>
    </Modal>
  );
}
