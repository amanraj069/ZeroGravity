"use client";

import Link from "next/link";
import { Bell, Check, Eye, Flame, Gift, Lock, Pin, Trophy } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { modalButtonPrimary, modalButtonSecondary } from "@/components/ui/Modal";
import { withNext } from "@/lib/nextPath";

/*
 * What a signed-out visitor sees on a section that needs an account: the page opens as usual, and
 * the content area shows a faded sketch of that section with a way in. Each section gets its own
 * sketch, drawn from the shapes of the real page, so it hints at what's there without showing it.
 */

// Sketch building blocks, in the card tones. Every sketch fills the same frame (full width, fixed
// height), and is laid out like its real page: same tabs, cards and rows, a few real labels.
const card = "rounded-xl border border-gray-200 bg-white dark:border-white/[0.08] dark:bg-[#131313]";
const label = "text-[11px] font-medium text-gray-400 dark:text-white/45";
const strong = "text-[13px] font-medium text-gray-600 dark:text-white/75";

function Line({ w, soft = false, h = "h-2" }: { w: string; soft?: boolean; h?: string }) {
  return (
    <i
      className={`block ${h} rounded-full ${soft ? "bg-gray-100 dark:bg-white/[0.07]" : "bg-gray-200 dark:bg-white/[0.12]"}`}
      style={{ width: w }}
    />
  );
}

/** The page's own segmented tabs, small */
function Tabs({ items, active = 0 }: { items: string[]; active?: number }) {
  return (
    <div className="flex rounded-lg border border-gray-200/60 bg-gray-100/80 p-1 dark:border-white/5 dark:bg-white/[0.04]">
      {items.map((t, i) => (
        <span
          key={t}
          className={`flex-1 rounded-md py-1.5 text-center text-[11px] font-medium ${
            i === active
              ? "bg-white text-gray-600 shadow-sm dark:bg-white/[0.08] dark:text-white/60 dark:shadow-none"
              : "text-gray-400 dark:text-white/30"
          }`}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

function Plus() {
  return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-base text-gray-400 dark:bg-white/[0.06] dark:text-white/30">+</span>;
}

function DashboardArt() {
  const accents = ["bg-sky-400/50", "bg-violet-400/50", "bg-emerald-400/50", "bg-amber-400/50"];
  const names = ["Tasks & goals", "Notes", "Quizzes", "Academia"];
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between border-b border-gray-200 pb-3 dark:border-white/[0.06]">
        <span className="text-2xl font-light text-gray-400 dark:text-white/40">Good evening</span>
        <span className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-sm font-semibold tabular-nums text-gray-400 dark:text-white/40">
            <Flame className="h-4 w-4 text-orange-400/70" />
            24
          </span>
          <span className="rounded-lg bg-gray-200 px-3 py-1 text-[11px] font-medium text-gray-500 dark:bg-white/15 dark:text-white/50">Shop</span>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {names.map((n, i) => (
          <div key={n} className={`${card} flex items-center gap-3 px-4 py-3.5`}>
            <i className={`block h-9 w-1 shrink-0 rounded-full ${accents[i]}`} />
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className={`block truncate ${strong}`}>{n}</span>
              <Line w="75%" soft />
            </span>
            <span className="h-7 w-7 shrink-0 rounded-full border border-gray-200 dark:border-white/[0.08]" />
          </div>
        ))}
      </div>
      <div className={`${card} flex items-center justify-between px-5 py-5`}>
        <span className="w-1/2 space-y-2">
          <span className="block text-lg font-light text-gray-400 dark:text-white/35">Global rankings</span>
          <Line w="90%" soft />
        </span>
        <span className="h-12 w-12 rounded-full bg-gray-100 dark:bg-white/[0.06]" />
      </div>
    </div>
  );
}

function InboxArt() {
  const rows = [
    { icon: Gift, tint: "bg-purple-400/15 text-purple-400/70", title: "Daily login bonus", unread: true },
    { icon: Trophy, tint: "bg-amber-400/15 text-amber-500/70", title: "New badge earned", unread: true },
    { icon: Flame, tint: "bg-orange-400/15 text-orange-400/70", title: "Streak reminder", unread: false },
    { icon: Bell, tint: "bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-white/30", title: "Weekly leaderboard", unread: false },
  ];
  return (
    <div className="space-y-3">
      <div className="w-1/2">
        <Tabs items={["All", "Unread", "Rewards"]} />
      </div>
      <div className={`${card} divide-y divide-gray-100 dark:divide-white/[0.05]`}>
        {rows.map(({ icon: Icon, tint, title, unread }) => (
          <div key={title} className="flex items-center gap-3 px-4 py-3.5">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className={`block ${strong}`}>{title}</span>
              <Line w="55%" soft />
            </span>
            <span className={label}>2h</span>
            <i className={`block h-2 w-2 shrink-0 rounded-full ${unread ? "bg-red-400/80" : "bg-transparent"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

function TasksArt() {
  const tasks = [
    { done: false, title: "Review open PRs", tag: "High priority", tagCls: "bg-red-500/15 text-red-400/80" },
    { done: true, title: "Ship the auth refactor", tag: "Medium", tagCls: "bg-amber-500/15 text-amber-500/70" },
    { done: false, title: "30 min of LeetCode", tag: "Low", tagCls: "bg-emerald-500/15 text-emerald-500/70" },
  ];
  return (
    <div className="space-y-3">
      <Tabs items={["Daily Tasks", "Goals"]} />
      <div className="flex gap-1.5">
        {["Today", "Sat", "Sun", "Mon", "Tue", "Wed"].map((d, i) => (
          <span
            key={d}
            className={`flex-1 rounded-md py-1.5 text-center text-[11px] font-medium ${
              i === 0 ? "bg-gray-200 text-gray-600 dark:bg-white/[0.08] dark:text-white/60" : "text-gray-400 dark:text-white/30"
            }`}
          >
            {d}
          </span>
        ))}
      </div>
      <div className="space-y-2">
        {tasks.map((t) => (
          <div key={t.title} className={`${card} flex items-start gap-3 px-4 py-3`}>
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                t.done ? "border-gray-300 bg-gray-200 dark:border-white/20 dark:bg-white/15" : "border-gray-300 dark:border-white/20"
              }`}
            >
              {t.done && <Check className="h-3 w-3 text-gray-500 dark:text-white/60" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1 space-y-2">
              <span className={`block ${strong} ${t.done ? "line-through opacity-60" : ""}`}>{t.title}</span>
              <span className="flex items-center gap-2">
                <Line w="5rem" soft />
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${t.tagCls}`}>{t.tag}</span>
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function NotesArt() {
  const notes = ["Standup notes", "System design", "Side project ideas", "Interview prep", "Docker cheatsheet", "Reading list", "Learning Rust"];
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <span className="flex h-8 flex-1 items-center rounded-lg border border-gray-200 px-3 text-[11px] text-gray-400 dark:border-white/[0.08] dark:text-white/30">
          Search notes
        </span>
        <span className="h-8 w-24 rounded-lg border border-gray-200 dark:border-white/[0.08]" />
      </div>
      <div className="grid grid-cols-4 gap-3">
        <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-200 dark:border-white/10">
          <Plus />
          <span className={label}>New note</span>
        </div>
        {notes.map((n, i) => (
          <div key={n} className={`${card} flex h-32 flex-col rounded-lg`}>
            <span className="flex items-center gap-2 px-3 pb-2 pt-3">
              <span className="h-6 w-5 shrink-0 rounded-sm bg-gray-200 dark:bg-white/[0.09]" />
              <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-gray-500 dark:text-white/50">{n}</span>
              {i === 0 && <Pin className="h-3 w-3 shrink-0 text-gray-400 dark:text-white/35" />}
            </span>
            <span className="flex-1 space-y-1.5 px-3">
              <Line w="90%" soft h="h-1.5" />
              <Line w="70%" soft h="h-1.5" />
              <Line w={i % 2 ? "50%" : "80%"} soft h="h-1.5" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuizzesArt() {
  const quizzes = [
    { title: "JavaScript closures", tags: ["Medium", "10 Qs"], score: "80%" },
    { title: "System design basics", tags: ["Hard", "15 Qs"], score: "67%" },
    { title: "SQL joins", tags: ["Easy", "10 Qs"], score: "90%" },
  ];
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="w-2/5">
          <Tabs items={["Practice", "Hosted"]} />
        </div>
        <span className="flex flex-1 items-center rounded-lg border border-gray-200 px-3 text-[11px] text-gray-400 dark:border-white/[0.08] dark:text-white/30">
          Search quizzes
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex h-[118px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 dark:border-white/10">
          <Plus />
          <span className={label}>Generate a quiz</span>
        </div>
        {quizzes.map((q) => (
          <div key={q.title} className={`${card} flex h-[118px] flex-col p-4`}>
            <span className="flex items-start justify-between">
              <span className={strong}>{q.title}</span>
              <span className="h-6 w-6 rounded-lg bg-gray-100 dark:bg-white/[0.06]" />
            </span>
            <span className="mt-2 flex gap-1.5">
              {q.tags.map((t) => (
                <span key={t} className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-400 dark:bg-white/[0.06] dark:text-white/35">
                  {t}
                </span>
              ))}
            </span>
            <span className="mt-auto flex items-center justify-between border-t border-gray-100 pt-2 dark:border-white/[0.06]">
              <Line w="3rem" soft />
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500/70">{q.score}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AcademiaArt() {
  const sems = [
    { name: "Semester 1", sgpa: "8.7" },
    { name: "Semester 2", sgpa: "9.1" },
    { name: "Semester 3", sgpa: "8.4" },
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <span className="space-y-1.5">
          <span className="block text-lg font-light text-gray-400 dark:text-white/40">Academia</span>
          <Line w="10rem" soft />
        </span>
        <span className="text-right">
          <span className={`block ${label}`}>CGPA</span>
          <span className="text-xl font-semibold tabular-nums text-gray-400 dark:text-white/40">8.7</span>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {sems.map((s) => (
          <div key={s.name} className={`${card} relative p-4`}>
            <span className={`absolute right-4 top-4 ${label}`}>6 courses</span>
            <span className="block text-sm font-medium text-gray-500 dark:text-white/50">{s.name}</span>
            <span className="mt-2 block text-[12px] text-gray-400 dark:text-white/35">
              SGPA <span className="font-semibold tabular-nums">{s.sgpa}</span>
            </span>
            <span className="mt-4 block">
              <Line w="4rem" soft />
            </span>
          </div>
        ))}
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 dark:border-white/10">
          <Plus />
          <span className={label}>Add semester</span>
        </div>
      </div>
    </div>
  );
}

function LeaderboardArt() {
  const medal = ["bg-amber-400/60", "bg-gray-300 dark:bg-white/30", "bg-[#c08457]/60"];
  const pts = ["12,480", "11,920", "10,305", "9,870", "9,412"];
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="flex items-center gap-4 border-b border-gray-200 bg-gray-50/70 px-4 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.02]">
        <span className={`w-8 ${label}`}>Rank</span>
        <span className={`flex-1 ${label}`}>Student</span>
        <span className={label}>Points</span>
      </div>
      <div className="divide-y divide-gray-100 dark:divide-white/[0.05]">
        {pts.map((p, i) => (
          <div key={p} className="flex items-center gap-4 px-4 py-2.5">
            <span className="flex w-8 justify-center">
              {i < 3 ? (
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white/80 ${medal[i]}`}>{i + 1}</span>
              ) : (
                <span className={label}>{i + 1}</span>
              )}
            </span>
            <span className="flex flex-1 items-center gap-3">
              <span className="h-8 w-8 rounded-xl bg-gray-200 dark:bg-white/[0.09]" />
              <span className="space-y-1.5">
                <Line w="7rem" />
                <Line w="4.5rem" soft />
              </span>
            </span>
            <span className="text-[12px] font-semibold tabular-nums text-gray-400 dark:text-white/40">{p}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ShopArt() {
  const items = [
    { name: "Time Travel Ticket", price: 500, rot: "rotate-[8deg]" },
    { name: "Future Voyager", price: 400, rot: "rotate-[-6deg]" },
  ];
  return (
    <div className="space-y-2.5">
      <span className={`block ${strong}`}>Power-Ups</span>
      <div className="grid grid-cols-2 gap-3">
        {items.map((it) => (
          <div key={it.name} className={`${card} overflow-hidden`}>
            <div className="mx-2.5 mt-2.5 flex flex-col items-center gap-3 rounded-lg border border-gray-100 bg-gray-50 py-5 dark:border-white/[0.05] dark:bg-white/[0.03]">
              <span className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gray-200 dark:bg-white/10 ${it.rot}`}>
                <span className="h-[80%] w-[80%] rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-[#1e1e1e]" />
              </span>
              <Line w="60%" />
              <Line w="40%" soft />
            </div>
            <div className="space-y-2.5 p-3">
              <span className="flex items-center justify-between">
                <span className={strong}>{it.name}</span>
                <span className="flex items-center gap-0.5 text-[12px] font-semibold tabular-nums text-gray-400 dark:text-white/40">
                  {it.price}
                  <CurrencyIcon size={8} />
                </span>
              </span>
              <span className="flex gap-2">
                <span className="h-7 flex-1 rounded-lg border border-gray-200 dark:border-white/[0.08]" />
                <span className="h-7 flex-1 rounded-lg bg-gray-200 dark:bg-white/15" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProfileArt() {
  // A fixed pattern so the sketch is the same on every visit
  const cells = Array.from({ length: 7 * 40 }, (_, i) => (i * 37 + (i % 7) * 11) % 5);
  const shade = [
    "bg-gray-100 dark:bg-white/[0.05]",
    "bg-emerald-200/60 dark:bg-emerald-500/15",
    "bg-emerald-300/60 dark:bg-emerald-500/25",
    "bg-emerald-400/60 dark:bg-emerald-500/40",
    "bg-emerald-500/60 dark:bg-emerald-500/55",
  ];
  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <div className={`${card} flex flex-[3] items-center gap-4 p-4`}>
          <span className="h-20 w-20 shrink-0 rounded-xl border-2 border-gray-200 bg-gray-100 dark:border-white/15 dark:bg-white/[0.06]" />
          <span className="min-w-0 flex-1 space-y-2">
            <span className="block text-base font-semibold text-gray-400 dark:text-white/40">Your name</span>
            <span className="block h-4 w-24 rounded-full bg-indigo-400/15" />
            <Line w="45%" soft />
          </span>
        </div>
        <div className="flex flex-[2] flex-col gap-3">
          <div className={`${card} flex flex-1 items-center justify-around px-3`}>
            {["bg-indigo-400/30", "bg-amber-400/30", "bg-sky-400/30"].map((c) => (
              <span key={c} className={`h-9 w-9 rounded-full ${c}`} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[Flame, Flame].map((F, i) => (
              <span key={i} className={`${card} flex items-center justify-between px-3 py-2`}>
                <Line w="45%" soft />
                <F className={`h-4 w-4 ${i ? "text-purple-400/60" : "text-orange-400/70"}`} />
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className={`${card} overflow-hidden p-4`}>
        <div className="grid grid-flow-col grid-rows-7 justify-center gap-1 [grid-auto-columns:10px]">
          {cells.map((c, i) => (
            <i key={i} className={`block h-2.5 w-2.5 rounded-[3px] ${shade[c]}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsArt() {
  return (
    <div className="flex gap-4">
      <div className="w-1/4 space-y-1">
        {["Profile", "Account", "Appearance", "Privacy"].map((n, i) => (
          <span
            key={n}
            className={`block rounded-lg px-3 py-2 text-[11px] font-medium ${
              i === 0 ? "bg-white text-gray-600 shadow-sm dark:bg-white/[0.08] dark:text-white/60 dark:shadow-none" : "text-gray-400 dark:text-white/30"
            }`}
          >
            {n}
          </span>
        ))}
      </div>
      <div className={`${card} flex-1 space-y-4 p-5`}>
        <span className="flex items-center gap-4">
          <span className="h-14 w-14 rounded-full bg-gray-200 dark:bg-white/[0.09]" />
          <span className="space-y-2">
            <Line w="8rem" />
            <Line w="5rem" soft />
          </span>
        </span>
        <span className="grid grid-cols-2 gap-3">
          {["First name", "Last name"].map((f) => (
            <span key={f} className="space-y-1.5">
              <span className={`block ${label}`}>{f}</span>
              <span className="block h-8 rounded-lg border border-gray-200 dark:border-white/[0.08]" />
            </span>
          ))}
        </span>
        <span className="flex items-center justify-between">
          <span className="space-y-1.5">
            <span className={`block ${strong}`}>Reduce motion</span>
            <Line w="10rem" soft />
          </span>
          <span className="flex h-5 w-9 items-center justify-end rounded-full bg-gray-300 p-0.5 dark:bg-white/25">
            <i className="block h-4 w-4 rounded-full bg-white dark:bg-white/70" />
          </span>
        </span>
      </div>
    </div>
  );
}

function VisitorsArt() {
  return (
    <div className="space-y-3">
      <div className={`${card} flex items-center gap-4 p-4`}>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 dark:bg-white/[0.06]">
          <Eye className="h-5 w-5 text-gray-400 dark:text-white/30" />
        </span>
        <span className="flex-1 space-y-1.5">
          <span className={`block ${strong}`}>12 visits this week</span>
          <Line w="40%" soft />
        </span>
        <span className="flex -space-x-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-8 w-8 rounded-full border-2 border-white bg-gray-200 dark:border-[#131313] dark:bg-white/[0.12]" />
          ))}
        </span>
      </div>
      <div className={`${card} divide-y divide-gray-100 dark:divide-white/[0.05]`}>
        {["2h ago", "Yesterday", "Mon"].map((t, i) => (
          <div key={t} className="flex items-center gap-3 px-4 py-3">
            <span className="h-9 w-9 rounded-xl bg-gray-200 dark:bg-white/[0.09]" />
            <span className="flex-1 space-y-1.5">
              <Line w={["35%", "45%", "30%"][i]} />
              <Line w="20%" soft />
            </span>
            <span className={label}>{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface LockedSection {
  match: string;
  title: string;
  blurb: string;
  Art: () => React.ReactElement;
}

const SECTIONS: LockedSection[] = [
  { match: "/dashboard/inbox", title: "Rewards and reminders land here", blurb: "Bonuses, badge moments and updates, all in one inbox.", Art: InboxArt },
  { match: "/dashboard/goals", title: "Plan it, do it, keep the streak", blurb: "Daily tasks and bigger goals, with a streak that grows every day you show up.", Art: TasksArt },
  { match: "/dashboard/notes", title: "Notes that stay organised", blurb: "Write, pin and find your notes, on any device.", Art: NotesArt },
  { match: "/dashboard/quizzes", title: "Practise until it sticks", blurb: "Quizzes made for what you're studying, or host a live one for friends.", Art: QuizzesArt },
  { match: "/dashboard/academia", title: "Every grade in one place", blurb: "Your courses, grades and academic progress, side by side.", Art: AcademiaArt },
  { match: "/dashboard", title: "Your day, at a glance", blurb: "Your streak, today's tasks and your progress on one screen.", Art: DashboardArt },
  { match: "/leaderboard", title: "See where you'd rank", blurb: "Every week starts fresh. Climb the board and win points.", Art: LeaderboardArt },
  { match: "/shop", title: "Spend what you earn", blurb: "Points from your tasks and streaks buy profile frames and power-ups.", Art: ShopArt },
  { match: "/profileVisitors", title: "See who visited your profile", blurb: "Find out who's been checking out your progress.", Art: VisitorsArt },
  { match: "/profile", title: "A profile that shows your progress", blurb: "Your badges, streaks and a year of activity, ready to share.", Art: ProfileArt },
  { match: "/settings", title: "Make it yours", blurb: "Themes, start page, privacy and more, saved to your account.", Art: SettingsArt },
];

const sectionFor = (pathname: string) =>
  SECTIONS.find((s) => pathname === s.match || pathname.startsWith(`${s.match}/`)) ?? SECTIONS[5];

/** The content area for a locked section when signed out */
export default function LockedPage({ pathname }: { pathname: string }) {
  const { title, blurb, Art } = sectionFor(pathname);
  return (
    <DashboardLayout>
      <div className="flex min-h-[calc(100dvh-11rem)] flex-col items-center justify-center py-6 sm:py-10">
        <div className="w-full max-w-[640px]">
          {/* The sketch: fades out at the bottom, slightly out of focus, with the lock over it */}
          <div className="relative">
            <div
              aria-hidden
              className="pointer-events-none select-none [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]"
            >
              {/* Every sketch is drawn in the same 640x300 frame; zoom shrinks it whole on phones */}
              <div className="mx-auto h-[300px] w-[640px] overflow-hidden [zoom:0.5] min-[420px]:[zoom:0.6] min-[520px]:[zoom:0.75] sm:[zoom:1]">
                <Art />
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-2 flex justify-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#1e1e1e] dark:shadow-none">
                <Lock className="h-5 w-5 text-gray-700 dark:text-gray-200" />
              </span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <h1 className="text-2xl font-light text-black dark:text-white sm:text-3xl">{title}</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">{blurb}</p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href={withNext("/signup", pathname)} className={`${modalButtonPrimary} sm:min-w-[11rem]`}>
                Create a free account
              </Link>
              <Link href={withNext("/login", pathname)} className={`${modalButtonSecondary} sm:min-w-[7rem]`}>
                Log in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
