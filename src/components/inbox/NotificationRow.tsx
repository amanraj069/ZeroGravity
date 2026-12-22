"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Check, Clock, Loader2 } from "lucide-react";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { CreditIcon } from "@/components/credits/CreditIcon";
import { isExpired, type Notification } from "@/services/notificationService";
import { displayMessage, displayTitle, expiresLabel, kindOf } from "./notificationKinds";

/** "1,000 [gem] + 30 [credit]": what a reward holds */
function RewardAmounts({ points, credits, inverted }: { points: number; credits: number; inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      {points > 0 && (
        <span className="inline-flex items-center">
          {points.toLocaleString()}
          <CurrencyIcon size={9} className="shrink-0 !ml-1" />
        </span>
      )}
      {points > 0 && credits > 0 && <span className={inverted ? "opacity-60" : "text-gray-400"}>+</span>}
      {credits > 0 && (
        <span className="inline-flex items-center gap-1">
          {credits}
          <CreditIcon size={16} inverted={inverted} />
        </span>
      )}
    </span>
  );
}

interface NotificationRowProps {
  n: Notification;
  /** Already formatted ("2h ago", "May 25"). */
  time: string;
  /** The reward being claimed right now, in this row or another; one at a time */
  claiming?: string | null;
  onRead: (id: string) => void;
  onClaim: (id: string) => void;
  /** "Open" was followed to the page this is about (the bell closes its popover) */
  onOpen?: () => void;
  /** Tighter spacing and a 2-line message, for the bell popover. */
  compact?: boolean;
}

/**
 * One notification: kind icon (with a red dot while unread), title and message, and on the
 * right the time with the action under it. Shared by the Inbox page and the bell popover.
 */
export default function NotificationRow({ n, time, claiming = null, onRead, onClaim, onOpen, compact = false }: NotificationRowProps) {
  const kind = kindOf(n);
  const Icon = kind.icon;
  const credits = n.credits ?? 0;
  const hasReward = n.points > 0 || credits > 0;
  const expired = hasReward && !n.isClaimed && isExpired(n);
  const canClaim = hasReward && !n.isClaimed && !expired;
  const claimed = hasReward && n.isClaimed;
  const claimingThis = claiming === n._id;
  // The page this is about, e.g. a note someone shared with you. Only ever a page of this app.
  const link = typeof n.metadata?.link === "string" && /^\/(?!\/)/.test(n.metadata.link) ? n.metadata.link : null;

  // The action on the right: claim a reward, open what it links to, or mark a plain one read
  const claimButton = canClaim ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClaim(n._id);
      }}
      disabled={!!claiming}
      aria-busy={claimingThis}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gray-900 font-medium text-white transition-all enabled:hover:bg-gray-800 enabled:active:scale-[0.98] dark:bg-white dark:text-gray-900 dark:enabled:hover:bg-gray-100 ${
        claimingThis ? "cursor-progress" : "disabled:opacity-50"
      } ${compact ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-xs"}`}
    >
      {claimingThis && <Loader2 size={13} className="animate-spin" />}
      {claimingThis ? "Claiming" : "Claim"}
      <RewardAmounts points={n.points} credits={credits} inverted />
    </button>
  ) : null;
  const openLink = !hasReward && link ? (
    <Link
      href={link}
      onClick={(e) => {
        e.stopPropagation();
        if (!n.isRead) onRead(n._id);
        onOpen?.();
      }}
      className={`inline-flex shrink-0 items-center rounded-lg border border-gray-200 px-3 text-xs font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:text-gray-300 dark:hover:border-white/20 dark:hover:bg-white/[0.04] dark:hover:text-white ${
        compact ? "h-7" : "h-8"
      }`}
    >
      Open
    </Link>
  ) : null;
  const markReadButton = !hasReward && !n.isRead ? (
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
  const action = claimButton ?? openLink ?? markReadButton;

  // A reward still to claim shows its deadline in brackets after the title
  const deadline =
    canClaim && n.expiresAt ? (
      <span
        title={`Claim by ${new Date(n.expiresAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`}
        className="whitespace-nowrap text-xs font-normal text-gray-400 dark:text-gray-500"
      >
        {" "}({expiresLabel(n.expiresAt)})
      </span>
    ) : null;

  // Where the button would be once there is none: claimed or expired
  const claimedStatus = claimed ? (
    <span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
      <Check size={13} strokeWidth={2.5} /> Claimed <RewardAmounts points={n.points} credits={credits} />
    </span>
  ) : null;
  const expiredStatus = expired ? (
    <span className="inline-flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500">
      <Clock size={12} /> Expired
    </span>
  ) : null;
  const status = claimedStatus ?? expiredStatus;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={() => !n.isRead && onRead(n._id)}
      className={`group flex items-center transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03] ${
        compact ? "gap-3 px-4 py-3.5" : "gap-3 px-3.5 py-3 sm:gap-3.5 sm:px-5 sm:py-4"
      } ${n.isRead ? "" : "cursor-pointer"}`}
    >
      {/* Kind icon; the red dot sits on its corner while unread */}
      <span
        className={`relative flex shrink-0 items-center justify-center self-start rounded-lg ${kind.tile} ${
          compact ? "h-8 w-8" : "h-8 w-8 sm:h-9 sm:w-9 sm:self-center"
        }`}
      >
        <Icon size={compact ? 15 : 17} strokeWidth={1.75} className={compact ? "" : "max-sm:h-[15px] max-sm:w-[15px]"} />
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
            className={`min-w-0 text-[13px] sm:text-sm ${
              n.isRead ? "text-gray-600 dark:text-gray-400" : "font-medium text-gray-900 dark:text-white"
            }`}
          >
            {displayTitle(n.title)}
            {deadline}
          </p>
          {/* Phone (and the popover): time stays beside the title */}
          <span className={`shrink-0 text-xs text-gray-400 dark:text-gray-500 ${compact ? "" : "sm:hidden"}`}>{time}</span>
        </div>
        <p
          className={`mt-0.5 leading-snug text-gray-500 dark:text-gray-400 sm:leading-relaxed ${
            compact ? "line-clamp-2 text-xs" : "text-[13px] sm:text-sm"
          }`}
        >
          {displayMessage(n.message)}
        </p>
        {/* Popover and phones: status and action share one line under the message */}
        {(status || action) && (
          <div
            className={`flex items-center gap-3 ${action ? "mt-2 min-h-7 justify-between" : "mt-1 justify-end"} ${
              compact ? "" : "sm:hidden"
            }`}
          >
            {/* With no button (claimed, expired), the status takes the button's place on the right */}
            <div className="min-w-0">{status}</div>
            {action}
          </div>
        )}
              </div>

      {/* Wider screens: time on top, action under it, both on the right */}
      {!compact && (
        <div className="hidden shrink-0 flex-col items-end gap-2 self-stretch sm:flex">
          <span className="text-xs text-gray-400 dark:text-gray-500">{time}</span>
          {/* The button; with no button (claimed, expired), the status in its place */}
          <div className="flex flex-1 flex-col items-end justify-center gap-1.5">
            {action ?? status}
          </div>
        </div>
      )}
    </motion.li>
  );
}
