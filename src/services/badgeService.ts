import { API_ENDPOINTS, apiCall, apiCallWithAuth } from "@/config/api";

export interface BadgeProgress {
  id: string;
  name: string;
  description: string;
  category: "streak" | "time" | "tasks" | "goals" | "practice" | "start";
  requirement: number;
  current: number;
  progress: number; // 0–1
  unlocked: boolean;
  metric: string;
  /** When it was earned (ISO date), if known */
  earnedAt?: string | null;
  /** Still a mystery: the server sent only its category, tier and rough progress */
  hidden?: boolean;
  tier?: "bronze" | "silver" | "gold" | "diamond" | "cosmic";
}

export const CATEGORY_LABEL: Record<BadgeProgress["category"], string> = {
  start: "Getting started",
  streak: "Streak",
  tasks: "Tasks",
  time: "Time",
  goals: "Goals",
  practice: "Practice",
};

export interface BadgeMetrics {
  maxStreak: number;
  currentStreak: number;
  totalTasksCompleted: number;
  earlyBirdCount: number;
  nightOwlCount: number;
  completedGoalsCount: number;
  perfectDaysCount: number;
  practiceQuizzesCount: number;
  // Bronze "getting started" checks (0 or 1)
  joined?: number;
  tasksCreatedCount?: number;
  goalsCreatedCount?: number;
  notesCreatedCount?: number;
  practiceQuizzesCreatedCount?: number;
}

export interface BadgeData {
  badges: BadgeProgress[];
  metrics: BadgeMetrics;
  highestBadgeId: string | null;
}

// Badge visual config – must match badge IDs from backend
export interface BadgeVisual {
  id: string;
  icon: string; // emoji
  gradient: string; // tailwind gradient classes
  border: string; // tailwind border color classes
  glow: string; // tailwind shadow/ring classes for unlocked glow
  dropShadow?: string; // tailored glow behind the icon itself
  textColor: string;
  bgDark: string;
  bgLight: string;
  prestigeRank: number; // 1 = most prestigious
}

export const BADGE_VISUALS: Record<string, BadgeVisual> = {
  // COSMIC TIER
  "zero-gravity": {
    id: "zero-gravity",
    icon: "🪐",
    gradient: "from-purple-400 via-fuchsia-400 to-pink-500",
    border: "border-purple-400/60",
    glow: "shadow-[0_0_22px_4px_rgba(192,132,252,0.5)]",
    dropShadow:
      "drop-shadow-[0_0_8px_rgba(255,255,255,0.9)] drop-shadow-[0_0_15px_rgba(192,132,252,0.8)] drop-shadow-[0_0_25px_rgba(216,180,254,0.6)]",
    textColor: "text-purple-300",
    bgDark:
      "dark:from-fuchsia-950/50 dark:via-purple-950/40 dark:to-pink-950/50",
    bgLight: "from-fuchsia-50 via-purple-50 to-pink-100",
    prestigeRank: -1,
  },
  // COSMIC TIER
  "the-omniscient": {
    id: "the-omniscient",
    icon: "👑",
    gradient: "from-purple-400 via-fuchsia-400 to-pink-500",
    border: "border-purple-400/60",
    glow: "shadow-[0_0_22px_4px_rgba(192,132,252,0.5)]",
    dropShadow:
      "drop-shadow-[0_0_8px_rgba(255,255,255,0.9)] drop-shadow-[0_0_15px_rgba(192,132,252,0.8)] drop-shadow-[0_0_25px_rgba(216,180,254,0.6)]",
    textColor: "text-purple-300",
    bgDark:
      "dark:from-fuchsia-950/50 dark:via-purple-950/40 dark:to-pink-950/50",
    bgLight: "from-fuchsia-50 via-purple-50 to-pink-100",
    prestigeRank: 0,
  },
  // COSMIC TIER
  "the-infinite": {
    id: "the-infinite",
    icon: "∞",
    gradient: "from-purple-400 via-fuchsia-400 to-pink-500",
    border: "border-purple-400/60",
    glow: "shadow-[0_0_22px_4px_rgba(192,132,252,0.5)]",
    dropShadow:
      "drop-shadow-[0_0_8px_rgba(255,255,255,0.9)] drop-shadow-[0_0_15px_rgba(192,132,252,0.8)] drop-shadow-[0_0_25px_rgba(216,180,254,0.6)]",
    textColor: "text-purple-300",
    bgDark:
      "dark:from-fuchsia-950/50 dark:via-purple-950/40 dark:to-pink-950/50",
    bgLight: "from-fuchsia-50 via-purple-50 to-pink-100",
    prestigeRank: 0,
  },
  // DIAMOND TIER
  "the-immortal": {
    id: "the-immortal",
    icon: "✦",
    gradient: "from-sky-300 via-indigo-300 to-cyan-300",
    border: "border-sky-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(125,211,252,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_5px_rgba(255,255,255,0.9)] drop-shadow-[0_0_12px_rgba(59,130,246,0.7)] drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    textColor: "text-sky-300",
    bgDark: "dark:from-sky-950/40 dark:via-indigo-950/30 dark:to-cyan-950/40",
    bgLight: "from-sky-50 via-indigo-50 to-cyan-50",
    prestigeRank: 1,
  },
  // DIAMOND TIER
  "the-mastermind": {
    id: "the-mastermind",
    icon: "🔮",
    gradient: "from-sky-300 via-indigo-300 to-cyan-300",
    border: "border-sky-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(125,211,252,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_5px_rgba(255,255,255,0.9)] drop-shadow-[0_0_12px_rgba(59,130,246,0.7)] drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    textColor: "text-sky-300",
    bgDark: "dark:from-sky-950/40 dark:via-indigo-950/30 dark:to-cyan-950/40",
    bgLight: "from-sky-50 via-indigo-50 to-cyan-50",
    prestigeRank: 2,
  },
  // DIAMOND TIER
  "the-guardian": {
    id: "the-guardian",
    icon: "◈",
    gradient: "from-sky-300 via-indigo-300 to-cyan-300",
    border: "border-indigo-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(165,180,252,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_5px_rgba(255,255,255,0.9)] drop-shadow-[0_0_12px_rgba(59,130,246,0.7)] drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    textColor: "text-sky-300",
    bgDark: "dark:from-sky-950/40 dark:via-indigo-950/30 dark:to-cyan-950/40",
    bgLight: "from-sky-50 via-indigo-50 to-cyan-50",
    prestigeRank: 2,
  },
  // DIAMOND TIER
  millennial: {
    id: "millennial",
    icon: "⬟",
    gradient: "from-sky-300 via-indigo-300 to-cyan-300",
    border: "border-sky-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(125,211,252,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_5px_rgba(255,255,255,0.9)] drop-shadow-[0_0_12px_rgba(59,130,246,0.7)] drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    textColor: "text-sky-300",
    bgDark: "dark:from-sky-950/40 dark:via-indigo-950/30 dark:to-cyan-950/40",
    bgLight: "from-sky-50 via-indigo-50 to-cyan-50",
    prestigeRank: 3,
  },
  // GOLD TIER
  "the-scholar": {
    id: "the-scholar",
    icon: "📚",
    gradient: "from-yellow-500 via-amber-400 to-yellow-600",
    border: "border-yellow-400/60",
    glow: "shadow-[0_0_18px_2px_rgba(250,204,21,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(168,85,247,0.75)] drop-shadow-[0_0_18px_rgba(147,51,234,0.5)]",
    textColor: "text-yellow-500",
    bgDark:
      "dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-yellow-950/40",
    bgLight: "from-yellow-50 via-amber-50 to-yellow-100",
    prestigeRank: 4,
  },
  // GOLD TIER
  "the-perfectionist": {
    id: "the-perfectionist",
    icon: "⬡",
    gradient: "from-yellow-500 via-amber-400 to-yellow-600",
    border: "border-yellow-400/60",
    glow: "shadow-[0_0_18px_2px_rgba(250,204,21,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(168,85,247,0.75)] drop-shadow-[0_0_18px_rgba(147,51,234,0.5)]",
    textColor: "text-yellow-500",
    bgDark:
      "dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-yellow-950/40",
    bgLight: "from-yellow-50 via-amber-50 to-yellow-100",
    prestigeRank: 4,
  },
  // GOLD TIER
  "full-house": {
    id: "full-house",
    icon: "❖",
    gradient: "from-yellow-500 via-amber-400 to-yellow-600",
    border: "border-yellow-400/60",
    glow: "shadow-[0_0_18px_2px_rgba(250,204,21,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(168,85,247,0.75)] drop-shadow-[0_0_18px_rgba(147,51,234,0.5)]",
    textColor: "text-yellow-500",
    bgDark:
      "dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-yellow-950/40",
    bgLight: "from-yellow-50 via-amber-50 to-yellow-100",
    prestigeRank: 5,
  },
  // GOLD TIER
  centurion: {
    id: "centurion",
    icon: "◆",
    gradient: "from-yellow-500 via-amber-400 to-yellow-600",
    border: "border-yellow-400/60",
    glow: "shadow-[0_0_18px_2px_rgba(250,204,21,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(168,85,247,0.75)] drop-shadow-[0_0_18px_rgba(147,51,234,0.5)]",
    textColor: "text-yellow-500",
    bgDark:
      "dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-yellow-950/40",
    bgLight: "from-yellow-50 via-amber-50 to-yellow-100",
    prestigeRank: 6,
  },
  // SILVER TIER
  "the-novice": {
    id: "the-novice",
    icon: "🧠",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 7,
  },
  // SILVER TIER
  "the-keeper": {
    id: "the-keeper",
    icon: "◇",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 7,
  },
  // SILVER TIER
  "goal-crusher": {
    id: "goal-crusher",
    icon: "◎",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 8,
  },
  // SILVER TIER
  "night-owl": {
    id: "night-owl",
    icon: "🌙",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 9,
  },
  // SILVER TIER
  "early-bird": {
    id: "early-bird",
    icon: "☀️",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 10,
  },
  // SILVER TIER (added)
  "spark": {
    id: "spark",
    icon: "⚡",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 11,
  },  // SILVER TIER (added)
  "first-light": {
    id: "first-light",
    icon: "✓",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 11,
  },  // SILVER TIER (added)
  "trailblazer": {
    id: "trailblazer",
    icon: "⚑",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 10,
  },  // SILVER TIER (added)
  "curious-mind": {
    id: "curious-mind",
    icon: "📖",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 11,
  },  // SILVER TIER (added)
  "clean-sweep": {
    id: "clean-sweep",
    icon: "☑",
    gradient: "from-gray-300 via-slate-300 to-gray-400",
    border: "border-gray-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(209,213,219,0.4)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(255,255,255,0.6)] drop-shadow-[0_0_15px_rgba(203,213,225,0.4)]",
    textColor: "text-gray-400",
    bgDark: "dark:from-gray-800/40 dark:via-slate-800/30 dark:to-gray-900/40",
    bgLight: "from-gray-50 via-slate-50 to-gray-100",
    prestigeRank: 8,
  },  // GOLD TIER (added)
  "unbreakable": {
    id: "unbreakable",
    icon: "⚓",
    gradient: "from-yellow-500 via-amber-400 to-yellow-600",
    border: "border-yellow-400/60",
    glow: "shadow-[0_0_18px_2px_rgba(250,204,21,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(168,85,247,0.75)] drop-shadow-[0_0_18px_rgba(147,51,234,0.5)]",
    textColor: "text-yellow-500",
    bgDark:
      "dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-yellow-950/40",
    bgLight: "from-yellow-50 via-amber-50 to-yellow-100",
    prestigeRank: 4,
  },  // GOLD TIER (added)
  "relentless": {
    id: "relentless",
    icon: "⛰",
    gradient: "from-yellow-500 via-amber-400 to-yellow-600",
    border: "border-yellow-400/60",
    glow: "shadow-[0_0_18px_2px_rgba(250,204,21,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_10px_rgba(168,85,247,0.75)] drop-shadow-[0_0_18px_rgba(147,51,234,0.5)]",
    textColor: "text-yellow-500",
    bgDark:
      "dark:from-yellow-950/40 dark:via-amber-950/30 dark:to-yellow-950/40",
    bgLight: "from-yellow-50 via-amber-50 to-yellow-100",
    prestigeRank: 5,
  },  // DIAMOND TIER (added)
  "visionary": {
    id: "visionary",
    icon: "🧭",
    gradient: "from-sky-300 via-indigo-300 to-cyan-300",
    border: "border-sky-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(125,211,252,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_5px_rgba(255,255,255,0.9)] drop-shadow-[0_0_12px_rgba(59,130,246,0.7)] drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    textColor: "text-sky-300",
    bgDark: "dark:from-sky-950/40 dark:via-indigo-950/30 dark:to-cyan-950/40",
    bgLight: "from-sky-50 via-indigo-50 to-cyan-50",
    prestigeRank: 2,
  },  // DIAMOND TIER (added)
  "flawless": {
    id: "flawless",
    icon: "✧",
    gradient: "from-sky-300 via-indigo-300 to-cyan-300",
    border: "border-sky-300/60",
    glow: "shadow-[0_0_18px_2px_rgba(125,211,252,0.45)]",
    dropShadow:
      "drop-shadow-[0_0_5px_rgba(255,255,255,0.9)] drop-shadow-[0_0_12px_rgba(59,130,246,0.7)] drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    textColor: "text-sky-300",
    bgDark: "dark:from-sky-950/40 dark:via-indigo-950/30 dark:to-cyan-950/40",
    bgLight: "from-sky-50 via-indigo-50 to-cyan-50",
    prestigeRank: 1,
  },
  // BRONZE TIER (getting started)
  "north-star": {
    id: "north-star",
    icon: "🚩",
    gradient: "from-orange-300 via-amber-600 to-orange-400",
    border: "border-orange-400/50",
    glow: "shadow-[0_0_16px_2px_rgba(217,140,90,0.4)]",
    dropShadow: "drop-shadow-[0_0_8px_rgba(253,186,116,0.5)]",
    textColor: "text-orange-300",
    bgDark: "dark:from-orange-950/30 dark:via-amber-950/20 dark:to-orange-950/30",
    bgLight: "from-orange-50 via-amber-50 to-orange-100",
    prestigeRank: 12,
  },
  // BRONZE TIER (getting started)
  "warm-up": {
    id: "warm-up",
    icon: "🪄",
    gradient: "from-orange-300 via-amber-600 to-orange-400",
    border: "border-orange-400/50",
    glow: "shadow-[0_0_16px_2px_rgba(217,140,90,0.4)]",
    dropShadow: "drop-shadow-[0_0_8px_rgba(253,186,116,0.5)]",
    textColor: "text-orange-300",
    bgDark: "dark:from-orange-950/30 dark:via-amber-950/20 dark:to-orange-950/30",
    bgLight: "from-orange-50 via-amber-50 to-orange-100",
    prestigeRank: 12,
  },
  // BRONZE TIER (getting started)
  "first-draft": {
    id: "first-draft",
    icon: "✍️",
    gradient: "from-orange-300 via-amber-600 to-orange-400",
    border: "border-orange-400/50",
    glow: "shadow-[0_0_16px_2px_rgba(217,140,90,0.4)]",
    dropShadow: "drop-shadow-[0_0_8px_rgba(253,186,116,0.5)]",
    textColor: "text-orange-300",
    bgDark: "dark:from-orange-950/30 dark:via-amber-950/20 dark:to-orange-950/30",
    bgLight: "from-orange-50 via-amber-50 to-orange-100",
    prestigeRank: 12,
  },
  // BRONZE TIER (getting started)
  "liftoff": {
    id: "liftoff",
    icon: "📝",
    gradient: "from-orange-300 via-amber-600 to-orange-400",
    border: "border-orange-400/50",
    glow: "shadow-[0_0_16px_2px_rgba(217,140,90,0.4)]",
    dropShadow: "drop-shadow-[0_0_8px_rgba(253,186,116,0.5)]",
    textColor: "text-orange-300",
    bgDark: "dark:from-orange-950/30 dark:via-amber-950/20 dark:to-orange-950/30",
    bgLight: "from-orange-50 via-amber-50 to-orange-100",
    prestigeRank: 12,
  },
  // BRONZE TIER (getting started)
  "first-step": {
    id: "first-step",
    icon: "👣",
    gradient: "from-orange-300 via-amber-600 to-orange-400",
    border: "border-orange-400/50",
    glow: "shadow-[0_0_16px_2px_rgba(217,140,90,0.4)]",
    dropShadow: "drop-shadow-[0_0_8px_rgba(253,186,116,0.5)]",
    textColor: "text-orange-300",
    bgDark: "dark:from-orange-950/30 dark:via-amber-950/20 dark:to-orange-950/30",
    bgLight: "from-orange-50 via-amber-50 to-orange-100",
    prestigeRank: 12,
  },
  // BRONZE TIER (getting started)
  "welcome-aboard": {
    id: "welcome-aboard",
    icon: "🚀",
    gradient: "from-rose-300 via-sky-300 to-violet-300",
    border: "border-slate-300/60",
    glow: "shadow-[0_0_16px_2px_rgba(226,232,240,0.45)]",
    dropShadow: "drop-shadow-[0_0_8px_rgba(253,186,116,0.5)]",
    textColor: "text-slate-200",
    bgDark: "dark:from-orange-950/30 dark:via-amber-950/20 dark:to-orange-950/30",
    bgLight: "from-orange-50 via-amber-50 to-orange-100",
    prestigeRank: 12,
  },
};

// Same order as the backend (utils/badgeUtils.js PRESTIGE_ORDER), most prestigious first
export const PRESTIGE_ORDER = [
  "zero-gravity",
  "the-omniscient",
  "the-infinite",
  "the-mastermind",
  "the-immortal",
  "flawless",
  "the-guardian",
  "visionary",
  "the-scholar",
  "the-perfectionist",
  "unbreakable",
  "the-keeper",
  "millennial",
  "relentless",
  "goal-crusher",
  "full-house",
  "clean-sweep",
  "the-novice",
  "centurion",
  "night-owl",
  "early-bird",
  "trailblazer",
  "curious-mind",
  "first-light",
  "spark",
  "north-star",
  "warm-up",
  "first-draft",
  "liftoff",
  "first-step",
  "welcome-aboard",
];

/** Fetch badge progress from the API */
/** Locked badges stay a mystery (no name, shape or icon) until this share of progress */
export const REVEAL_AT = 0.5;

/** True while a badge is still hidden from the user */
// "Getting started" (bronze) badges are never hidden: they show new users what to try first
export const isBadgeHidden = (b: Pick<BadgeProgress, "unlocked" | "progress" | "category" | "hidden">) =>
  !!b.hidden || (b.category !== "start" && !b.unlocked && (b.progress ?? 0) < REVEAL_AT);

/** Vague hint for a hidden badge, by category */
export const MYSTERY_HINT: Record<BadgeProgress["category"], string> = {
  streak: "Hidden somewhere in your streaks",
  tasks: "Hidden among the tasks you finish",
  time: "Hidden in the hours you keep",
  goals: "Hidden at the end of your goals",
  practice: "Hidden in your practice",
  start: "Part of getting started",
};

export const fetchBadgeProgress = async (): Promise<BadgeData | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.BADGES.PROGRESS);
    if (!response.ok) return null;
    const data = await response.json();
    if (data.success) return data.data as BadgeData;
    return null;
  } catch {
    return null;
  }
};

/** The collection as a signed-out visitor sees it: nothing earned, hidden badges stay mysteries */
export const fetchBadgePreview = async (): Promise<BadgeData | null> => {
  try {
    const response = await apiCall(API_ENDPOINTS.BADGES.PREVIEW);
    if (!response.ok) return null;
    const data = await response.json();
    return data.success ? (data.data as BadgeData) : null;
  } catch {
    return null;
  }
};

/** Get the 3 selected badge IDs for a user (from localStorage fallback) */
export const getSelectedBadges = (
  userId: string,
  fromUser?: string[],
): string[] => {
  if (fromUser && fromUser.length > 0) return fromUser;
  if (typeof window === "undefined") return [];
  const saved = localStorage.getItem(`zg_selected_badges_${userId}`);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed.slice(0, 3);
    } catch (e) {
      console.error("Error parsing selected badges:", e);
    }
  }
  return [];
};

/** Save the 3 selected badge IDs for a user to localStorage and backend */
export const saveSelectedBadges = async (
  userId: string,
  badgeIds: string[],
): Promise<void> => {
  if (typeof window === "undefined") return;

  // 1. Save to localStorage for backward compatibility/offline use
  localStorage.setItem(
    `zg_selected_badges_${userId}`,
    JSON.stringify(badgeIds.slice(0, 3)),
  );

  // 2. Save to backend
  try {
    await apiCallWithAuth(API_ENDPOINTS.AUTH.UPDATE_PROFILE, {
      method: "PUT",
      body: JSON.stringify({
        selectedBadges: badgeIds.slice(0, 3),
      }),
    });
  } catch (error) {
    console.error("Failed to save selected badges to backend:", error);
  }
};

/** Get the default selection: the 3 highest-prestige unlocked badges */
export const getDefaultSelectedBadges = (badges: BadgeProgress[]): string[] => {
  const unlocked = badges.filter((b) => b.unlocked);
  return PRESTIGE_ORDER.filter((id) => unlocked.some((b) => b.id === id)).slice(
    0,
    3,
  );
};

/** Get the highest (most prestigious) unlocked badge */
export const getHighestBadge = (
  badges: BadgeProgress[],
): BadgeProgress | null => {
  const unlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);
  const highestId = PRESTIGE_ORDER.find((id) => unlockedIds.includes(id));
  return badges.find((b) => b.id === highestId) ?? null;
};

/** Get the display badge ID for a user (from backend field, then localStorage fallback) */
export const getDisplayBadge = (
  userId: string,
  fromUser?: string | null,
): string | null => {
  if (fromUser) return fromUser;
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`zg_display_badge_${userId}`) || null;
};

/** Save the display badge ID for a user to localStorage and backend */
export const saveDisplayBadge = async (
  userId: string,
  badgeId: string | null,
): Promise<void> => {
  if (typeof window === "undefined") return;

  // 1. Save to localStorage
  if (badgeId) {
    localStorage.setItem(`zg_display_badge_${userId}`, badgeId);
  } else {
    localStorage.removeItem(`zg_display_badge_${userId}`);
  }

  // 2. Save to backend
  try {
    await apiCallWithAuth(API_ENDPOINTS.AUTH.UPDATE_PROFILE, {
      method: "PUT",
      body: JSON.stringify({
        displayBadge: badgeId || "",
      }),
    });
  } catch (error) {
    console.error("Failed to save display badge to backend:", error);
  }
};
