"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Bold,
  Brain,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Flame,
  Folder,
  FolderOpen,
  Heading1,
  Heading2,
  Image as ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Lock,
  Palette,
  Pencil,
  Quote,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Table,
  Target,
  Trash2,
  Trophy,
  Underline,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { FutureVoyagerArt, TimeTravelTicketArt } from "@/components/shop/PowerUpArt";
import { DashboardLayout } from "@/components/dashboard";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { modalButtonPrimary, modalButtonSecondary } from "@/components/ui/Modal";
import { withNext } from "@/lib/nextPath";

/*
 * What a signed-out visitor sees on a section that needs an account: the page opens as usual, and
 * the content area shows a faded sketch of that section with a way in. Each section gets its own
 * sketch, drawn from the shapes of the real page, so it hints at what's there without showing it.
 */

// Sketch building blocks, in the card tones. Every sketch is a scaled-down copy of its real page at
// desktop width (the content column shrunk to 640px): same title row, tabs, toolbar, columns and
// card anatomy, with grey lines where the real page shows someone's own content.
const card = "rounded-xl border border-gray-200 bg-white dark:border-white/[0.08] dark:bg-[#131313]";
const label = "text-[11px] font-medium text-gray-400 dark:text-white/45";
const strong = "text-[13px] font-medium text-gray-600 dark:text-white/75";
const icon = "h-3 w-3 shrink-0";
/** A dashed "create" tile, as the real grids have */
const dashed = "flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-gray-200 dark:border-white/10";
/** Search boxes and selects of a toolbar */
const field =
  "flex h-[26px] items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-[11px] text-gray-400 dark:border-white/[0.08] dark:bg-[#131313] dark:text-white/30";
/** A small status chip */
const chip = "inline-flex items-center gap-1 rounded px-1.5 py-px text-[10px] font-medium";
const greyChip = `${chip} bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-white/40`;

function Line({ w, soft = false, h = "h-2" }: { w: string; soft?: boolean; h?: string }) {
  return (
    <i
      className={`block ${h} rounded-full ${soft ? "bg-gray-100 dark:bg-white/[0.07]" : "bg-gray-200 dark:bg-white/[0.12]"}`}
      style={{ width: w }}
    />
  );
}

/** The page's title row: back button and title on the left, counters and buttons on the right */
function Header({ title, back = true, children }: { title: React.ReactNode; back?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-3.5 flex h-7 items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2">
        {back && <ChevronLeft className="h-4 w-4 shrink-0 text-gray-400 dark:text-white/40" />}
        <span className="whitespace-nowrap text-[19px] font-light text-gray-500 dark:text-white/60">{title}</span>
      </span>
      {children && <span className="flex shrink-0 items-center gap-1.5">{children}</span>}
    </div>
  );
}

/** A header button; primary is the page's filled one */
function Btn({ children, primary = false }: { children: React.ReactNode; primary?: boolean }) {
  return (
    <span
      className={`flex h-6 items-center gap-1 whitespace-nowrap rounded-md px-2.5 text-[11px] font-medium ${
        primary
          ? "bg-gray-200 text-gray-600 dark:bg-white/15 dark:text-white/60"
          : "border border-gray-200 bg-white text-gray-500 dark:border-white/[0.08] dark:bg-[#131313] dark:text-white/45"
      }`}
    >
      {children}
    </span>
  );
}

type Tab = { t: string; n?: number; Icon?: LucideIcon };

/** The page's own sliding tabs, small */
function Tabs({ items, active = 0 }: { items: Tab[]; active?: number }) {
  return (
    <div className="flex rounded-lg border border-gray-200/60 bg-gray-100/80 p-[3px] dark:border-white/5 dark:bg-white/[0.04]">
      {items.map(({ t, n, Icon }, i) => (
        <span
          key={t}
          className={`flex h-5 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md text-[11px] font-medium ${
            i === active
              ? "bg-white text-gray-600 shadow-sm dark:bg-white/[0.08] dark:text-white/60 dark:shadow-none"
              : "text-gray-400 dark:text-white/30"
          }`}
        >
          {Icon && <Icon className={icon} />}
          {t}
          {n !== undefined && <span className="text-[10px] tabular-nums text-gray-400 dark:text-white/30">{n}</span>}
        </span>
      ))}
    </div>
  );
}

function Plus() {
  return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-base text-gray-400 dark:bg-white/[0.06] dark:text-white/30">+</span>;
}

/** The points balance pill (Shop, Profile) */
function Points() {
  return (
    <span className="flex h-6 items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-2 dark:border-white/[0.08] dark:bg-[#131313]">
      <Line w="1.75rem" />
      <CurrencyIcon size={8} />
    </span>
  );
}

function DashboardArt() {
  const items = [
    ["Daily Tasks & Goals", "Set and track your daily tasks and goals"],
    ["Academia", "Store your academics in encrypted format"],
    ["Quizzes", "Create and take quizzes to test your knowledge"],
    ["Notes", "Write, organize, and manage your notes"],
  ];
  return (
    <div>
      <div className="mb-3 flex items-center justify-between border-b border-gray-200 pb-2.5 dark:border-white/[0.06]">
        <span className="text-[38px] font-light leading-none tracking-tight text-gray-500 dark:text-white/60">
          Dash<span className="font-normal italic">board</span>
        </span>
        <span className="flex items-center gap-2.5">
          <span className="flex items-center gap-1 border-r border-gray-200 pr-2.5 dark:border-white/10">
            <Line w="2.5rem" h="h-2.5" />
            <CurrencyIcon size={9} />
          </span>
          <Btn primary>
            <ShoppingBag className={icon} />
            <span className="text-[10px] font-bold uppercase tracking-widest">Shop</span>
          </Btn>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {items.map(([n, d]) => (
          <div key={n} className={`${card} flex items-center gap-2.5 px-3.5 py-3`}>
            <i className="block h-8 w-[3px] shrink-0 rounded-full bg-gray-300 dark:bg-white/40" />
            <span className="min-w-0 flex-1">
              <span className={`block truncate ${strong}`}>{n}</span>
              <span className="mt-0.5 block truncate text-[10px] text-gray-400 dark:text-white/40">{d}</span>
            </span>
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-400 dark:border-white/15 dark:text-white/50">
              <ArrowRight className="h-2.5 w-2.5" />
            </span>
          </div>
        ))}
      </div>
      <div className={`${card} mt-4 flex items-center justify-between px-5 py-7`}>
        <span className="space-y-2">
          <span className="block text-[22px] font-light leading-none text-gray-500 dark:text-white/60">
            Global <span className="font-normal italic text-amber-500/70 dark:text-amber-400/60">Rankings</span>
          </span>
          <span className="block text-[11px] text-gray-400 dark:text-white/40">Compete on the leaderboard, rise through the ranks & earn rewards.</span>
        </span>
        <span className="flex flex-col items-end gap-2">
          <Trophy className="h-7 w-7 text-amber-400/70" />
          <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.3em] text-gray-400 dark:text-white/35">
            View top <ChevronRight className="h-2.5 w-2.5" />
          </span>
        </span>
      </div>
    </div>
  );
}

function InboxArt() {
  const rows = [
    { title: "Daily login bonus", time: "5m ago", unread: true, claim: 20 },
    { title: "New badge earned", time: "5m ago", unread: true, claim: 0 },
    { title: "Streak reminder", time: "5h ago", unread: false, claim: 0 },
  ];
  return (
    <div>
      <Header title="Inbox">
        <span className={`mr-1.5 ${label}`}>2 unread</span>
        <Btn>
          <CheckCheck className={icon} /> Mark all read
        </Btn>
      </Header>
      <div className={`${card} mb-3.5 flex items-start gap-2.5 py-2.5 pl-3.5 pr-3`}>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-purple-400/15 text-purple-400/70">
          <Sparkles className={icon} />
        </span>
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className={`block ${strong}`}>Reminders from your agent will land here</span>
          <Line w="85%" soft />
        </span>
        <X className="h-3 w-3 shrink-0 text-gray-300 dark:text-white/30" />
      </div>
      <Tabs items={[{ t: "All", n: 4 }, { t: "Unread", n: 2 }, { t: "Rewards", n: 2 }, { t: "Updates", n: 2 }]} />
      <span className={`mb-1.5 mt-3 block px-1 ${label}`}>Today</span>
      <div className={`${card} divide-y divide-gray-100 dark:divide-white/[0.05]`}>
        {rows.map(({ title, time, unread, claim }) => (
          <div key={title} className="flex items-start gap-2.5 px-3.5 py-3">
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-white/40">
              <Info className={icon} />
              {unread && <i className="absolute -right-0.5 -top-0.5 block h-1.5 w-1.5 rounded-full bg-red-400/80" />}
            </span>
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className={`block ${unread ? strong : "text-[13px] text-gray-400 dark:text-white/45"}`}>{title}</span>
              <Line w="35%" soft />
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="text-[10px] text-gray-400 dark:text-white/35">{time}</span>
              {claim > 0 && (
                <Btn primary>
                  Claim {claim}
                  <CurrencyIcon size={7} />
                </Btn>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TasksArt() {
  const tasks = [
    { done: false, title: "Review open PRs", tag: "High priority", tagCls: "bg-red-500/15 text-red-400/80" },
    { done: true, title: "Ship the auth refactor", tag: "Medium priority", tagCls: "bg-amber-500/15 text-amber-500/70" },
    { done: false, title: "30 min of LeetCode", tag: "Low priority", tagCls: "bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-white/40" },
  ];
  return (
    <div>
      <Header title="Tasks & goals">
        <Btn>
          <Brain className={icon} /> Give Quiz <ChevronDown className={`${icon} ml-0.5`} />
        </Btn>
        <Btn primary>
          <Sparkles className={icon} /> AI Planner
        </Btn>
        <Btn>+ Add Task</Btn>
      </Header>
      <Tabs items={[{ t: "Daily Tasks", Icon: Clock }, { t: "Goals", Icon: Target }]} />
      <div className="mt-2.5 flex gap-2">
        <span className={`${field} w-[102px] justify-between`}>
          <Line w="3.5rem" soft />
          <Calendar className={icon} />
        </span>
        <span className="flex h-[26px] flex-1 items-center gap-1 rounded-md border border-gray-200 px-1 dark:border-white/[0.08]">
          <ChevronLeft className={`${icon} text-gray-400 dark:text-white/30`} />
          {["Today", "Wed 9", "Thu 10", "Fri 11", "Sat 12", "Sun 13", "Mon 14"].map((d, i) => (
            <span
              key={d}
              className={`flex h-5 flex-1 items-center justify-center rounded text-[10px] font-medium ${
                i === 0 ? "bg-gray-100 text-gray-600 dark:bg-white/[0.08] dark:text-white/60" : "text-gray-400 dark:text-white/30"
              }`}
            >
              {d}
            </span>
          ))}
          <ChevronRight className={`${icon} text-gray-400 dark:text-white/30`} />
        </span>
      </div>
      <div className="mt-2.5 space-y-2.5">
        {tasks.map((t) => (
          <div
            key={t.title}
            className={`${card} flex items-start gap-2.5 px-3 py-3 ${t.done ? "!border-emerald-500/40" : ""}`}
          >
            <span
              className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded ${
                t.done ? "bg-emerald-500/60" : "border border-gray-300 dark:border-white/20"
              }`}
            >
              {t.done && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1 space-y-2">
              <span className={`block leading-none ${strong} ${t.done ? "line-through opacity-50" : ""}`}>{t.title}</span>
              <span className="flex items-center gap-2">
                <Calendar className="h-2.5 w-2.5 text-gray-300 dark:text-white/25" />
                <Line w="5rem" soft />
                <span className={`${chip} ${t.tagCls}`}>{t.tag}</span>
              </span>
            </span>
            <span className="flex gap-2">
              <Pencil className={`${icon} text-gray-300 dark:text-white/30`} />
              <Trash2 className={`${icon} text-red-400/50`} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function NotesArt() {
  const notes = [
    { title: "Standup notes", tag: "Work" },
    { title: "System design", tag: "", fav: true },
    { title: "Side project ideas", tag: "" },
    { title: "Interview prep", tag: "DSA" },
    { title: "Docker cheatsheet", tag: "" },
  ];
  return (
    <div>
      <Header title="All Notes">
        <span className={label}>14 notes · sorted by</span>
        <span className={`mr-1.5 flex items-center gap-1 ${label}`}>
          <ArrowUpDown className={icon} /> Recent <ChevronDown className={icon} />
        </span>
        <Btn>+ New note</Btn>
      </Header>
      <div className="mb-3 flex gap-2">
        <div className="w-[45%]">
          <Tabs items={[{ t: "All", n: 14, Icon: FileText }, { t: "Favorites", Icon: Star }, { t: "Trash", Icon: Trash2 }]} />
        </div>
        <span className={`${field} h-auto flex-1`}>
          <Search className={icon} /> Search notes...
        </span>
        <span className={`${field} h-auto`}>
          <FolderOpen className={icon} /> All categories <ChevronDown className={icon} />
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className={`${dashed} h-[122px]`}>
          <Plus />
          <span className={label}>New note</span>
        </div>
        {notes.map((n, i) => (
          <div key={n.title} className={`${card} flex h-[122px] flex-col overflow-hidden`}>
            <span className="flex items-center gap-2 px-3 pb-1.5 pt-3">
              <span className="flex h-[23px] w-5 shrink-0 items-center justify-center rounded-sm bg-gray-100 text-gray-400 dark:bg-white/[0.07] dark:text-white/30">
                <FileText className="h-2.5 w-2.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-medium leading-tight text-gray-600 dark:text-white/70">{n.title}</span>
                <span className="block text-[9px] text-gray-400 dark:text-white/30">Just now</span>
              </span>
            </span>
            <span className="flex-1 space-y-1.5 px-3 pt-1">
              <Line w="92%" soft h="h-1.5" />
              <Line w={i % 2 ? "60%" : "78%"} soft h="h-1.5" />
            </span>
            <span className="flex h-6 items-center justify-between px-3 pb-1">
              {n.tag ? <span className={greyChip}>{n.tag}</span> : <span />}
              {n.fav && <Star className="h-2.5 w-2.5 fill-current text-gray-300 dark:text-white/30" />}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuizzesArt() {
  const quizzes = [
    { title: "JavaScript closures", level: "Medium", cls: "bg-amber-500/15 text-amber-500/70" },
    { title: "System design basics", level: "Hard", cls: "bg-red-500/15 text-red-400/80" },
    { title: "SQL joins", level: "Easy", cls: "bg-gray-100 text-gray-400 dark:bg-white/[0.06] dark:text-white/40" },
    { title: "React hooks", level: "Medium", cls: "bg-amber-500/15 text-amber-500/70" },
    { title: "Docker basics", level: "Medium", cls: "bg-amber-500/15 text-amber-500/70" },
  ];
  return (
    <div>
      <Header title="My Quizzes">
        <Btn>Join Quiz</Btn>
        <Btn primary>
          <BarChart3 className={icon} /> AI Progress
        </Btn>
        <Btn>
          <Trash2 className={`${icon} text-red-400/60`} /> Trash
        </Btn>
      </Header>
      <div className="mb-3 flex gap-2">
        <div className="w-[45%]">
          <Tabs items={[{ t: "Practice Quizzes" }, { t: "Hosted Quizzes" }]} />
        </div>
        <span className={`${field} h-auto flex-1`}>
          <Search className={icon} /> Search practice quizzes...
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className={`${dashed} h-[122px]`}>
          <Plus />
          <span className={label}>Generate AI quiz</span>
        </div>
        {quizzes.map((q) => (
          <div key={q.title} className={`${card} flex h-[122px] flex-col px-3.5 pb-3 pt-3.5`}>
            <span className="flex items-start justify-between gap-2">
              <span className={`truncate ${strong}`}>{q.title}</span>
              <Trash2 className={`${icon} text-red-400/50`} />
            </span>
            <span className="mt-1.5">
              <span className={`${chip} border border-gray-200 text-gray-400 dark:border-white/[0.08] dark:text-white/40`}>
                <Folder className="h-2.5 w-2.5" /> DSA
              </span>
            </span>
            <span className="mt-auto flex items-center gap-2.5 border-t border-gray-100 pt-2 text-[10px] text-gray-400 dark:border-white/[0.06] dark:text-white/40">
              <span className="flex items-center gap-1">
                <Brain className="h-2.5 w-2.5" /> 10 Qs
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-2.5 w-2.5" /> 30s / Q
              </span>
              <span className={`${chip} ml-auto ${q.cls}`}>{q.level}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AcademiaArt() {
  const sems = [
    { name: "Semester 1", sgpa: "8.50", n: 6 },
    { name: "Semester 2", sgpa: "9.43", n: 5 },
    { name: "Semester 3", sgpa: "9.00", n: 6 },
    { name: "Semester 4", sgpa: "8.82", n: 5 },
    { name: "Semester 5", sgpa: "9.10", n: 4 },
  ];
  return (
    <div>
      <Header title="Academia">
        <span className="flex h-6 items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <span className={label}>CGPA</span>
          <span className="text-[12px] font-semibold tabular-nums text-gray-500 dark:text-white/60">8.97</span>
        </span>
      </Header>
      <div className="grid grid-cols-2 gap-2.5">
        {sems.map((s) => (
          <div key={s.name} className={`${card} flex h-[78px] flex-col px-3.5 py-3`}>
            <span className="flex items-start justify-between">
              <span className={strong}>{s.name}</span>
              <span className="text-[10px] text-gray-400 dark:text-white/35">{s.n} courses</span>
            </span>
            <span className="mt-1.5 text-[11px] font-semibold tabular-nums text-gray-500 dark:text-white/60">SGPA: {s.sgpa}</span>
            <span className="mt-auto flex items-center gap-1 text-[10px] text-gray-400 dark:text-white/30">
              View Details <ArrowRight className="h-2.5 w-2.5" />
            </span>
          </div>
        ))}
        <div className={`${dashed} h-[78px]`}>
          <Plus />
          <span className={label}>Add semester</span>
        </div>
      </div>
    </div>
  );
}

function LeaderboardArt() {
  const medal = ["bg-amber-400/60", "bg-gray-300 dark:bg-white/30", "bg-[#c08457]/60"];
  const rows = [
    { streak: "12 days", pts: "950", reward: "+1,000" },
    { streak: "5 days", pts: "610", reward: "+500" },
    { streak: "4 days", pts: "420", reward: "+250" },
    { streak: "1 day", pts: "120", reward: "" },
    { streak: "1 day", pts: "100", reward: "" },
  ];
  const cols = "grid grid-cols-[3.5rem_1fr_4.5rem_4rem_5rem] items-center gap-2 px-3";
  return (
    <div>
      <Header title="Leaderboard">
        <span className={`flex items-center gap-1.5 ${label}`}>
          This week · <Line w="4.5rem" soft />
        </span>
      </Header>
      <div className={`${card} overflow-hidden`}>
        <div className={`${cols} border-b border-gray-200 py-2 dark:border-white/[0.06]`}>
          <span className={`text-center ${label}`}>Rank</span>
          <span className={label}>Member</span>
          <span className={`text-right ${label}`}>Streak</span>
          <span className={`text-right ${label}`}>Points</span>
          <span className={`text-right ${label}`}>Reward</span>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-white/[0.05]">
          {rows.map((r, i) => (
            <div key={i} className={`${cols} py-2.5`}>
              <span className="flex justify-center">
                {i < 3 ? (
                  <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[9px] font-bold text-white/80 ${medal[i]}`}>{i + 1}</span>
                ) : (
                  <span className={label}>{i + 1}</span>
                )}
              </span>
              <span className="flex items-center gap-2.5">
                <span className="h-[26px] w-[26px] rounded-md bg-gray-200 dark:bg-white/[0.09]" />
                <span className="space-y-1.5">
                  <Line w="5.5rem" />
                  <Line w="4rem" soft />
                </span>
              </span>
              <span className="text-right text-[11px] text-gray-400 dark:text-white/40">{r.streak}</span>
              <span className="text-right text-[12px] font-semibold tabular-nums text-gray-500 dark:text-white/60">{r.pts}</span>
              <span className="flex items-center justify-end gap-0.5 text-[11px] font-medium tabular-nums text-gray-400 dark:text-white/45">
                {r.reward ? (
                  <>
                    {r.reward}
                    <CurrencyIcon size={7} />
                  </>
                ) : (
                  "–"
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ShopArt() {
  const items = [
    { name: "Time Travel Ticket", sub: "For Daily Task Streak", note: ["Travel Back in Time to", "Bridge 1 Missing Streak Day"], price: 500, Art: TimeTravelTicketArt },
    { name: "Future Voyager", sub: "For Daily Tasks · Up to 7 days ahead", note: ["Voyage to the Future and", "Pre-Complete 1 Day's Tasks"], price: 400, Art: FutureVoyagerArt },
  ];
  const corner = "absolute top-1.5 rounded border border-gray-200 bg-white px-1.5 py-px text-[9px] font-medium text-gray-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-white/50";
  return (
    <div>
      <Header title="Shop">
        <Points />
      </Header>
      <span className={`mb-2 block ${strong}`}>Power-Ups</span>
      <div className="grid grid-cols-2 gap-3">
        {items.map(({ name, sub, note, price, Art }) => (
          <div key={name} className={`${card} overflow-hidden`}>
            <div className="relative mx-2 mt-2 flex flex-col items-center rounded-lg border border-gray-100 bg-gray-50 px-4 pb-3 pt-6 dark:border-white/[0.05] dark:bg-white/[0.03]">
              <span className={`${corner} left-1.5`}>5 left/mo</span>
              <span className={`${corner} right-1.5 font-semibold`}>0/7</span>
              <Art className="h-auto w-[160px]" />
              <span className="mt-1.5 text-center text-[10px] leading-snug text-gray-500 dark:text-white/55">
                {note[0]}
                <br />
                {note[1]}
              </span>
            </div>
            <div className="space-y-2 px-2.5 py-2.5">
              <span className="flex items-center justify-between">
                <span>
                  <span className={`block ${strong}`}>{name}</span>
                  <span className="block text-[10px] text-gray-400 dark:text-white/40">{sub}</span>
                </span>
                <span className="flex items-center text-[12px] font-bold tabular-nums text-gray-500 dark:text-white/60">
                  {price}
                  <CurrencyIcon size={7} />
                </span>
              </span>
              <span className="flex h-6 items-center justify-center rounded-md border border-gray-200 text-[11px] font-medium text-gray-500 dark:border-white/[0.08] dark:text-white/50">
                Buy
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProfileArt() {
  // A fixed pattern so the sketch is the same on every visit: mostly empty days, a few done ones
  const weeks = 44;
  const cells = Array.from({ length: 7 * weeks }, (_, i) => {
    const v = (i * 37 + (i % 7) * 11) % 23;
    if (i <= 7 * (weeks - 9)) return 0;
    return v < 4 ? v + 1 : 0;
  });
  const shade = [
    "bg-gray-100 dark:bg-white/[0.06]",
    "bg-emerald-200/70 dark:bg-emerald-500/25",
    "bg-emerald-300/70 dark:bg-emerald-500/40",
    "bg-emerald-400/70 dark:bg-emerald-500/55",
    "bg-emerald-500/70 dark:bg-emerald-400/70",
  ];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return (
    <div>
      <Header
        back={false}
        title={
          <span className="flex items-center gap-2">
            Profile <Points />
          </span>
        }
      >
        <Btn>
          <Eye className={icon} /> History
        </Btn>
        <Btn primary>
          <ShoppingBag className={icon} /> Shop
        </Btn>
        <Btn>
          <Palette className={icon} /> Edit Card
        </Btn>
        <Btn>
          <Settings className={icon} /> Settings
        </Btn>
      </Header>
      <div className="flex gap-2.5">
        <div className={`${card} relative flex flex-[3] items-center gap-4 p-3`}>
          <span className="h-[124px] w-[124px] shrink-0 rounded-lg bg-gray-200 dark:bg-white/[0.09]" />
          <span className="min-w-0 flex-1 space-y-2.5">
            <Line w="7rem" h="h-3" />
            <span className="flex w-fit items-center gap-1 rounded-md bg-gray-100 px-1.5 py-1 dark:bg-white/[0.06]">
              <Shield className="h-2.5 w-2.5 text-gray-400 dark:text-white/40" />
              <Line w="2rem" soft h="h-1.5" />
            </span>
            <Line w="4.5rem" soft />
            <span className="flex items-center gap-2 text-[11px] text-gray-400 dark:text-white/40">
              active tasks <i className="h-3 w-px bg-gray-200 dark:bg-white/10" /> done today
            </span>
          </span>
          <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-md border border-gray-200 dark:border-white/[0.08]">
            <Share2 className="h-2.5 w-2.5 text-gray-400 dark:text-white/40" />
          </span>
        </div>
        <div className="flex flex-[2] flex-col gap-2.5">
          <div className={`${card} flex-1 p-2.5`}>
            <span className="mb-1.5 flex justify-between">
              <span className="text-[10px] text-gray-500 dark:text-white/50">Badges</span>
              <span className="text-[10px] text-gray-400 dark:text-white/35">View all →</span>
            </span>
            <span className="grid grid-cols-3 gap-1.5">
              {["bg-indigo-400/25", "bg-[#c08457]/30"].map((c) => (
                <span key={c} className="flex h-[60px] flex-col items-center justify-center gap-1.5 rounded-lg border border-gray-200 dark:border-white/[0.08]">
                  <span className={`h-7 w-7 rounded-full ${c}`} />
                  <Line w="60%" soft h="h-1.5" />
                </span>
              ))}
              <span className="flex h-[60px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-200 text-[9px] text-gray-300 dark:border-white/10 dark:text-white/25">
                <span className="text-sm leading-none">+</span>
                Empty Slot
              </span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              ["Current Streak", "text-orange-400/70"],
              ["Highest Streak", "text-purple-400/60"],
            ].map(([t, c]) => (
              <span key={t} className={`${card} flex items-center justify-between gap-1 px-2.5 py-2.5`}>
                <span className="whitespace-nowrap text-[10px] text-gray-400 dark:text-white/45">{t}</span>
                <span className="flex items-center gap-1">
                  <Line w="0.75rem" h="h-3" />
                  <Flame className={`h-3.5 w-3.5 ${c}`} />
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className={`${card} mt-2.5 p-3.5`}>
        <span className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-medium text-gray-500 dark:text-white/55">contributions in the last 12 months</span>
          <span className="flex items-center gap-1 text-[9px] text-gray-400 dark:text-white/35">
            Less
            {shade.map((s) => (
              <i key={s} className={`block h-2 w-2 rounded-[2px] ${s}`} />
            ))}
            More
          </span>
        </span>
        <div className="flex gap-2">
          <span className="flex flex-col justify-around py-1 text-[8px] text-gray-400 dark:text-white/30">
            <span>Mon</span>
            <span>Wed</span>
            <span>Fri</span>
          </span>
          <div className="flex-1">
            <div className="grid grid-flow-col grid-rows-7 gap-[3px] [grid-auto-columns:minmax(0,1fr)]">
              {cells.map((c, i) => (
                <i key={i} className={`block aspect-square rounded-[2px] ${shade[c]}`} />
              ))}
            </div>
            <div className="mt-1 flex justify-around text-[8px] text-gray-400 dark:text-white/30">
              {months.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsArt() {
  const nav = [
    ["Profile", User],
    ["Account & security", ShieldCheck],
    ["Appearance", Palette],
    ["Workspace", SlidersHorizontal],
    ["Privacy & data", Lock],
  ] as const;
  const input = "block h-[25px] rounded-md border border-gray-200 bg-gray-50 px-2 dark:border-white/[0.08] dark:bg-white/[0.03]";
  return (
    <div>
      <Header title="Settings">
        <span className={label}>Manage your profile, account and preferences</span>
      </Header>
      <div className="flex gap-5">
        <div className="w-[146px] shrink-0 space-y-0.5">
          {nav.map(([n, Icon], i) => (
            <span
              key={n}
              className={`flex items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[11px] font-medium ${
                i === 0 ? "bg-gray-100 text-gray-600 dark:bg-white/[0.08] dark:text-white/65" : "text-gray-400 dark:text-white/35"
              }`}
            >
              <Icon className={icon} />
              {n}
            </span>
          ))}
        </div>
        <div className={`${card} flex-1 px-3.5 py-3.5`}>
          <span className={`block ${strong}`}>Profile</span>
          <span className="mt-0.5 block text-[10px] text-gray-400 dark:text-white/40">This is how others see you on ZeroGravity.</span>
          <span className="mt-3 flex items-center gap-3 border-b border-gray-100 pb-3 dark:border-white/[0.06]">
            <span className="h-10 w-10 rounded-full bg-gray-200 dark:bg-white/[0.09]" />
            <span className="space-y-1.5">
              <Line w="5rem" />
              <Line w="9rem" soft />
              <span className="block text-[10px] font-medium text-gray-500 dark:text-white/60">Change photo</span>
            </span>
          </span>
          <span className="mt-3 grid grid-cols-2 gap-2.5">
            {["First name", "Last name"].map((f) => (
              <span key={f} className="space-y-1">
                <span className="block text-[10px] font-medium text-gray-500 dark:text-white/55">{f}</span>
                <span className={input} />
              </span>
            ))}
          </span>
          <span className="mt-2.5 block space-y-1">
            <span className="flex items-center justify-between">
              <span className="text-[10px] font-medium text-gray-500 dark:text-white/55">Username</span>
              <span className="flex items-center gap-0.5 text-[9px] text-gray-400 dark:text-white/35">
                Costs 500 <CurrencyIcon size={6} />
              </span>
            </span>
            <span className={`${input} flex items-center text-[10px] text-gray-400 dark:text-white/30`}>@</span>
          </span>
          <span className="mt-2.5 block space-y-1">
            <span className="text-[10px] font-medium text-gray-500 dark:text-white/55">Phone number</span>
            <span className={input} />
          </span>
        </div>
      </div>
    </div>
  );
}

function VisitorsArt() {
  const rows = [
    { n: 1, t: "3 hours ago" },
    { n: 2, t: "6 hours ago" },
    { n: 3, t: "Yesterday" },
    { n: 1, t: "2 days ago" },
    { n: 4, t: "Dec 1" },
  ];
  return (
    <div>
      <Header title="Profile visitors">
        <span className={label}>People who viewed your profile</span>
      </Header>
      <span className={`mb-1.5 flex justify-between px-1 ${label}`}>
        <span>5 people</span>
        <span className="tabular-nums">11 visits</span>
      </span>
      <div className={`${card} divide-y divide-gray-100 dark:divide-white/[0.05]`}>
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-3 px-3.5 py-2.5">
            <span className="h-[30px] w-[30px] shrink-0 rounded-lg bg-gray-200 dark:bg-white/[0.09]" />
            <span className="flex-1 space-y-1.5">
              <Line w={["6rem", "4.5rem", "5.5rem", "5rem", "4rem"][i]} />
              <Line w="3.5rem" soft />
            </span>
            <span className="text-right">
              <span className="block text-[11px] font-medium tabular-nums text-gray-500 dark:text-white/60">
                {r.n} {r.n === 1 ? "visit" : "visits"}
              </span>
              <span className="block text-[10px] text-gray-400 dark:text-white/35">{r.t}</span>
            </span>
            <ChevronRight className={`${icon} text-gray-300 dark:text-white/25`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One open note: its title row, the editor's toolbar and a page of text. No words: it stands for someone's own note. */
function NoteArt() {
  const tools = [Bold, Italic, Underline, null, Heading1, Heading2, null, List, ListOrdered, ListChecks, null, Quote, Link2, ImageIcon, Table];
  const bullet = <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-gray-300 dark:bg-white/20" />;
  return (
    <div>
      <div className="flex h-8 items-center gap-3 pb-3">
        <ChevronLeft className="h-4 w-4 shrink-0 text-gray-400 dark:text-white/40" />
        <Line w="9rem" h="h-2.5" />
        <span className="ml-auto flex items-center gap-2.5">
          <span className="h-5 w-5 rounded-full bg-gray-200 dark:bg-white/[0.12]" />
          <Btn>
            <Share2 className={icon} /> Share
          </Btn>
          <Star className="h-3.5 w-3.5 text-gray-400 dark:text-white/35" />
        </span>
      </div>
      <div className="-mx-7 flex h-9 items-center gap-3.5 border-y border-gray-200 px-7 text-gray-400 dark:border-white/[0.07] dark:text-white/35">
        {tools.map((Tool, i) =>
          Tool ? <Tool key={i} className="h-3.5 w-3.5 shrink-0" /> : <i key={i} className="h-3.5 w-px bg-gray-200 dark:bg-white/10" />,
        )}
      </div>
      <div className="space-y-3.5 pt-6">
        <Line w="38%" h="h-3.5" />
        <Line w="94%" />
        <Line w="88%" />
        <Line w="61%" />
        <div className="space-y-3.5 pt-2">
          {["46%", "57%", "39%"].map((w) => (
            <span key={w} className="flex items-center gap-3 pl-1">
              {bullet}
              <Line w={w} soft />
            </span>
          ))}
        </div>
        <Line w="91%" />
        <Line w="72%" />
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
  { match: "/leaderboard", title: "See where you'd rank", blurb: "Every week starts fresh. Climb the board and win coins.", Art: LeaderboardArt },
  { match: "/shop", title: "Spend what you earn", blurb: "Coins from your tasks and streaks buy profile frames and power-ups.", Art: ShopArt },
  { match: "/profileVisitors", title: "See who visited your profile", blurb: "Find out who's been checking out your progress.", Art: VisitorsArt },
  { match: "/profile", title: "A profile that shows your progress", blurb: "Your badges, streaks and a year of activity, ready to share.", Art: ProfileArt },
  { match: "/settings", title: "Make it yours", blurb: "Themes, start page, privacy and more, saved to your account.", Art: SettingsArt },
];

const ONE_NOTE = /^\/dashboard\/notes\/[^/]+\/?$/;

const sectionFor = (pathname: string) =>
  SECTIONS.find((s) => pathname === s.match || pathname.startsWith(`${s.match}/`)) ?? SECTIONS[5];

// Every sketch is drawn at this size, then scaled to fit the width (never up, only down).
// SIDE is empty room left and right, so the soft side fade only ever touches blank space.
const ART_W = 640;
const ART_H = 300;
const SIDE = 28;

// The frame keeps its top, left and right edges; towards the bottom the whole thing (frame,
// border and sketch) fades smoothly into the page instead of ending on a hard bottom border
const FADE = {
  maskImage: "linear-gradient(to bottom, #000 38%, rgba(0,0,0,0.55) 66%, transparent 94%)",
  WebkitMaskImage: "linear-gradient(to bottom, #000 38%, rgba(0,0,0,0.55) 66%, transparent 94%)",
} as const;

/**
 * The content area for a locked section when signed out. `title`, `blurb` and `actions` (the
 * buttons) replace the section's own, for a page only some people can open.
 */
export default function LockedPage({
  pathname,
  title,
  blurb,
  actions,
}: {
  pathname: string;
  title?: string;
  blurb?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const section = sectionFor(pathname);
  const Art = ONE_NOTE.test(pathname) ? NoteArt : section.Art;
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // Fit the sketch to the frame's width at any screen size
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / (ART_W + SIDE * 2)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <DashboardLayout>
      <div className="flex min-h-[calc(100dvh-11rem)] flex-col items-center justify-center py-6 sm:py-10">
        <div className="w-full max-w-[696px]">
          {/* A peek at the section, fading into the page, with the lock where it fades out */}
          <div className="relative">
            <div
              ref={frameRef}
              aria-hidden
              className="pointer-events-none select-none rounded-t-2xl border border-b-0 border-gray-200 bg-gray-50 pt-5 dark:border-white/[0.08] dark:bg-[#121212]"
              style={FADE}
            >
              <div className="mx-auto overflow-hidden" style={{ width: (ART_W + SIDE * 2) * scale, height: ART_H * scale }}>
                <div
                  className="origin-top-left"
                  style={{ width: ART_W + SIDE * 2, height: ART_H, padding: `0 ${SIDE}px`, transform: `scale(${scale})` }}
                >
                  <Art />
                </div>
              </div>
            </div>
            <div className="absolute inset-x-0 -bottom-5 flex justify-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#1a1a1a] dark:shadow-[0_4px_16px_rgba(0,0,0,0.5)]">
                <Lock className="h-5 w-5 text-gray-700 dark:text-gray-200" />
              </span>
            </div>
          </div>

          <div className="mt-10 text-center">
            <h1 className="text-balance text-[22px] font-light text-black dark:text-white sm:text-3xl">{title ?? section.title}</h1>
            <p className="mx-auto mt-2 max-w-md text-balance text-sm leading-relaxed text-gray-500 dark:text-gray-400 sm:text-base">
              {blurb ?? section.blurb}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              {actions ?? (
                <>
                  <Link href={withNext("/signup", pathname)} className={`${modalButtonPrimary} sm:min-w-[11rem]`}>
                    Create a free account
                  </Link>
                  <Link href={withNext("/login", pathname)} className={`${modalButtonSecondary} sm:min-w-[7rem]`}>
                    Log in
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
