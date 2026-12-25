"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, Check, X } from "lucide-react";
import Modal, { modalButtonPrimary, modalButtonSecondary } from "@/components/ui/Modal";
import { getVoyagerDays, type VoyagerDay } from "@/services/shopService";
import { PowerUpUseBody, type PowerUpUseResult } from "@/components/shop/PowerUpUsed";

interface FutureVoyagerModalProps {
  passesOwned: number;
  using: boolean;
  /** Set once passes have been used: the popup shows that in place of the picker */
  result?: PowerUpUseResult | null;
  onClose: () => void;
  onUse: (dates: string[]) => void;
}

// The dates are calendar days (YYYY-MM-DD), so they are formatted in UTC to stop a time zone
// from shifting them onto the day before
const format = (date: string, options: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
};

const taskLabel = (day: VoyagerDay) => {
  if (day.done) return "Done";
  if (day.covered) return "Covered";
  if (day.tasks === 0) return "No tasks";
  const left = day.tasks - day.completed;
  return `${left} task${left !== 1 ? "s" : ""}`;
};

// A day takes one pass, and only while something on it is left to do
const isOpen = (day: VoyagerDay) => !day.done && !day.covered;

export default function FutureVoyagerModal({ passesOwned, using, result, onClose, onUse }: FutureVoyagerModalProps) {
  const [days, setDays] = useState<VoyagerDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const load = useCallback(async () => {
    setFailed(false);
    const r = await getVoyagerDays();
    const loaded = r?.success ? r.data?.days : undefined;
    if (!loaded) {
      setFailed(true);
      return;
    }
    setDays(loaded);
    // Start on the nearest day that still has something to do
    const first = loaded.find(isOpen);
    setSelected((prev) => (prev.length === 0 && first ? [first.date] : prev));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = days?.filter(isOpen) ?? [];
  const atLimit = selected.length >= passesOwned;
  // "Select next N": as many of the nearest open days as there are passes
  const nextFew = open.slice(0, passesOwned).map((d) => d.date);

  const toggle = (date: string) =>
    setSelected((prev) => {
      if (prev.includes(date)) return prev.filter((d) => d !== date);
      if (passesOwned === 1) return [date]; // one pass: clicking just moves the selection
      if (prev.length >= passesOwned) return prev;
      return [...prev, date].sort((a, b) => a.localeCompare(b));
    });

  const emptyDaySelected = days?.some((d) => d.tasks === 0 && selected.includes(d.date));

  let title = "Choose days to complete";
  if (result) title = result.count > 1 ? "Passes used" : "Pass used";

  let actionLabel = `Use ${selected.length} Pass${selected.length !== 1 ? "es" : ""}`;
  if (selected.length === 0) actionLabel = "Select a day";
  if (using) actionLabel = "Using...";

  return (
    // Same width and order as the Time Travel popup: picker, how it works, picked days, action
    <Modal
      title={title}
      onClose={onClose}
      size="max-w-3xl"
      busy={using}
      closeOnBackdrop
    >
      <PowerUpUseBody kind="futureVoyager" result={result} onDone={onClose}>
        <div className="space-y-5 p-5 sm:p-6">
          <div>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {days ? `${format(days[0].date, { month: "short", day: "numeric" })} to ${format(days[days.length - 1].date, { month: "short", day: "numeric" })}` : "Upcoming days"}
              </h3>
              {nextFew.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelected(nextFew)}
                  disabled={using}
                  className="shrink-0 text-sm font-medium text-gray-900 underline-offset-4 hover:underline disabled:opacity-50 dark:text-white"
                >
                  Select next {nextFew.length}
                </button>
              )}
            </div>

            {failed ? (
              <div className="flex h-[164px] flex-col items-center justify-center gap-3 text-center sm:h-[136px]">
                <p className="text-sm text-gray-500 dark:text-gray-400">Couldn&apos;t load the upcoming days.</p>
                <button type="button" onClick={load} className={modalButtonSecondary}>
                  Try again
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-2.5">
                {days
                  ? days.map((day, i) => {
                      const isSelected = selected.includes(day.date);
                      const blocked = !isOpen(day) || (!isSelected && atLimit && passesOwned > 1);
                      const muted = isSelected ? "opacity-70" : "text-gray-500 dark:text-gray-400";
                      const idle = blocked ? "opacity-45" : "hover:border-gray-400 hover:bg-gray-50 dark:hover:border-white/30 dark:hover:bg-white/[0.05]";
                      let status = taskLabel(day) + " left";
                      if (day.done) status = "already done";
                      else if (day.covered) status = "already covered by a Future Voyager";
                      else if (day.tasks === 0) status = "no tasks";
                      return (
                        <button
                          key={day.date}
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${format(day.date, { weekday: "long", month: "long", day: "numeric" })}, ${status}`}
                          disabled={using || blocked}
                          onClick={() => toggle(day.date)}
                          style={{ animationDelay: `${i * 35}ms` }}
                          className={`zg-rise flex h-[78px] flex-col items-center justify-center rounded-xl border px-1 transition-colors disabled:cursor-not-allowed sm:h-[136px] ${
                            isSelected
                              ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900"
                              : `border-gray-200 text-gray-900 dark:border-white/10 dark:text-white ${idle}`
                          }`}
                        >
                          <span className={`text-[11px] sm:text-xs ${muted}`}>
                            {day.daysAhead === 1 ? "Tomorrow" : format(day.date, { weekday: "short" })}
                          </span>
                          <span className="text-lg font-semibold leading-tight tabular-nums sm:mt-1 sm:text-2xl">{format(day.date, { day: "numeric" })}</span>
                          <span className={`mt-1 flex items-center gap-0.5 text-[11px] sm:mt-3 sm:text-xs ${muted}`}>
                            {day.done && <Check size={11} />}
                            {taskLabel(day)}
                          </span>
                        </button>
                      );
                    })
                  : Array.from({ length: 7 }, (_, i) => <div key={i} className="h-[78px] rounded-xl skeleton sm:h-[136px]" />)}
              </div>
            )}
          </div>

          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Tap the days you want done. You have {passesOwned} pass{passesOwned !== 1 ? "es" : ""}, one per day.
            {atLimit && passesOwned > 1 && " Unselect a day to pick another."}
            {emptyDaySelected && " A day with no tasks still counts towards your streak."}
          </p>

          {days && open.length === 0 && (
            <p className="text-center text-sm text-gray-500 dark:text-gray-400">
              The next {days.length} days are all done or covered already.
            </p>
          )}

          {selected.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {selected.map((date) => (
                <button
                  key={date}
                  type="button"
                  onClick={() => toggle(date)}
                  disabled={using}
                  className="flex h-8 items-center gap-1 rounded-lg border border-gray-300 pl-2.5 pr-1.5 text-[13px] text-gray-900 transition-colors hover:bg-gray-100 dark:border-white/20 dark:text-white dark:hover:bg-white/[0.06]"
                >
                  {format(date, { weekday: "short", month: "short", day: "numeric" })}
                  <X size={12} />
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onUse(selected)}
            disabled={using || selected.length === 0}
            className={`${modalButtonPrimary} w-full`}
          >
            <CalendarCheck size={16} />
            {actionLabel}
          </button>
        </div>
      </PowerUpUseBody>
    </Modal>
  );
}
