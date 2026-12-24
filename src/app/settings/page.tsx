"use client";

import { dangerTint } from "@/lib/ui";
import { isValidElement, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  AlertTriangle,
  Award,
  Brain,
  Camera,
  Crown,
  FileQuestion,
  Flame,
  Gift,
  ListChecks,
  MessageSquare,
  RotateCcw,
  Target,
  Trophy,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Moon,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useTheme } from "@/contexts/ThemeContext";
import { API_ENDPOINTS, apiCallWithAuth } from "@/config/api";
import { DashboardLayout } from "@/components/dashboard";
import PageHeader from "@/components/PageHeader";
import PhotoEditor from "@/components/PhotoEditor";
import SlidingTabs from "@/components/ui/SlidingTabs";
import Modal, { modalButtonPrimary, modalButtonSecondary, modalField, modalLabel } from "@/components/ui/Modal";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { showPointsPopup } from "@/components/PointsPopup";
import { badgeLiteChosen, setBadgeLite, useBadgeLite } from "@/lib/badgeMotion";
import { usePreferences, useSetPreference, type Preferences } from "@/lib/preferences";
import SettingsSkeleton from "./SettingsSkeleton";
import { CreditIcon } from "@/components/credits/CreditIcon";
import { resetsIn } from "@/components/credits/CreditsPill";
import { BankBar, BankLimitNote, bankLimitOf } from "@/components/credits/BankMeter";
import { useCredits, useRefreshCredits } from "@/hooks/useCredits";
import { BANK_LIMIT_CHOICES, creditsService, type CreditHistoryItem, type CreditHistorySummary } from "@/services/creditsService";
import AvatarPlaceholder from "@/components/AvatarPlaceholder";

type Tab = "profile" | "account" | "appearance" | "workspace" | "credits" | "privacy";
type OtpFor = "none" | "email" | "password";

const TABS: { id: Tab; label: string; short: string; icon: typeof UserIcon }[] = [
  { id: "profile", label: "Profile", short: "Profile", icon: UserIcon },
  { id: "account", label: "Account & security", short: "Account", icon: ShieldCheck },
  { id: "appearance", label: "Appearance", short: "Display", icon: Palette },
  { id: "workspace", label: "Workspace", short: "Workspace", icon: SlidersHorizontal },
  { id: "credits", label: "AI credits", short: "Credits", icon: Sparkles },
  { id: "privacy", label: "Privacy & data", short: "Privacy", icon: Lock },
];

// Buttons that sit in the page (card footers, rows): 32px on phones, then 36px, the header/form button
// height in lib/ui.ts. Same colours as the dialog buttons from Modal, which match the height of a field.
const pageButtonPrimary =
  "inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gray-900 px-3 text-[13px] font-medium sm:h-9 sm:px-3.5 sm:text-sm text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100";
const pageButtonSecondary =
  "inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 px-3 text-[13px] font-medium sm:h-9 sm:px-3.5 sm:text-sm text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05]";

const MAX_QUIZ_HOURS = 72;
const EMPTY_OTP = ["", "", "", "", "", ""];

/* ---------- small building blocks ---------- */

function Card({
  title,
  description,
  children,
  footer,
  danger,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <section
      className={`overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-surface dark:shadow-none ${
        danger ? "border-red-200 dark:border-red-500/25" : "border-gray-200 dark:border-white/10"
      }`}
    >
      <header className="px-4 pb-1 pt-4 sm:px-5 sm:pt-5">
        <h2 className={`text-base font-medium ${danger ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-white"}`}>
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      </header>
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
      {footer && (
        <footer className="flex items-center justify-end gap-2 border-t border-gray-100 bg-gray-50/70 px-4 py-3 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-5">
          {footer}
        </footer>
      )}
    </section>
  );
}

/** A choice between a few options, using the same sliding tabs as Tasks & goals */
function Choice<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: React.ReactNode }[];
  onChange: (id: T) => void;
}) {
  return <SlidingTabs size="sm" tabs={options} active={value} onChange={onChange} className="sm:w-auto" />;
}

/** A setting: what it does on the left, its control on the right. On phones a switch stays there; wider controls go under the text. */
function Row({
  title,
  description,
  children,
  badge,
}: {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
  /** Shown after the title, e.g. a Pro pill */
  badge?: React.ReactNode;
}) {
  const layout =
    isValidElement(children) && children.type === Switch
      ? "items-center justify-between gap-4"
      : "flex-col gap-3 sm:flex-row sm:items-center sm:justify-between";
  return (
    <div className={`flex ${layout} border-t border-gray-100 py-4 first:border-t-0 dark:border-white/[0.06] sm:gap-6`}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white">
          {title}
          {badge}
        </p>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-white dark:focus-visible:ring-offset-surface ${
        checked ? "bg-gray-900 dark:bg-white" : "bg-gray-200 dark:bg-white/15"
      }`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-[23px] dark:bg-gray-900" : "translate-x-[3px]"
        }`}
      />
    </button>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className={modalLabel}>{label}</label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="new-password"
          className={`${modalField} pr-10`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-700 dark:hover:text-gray-200"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

/* ---------- AI credits ---------- */

/** Where credits came from or went: a label and an icon for each source */
const CREDIT_SOURCES: Record<string, { label: string; icon: typeof UserIcon }> = {
  badge: { label: "Badge reward", icon: Award },
  leaderboard: { label: "Weekly leaderboard", icon: Trophy },
  streak: { label: "Login streak", icon: Flame },
  pro: { label: "Pro monthly credits", icon: Crown },
  reward: { label: "Reward", icon: Gift },
  studyPlan: { label: "Task plan", icon: ListChecks },
  goalPlan: { label: "Goal plan", icon: Target },
  practiceQuiz: { label: "Practice quiz", icon: Brain },
  practiceQuizAgent: { label: "Practice quiz, agent mode", icon: Brain },
  hostedQuiz: { label: "Quiz questions", icon: FileQuestion },
  categoryInsight: { label: "Insight refresh", icon: Sparkles },
  chatMessage: { label: "Chat", icon: MessageSquare },
};
const sourceOf = (h: CreditHistoryItem) =>
  CREDIT_SOURCES[h.feature || ""] ?? (h.type === "grant" ? CREDIT_SOURCES.pro : { label: "AI credits", icon: Sparkles });

/** One line of history: what it was, where it came from, and the amount */
function HistoryRow({ h }: { h: CreditHistoryItem }) {
  const src = sourceOf(h);
  let Icon = src.icon;
  let title = src.label;
  if (h.type === "overflow") {
    Icon = AlertTriangle;
    title = "Lost to a full bank";
  } else if (h.type === "refund") {
    Icon = RotateCcw;
    title = `Refund · ${src.label}`;
  }
  // Reasons often start with the label ("Task plan: OS revision", "Badge: …"): keep what's after it
  const firstWord = src.label.split(/[\s,]/)[0].toLowerCase();
  const prefix = h.reason?.match(/^([^:]{1,40}):\s+/);
  const stripped =
    prefix && prefix[1].split(/[\s(]/)[0].toLowerCase() === firstWord ? h.reason!.slice(prefix[0].length) : h.reason;
  const detail = stripped && stripped !== src.label ? stripped : null;
  const when = new Date(h.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <li className="flex items-start gap-3 py-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-300">
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{title}</p>
          <span
            className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums ${
              h.amount > 0 ? "text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400"
            }`}
          >
            {h.amount > 0 ? `+${h.amount}` : `−${Math.abs(h.amount)}`}
            <CreditIcon size={14} />
          </span>
        </div>
        {detail && (
          <p className="mt-0.5 line-clamp-2 text-sm text-gray-500 dark:text-gray-400" title={detail}>
            {detail}
          </p>
        )}
        <p className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">
          {when}
          {h.bank < 0 && h.type === "spend" && ` · ${Math.abs(h.bank)} from the bank`}
        </p>
      </div>
    </li>
  );
}

/** A balance out of its maximum. `bar` and `note` can be swapped, as the bank does to show its daily limit */
function Meter({ label, value, max, note, bar }: { label: string; value: number; max: number; note: React.ReactNode; bar?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-4 dark:border-white/[0.06] dark:bg-white/[0.02]">
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold tabular-nums text-gray-900 dark:text-white">
        <CreditIcon size={20} />
        {value}
        <span className="text-sm font-normal text-gray-400 dark:text-gray-500">/ {max}</span>
      </p>
      <div className="mt-3">
        {bar ?? (
          <div className="h-1.5 overflow-hidden rounded-full bg-gray-200/70 dark:bg-white/[0.08]">
            <div className="h-full rounded-full bg-gray-900 dark:bg-white" style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} />
          </div>
        )}
      </div>
      <div className="mt-2 text-xs text-gray-400 dark:text-gray-500">{note}</div>
    </div>
  );
}

function CreditsSettings({
  showInTopBar,
  setShowInTopBar,
  fail,
}: {
  showInTopBar: boolean;
  setShowInTopBar: (v: boolean) => void;
  fail: (m: string) => void;
}) {
  const { data, isLoading } = useCredits();
  const refresh = useRefreshCredits();
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<CreditHistoryItem[] | null>(null);
  const [summary, setSummary] = useState<CreditHistorySummary | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [historyTry, setHistoryTry] = useState(0);

  useEffect(() => {
    let live = true;
    setHistoryFailed(false);
    creditsService
      .getHistory(page)
      .then((h) => {
        if (!live) return;
        setHistory((prev) => (page === 1 ? h.items : [...(prev || []), ...h.items]));
        if (h.summary) setSummary(h.summary);
        setHasMore(h.pagination.page < h.pagination.totalPages);
      })
      .catch(() => live && setHistoryFailed(true));
    return () => {
      live = false;
    };
  }, [page, historyTry]);

  const save = async (settings: Parameters<typeof creditsService.updateSettings>[0]) => {
    setSaving(true);
    try {
      refresh(await creditsService.updateSettings(settings));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Couldn't save your credit settings");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !data) {
    return <div className="h-64 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-surface" />;
  }
  const { daily, bank, settings, costs, rewards } = data;
  const limitId = settings.bankDailyLimit === null ? "none" : String(settings.bankDailyLimit);
  const costTiles: { label: string; icon: typeof UserIcon; cost: React.ReactNode; note?: string }[] = [
    { label: "Practice quiz", icon: Brain, cost: costs.practiceQuiz },
    { label: "Agent mode quiz", icon: Brain, cost: costs.practiceQuizAgent, note: "Self-checked" },
    { label: "Task plan", icon: ListChecks, cost: costs.studyPlan },
    { label: "Goal plan", icon: Target, cost: costs.goalPlan },
    { label: "Hosted quiz questions", icon: FileQuestion, cost: 1, note: `Per ${costs.hostedQuizQuestionsPerCredit} questions` },
    { label: "Insight refresh", icon: Sparkles, cost: costs.categoryInsight, note: "Automatic updates are free" },
  ];
  const lb = rewards.leaderboard;
  const tiers = Object.values(rewards.badgeByTier);
  const earnTiles: { label: string; icon: typeof UserIcon; amount: string; note: string }[] = [
    { label: "Unlocking a badge", icon: Award, amount: `${Math.min(...tiers)}–${Math.max(...tiers)}`, note: "Once per badge, more for rarer tiers" },
    { label: "Weekly leaderboard", icon: Trophy, amount: `${lb[lb.length - 1]?.credits}–${lb[0]?.credits}`, note: "Top 10 each week, with coins" },
    { label: "7-day login streak", icon: Flame, amount: String(rewards.loginStreakDay7), note: "On day 7 of the streak" },
    { label: "Pro membership", icon: Crown, amount: String(data.proMonthlyGrant), note: "Every month" },
  ];
  const earnedTotal = summary ? Object.values(summary.earned).reduce((a, b) => a + b, 0) : 0;
  const earnedSources = summary
    ? Object.entries(summary.earned)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
    : [];
  const proNote = bank.cap < 200 ? " (200 with Pro)" : "";

  return (
    <>
      <Card title="AI credits" description="Every AI feature is paid in credits. Today's allowance is used first, then your bank.">
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          <Meter label="Today's allowance" value={daily.remaining} max={daily.allowance} note={`Resets in ${resetsIn(daily.resetsAt)}`} />
          <Meter
            label="Bank"
            value={bank.balance}
            max={bank.cap}
            bar={<BankBar data={data} className="h-1.5" />}
            note={bankLimitOf(data) === null ? `Holds up to ${bank.cap}${proNote}` : <BankLimitNote data={data} />}
          />
        </div>
        <div className="mt-3">
          <Row title="Use bank credits" description="When today's allowance runs out, keep going on credits from your bank.">
            <Switch label="Use bank credits" checked={settings.useBank} disabled={saving} onChange={(v) => save({ useBank: v })} />
          </Row>
          <Row
            title="Daily bank limit"
            description={settings.useBank ? "The most bank credits AI features can use in one day." : "Turn on bank credits to set a limit."}
          >
            <div className={settings.useBank ? "" : "pointer-events-none opacity-50"}>
              <Choice
                value={limitId}
                onChange={(v) => save({ bankDailyLimit: v === "none" ? null : Number(v) })}
                options={BANK_LIMIT_CHOICES.map((c) => ({ id: c === null ? "none" : String(c), label: c === null ? "None" : String(c) }))}
              />
            </div>
          </Row>
          <Row title="Show in the top bar" description="Your credit balance next to the streak, with today's allowance on hover.">
            <Switch label="Show credits in the top bar" checked={showInTopBar} onChange={setShowInTopBar} />
          </Row>
        </div>
      </Card>

      <Card title="What things cost" description="Charged when the AI starts, and refunded if it fails.">
        <ul className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
          {costTiles.map(({ label, icon: Icon, cost, note }) => (
            <li
              key={label}
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/60 px-4 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02]"
            >
              <Icon size={17} strokeWidth={1.75} className="shrink-0 text-gray-400 dark:text-gray-500" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-gray-700 dark:text-gray-200">{label}</p>
                {note && <p className="text-xs text-gray-400 dark:text-gray-500">{note}</p>}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-base font-semibold tabular-nums text-gray-900 dark:text-white">
                <CreditIcon size={15} />
                {cost}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card
        title="Earning credits"
        description="Credits can't be bought. They arrive in your inbox as rewards to claim."
        footer={
          <p className="w-full text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            Your bank holds up to {bank.cap} credits{bank.cap < 200 ? " (200 with Pro)" : ""}. Credits past that are lost when you
            claim, and you&apos;re asked first. Leaderboard, streak and Pro rewards expire 5 days after they arrive.
          </p>
        }
      >
        <ul className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
          {earnTiles.map(({ label, icon: Icon, amount, note }) => (
            <li
              key={label}
              className="flex items-center gap-3.5 rounded-xl border border-gray-100 bg-gray-50/60 px-4 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-gray-600 shadow-sm ring-1 ring-black/[0.04] dark:bg-white/[0.06] dark:text-gray-300 dark:shadow-none dark:ring-0">
                <Icon size={16} strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900 dark:text-white">{label}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{note}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-base font-semibold tabular-nums text-gray-900 dark:text-white">
                +{amount}
                <CreditIcon size={15} />
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Recent activity" description="Every credit you've earned, spent or lost, and where it came from.">
        {summary && (history?.length ?? 0) > 0 && (
          <div className="mb-2 mt-2 rounded-xl border border-gray-100 p-4 dark:border-white/[0.06]">
            <dl className="grid grid-cols-3 gap-3">
              {[
                ["Earned", earnedTotal],
                ["Spent on AI", summary.spent],
                ["Lost (bank full)", summary.lost],
              ].map(([label, value]) => (
                <div key={label as string} className="min-w-0">
                  <dt className="truncate text-xs text-gray-500 dark:text-gray-400">{label}</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums text-gray-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
            {earnedSources.length > 0 && (
              <div className="mt-4 border-t border-gray-100 pt-3.5 dark:border-white/[0.06]">
                <p className="mb-2.5 text-xs text-gray-500 dark:text-gray-400">Earned from</p>
                <ul className="space-y-2">
                  {earnedSources.map(([source, value]) => {
                    const src = CREDIT_SOURCES[source] ?? CREDIT_SOURCES.reward;
                    return (
                      <li key={source} className="flex items-center gap-3 text-sm">
                        <src.icon size={15} strokeWidth={1.75} className="shrink-0 text-gray-400 dark:text-gray-500" />
                        <span className="w-40 shrink-0 truncate text-gray-700 dark:text-gray-200 sm:w-48">{src.label}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                          <span
                            className="block h-full rounded-full bg-gray-900 dark:bg-white"
                            style={{ width: `${(value / Math.max(1, earnedTotal)) * 100}%` }}
                          />
                        </span>
                        <span className="w-10 shrink-0 text-right font-medium tabular-nums text-gray-900 dark:text-white">{value}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
        {historyFailed && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 py-4 text-sm text-gray-500 dark:text-gray-400">
            Couldn&apos;t load your activity.
            <button
              type="button"
              onClick={() => setHistoryTry((n) => n + 1)}
              className="font-medium text-gray-900 underline-offset-4 hover:underline dark:text-white"
            >
              Try again
            </button>
          </p>
        )}
        {history === null && !historyFailed && (
          <div className="h-24 animate-pulse rounded-lg bg-gray-50 dark:bg-white/[0.03]" />
        )}
        {history !== null && history.length === 0 && (
          <p className="py-4 text-sm text-gray-500 dark:text-gray-400">Nothing yet. Credits you spend or earn show up here.</p>
        )}
        {history !== null && history.length > 0 && (
          <>
            <ul className="divide-y divide-gray-100 dark:divide-white/[0.06]">
              {history.map((h) => (
                <HistoryRow key={h.id} h={h} />
              ))}
            </ul>
            {hasMore && (
              <button type="button" onClick={() => setPage((p) => p + 1)} className={`${pageButtonSecondary} mt-3 w-full`}>
                Show more
              </button>
            )}
          </>
        )}
      </Card>
    </>
  );
}

export default function SettingsPage() {
  const { user, isLoggedIn, isLoading: authLoading, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const ok = useCallback((m: string) => showToast(m, "success"), [showToast]);
  const fail = useCallback((m: string) => showToast(m, "error"), [showToast]);

  // Opens on a section named in the address (/settings#credits, from the top bar's credits)
  const [tab, setTab] = useState<Tab>("profile");
  useEffect(() => {
    const fromHash = window.location.hash.slice(1) as Tab;
    if (TABS.some((t) => t.id === fromHash)) setTab(fromHash);
  }, []);

  // Profile
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Account
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpFor, setOtpFor] = useState<OtpFor>("none");
  const [otp, setOtp] = useState(EMPTY_OTP);
  const [otpError, setOtpError] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Preferences & privacy
  const [quizHours, setQuizHours] = useState("4");
  const [savingQuizHours, setSavingQuizHours] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState<"" | "public" | "visits">("");
  const [exporting, setExporting] = useState(false);
  const badgeLite = useBadgeLite();
  const prefs = usePreferences();
  const savePreference = useSetPreference();
  const [badgeAuto, setBadgeAuto] = useState(true);
  useEffect(() => setBadgeAuto(!badgeLiteChosen()), []);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) router.push("/login");
  }, [authLoading, isLoggedIn, router]);

  // Fill the forms once the user is known, and again when a saved value itself changes. Not on every
  // new user object: the session check brings one every few minutes and would wipe what's being typed.
  const savedId = user?.userId;
  const savedFirst = user?.firstName || "";
  const savedLast = user?.lastName || "";
  const savedUsername = user?.username || "";
  const savedPhone = user?.phoneNumber || "";
  const savedQuizHours = String(user?.autoStopQuizDuration ?? 4);
  useEffect(() => {
    if (!savedId) return;
    setFirstName(savedFirst);
    setLastName(savedLast);
    setUsername(savedUsername);
    setPhoneNumber(savedPhone);
  }, [savedId, savedFirst, savedLast, savedUsername, savedPhone]);
  useEffect(() => {
    if (savedId) setQuizHours(savedQuizHours);
  }, [savedId, savedQuizHours]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  /** PUT /update-profile with a partial body; returns true on success */
  const updateProfile = async (body: Record<string, unknown>, success: string) => {
    try {
      const res = await apiCallWithAuth(API_ENDPOINTS.AUTH.UPDATE_PROFILE, { method: "PUT", body: JSON.stringify(body) });
      const data = await res.json();
      if (data.success) {
        if (data.user) setUser(data.user);
        // A new username is paid for in coins
        showPointsPopup(data.pointsDeducted, { deduction: true });
        ok(success);
        return true;
      }
      fail(data.message || "Couldn't save that change");
    } catch {
      fail("Couldn't save that change. Check your connection and try again.");
    }
    return false;
  };

  const readError = async (res: Response, fallback: string) => {
    try {
      return (await res.json()).message || fallback;
    } catch {
      return fallback;
    }
  };

  if (authLoading || !user) {
    return (
      <DashboardLayout>
        <SettingsSkeleton />
      </DashboardLayout>
    );
  }

  /* ----- profile ----- */
  const changes = user.usernameChangesCount || 0;
  const usernameCost = changes === 0 ? 500 : 1000;
  const usernameLocked = changes >= 2 || (user.points || 0) < usernameCost;
  const profileDirty =
    firstName.trim() !== (user.firstName || "") ||
    lastName.trim() !== (user.lastName || "") ||
    username.trim().toLowerCase() !== (user.username || "").toLowerCase() ||
    phoneNumber.trim() !== (user.phoneNumber || "");

  const saveProfile = async () => {
    if (!firstName.trim()) return fail("First name can't be empty");
    if (!lastName.trim()) return fail("Last name can't be empty");
    if (!username.trim()) return fail("Username can't be empty");
    if (phoneNumber && phoneNumber.length !== 10) return fail("Phone number should have 10 digits");
    setSaving(true);
    await updateProfile(
      { firstName: firstName.trim(), lastName: lastName.trim(), username: username.trim(), phoneNumber: phoneNumber.trim() || null },
      "Profile saved",
    );
    setSaving(false);
  };

  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return fail("Please choose an image file");
    if (file.size > 5 * 1024 * 1024) return fail("Images must be under 5 MB");
    setPhotoFile(file);
  };

  const uploadPhoto = async (cropped: File) => {
    setPhotoFile(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("profilePicture", cropped);
      const token = localStorage.getItem("authToken");
      const res = await fetch(API_ENDPOINTS.AUTH.UPLOAD_PROFILE_PICTURE, {
        method: "POST",
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user) {
        setUser(data.user);
        ok("Photo updated");
      } else fail(data.message || "Couldn't upload that photo");
    } catch {
      fail("Couldn't upload that photo");
    } finally {
      setUploading(false);
    }
  };

  /* ----- email & password (both verified with a code) ----- */
  const sendCode = async (kind: "email" | "password", resend = false) => {
    if (kind === "email" && !/^\S+@\S+\.\S+$/.test(newEmail)) return fail("Enter a valid email address");
    if (kind === "password" && !resend) {
      if (newPassword.length < 8) return fail("Use at least 8 characters");
      if (newPassword !== confirmPassword) return fail("The passwords don't match");
    }
    setSendingOtp(true);
    setOtpError("");
    try {
      const res = await apiCallWithAuth(
        kind === "email" ? API_ENDPOINTS.AUTH.SEND_EMAIL_CHANGE_OTP : API_ENDPOINTS.AUTH.SEND_PASSWORD_CHANGE_OTP,
        { method: "POST", ...(kind === "email" ? { body: JSON.stringify({ newEmail }) } : {}) },
      );
      if (!res.ok) return fail(await readError(res, "Couldn't send the code"));
      const data = await res.json();
      if (!data.success) return fail(data.message || "Couldn't send the code");
      setOtpFor(kind);
      setOtp(EMPTY_OTP);
      setCooldown(60);
      ok(kind === "email" ? `Code sent to ${newEmail}` : `Code sent to ${user.email}`);
    } catch {
      fail("Couldn't send the code. Check your connection and try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  const cancelOtp = () => {
    setOtpFor("none");
    setOtp(EMPTY_OTP);
    setOtpError("");
  };

  const verifyCode = async () => {
    const code = otp.join("");
    if (code.length !== 6) return setOtpError("Enter all 6 digits");
    setVerifying(true);
    setOtpError("");
    try {
      const res = await apiCallWithAuth(
        otpFor === "email" ? API_ENDPOINTS.AUTH.VERIFY_EMAIL_CHANGE : API_ENDPOINTS.AUTH.VERIFY_PASSWORD_CHANGE,
        { method: "POST", body: JSON.stringify(otpFor === "email" ? { otp: code } : { otp: code, newPassword }) },
      );
      if (!res.ok) return setOtpError(await readError(res, "That code didn't work"));
      const data = await res.json();
      if (!data.success) return setOtpError(data.message || "That code didn't work");
      if (data.user) setUser(data.user);
      // A password change signs out other devices and returns a fresh token for this one
      if (data.token) {
        try {
          localStorage.setItem("authToken", data.token);
        } catch {}
      }
      ok(otpFor === "email" ? "Email updated" : "Password updated. Other devices were logged out.");
      cancelOtp();
      setNewEmail("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setOtpError("That code didn't work");
    } finally {
      setVerifying(false);
    }
  };

  const typeOtp = (i: number, value: string) => {
    const digits = value.replace(/\D/g, "");
    const next = [...otp];
    if (digits.length > 1) {
      digits.slice(0, 6 - i).split("").forEach((d, k) => (next[i + k] = d));
      otpRefs.current[Math.min(i + digits.length, 5)]?.focus();
    } else {
      next[i] = digits;
      if (digits && i < 5) otpRefs.current[i + 1]?.focus();
    }
    setOtp(next);
    setOtpError("");
  };

  const otpPanel = (sentTo: string, action: string) => (
    <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-white/10 dark:bg-white/[0.02]">
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Enter the 6-digit code sent to <span className="font-medium text-gray-900 dark:text-white">{sentTo}</span>
      </p>
      <div className="mt-3 grid w-full max-w-[300px] grid-cols-6 gap-2">
        {otp.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              otpRefs.current[i] = el;
            }}
            value={d}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={6}
            aria-label={`Digit ${i + 1}`}
            autoFocus={i === 0}
            onChange={(e) => typeOtp(i, e.target.value)}
            onKeyDown={(e) => e.key === "Backspace" && !otp[i] && i > 0 && otpRefs.current[i - 1]?.focus()}
            onPaste={(e) => {
              e.preventDefault();
              typeOtp(i, e.clipboardData.getData("text"));
            }}
            className="h-10 w-full rounded-lg border border-gray-200 bg-white text-center text-base font-medium text-gray-900 outline-none transition-colors focus:border-gray-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-white dark:focus:border-white/30"
          />
        ))}
      </div>
      {otpError && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{otpError}</p>}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        <button type="button" onClick={cancelOtp} disabled={verifying} className={pageButtonSecondary}>
          Cancel
        </button>
        <button type="button" onClick={verifyCode} disabled={verifying || otp.join("").length !== 6} className={pageButtonPrimary}>
          {verifying ? "Verifying..." : action}
        </button>
        <span className="text-sm text-gray-500 dark:text-gray-400 sm:ml-auto">
          {cooldown > 0 ? (
            `Resend in ${cooldown}s`
          ) : (
            <button
              type="button"
              onClick={() => otpFor !== "none" && sendCode(otpFor, true)}
              disabled={sendingOtp}
              className="font-medium text-gray-900 hover:underline disabled:opacity-50 dark:text-white"
            >
              Resend code
            </button>
          )}
        </span>
      </div>
    </div>
  );

  const signOutOthers = async () => {
    setSigningOutOthers(true);
    try {
      const res = await apiCallWithAuth(API_ENDPOINTS.AUTH.LOGOUT_OTHER_SESSIONS, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (data.token) {
          try {
            localStorage.setItem("authToken", data.token);
          } catch {}
        }
        ok("Logged out of all other devices");
      } else fail(data.message || "Couldn't log out other devices");
    } catch {
      fail("Couldn't log out other devices");
    } finally {
      setSigningOutOthers(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await apiCallWithAuth(API_ENDPOINTS.AUTH.DELETE_ACCOUNT, {
        method: "POST",
        body: JSON.stringify({ confirmUsername: deleteText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        fail(data.message || "Couldn't delete your account");
        setDeleting(false);
        return;
      }
      setDeleteOpen(false);
      await logout();
      router.replace("/");
    } catch {
      fail("Couldn't delete your account");
      setDeleting(false);
    }
  };

  /* ----- appearance, workspace & privacy ----- */
  // Saves at once (no Save button); only a failure needs a message
  const setPref = async <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    if (prefs[key] === value) return;
    if (!(await savePreference(key, value))) fail("Couldn't save that setting. Try again.");
  };
  const quizHoursNum = Number(quizHours);
  const quizHoursValid = quizHours !== "" && quizHoursNum >= 1 && quizHoursNum <= MAX_QUIZ_HOURS;
  const saveQuizHours = async () => {
    if (!quizHoursValid) return fail(`Choose between 1 and ${MAX_QUIZ_HOURS} hours`);
    setSavingQuizHours(true);
    await updateProfile({ autoStopQuizDuration: quizHoursNum }, "Quiz auto-stop saved");
    setSavingQuizHours(false);
  };

  const togglePrivacy = async (field: "isProfilePublic" | "hideProfileVisits", value: boolean) => {
    setSavingPrivacy(field === "isProfilePublic" ? "public" : "visits");
    let message: string;
    if (field === "isProfilePublic") {
      message = value ? "Your profile is public" : "Your profile is private";
    } else {
      message = value ? "You'll visit profiles privately" : "Your visits will show up again";
    }
    await updateProfile({ [field]: value }, message);
    setSavingPrivacy("");
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const res = await apiCallWithAuth(API_ENDPOINTS.AUTH.EXPORT_DATA, { method: "GET" });
      if (!res.ok) throw new Error(await readError(res, "Couldn't prepare your data"));
      const blob = await res.blob();
      const name =
        res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ||
        `zerogravity-${user.username}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      ok("Your data is downloading");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Couldn't prepare your data");
    } finally {
      setExporting(false);
    }
  };

  let badgeChoice: "auto" | "full" | "lite" = "full";
  if (badgeAuto) badgeChoice = "auto";
  else if (badgeLite) badgeChoice = "lite";
  const chooseBadges = (c: "auto" | "full" | "lite") => {
    setBadgeLite(c === "auto" ? null : c === "lite");
    setBadgeAuto(c === "auto");
  };

  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : null;
  const isPublic = user.isProfilePublic !== false;
  const isPro = user.subscription === "pro";

  return (
    <DashboardLayout>
      {photoFile && <PhotoEditor imageFile={photoFile} onSave={uploadPhoto} onCancel={() => setPhotoFile(null)} />}

      <div className="mt-2 pb-10 sm:mt-4">
        <PageHeader title="Settings" subtitle="Manage your profile, account and preferences" />

        {/* Phones and tablets: tabs on top */}
        <div className="mb-4 lg:hidden">
          <SlidingTabs
            dense
            tabs={TABS.map((t) => ({ id: t.id, label: t.short }))}
            active={tab}
            onChange={(id) => setTab(id)}
            // Six names across a phone: a touch smaller, so none of them is cut off
            className="max-sm:[&>button]:!px-1 max-sm:[&>button]:!text-[11px]"
          />
        </div>

        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
          {/* Desktop: list on the left, like the sidebar */}
          <nav aria-label="Settings sections" className="hidden lg:block">
            <div className="sticky top-24 space-y-0.5">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-current={tab === id ? "page" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    tab === id
                      ? "bg-white font-medium text-gray-900 shadow-sm ring-1 ring-black/[0.04] dark:bg-white/[0.08] dark:text-white dark:shadow-none dark:ring-0"
                      : "text-gray-600 hover:bg-black/[0.04] hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} />
                  {label}
                </button>
              ))}
            </div>
          </nav>

          <div className="mx-auto w-full max-w-3xl space-y-5 lg:mx-0">
            {tab === "profile" && (
              <Card
                title="Profile"
                description="This is how others see you on ZeroGravity."
                footer={
                  <>
                    {profileDirty && (
                      <button
                        type="button"
                        onClick={() => {
                          setFirstName(user.firstName || "");
                          setLastName(user.lastName || "");
                          setUsername(user.username || "");
                          setPhoneNumber(user.phoneNumber || "");
                        }}
                        className={pageButtonSecondary}
                      >
                        Discard
                      </button>
                    )}
                    <button type="button" onClick={saveProfile} disabled={!profileDirty || saving} className={pageButtonPrimary}>
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                  </>
                }
              >
                <div className="flex items-center gap-4 py-4">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    aria-label="Change photo"
                    className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100 ring-1 ring-gray-200 dark:bg-white/10 dark:ring-white/10"
                  >
                    {user.profilePicture ? (
                      <Image src={user.profilePicture} alt="" width={64} height={64} className="h-full w-full object-cover" />
                    ) : (
                      <AvatarPlaceholder />
                    )}
                    <span
                      className={`absolute inset-0 flex items-center justify-center bg-black/50 text-white transition-opacity ${
                        uploading ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      {uploading ? (
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      ) : (
                        <Camera size={18} />
                      )}
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                      @{user.username}
                      {memberSince && <span className="hidden sm:inline"> · Member since {memberSince}</span>}
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="mt-1 text-sm font-medium text-gray-900 hover:underline disabled:opacity-50 dark:text-white"
                    >
                      {uploading ? "Uploading..." : "Change photo"}
                    </button>
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={pickPhoto} className="hidden" />
                </div>

                <div className="space-y-5 border-t border-gray-100 pt-5 dark:border-white/[0.06]">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="settings-first-name" className={modalLabel}>First name</label>
                      <input id="settings-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className={modalField} />
                    </div>
                    <div>
                      <label htmlFor="settings-last-name" className={modalLabel}>Last name</label>
                      <input id="settings-last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" className={modalField} />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="settings-username" className={modalLabel}>Username</label>
                      {changes < 2 && (
                        <span className="mb-1.5 inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                          Costs
                          <span className={(user.points || 0) >= usernameCost ? "font-medium text-gray-700 dark:text-gray-200" : "font-medium text-red-500"}>
                            {usernameCost.toLocaleString()}
                          </span>
                          <CurrencyIcon size={12} />
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">@</span>
                      <input
                        id="settings-username"
                        aria-label="Username"
                        autoComplete="off"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_.]/g, ""))}
                        disabled={usernameLocked}
                        className={`${modalField} pl-7 ${usernameLocked ? "cursor-not-allowed pr-9" : ""}`}
                      />
                      {usernameLocked && (
                        <Lock size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      )}
                    </div>
                    <p className={`mt-1.5 text-xs ${changes >= 2 || usernameLocked ? "text-red-500 dark:text-red-400" : "text-gray-500 dark:text-gray-400"}`}>
                      {changes >= 2 && "You've used both username changes."}
                      {changes < 2 && usernameLocked && (
                        <span className="inline-flex items-center gap-1">
                          You need {(usernameCost - (user.points || 0)).toLocaleString()} more <CurrencyIcon size={11} /> to change it.
                        </span>
                      )}
                      {changes < 2 && !usernameLocked && `You can change your username twice (${changes} of 2 used).`}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="settings-phone" className={modalLabel}>
                      Phone number <span className="font-normal text-gray-400">(optional)</span>
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center rounded-l-lg border border-r-0 border-gray-200 bg-gray-50 px-3 text-sm text-gray-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-gray-400">
                        +91
                      </span>
                      <input
                        id="settings-phone"
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        placeholder="9876543210"
                        autoComplete="tel-national"
                        className={`${modalField} rounded-l-none`}
                      />
                    </div>
                  </div>
                </div>
              </Card>
            )}

            {tab === "account" && (
              <>
                <Card title="Email address" description={<>You log in with <span className="font-medium text-gray-900 dark:text-white">{user.email}</span>.</>}>
                  <div className="pt-4">
                    <label htmlFor="settings-new-email" className={modalLabel}>New email</label>
                    <div className="flex gap-2">
                      <input
                        id="settings-new-email"
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value.trim())}
                        placeholder="name@example.com"
                        disabled={otpFor === "email"}
                        className={`${modalField} min-w-0 flex-1`}
                      />
                      <button
                        type="button"
                        onClick={() => sendCode("email")}
                        disabled={sendingOtp || !newEmail || otpFor !== "none"}
                        className={modalButtonPrimary}
                      >
                        {sendingOtp && otpFor === "none" ? "Sending..." : "Send code"}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">We&apos;ll send a code to the new address to confirm it&apos;s yours.</p>
                    {otpFor === "email" && otpPanel(newEmail, "Update email")}
                  </div>
                </Card>

                <Card title="Password" description="Changing it signs you out on every other device.">
                  <div className="space-y-4 pt-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <PasswordField label="New password" value={newPassword} onChange={setNewPassword} disabled={otpFor === "password"} placeholder="At least 8 characters" />
                      <PasswordField label="Confirm password" value={confirmPassword} onChange={setConfirmPassword} disabled={otpFor === "password"} placeholder="Type it again" />
                    </div>
                    {otpFor !== "password" && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => sendCode("password")}
                          disabled={sendingOtp || !newPassword || !confirmPassword || otpFor !== "none"}
                          className={pageButtonPrimary}
                        >
                          {sendingOtp ? "Sending..." : "Send code to my email"}
                        </button>
                      </div>
                    )}
                    {otpFor === "password" && otpPanel(user.email, "Update password")}
                  </div>
                </Card>

                <Card title="Sessions">
                  <Row title="Log out of other devices" description="Logs out every browser and phone except this one.">
                    <button type="button" onClick={signOutOthers} disabled={signingOutOthers} className={pageButtonSecondary}>
                      <LogOut size={15} />
                      {signingOutOthers ? "Logging out..." : "Log out others"}
                    </button>
                  </Row>
                </Card>

                <Card title="Delete account" danger>
                  <Row
                    title="Delete your account"
                    description="Your profile, streak and leaderboard spot disappear and you're logged out everywhere. Download your data first if you want a copy."
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteText("");
                        setDeleteOpen(true);
                      }}
                      className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 px-3 text-[13px] font-medium sm:h-9 sm:px-3.5 sm:text-sm text-red-600 transition-colors hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <Trash2 size={15} />
                      Delete account
                    </button>
                  </Row>
                </Card>
              </>
            )}

            {tab === "appearance" && (
              <>
                <Card title="Appearance">
                  <Row title="Theme" description="Also switchable from the sun and moon icon in the top bar.">
                    <Choice
                      value={theme}
                      onChange={setTheme}
                      options={[
                        { id: "light", label: <span className="inline-flex items-center gap-1.5"><Sun size={14} />Light</span> },
                        { id: "dark", label: <span className="inline-flex items-center gap-1.5"><Moon size={14} />Dark</span> },
                      ]}
                    />
                  </Row>
                  <Row title="Reduce motion" description="Turns off animations and transitions across the app.">
                    <Switch label="Reduce motion" checked={prefs.reduceMotion} onChange={(v) => setPref("reduceMotion", v)} />
                  </Row>
                </Card>

                <Card title="Badges">
                  <Row
                    title="Badge style"
                    description="Flat badges skip the 3D and shine effects. Auto switches to flat on slower phones. Saved on this device."
                  >
                    <Choice
                      value={badgeChoice}
                      onChange={chooseBadges}
                      options={[
                        { id: "auto", label: "Auto" },
                        { id: "full", label: "3D" },
                        { id: "lite", label: "Flat" },
                      ]}
                    />
                  </Row>
                </Card>
              </>
            )}

            {tab === "workspace" && (
              <>
                <Card title="General">
                  <Row title="Start page" description="Where you land after logging in.">
                    <Choice
                      value={prefs.startPage}
                      onChange={(v) => setPref("startPage", v)}
                      options={[
                        { id: "dashboard", label: "Dashboard" },
                        { id: "tasks", label: "Tasks" },
                        { id: "notes", label: "Notes" },
                      ]}
                    />
                  </Row>
                </Card>

                <Card title="Tasks & goals">
                  <Row title="Open on" description="Which side of Tasks & goals you see first.">
                    <Choice
                      value={prefs.tasksDefaultView}
                      onChange={(v) => setPref("tasksDefaultView", v)}
                      options={[
                        { id: "daily", label: "Daily tasks" },
                        { id: "goals", label: "Goals" },
                      ]}
                    />
                  </Row>
                  <Row title="Default priority" description="New daily tasks start with this priority.">
                    <Choice
                      value={prefs.defaultTaskPriority}
                      onChange={(v) => setPref("defaultTaskPriority", v)}
                      options={[
                        { id: "low", label: "Low" },
                        { id: "medium", label: "Medium" },
                        { id: "high", label: "High" },
                      ]}
                    />
                  </Row>
                  <Row title="Default duration" description="How long a new daily task repeats before it ends.">
                    <Choice
                      value={String(prefs.defaultTaskLength) as "1" | "7" | "14" | "30"}
                      onChange={(v) => setPref("defaultTaskLength", Number(v) as Preferences["defaultTaskLength"])}
                      options={[
                        { id: "1", label: "1 day" },
                        { id: "7", label: "1 week" },
                        { id: "14", label: "2 weeks" },
                        { id: "30", label: "1 month" },
                      ]}
                    />
                  </Row>
                  <Row title="Coins pop-up" description="Show the Osmic Coins you earn, or lose, each time you tick a task.">
                    <Switch label="Coins pop-up" checked={prefs.pointsPopup} onChange={(v) => setPref("pointsPopup", v)} />
                  </Row>
                </Card>

                <Card title="Notes">
                  <Row title="Sort notes by" description="How your notes are ordered when you open them.">
                    <Choice
                      value={prefs.notesSort}
                      onChange={(v) => setPref("notesSort", v)}
                      options={[
                        { id: "recent", label: "Recent" },
                        { id: "oldest", label: "Oldest" },
                        { id: "title", label: "Title" },
                      ]}
                    />
                  </Row>
                </Card>

                <Card title="Quizzes">
                  <Row title="Practice difficulty" description="Pre-selected when you generate a practice quiz.">
                    <Choice
                      value={prefs.quizDifficulty}
                      onChange={(v) => setPref("quizDifficulty", v)}
                      options={[
                        { id: "easy", label: "Easy" },
                        { id: "medium", label: "Medium" },
                        { id: "hard", label: "Hard" },
                        { id: "god", label: "GOD" },
                      ]}
                    />
                  </Row>
                  <Row title="Practice questions" description="How many questions a practice quiz has by default.">
                    <Choice
                      value={String(prefs.quizQuestions) as "5" | "10" | "15"}
                      onChange={(v) => setPref("quizQuestions", Number(v) as Preferences["quizQuestions"])}
                      options={[
                        { id: "5", label: "5" },
                        { id: "10", label: "10" },
                        { id: "15", label: "15" },
                      ]}
                    />
                  </Row>
                  <Row title="Auto-stop live quizzes" description={`Quizzes you host end on their own after this many hours (1 to ${MAX_QUIZ_HOURS}).`}>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 sm:flex-none">
                        <input
                          inputMode="numeric"
                          value={quizHours}
                          onChange={(e) => setQuizHours(e.target.value.replace(/\D/g, "").slice(0, 2))}
                          onKeyDown={(e) => e.key === "Enter" && saveQuizHours()}
                          aria-label="Hours"
                          aria-invalid={!quizHoursValid}
                          className={`${modalField} pr-10 sm:w-24 ${quizHoursValid ? "" : "!border-red-400 dark:!border-red-500/60"}`}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">hrs</span>
                      </div>
                      <button
                        type="button"
                        onClick={saveQuizHours}
                        disabled={savingQuizHours || !quizHoursValid || quizHoursNum === (user.autoStopQuizDuration ?? 4)}
                        className={modalButtonPrimary}
                      >
                        {savingQuizHours ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </Row>
                </Card>
              </>
            )}

            {tab === "credits" && (
              <CreditsSettings
                showInTopBar={prefs.creditsInTopBar}
                setShowInTopBar={(v) => setPref("creditsInTopBar", v)}
                fail={fail}
              />
            )}

            {tab === "privacy" && (
              <>
                <Card title="Privacy">
                  <Row
                    title="Public profile"
                    description={
                      isPublic
                        ? "Anyone on ZeroGravity can see your activity, streak and badges."
                        : "Only you can see your activity. Others see a locked profile."
                    }
                  >
                    <Switch
                      label="Public profile"
                      checked={isPublic}
                      disabled={savingPrivacy !== ""}
                      onChange={(v) => togglePrivacy("isProfilePublic", v)}
                    />
                  </Row>
                  <Row
                    title="Visit profiles privately"
                    badge={
                      <span className="rounded-full border border-amber-200 bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-400">
                        Pro
                      </span>
                    }
                    description={
                      isPro
                        ? "You won't appear in anyone's list of profile visitors."
                        : "Upgrade to Pro to visit profiles without appearing in their visitors list."
                    }
                  >
                    {isPro ? (
                      <Switch
                        label="Visit profiles privately"
                        checked={!!user.hideProfileVisits}
                        disabled={savingPrivacy !== ""}
                        onChange={(v) => togglePrivacy("hideProfileVisits", v)}
                      />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm text-gray-400 dark:text-gray-500">
                        <Lock size={14} />
                        Pro only
                      </span>
                    )}
                  </Row>
                </Card>

                <Card title="Your data">
                  <Row
                    title="Download your data"
                    description="A JSON file with your tasks, goals, notes, quizzes, academics and coin history."
                  >
                    <button type="button" onClick={exportData} disabled={exporting} className={pageButtonSecondary}>
                      <Download size={15} />
                      {exporting ? "Preparing..." : "Download"}
                    </button>
                  </Row>
                </Card>
              </>
            )}
          </div>
        </div>
      </div>

      {deleteOpen && (
        <Modal title="Delete your account?" onClose={() => setDeleteOpen(false)} busy={deleting}>
          <div className="space-y-4 p-5 sm:p-6">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              You&apos;ll be logged out everywhere and your profile, streak and leaderboard spot will be removed. This
              can&apos;t be undone from the app. Your notes and tasks stay stored but nobody can open them, and this
              email can&apos;t be used for a new account. Download your data first if you want to keep a copy.
            </p>
            <div>
              <label className={modalLabel}>
                Type <span className="font-semibold text-gray-900 dark:text-white">{user.username}</span> to confirm
              </label>
              <input
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value)}
                autoFocus
                autoComplete="off"
                className={modalField}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteOpen(false)} disabled={deleting} className={modalButtonSecondary}>
                Cancel
              </button>
              <button
                type="button"
                onClick={deleteAccount}
                disabled={deleting || deleteText.trim().replace(/^@/, "").toLowerCase() !== user.username.toLowerCase()}
                className={`inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-medium transition-colors sm:h-10 sm:px-4 sm:text-sm disabled:cursor-not-allowed disabled:opacity-50 ${dangerTint}`}
              >
                {deleting ? "Deleting..." : "Delete account"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </DashboardLayout>
  );
}
