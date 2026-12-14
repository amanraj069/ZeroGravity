"use client";

import { motion } from "framer-motion";
import { Check, Clock, Loader2 } from "lucide-react";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { CreditIcon } from "@/components/credits/CreditIcon";
import { isExpired, type Notification } from "@/services/notificationService";
import { displayTitle, expiresLabel, kindOf } from "./notificationKinds";

/** "1,000 [gem] + 30 [credit]": what a reward holds */
function RewardAmounts({ points, credits, inverted }: { points: number; credits: number; inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      {points > 0 && (
        <span className="inline-flex items-center">
          {points.toLocaleString()}
          <CurrencyIcon size={11} className="shrink-0 !ml-1.5" />
        </span>
      )}
      {points > 0 && credits > 0 && <span className={inverted ? "opacity-60" : "text-gray-400"}>+</span>}
      {credits > 0 && (
        <span className="inline-flex items-center gap-1">
          {credits}
          <CreditIcon size={13} inverted={inverted} />
        </span>
      )}
    </span>
  );
}

interface NotificationRowProps {
  n: Notification;
  /** Already formatted ("2h ago", "May 25"). */
  time: string;
  claiming?: boolean;
  onRead: (id: string) => void;
  onClaim: (id: string) => void;
  /** Tighter spacing and a 2-line message, for the bell popover. */
  compact?: boolean;
}

/**
 * One notification: kind icon (with a red dot while unread), title and message, and on the
 * right the time with the action under it. Shared by the Inbox page and the bell popover.
 */
export default function NotificationRow({ n, time, claiming = false, onRead, onClaim, compact = false }: NotificationRowProps) {
  const kind = kindOf(n);
  const Icon = kind.icon;
  const credits = n.credits ?? 0;
  const hasReward = n.points > 0 || credits > 0;
  const expired = hasReward && !n.isClaimed && isExpired(n);
  const canClaim = hasReward && !n.isClaimed && !expired;
  const claimed = hasReward && n.isClaimed;

  // The action on the right: claim a reward, or mark a plain notification read
  const action = canClaim ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClaim(n._id);
      }}
      disabled={claiming}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gray-900 font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100 ${
        compact ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-xs"
      }`}
    >
      {claiming && <Loader2 size={13} className="animate-spin" />}
      Claim
      <RewardAmounts points={n.points} credits={credits} inverted />
    </button>
  ) : !hasReward && !n.isRead ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onRead(n._id);
      }}
      className={`shrink-0 text-xs text-gray-500 transition-opacity hover:text-gray-900 dark:text-gray-400 dark:hover:text-white ${
        compact ? "" : "sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      }`}
    >
      Mark as read
    </button>
  ) : null;

  // The reward's state on the left: its deadline, or that it was claimed or expired
  const status = canClaim && n.expiresAt ? (
    <span
      title={`Claim by ${new Date(n.expiresAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`}
      className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-gray-400 dark:text-gray-500"
    >
      <Clock size={12} />
      {expiresLabel(n.expiresAt)}
    </span>
  ) : claimed ? (
    <span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
      <Check size={13} strokeWidth={2.5} /> Claimed <RewardAmounts points={n.points} credits={credits} />
    </span>
  ) : expired ? (
    <span className="inline-flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500">
      <Clock size={12} /> Expired
    </span>
  ) : null;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={() => !n.isRead && onRead(n._id)}
      className={`group flex items-center transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03] ${
        compact ? "gap-3 px-4 py-3.5" : "gap-3.5 px-4 py-4 sm:px-5"
      } ${n.isRead ? "" : "cursor-pointer"}`}
    >
      {/* Kind icon; the red dot sits on its corner while unread */}
      <span
        className={`relative flex shrink-0 items-center justify-center self-start rounded-lg ${kind.tile} ${
          compact ? "h-8 w-8" : "h-9 w-9 sm:self-center"
        }`}
      >
        <Icon size={compact ? 15 : 17} strokeWidth={1.75} />
        {!n.isRead && (
          <span
            className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#131313]"
            aria-label="Unread"
          />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p
            className={`min-w-0 text-sm ${
              n.isRead ? "text-gray-600 dark:text-gray-400" : "font-medium text-gray-900 dark:text-white"
            }`}
          >
            {displayTitle(n.title)}
          </p>
          {/* Phone (and the popover): time stays beside the title */}
          <span className={`shrink-0 text-xs text-gray-400 dark:text-gray-500 ${compact ? "" : "sm:hidden"}`}>{time}</span>
        </div>
        <p
          className={`mt-0.5 leading-relaxed text-gray-500 dark:text-gray-400 ${
            compact ? "line-clamp-2 text-xs" : "text-sm"
          }`}
        >
          {n.message}
        </p>
        {/* Popover and phones: status and action share one line under the message */}
        {(status || action) && (
          <div className={`mt-2.5 flex min-h-7 items-center justify-between gap-3 ${compact ? "" : "sm:hidden"}`}>
            <div className="min-w-0">{status}</div>
            {action}
          </div>
        )}
        {/* Wider Inbox: the status sits under the message, the action in the right column */}
        {!compact && status && <div className="mt-2 hidden sm:block">{status}</div>}
      </div>

      {/* Wider screens: time on top, action under it, both on the right */}
      {!compact && (
        <div className="hidden shrink-0 flex-col items-end gap-2 self-stretch sm:flex">
          <span className="text-xs text-gray-400 dark:text-gray-500">{time}</span>
          <div className="flex flex-1 items-center">{action}</div>
        </div>
      )}
    </motion.li>
  );
}
