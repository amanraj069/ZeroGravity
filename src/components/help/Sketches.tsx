"use client";

import type { ReactNode } from "react";
import {
  ArrowRight,
  Award,
  Bold,
  Brain,
  Check,
  ChevronDown,
  Clock,
  Code,
  Flame,
  Globe,
  Heading1,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListChecks,
  Lock,
  Plus,
  QrCode,
  Sparkles,
  Table,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { CreditIcon } from "@/components/credits/CreditIcon";
import { BankBar } from "@/components/credits/BankMeter";
import AvatarPlaceholder from "@/components/AvatarPlaceholder";
import { FutureVoyagerArt, TimeTravelTicketArt } from "@/components/shop/PowerUpArt";
import BadgeArt from "@/components/badges/BadgeArt";
import StreakFlame from "@/components/StreakFlame";
import { chip, chipTone } from "@/lib/ui";

/*
 * The pictures in the Help guides: the part of the real screen a step talks about, drawn small with
 * the app's own cards, buttons and chips. Drawn rather than screenshotted so they follow the theme
 * and stay sharp. Nothing in them can be clicked, and screen readers skip them (the step's text says
 * it all). Sample content only.
 */

// ── The app's pieces, one size down ─────────────────────────────────────────
const box = "rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-[#161616]";
const strong = "text-[13px] font-medium text-gray-900 dark:text-white";
const text = "text-xs text-gray-600 dark:text-gray-300";
const faint = "text-xs text-gray-400 dark:text-gray-500";
const label = "block text-xs font-medium text-gray-600 dark:text-gray-300";
const field = `flex h-8 items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 ${text} dark:border-white/10 dark:bg-white/[0.03]`;

function Btn({ children, line = false, className = "" }: { children: ReactNode; line?: boolean; className?: string }) {
  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium ${
        line
          ? "border border-gray-200 bg-white text-gray-700 dark:border-white/10 dark:bg-[#161616] dark:text-gray-200"
          : "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
      } ${className}`}
    >
      {children}
    </span>
  );
}

/** A checkbox as the task list draws it */
function Tick({ on = false, round = false }: { on?: boolean; round?: boolean }) {
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center ${round ? "rounded-full" : "rounded"} ${
        on ? "bg-emerald-500 text-white" : "border-[1.5px] border-gray-300 dark:border-white/25"
      }`}
    >
      {on && <Check className="h-3 w-3" strokeWidth={3} />}
    </span>
  );
}

/** One choice out of a few, like the app's sliding tabs */
function Choice({ items, active }: { items: string[]; active: number }) {
  return (
    <span className="flex rounded-md border border-gray-200/60 bg-gray-100/80 p-0.5 dark:border-white/5 dark:bg-white/[0.04]">
      {items.map((t, i) => (
        <span
          key={t}
          className={`flex h-6 flex-1 items-center justify-center whitespace-nowrap rounded px-1.5 text-xs font-medium ${
            i === active
              ? "bg-white text-gray-900 shadow-sm dark:bg-white/[0.1] dark:text-white dark:shadow-none"
              : "text-gray-500 dark:text-gray-400"
          }`}
        >
          {t}
        </span>
      ))}
    </span>
  );
}

function Bar({ pct, className = "bg-gray-900 dark:bg-white" }: { pct: number; className?: string }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-gray-200/70 dark:bg-white/[0.08]">
      <span className={`block h-full rounded-full ${className}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

function Coins({ amount, className = "" }: { amount: string; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center text-xs font-semibold tabular-nums text-gray-900 dark:text-white ${className}`}>
      {amount}
      <CurrencyIcon size={8} className="!ml-1" />
    </span>
  );
}

function Credits({ amount }: { amount: string | number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums text-gray-900 dark:text-white">
      <CreditIcon size={13} title="" />
      {amount}
    </span>
  );
}

/** Rows in one box: a name on the left, its value on the right */
function Rows({ rows }: { rows: { Icon?: LucideIcon; name: string; value: ReactNode }[] }) {
  return (
    <div className={`${box} divide-y divide-gray-100 dark:divide-white/[0.06]`}>
      {rows.map(({ Icon, name, value }) => (
        <div key={name} className="flex h-9 items-center gap-2.5 px-3">
          {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-gray-400 dark:text-gray-500" />}
          <span className={`min-w-0 flex-1 truncate ${text}`}>{name}</span>
          {value}
        </div>
      ))}
    </div>
  );
}

// ── Daily tasks ─────────────────────────────────────────────────────────────

function TaskAdd() {
  return (
    <div className={`${box} space-y-3 p-3.5`}>
      <div>
        <span className={`${label} mb-1`}>Title</span>
        <span className={field}>Review two open pull requests</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Priority", "High"],
          ["Start date", "Mon 4"],
          ["End date", "Fri 8"],
        ].map(([name, value]) => (
          <div key={name}>
            <span className={`${label} mb-1`}>{name}</span>
            <span className={field}>
              {value}
              {name === "Priority" && <ChevronDown className="h-3 w-3 text-gray-400" />}
            </span>
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <Btn>
          <Plus className="h-3.5 w-3.5" /> Add Task
        </Btn>
      </div>
    </div>
  );
}

function TaskPlan() {
  return (
    <div className={`${box} p-3.5`}>
      <span className={`flex items-center gap-1.5 ${strong}`}>
        <Sparkles className="h-3.5 w-3.5" /> AI Planner
      </span>
      <span className={`mt-2 ${field} !justify-start`}>System design for backend interviews</span>
      <div className="mt-2.5 space-y-2">
        {[
          ["Caching: when and where", true],
          ["Queues and retries", true],
          ["Sharding a user table", false],
        ].map(([t, on]) => (
          <span key={t as string} className="flex items-center gap-2">
            <Tick on={on as boolean} />
            <span className={`flex-1 truncate ${text}`}>{t}</span>
            <span className={faint}>1 h</span>
          </span>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <Btn>Add 2 tasks</Btn>
      </div>
    </div>
  );
}

function TaskRow({ title, done = false, tag, tone }: { title: string; done?: boolean; tag: string; tone: keyof typeof chipTone }) {
  return (
    <div className={`${box} flex items-center gap-2.5 px-3 py-2.5 ${done ? "!border-emerald-500/40" : ""}`}>
      <Tick on={done} />
      <span className={`min-w-0 flex-1 truncate ${strong} ${done ? "line-through opacity-50" : ""}`}>{title}</span>
      {done ? <Coins amount="+10" /> : <span className={`${chip} ${chipTone[tone]}`}>{tag}</span>}
    </div>
  );
}

function TaskDone() {
  return (
    <div className="space-y-2">
      <TaskRow title="Review two open pull requests" done tag="High" tone="red" />
      <TaskRow title="Read one chapter on indexing" done tag="Medium" tone="amber" />
      <TaskRow title="Gym, 40 minutes" tag="Low" tone="green" />
      <div className="flex items-center justify-between px-1 pt-1">
        <span className={faint}>One left for today&apos;s streak</span>
        <span className="flex items-center gap-1.5">
          <StreakFlame state="partial" className="h-4 w-4" />
          <span className="text-xs font-bold tabular-nums text-amber-600 dark:text-amber-500">6</span>
        </span>
      </div>
    </div>
  );
}

function TaskQuiz() {
  return (
    <div className="mx-auto max-w-[260px]">
      <div className="flex justify-end">
        <Btn line>
          <Brain className="h-3.5 w-3.5" /> Give Quiz <ChevronDown className="h-3 w-3" />
        </Btn>
      </div>
      <div className={`${box} mt-1.5 p-3 shadow-lg`}>
        <span className={faint}>Select topics</span>
        <div className="mt-2 space-y-2.5">
          {[
            ["Read one chapter on indexing", true],
            ["Queues and retries", true],
            ["Gym, 40 minutes", false],
          ].map(([t, on]) => (
            <span key={t as string} className="flex items-center gap-2">
              <Tick on={on as boolean} />
              <span className={`truncate ${text}`}>{t}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Goals ───────────────────────────────────────────────────────────────────

function GoalAdd() {
  return (
    <div className={`${box} space-y-3 p-3.5`}>
      <div>
        <span className={`${label} mb-1`}>Title</span>
        <span className={field}>Ship the side project</span>
      </div>
      <div>
        <span className={`${label} mb-1`}>Timeframe</span>
        <Choice items={["Weekly", "Monthly", "Quarterly", "Yearly"]} active={1} />
      </div>
      <div className="flex justify-end">
        <Btn>Create Goal</Btn>
      </div>
    </div>
  );
}

function GoalMilestones() {
  return (
    <div className={`${box} p-3.5`}>
      <span className="flex items-center justify-between gap-2">
        <span className={strong}>Ship the side project</span>
        <span className={`${text} tabular-nums`}>50%</span>
      </span>
      <div className="mt-2">
        <Bar pct={50} className="bg-emerald-500" />
      </div>
      <div className="mt-3 space-y-2.5">
        {[
          ["Sketch the screens", "4 Dec", true],
          ["Build the API", "11 Dec", true],
          ["Sign-in and billing", "18 Dec", false],
          ["Launch to ten friends", "28 Dec", false],
        ].map(([t, d, on]) => (
          <span key={t as string} className="flex items-center gap-2">
            <Tick on={on as boolean} />
            <span className={`min-w-0 flex-1 truncate ${text} ${on ? "line-through opacity-60" : ""}`}>{t}</span>
            <span className={faint}>{d}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function GoalDraft() {
  return (
    <div className={`${box} p-3.5`}>
      <span className={`flex items-center gap-1.5 ${strong}`}>
        <Sparkles className="h-3.5 w-3.5" /> AI Goal Planner
      </span>
      <span className={`mt-2 ${field} !justify-start`}>Get interview-ready in dynamic programming</span>
      <div className="mt-3 space-y-2.5">
        {["Solve ten one-dimensional problems", "Grids and knapsack", "Two timed mock interviews"].map((t, i) => (
          <span key={t} className="flex items-center gap-2.5">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[11px] font-medium text-gray-500 dark:bg-white/[0.08] dark:text-gray-300">
              {i + 1}
            </span>
            <span className={`truncate ${text}`}>{t}</span>
          </span>
        ))}
      </div>
      <div className="mt-3 flex justify-between">
        <Btn line>Edit</Btn>
        <Btn>Add goal</Btn>
      </div>
    </div>
  );
}

// ── Notes ───────────────────────────────────────────────────────────────────

function NoteNew() {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="flex h-24 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-gray-300 dark:border-white/15">
        <Plus className="h-4 w-4 text-gray-400" />
        <span className={text}>New note</span>
      </div>
      {[
        ["Standup notes", "Auth refactor is in review. Next: rate limits."],
        ["Postgres tips", "Partial indexes for soft-deleted rows."],
        ["Trip to Spiti", "Book the bus by Thursday, pack the stove."],
      ].map(([t, body]) => (
        <div key={t} className={`${box} h-24 p-3`}>
          <span className={`block truncate ${strong}`}>{t}</span>
          <span className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{body}</span>
        </div>
      ))}
    </div>
  );
}

function NoteFormat() {
  return (
    <div className={`${box} overflow-hidden`}>
      <div className="flex items-center gap-3 border-b border-gray-100 px-3 py-2 text-gray-500 dark:border-white/[0.06] dark:text-gray-400">
        {[Heading1, Bold, Italic, List, ListChecks, Table, ImageIcon, Code].map((Icon, i) => (
          <Icon key={i} className="h-3.5 w-3.5" />
        ))}
      </div>
      <div className="space-y-2.5 p-3.5">
        <span className="block text-[15px] font-semibold text-gray-900 dark:text-white">Release checklist</span>
        <span className="flex items-center gap-2">
          <Tick on />
          <span className={`${text} line-through opacity-60`}>Run the migration on staging</span>
        </span>
        <span className="flex items-center gap-2">
          <Tick />
          <span className={text}>Tag the build</span>
        </span>
        <span className="block rounded-md bg-gray-100 px-2.5 py-2 font-mono text-[11px] text-gray-700 dark:bg-white/[0.06] dark:text-gray-200">
          git push origin v2.4.0
        </span>
      </div>
    </div>
  );
}

function NoteShare() {
  return (
    <div className={`${box} p-3.5`}>
      <span className={strong}>Share &ldquo;Release checklist&rdquo;</span>
      <div className="mt-2.5 flex gap-2">
        <span className={`${field} min-w-0 flex-1 text-gray-400 dark:text-gray-500`}>name@example.com</span>
        <Btn className="!h-8">Share</Btn>
      </div>
      <div className="mt-3 space-y-2.5">
        <span className="flex items-center gap-2.5">
          <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
            <AvatarPlaceholder />
          </span>
          <span className={`flex-1 ${text}`}>Kiran Mehta</span>
          <span className={`flex items-center gap-1 ${text}`}>
            Can edit <ChevronDown className="h-3 w-3 text-gray-400" />
          </span>
        </span>
        <span className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-white/[0.08] dark:text-gray-300">
            <Globe className="h-3.5 w-3.5" />
          </span>
          <span className={`flex-1 ${text}`}>Anyone with the link</span>
          <span className={`flex items-center gap-1 ${text}`}>
            Can view <ChevronDown className="h-3 w-3 text-gray-400" />
          </span>
        </span>
      </div>
      <div className="mt-3 flex justify-between">
        <Btn line>
          <Link2 className="h-3.5 w-3.5" /> Copy link
        </Btn>
        <Btn>Done</Btn>
      </div>
    </div>
  );
}

// ── Practice quizzes ────────────────────────────────────────────────────────

function PracticeGenerate() {
  return (
    <div className={`${box} space-y-3 p-3.5`}>
      <span className={`${field} !justify-start`}>JavaScript closures and the event loop</span>
      <div>
        <span className={`${label} mb-1`}>Difficulty</span>
        <Choice items={["Easy", "Medium", "Hard", "GOD"]} active={1} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="w-[88px] sm:w-32">
          <span className={`${label} mb-1`}>Questions</span>
          <Choice items={["5", "10", "15"]} active={0} />
        </div>
        <Btn>
          <Sparkles className="h-3.5 w-3.5 max-[359px]:hidden" /> Generate AI quiz
        </Btn>
      </div>
    </div>
  );
}

function PracticeTake() {
  return (
    <div className={`${box} p-3.5`}>
      <span className="flex items-center justify-between">
        <span className={faint}>Question 2 of 5</span>
        <span className={`flex items-center gap-1 tabular-nums ${text}`}>
          <Clock className="h-3 w-3" /> 0:24
        </span>
      </span>
      <span className={`mt-2 block ${strong}`}>What runs first after the current script ends?</span>
      <div className="mt-2.5 space-y-1.5">
        {["A setTimeout callback", "A resolved promise's then", "A click handler"].map((t, i) => (
          <span
            key={t}
            className={`flex h-8 items-center gap-2.5 rounded-md border px-2.5 ${text} ${
              i === 1
                ? "border-gray-900 bg-gray-50 !text-gray-900 dark:border-white/60 dark:bg-white/[0.06] dark:!text-white"
                : "border-gray-200 dark:border-white/10"
            }`}
          >
            <span className="font-medium text-gray-400">{"ABC"[i]}</span>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function PracticeAnswers() {
  return (
    <div className="space-y-2.5">
      <div className={`${box} grid grid-cols-3 divide-x divide-gray-100 py-2.5 text-center dark:divide-white/[0.06]`}>
        {[
          ["First try", "60%"],
          ["Second try", "80%"],
          ["Third try", "100%"],
        ].map(([t, v]) => (
          <span key={t}>
            <span className="block text-[15px] font-semibold tabular-nums text-gray-900 dark:text-white">{v}</span>
            <span className={faint}>{t}</span>
          </span>
        ))}
      </div>
      <div className={`${box} flex items-center gap-3 p-3.5`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-white/[0.08] dark:text-gray-300">
          <Lock className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block ${strong}`}>Answers are locked</span>
          <span className={`block ${faint}`}>Unlocking ends the quiz</span>
        </span>
        <Btn>Unlock</Btn>
      </div>
    </div>
  );
}

function PracticeProgress() {
  return (
    <div className={`${box} space-y-3 p-3.5`}>
      {[
        ["JavaScript", 86],
        ["Databases", 72],
        ["System design", 54],
        ["Operating systems", 38],
      ].map(([t, v]) => (
        <span key={t} className="block">
          <span className="mb-1.5 flex justify-between">
            <span className={text}>{t}</span>
            <span className={`${text} font-medium tabular-nums`}>{v}%</span>
          </span>
          <Bar pct={v as number} />
        </span>
      ))}
    </div>
  );
}

// ── Live quizzes ────────────────────────────────────────────────────────────

function LiveCreate() {
  return (
    <div className={`${box} p-3.5`}>
      <span className="flex items-center justify-between gap-2">
        <span className={strong}>Question 3</span>
        <Btn line>
          <Sparkles className="h-3.5 w-3.5" /> Generate with AI
        </Btn>
      </span>
      <span className={`mt-2.5 ${field} !justify-start`}>Which HTTP status means &ldquo;not modified&rdquo;?</span>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {["204", "301", "304", "409"].map((t) => (
          <span key={t} className={`${field} ${t === "304" ? "!border-emerald-500/50" : ""}`}>
            {t}
            <Tick round on={t === "304"} />
          </span>
        ))}
      </div>
    </div>
  );
}

function LiveCode() {
  return (
    <div className={`${box} mx-auto max-w-[280px] p-4 text-center`}>
      <span className={faint}>Join code</span>
      <span className="mt-1 flex items-center justify-center gap-3">
        <span className="font-mono text-2xl font-semibold tracking-[0.2em] text-gray-900 dark:text-white">KTRMQX</span>
        <QrCode className="h-6 w-6 text-gray-500 dark:text-gray-400" />
      </span>
      <span className={`mt-3 flex items-center justify-center gap-1.5 ${text}`}>
        <Users className="h-3.5 w-3.5 text-gray-400" /> 4 players are in
      </span>
      <Btn className="mt-3 w-full !h-8">Start quiz</Btn>
    </div>
  );
}

function LiveResults() {
  return (
    <div className="space-y-2.5">
      <Rows
        rows={[
          { name: "1.  Nina", value: <span className={`${text} font-semibold tabular-nums`}>42</span> },
          { name: "2.  Dev", value: <span className={`${text} font-semibold tabular-nums`}>38</span> },
          { name: "3.  Kiran", value: <span className={`${text} font-semibold tabular-nums`}>31</span> },
        ]}
      />
      <div className="flex items-center justify-between">
        <span className={faint}>4 of 4 answered</span>
        <Btn>
          Next question <ArrowRight className="h-3.5 w-3.5" />
        </Btn>
      </div>
    </div>
  );
}

// ── Academia ────────────────────────────────────────────────────────────────

function AcademiaSemester() {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {[
        ["Semester 1", "8.50", "6 courses"],
        ["Semester 2", "9.12", "5 courses"],
        ["Semester 3", "", "2 courses"],
      ].map(([t, sgpa, n]) => (
        <div key={t} className={`${box} h-[84px] p-3`}>
          <span className={`block ${strong}`}>{t}</span>
          <span className={`mt-0.5 block ${faint}`}>{n}</span>
          <span className={`mt-1.5 block ${text} font-medium tabular-nums`}>{sgpa ? `SGPA ${sgpa}` : "In progress"}</span>
        </div>
      ))}
      <div className="flex h-[84px] flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-gray-300 dark:border-white/15">
        <Plus className="h-4 w-4 text-gray-400" />
        <span className={text}>Add semester</span>
      </div>
    </div>
  );
}

function AcademiaCourses() {
  const cols = "grid grid-cols-[minmax(0,1fr)_3rem_3rem_3.25rem] items-center gap-1 px-3";
  return (
    <div className={`${box} divide-y divide-gray-100 dark:divide-white/[0.06]`}>
      <div className={`${cols} h-8 ${faint}`}>
        <span>Course</span>
        <span className="text-center">Credits</span>
        <span className="text-center">Grade</span>
        <span className="text-right">Absents</span>
      </div>
      {[
        ["Data Structures", 4, "A", 2],
        ["Operating Systems", 4, "O", 0],
        ["Computer Networks", 3, "B", 5],
        ["Compilers", 4, "–", 1],
      ].map(([t, c, g, a]) => (
        <div key={t} className={`${cols} h-9 ${text} tabular-nums`}>
          <span className="truncate">{t}</span>
          <span className="text-center">{c}</span>
          <span className="text-center font-semibold text-gray-900 dark:text-white">{g}</span>
          <span className="text-right">{a}</span>
        </div>
      ))}
    </div>
  );
}

function AcademiaCgpa() {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-lg font-light text-gray-900 dark:text-white">Academia</span>
        <span className={`${box} flex h-8 items-center gap-2 px-2.5`}>
          <span className={faint}>CGPA</span>
          <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-white">8.81</span>
        </span>
      </div>
      <div className="mt-3">
        <Rows
          rows={[
            { name: "Semester 1", value: <span className={`${text} font-medium tabular-nums`}>8.50</span> },
            { name: "Semester 2", value: <span className={`${text} font-medium tabular-nums`}>9.12</span> },
            { name: "Semester 3, in progress", value: <span className={faint}>Not counted yet</span> },
          ]}
        />
      </div>
    </div>
  );
}

// ── Coins, streaks and badges ───────────────────────────────────────────────

function StreakWeek() {
  return (
    <div className={`${box} p-4`}>
      <span className="flex items-center gap-2">
        <StreakFlame state="active" className="h-5 w-5" />
        <span className={strong}>6 day streak</span>
      </span>
      <div className="mt-4 grid grid-cols-7 text-center">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="flex flex-col items-center gap-1.5">
            <span className={faint}>{d}</span>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                i < 6 ? "bg-emerald-500 text-white" : "border-[1.5px] border-dashed border-gray-300 dark:border-white/25"
              }`}
            >
              {i < 6 && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
          </span>
        ))}
      </div>
      <span className={`mt-4 flex justify-between ${text}`}>
        <span>Today</span>
        <span className="tabular-nums">2 of 3 tasks done</span>
      </span>
    </div>
  );
}

function CoinsEarn() {
  return (
    <Rows
      rows={[
        { Icon: Check, name: "Finish a task", value: <Coins amount="+10" /> },
        { Icon: ListChecks, name: "Finish all of today's tasks", value: <Coins amount="+15" /> },
        { Icon: Brain, name: "Practice quiz, first try", value: <Coins amount="+30" /> },
        { Icon: Flame, name: "Daily login bonus, day 1", value: <Coins amount="+50" /> },
        { Icon: Trophy, name: "Top of the weekly leaderboard", value: <Coins amount="+1,000" /> },
      ]}
    />
  );
}

function RewardsClaim() {
  return (
    <div className={`${box} divide-y divide-gray-100 dark:divide-white/[0.06]`}>
      {[
        { t: "Badge unlocked: Liftoff", s: "Created your first daily task", v: <Credits amount={2} />, art: "liftoff" },
        { t: "3rd place this week", s: "Weekly leaderboard", v: <Coins amount="250" className="[&_svg]:!filter-none" />, art: null },
      ].map(({ t, s, v, art }) => (
        <div key={t} className="flex items-center gap-3 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-white/[0.08] dark:text-gray-300">
            {art ? <BadgeArt badgeId={art} still className="h-8 w-8" /> : <Trophy className="h-4 w-4" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate ${strong}`}>{t}</span>
            <span className={`mt-0.5 flex items-center gap-1.5 truncate ${faint}`}>{s}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1.5">
            {v}
            <Btn className="!h-6">Claim</Btn>
          </span>
        </div>
      ))}
    </div>
  );
}

function ShopItems() {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {[
        { name: "Time Travel Ticket", what: "Repairs one missed day", price: "500", Art: TimeTravelTicketArt },
        { name: "Future Voyager", what: "Finishes a coming day early", price: "400", Art: FutureVoyagerArt },
      ].map(({ name, what, price, Art }) => (
        <div key={name} className={`${box} flex flex-col p-3`}>
          <Art className="mx-auto h-auto w-full max-w-[120px]" />
          <span className={`mt-2.5 block ${strong} leading-snug`}>{name}</span>
          <span className={`mt-0.5 block ${faint}`}>{what}</span>
          <span className="mt-auto pt-2">
            <Coins amount={price} />
          </span>
        </div>
      ))}
    </div>
  );
}

// ── AI credits ──────────────────────────────────────────────────────────────

/** The credits pop-up's two lines, with the numbers a free account sees */
const BANK = {
  daily: { allowance: 30, used: 8, remaining: 22, resetsAt: "" },
  bank: { balance: 60, cap: 100, spentToday: 0, availableToday: 60 },
  spendable: 82,
  settings: { useBank: true, bankDailyLimit: null as number | null },
};

function Meter({ name, value, bar, note }: { name: string; value: string; bar: ReactNode; note: ReactNode }) {
  return (
    <span className="block">
      <span className="mb-1.5 flex justify-between">
        <span className={text}>{name}</span>
        <span className={`${text} font-medium tabular-nums`}>{value}</span>
      </span>
      {bar}
      <span className={`mt-1.5 block ${faint}`}>{note}</span>
    </span>
  );
}

function CreditsToday() {
  return (
    <div className="mx-auto max-w-[260px]">
      <span className="flex items-center justify-end gap-1.5 pr-3">
        <CreditIcon size={18} title="" />
        <span className="text-xs font-bold tabular-nums text-gray-700 dark:text-gray-200">82</span>
      </span>
      <div className={`${box} mt-2 space-y-3.5 p-3.5 shadow-lg`}>
        <Meter name="Today" value="22 / 30" bar={<Bar pct={73} />} note="Resets in 6h 40m" />
        <Meter name="Bank" value="60 / 100" bar={<Bar pct={60} />} note="Fills from rewards you claim" />
      </div>
    </div>
  );
}

function CreditsCosts() {
  return (
    <Rows
      rows={[
        { Icon: Brain, name: "Practice quiz", value: <Credits amount={5} /> },
        { Icon: Brain, name: "Practice quiz, agent mode", value: <Credits amount={10} /> },
        { Icon: ListChecks, name: "Task plan", value: <Credits amount={8} /> },
        { Icon: Target, name: "Goal plan", value: <Credits amount={5} /> },
        { Icon: Users, name: "Five live quiz questions", value: <Credits amount={1} /> },
      ]}
    />
  );
}

function CreditsBank() {
  return (
    <Rows
      rows={[
        { Icon: Award, name: "Unlock a badge", value: <Credits amount="2 to 40" /> },
        { Icon: Trophy, name: "Weekly leaderboard, top 10", value: <Credits amount="4 to 30" /> },
        { Icon: Flame, name: "Log in seven days in a row", value: <Credits amount={20} /> },
        { Icon: Sparkles, name: "Pro, every month", value: <Credits amount={100} /> },
      ]}
    />
  );
}

function CreditsLimit() {
  return (
    <div className={`${box} space-y-4 p-3.5`}>
      <div>
        <span className={`${label} mb-1.5`}>Daily bank limit</span>
        <Choice items={["None", "10", "25", "50", "100"]} active={2} />
      </div>
      <Meter
        name="Bank"
        value="60 / 100"
        bar={
          <BankBar
            className="h-1.5"
            data={{
              ...BANK,
              bank: { ...BANK.bank, availableToday: 25 },
              settings: { useBank: true, bankDailyLimit: 25 },
            }}
          />
        }
        note={
          <span className="flex justify-between">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-0.5 rounded-full bg-red-500" />
              Daily limit 25
            </span>
            <span>25 usable today</span>
          </span>
        }
      />
    </div>
  );
}

const SKETCHES = {
  "task-add": TaskAdd,
  "task-plan": TaskPlan,
  "task-done": TaskDone,
  "task-quiz": TaskQuiz,
  "goal-add": GoalAdd,
  "goal-milestones": GoalMilestones,
  "goal-draft": GoalDraft,
  "note-new": NoteNew,
  "note-format": NoteFormat,
  "note-share": NoteShare,
  "practice-generate": PracticeGenerate,
  "practice-take": PracticeTake,
  "practice-answers": PracticeAnswers,
  "practice-progress": PracticeProgress,
  "live-create": LiveCreate,
  "live-code": LiveCode,
  "live-results": LiveResults,
  "academia-semester": AcademiaSemester,
  "academia-courses": AcademiaCourses,
  "academia-cgpa": AcademiaCgpa,
  "streak-week": StreakWeek,
  "coins-earn": CoinsEarn,
  "rewards-claim": RewardsClaim,
  "shop-items": ShopItems,
  "credits-today": CreditsToday,
  "credits-costs": CreditsCosts,
  "credits-bank": CreditsBank,
  "credits-limit": CreditsLimit,
};
export type SketchId = keyof typeof SKETCHES;

export default function Sketch({ id }: { id: SketchId }) {
  const Art = SKETCHES[id];
  return (
    <div aria-hidden className="pointer-events-none mx-auto w-full max-w-[360px] select-none">
      <Art />
    </div>
  );
}
