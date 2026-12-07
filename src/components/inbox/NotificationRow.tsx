"use client";

import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import type { Notification } from "@/services/notificationService";
import { displayTitle, kindOf } from "./notificationKinds";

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
  const canClaim = n.points > 0 && !n.isClaimed;
  const claimed = n.points > 0 && n.isClaimed;
  const hasAction = canClaim || claimed || !n.isRead;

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
      Claim {n.points.toLocaleString()}
      <CurrencyIcon size={12} className="shrink-0" />
    </button>
  ) : claimed ? (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
      <Check size={13} strokeWidth={2.5} /> Claimed {n.points.toLocaleString()}
    </span>
  ) : !n.isRead ? (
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
        {hasAction && action && (
          <div className={`mt-2.5 flex justify-end ${compact ? "" : "sm:hidden"}`}>{action}</div>
        )}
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
