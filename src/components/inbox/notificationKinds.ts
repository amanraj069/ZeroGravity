import { AlarmClock, Info, MessageSquare, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import type { Notification } from "@/services/notificationService";

export type InboxGroup = "rewards" | "updates" | "agent";

export interface NotificationKind {
  label: string;
  icon: LucideIcon;
  /** Icon tile colours */
  tile: string;
  group: InboxGroup;
}

/**
 * How each notification type looks in the Inbox. "reminder" and "agent" aren't sent by the
 * backend yet: they're here so agent reminders and plans render properly the day they arrive.
 */
export const NOTIFICATION_KINDS: Record<string, NotificationKind> = {
  leaderboard_reward: {
    label: "Reward",
    icon: Trophy,
    tile: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    group: "rewards",
  },
  credit_reward: {
    label: "AI credits",
    icon: Sparkles,
    tile: "bg-gray-500/10 text-gray-700 dark:text-gray-200",
    group: "rewards",
  },
  message: {
    label: "Message",
    icon: MessageSquare,
    tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    group: "updates",
  },
  system: {
    label: "Update",
    icon: Info,
    tile: "bg-gray-500/10 text-gray-600 dark:text-gray-300",
    group: "updates",
  },
  reminder: {
    label: "Reminder",
    icon: AlarmClock,
    tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    group: "agent",
  },
  agent: {
    label: "From your agent",
    icon: Sparkles,
    tile: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
    group: "agent",
  },
};

export const kindOf = (n: Pick<Notification, "type">): NotificationKind =>
  NOTIFICATION_KINDS[n.type] ?? NOTIFICATION_KINDS.system;

/** A notification with coins or credits counts as a reward whatever its type. */
export const isReward = (n: Notification) => kindOf(n).group === "rewards" || n.points > 0 || (n.credits ?? 0) > 0;

/** "3 days left" / "5 hours left", for rewards with a deadline */
export const expiresLabel = (iso: string, now = Date.now()) => {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "Expired";
  const hours = Math.ceil(ms / 3_600_000);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} left`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} left`;
};

/**
 * Titles from the backend often start with an emoji ("🎉 Weekly Leaderboard 1st Place!"). The
 * kind icon already says what it is, so drop it rather than show an emoji beside a line icon.
 */
export const displayTitle = (title: string) =>
  title.replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\s]|\u200D|\uFE0F)+/u, "") || title;

/**
 * Messages stay short: the Claim button already shows the reward and the row shows the deadline.
 * Notifications saved before the backend shortened its wording are tidied the same way here.
 */
export const displayMessage = (message: string) => {
  const ranked = message.match(/You ranked (\d+)(?:st|nd|rd|th)? in this week'?s leaderboard/i);
  if (ranked) {
    const rank = Number(ranked[1]);
    if (rank === 1) return "You topped this week's leaderboard. Nice work!";
    const suffix = rank % 100 >= 11 && rank % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[rank % 10] ?? "th";
    return `You finished ${rank}${suffix} on this week's leaderboard. Nice work!`;
  }
  if (/^You logged in 7 days in a row/i.test(message)) return "Seven days in a row. Keep it going!";
  if (/^\d+ AI credits for your bank\. Claim them within/i.test(message)) return "Your monthly AI credits are here.";
  const tidy = message
    .replace(/^Congratulations!\s*/i, "")
    .replace(/\s*(?:Here are|You've received) [^.!]*(?:[.!]|$)/gi, "")
    .replace(/\s*Claim (?:them|it) within \d+ days?\./gi, "")
    .trim();
  return tidy || message;
};
