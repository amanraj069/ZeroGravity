import {
  BrainCircuit,
  FileText,
  Flame,
  GraduationCap,
  ListChecks,
  Radio,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import type { SketchId } from "./Sketches";

/*
 * The guides in Help & support. Each step has a sketch of the screen it talks about (Sketches.tsx).
 * Button names are written exactly as the app shows them, and the numbers are the server's:
 * coins in dailyTasksController and practiceQuizController, prices in shopController, AI credits in
 * config/credits.js. Change one there and it needs changing here.
 */

export interface GuideStep {
  title: string;
  text: string;
  sketch: SketchId;
}

export interface Guide {
  slug: string;
  title: string;
  /** One line, for the card on the help page and for search results */
  summary: string;
  icon: LucideIcon;
  /** The page the guide is about, and what its button says */
  open: { href: string; label: string };
  /** The section whose tour shows the same things on the real page (components/tour/tours.ts) */
  tour?: string;
  steps: GuideStep[];
  /** Short facts people ask about afterwards */
  notes: string[];
}

export const GUIDES: Guide[] = [
  {
    slug: "daily-tasks",
    title: "Daily tasks",
    summary: "Plan your day and tick things off",
    icon: ListChecks,
    open: { href: "/dashboard/goals?tab=daily", label: "Open tasks" },
    tour: "goals",
    steps: [
      {
        title: "Add a task",
        text: "Press Add task. Give it a name, a priority and the days it runs. It shows up on each of those days, ready to tick.",
        sketch: "task-add",
      },
      {
        title: "Or let AI plan it",
        text: "Press AI Planner and say what you want to learn, for how many days and how many hours a day. Keep the tasks you like and they are added for you.",
        sketch: "task-plan",
      },
      {
        title: "Tick it off",
        text: "Every task you finish earns 10 coins. Finish all of a day's tasks for 15 more, and your streak goes up by one.",
        sketch: "task-done",
      },
      {
        title: "Check what stuck",
        text: "Give quiz turns today's tasks into a short practice quiz. With more than one task, you can choose which ones to be asked about.",
        sketch: "task-quiz",
      },
    ],
    notes: [
      "A task that runs for a week comes back every day until its last day.",
      "Ticked the wrong one? Tick it again to undo it. The coins it earned go back too.",
      "The priority and length a new task starts with are in Settings, under Workspace.",
    ],
  },
  {
    slug: "goals",
    title: "Goals",
    summary: "Turn big plans into milestones",
    icon: Target,
    open: { href: "/dashboard/goals?tab=all", label: "Open goals" },
    steps: [
      {
        title: "Set a goal",
        text: "On the Goals tab, press Add goal. Choose how long it should take: a week, a month, a quarter or a year.",
        sketch: "goal-add",
      },
      {
        title: "Split it into milestones",
        text: "Add the steps that get you there, each with its own date. Tick them as you go and the bar shows how far along you are.",
        sketch: "goal-milestones",
      },
      {
        title: "Stuck? Ask for a draft",
        text: "Press AI Planner and describe what you want to achieve. It writes a goal with milestones, and you can change anything before adding it.",
        sketch: "goal-draft",
      },
    ],
    notes: [
      "Use goals for the outcome and daily tasks for the work. Your streak only counts daily tasks.",
      "Milestone dates go in order, and all come before the goal's own date.",
    ],
  },
  {
    slug: "notes",
    title: "Notes",
    summary: "Write, organise and share",
    icon: FileText,
    open: { href: "/dashboard/notes", label: "Open notes" },
    tour: "notes",
    steps: [
      {
        title: "Start a note",
        text: "Press New note and type. There is no save button: your note saves by itself a moment after you stop.",
        sketch: "note-new",
      },
      {
        title: "Shape it",
        text: "The toolbar has headings, lists, checklists, tables, images and code blocks. Give the note a category to find it faster later.",
        sketch: "note-format",
      },
      {
        title: "Share it",
        text: "Press Share. Add people by email, or open the note to anyone with the link. You decide whether they can only read it or edit it too.",
        sketch: "note-share",
      },
    ],
    notes: [
      "You can keep 20 notes. Ones in Trash count until you delete them for good.",
      "Anyone with the link can read a note without an account. Editing needs one.",
      "When two people edit the same note, you both see the changes as they happen.",
    ],
  },
  {
    slug: "practice-quizzes",
    title: "Practice quizzes",
    summary: "Turn any topic into a quiz",
    icon: BrainCircuit,
    open: { href: "/dashboard/quizzes?type=practice", label: "Open quizzes" },
    tour: "quizzes",
    steps: [
      {
        title: "Name a topic",
        text: "Press Generate AI quiz and type a topic, or paste your notes. Pick a difficulty and how many questions you want.",
        sketch: "practice-generate",
      },
      {
        title: "Take it",
        text: "Each question has its own timer. You get three tries, and the first one earns the most coins.",
        sketch: "practice-take",
      },
      {
        title: "See the answers",
        text: "Answers stay locked so your tries mean something. When you are done, give up to unlock them, with an explanation for each question.",
        sketch: "practice-answers",
      },
      {
        title: "Watch yourself improve",
        text: "AI progress shows your scores by category and tells you what to work on next.",
        sketch: "practice-progress",
      },
    ],
    notes: [
      "The first try earns 30 coins, the second 10 and the third 5, on up to two quizzes a day.",
      "A quiz costs 5 AI credits. Agent mode costs 10, because it checks every answer itself.",
      "Deleted quizzes wait in Trash, so you can bring them back.",
    ],
  },
  {
    slug: "live-quizzes",
    title: "Live quizzes",
    summary: "Host a quiz for friends or a class",
    icon: Radio,
    open: { href: "/dashboard/quizzes?type=host", label: "Open live quizzes" },
    tour: "quizzes",
    steps: [
      {
        title: "Write the questions",
        text: "On Hosted quizzes, create a quiz. Add questions by hand, or have AI write a set for you to edit.",
        sketch: "live-create",
      },
      {
        title: "Share the code",
        text: "Publish it to get a six-letter code and a QR code. Players enter the code under Join quiz. They don't need an account.",
        sketch: "live-code",
      },
      {
        title: "Run it",
        text: "Press Start quiz once everyone is in. You decide when the next question goes out, and the standings update after each answer.",
        sketch: "live-results",
      },
    ],
    notes: [
      "Nobody new can join once the quiz has started. Players who drop out can come back with the same code.",
      "AI questions cost 1 credit for every 5.",
      "A quiz left running ends by itself. Set after how many hours in Settings, under Workspace.",
    ],
  },
  {
    slug: "academia",
    title: "Academia",
    summary: "Grades, credits and attendance",
    icon: GraduationCap,
    open: { href: "/dashboard/academia", label: "Open Academia" },
    tour: "academia",
    steps: [
      {
        title: "Add a semester",
        text: "Press Add semester and name it. Drag the cards to change their order.",
        sketch: "academia-semester",
      },
      {
        title: "Add its courses",
        text: "Open the semester and add each course with its credits. Fill in the grade when you get it, and count the classes you miss.",
        sketch: "academia-courses",
      },
      {
        title: "Read your average",
        text: "Each semester shows its SGPA, weighted by credits. Your CGPA sits at the top of the page.",
        sketch: "academia-cgpa",
      },
    ],
    notes: [
      "CGPA appears once every course in at least one semester has a grade, and counts finished semesters only.",
      "Your records are stored encrypted, and nobody else can see them.",
    ],
  },
  {
    slug: "coins-and-rewards",
    title: "Coins and rewards",
    summary: "Streaks, badges and the shop",
    icon: Flame,
    open: { href: "/shop", label: "Open the shop" },
    steps: [
      {
        title: "Keep a streak",
        text: "Finish every task you set for a day and the flame in the top bar goes up by one. Miss one and it goes back to zero.",
        sketch: "streak-week",
      },
      {
        title: "Earn coins",
        text: "Coins come from finishing tasks, practice quizzes and opening the app. The daily bonus grows from 50 to 265 coins over seven days in a row.",
        sketch: "coins-earn",
      },
      {
        title: "Claim your rewards",
        text: "Badges and the weekly leaderboard send rewards to your inbox. Open the bell and press Claim to add them.",
        sketch: "rewards-claim",
      },
      {
        title: "Spend them",
        text: "The Shop has borders for your profile and two power-ups: one repairs a missed day, the other finishes a coming day's tasks early.",
        sketch: "shop-items",
      },
    ],
    notes: [
      "A day with no tasks ends a streak too, so set at least one small task every day.",
      "A Time Travel Ticket costs 500 coins and a Future Voyager 400. You can buy five of each a month.",
      "A Future Voyager covers the whole day. Tasks you add to that day later are marked done too, unless you choose to keep them to do.",
      "The leaderboard starts again every week, and its top 10 get coins and AI credits. Claim them within five days, before they expire.",
    ],
  },
  {
    slug: "ai-credits",
    title: "AI credits",
    summary: "What AI costs, and your limit",
    icon: Sparkles,
    open: { href: "/settings#credits", label: "Open AI credits" },
    steps: [
      {
        title: "You get some every day",
        text: "30 credits a day are free, and Pro members get 100. The number in the top bar is what you can use right now.",
        sketch: "credits-today",
      },
      {
        title: "Each AI feature has a price",
        text: "You see it before you press the button. If the AI fails, the credits come back.",
        sketch: "credits-costs",
      },
      {
        title: "Extra credits go to your bank",
        text: "Badges, the leaderboard and a seven-day login streak earn more. The bank is only used after today's credits run out.",
        sketch: "credits-bank",
      },
      {
        title: "Set a limit if you like",
        text: "Choose how much of the bank may be used in a day. A red mark on the bar shows where your limit is.",
        sketch: "credits-limit",
      },
    ],
    notes: [
      "The daily credits reset at midnight UTC, which is 5:30 in the morning in India. Unused ones don't carry over.",
      "The bank holds 100 credits, or 200 with Pro. Anything past that is lost, and you are asked first.",
      "Credits can't be bought, and they are separate from coins.",
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);

export interface Question {
  id: string;
  question: string;
  answer: string;
  link?: { href: string; label: string };
}

export const QUESTIONS: Question[] = [
  {
    id: "free",
    question: "Is ZeroGravity free?",
    answer:
      "Yes. Every section is free to use, and you get 30 AI credits a day without paying. Pro raises that to 100 a day and adds a few extras.",
  },
  {
    id: "streak",
    question: "I missed a day. Is my streak gone?",
    answer:
      "You can get it back. A Time Travel Ticket fills in one missed day, so your streak carries on as if you had finished it. Tickets cost 500 coins in the Shop.",
    link: { href: "/shop", label: "Open the shop" },
  },
  {
    id: "private",
    question: "Who can see my notes and grades?",
    answer:
      "Only you. A note opens for other people once you share it, and your academic records are stored encrypted. Your profile shows your activity, streak and badges, and you can hide those too.",
    link: { href: "/settings#privacy", label: "Privacy settings" },
  },
  {
    id: "deleted",
    question: "I deleted something by mistake. Can I get it back?",
    answer:
      "Notes and quizzes go to Trash first, and you can restore them from there. Tasks, goals and courses are deleted for good, which is why you are asked before it happens.",
  },
  {
    id: "account",
    question: "How do I change my email, password or username?",
    answer:
      "All three are in Settings. A new email or password is confirmed with a code we send you. A new username costs coins: 500 the first time and 1,000 the second.",
    link: { href: "/settings#account", label: "Account settings" },
  },
];
