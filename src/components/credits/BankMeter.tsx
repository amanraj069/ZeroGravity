import type { CreditBalance } from "@/services/creditsService";

/** The user's own cap on bank spending per day, or null when there is none (or the bank is off) */
export const bankLimitOf = ({ settings }: Pick<CreditBalance, "settings">) =>
  settings.useBank ? settings.bankDailyLimit : null;

/**
 * The credit bank as a bar. With a daily limit, a red mark shows where it sits, the part that can
 * still be spent today is solid and the rest of the bank is faded.
 */
export function BankBar({ data, className = "h-1" }: { data: CreditBalance; className?: string }) {
  const { bank } = data;
  const limit = bankLimitOf(data);
  const pct = (n: number) => Math.min(100, Math.max(0, (n / Math.max(1, bank.cap)) * 100));
  return (
    <div className="relative" aria-hidden>
      <div className={`relative overflow-hidden rounded-full bg-gray-200/70 dark:bg-white/[0.08] ${className}`}>
        {limit !== null && (
          <div className="absolute inset-y-0 left-0 rounded-full bg-gray-400/70 dark:bg-white/25" style={{ width: `${pct(bank.balance)}%` }} />
        )}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gray-900 dark:bg-white"
          style={{ width: `${pct(limit === null ? bank.balance : bank.availableToday)}%` }}
        />
      </div>
      {limit !== null && (
        <span
          data-limit-mark
          className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-red-500"
          style={{ left: `min(${pct(limit)}%, 100% - 1px)` }}
        />
      )}
    </div>
  );
}

/** Says what the red mark is, and how much of the bank is left for today */
export function BankLimitNote({ data, className = "" }: { data: CreditBalance; className?: string }) {
  const { bank } = data;
  const limit = bankLimitOf(data);
  if (limit === null) return null;
  return (
    <p className={`flex items-center justify-between gap-2 tabular-nums text-gray-500 dark:text-gray-400 ${className}`}>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-0.5 rounded-full bg-red-500" />
        Daily limit {limit}
      </span>
      <span>{bank.spentToday >= limit ? "Reached for today" : `${bank.availableToday} usable today`}</span>
    </p>
  );
}
