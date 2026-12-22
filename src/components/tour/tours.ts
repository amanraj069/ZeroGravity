import { BrainCircuit, FileText, GraduationCap, LayoutDashboard, Target, type LucideIcon } from "lucide-react";

/*
 * The tours. Each opens the real page and lights up its real controls, which carry a `data-tour`
 * marker. Rename a button or move it, and its stop here has to follow. A stop whose control isn't
 * on the page is left out.
 * Keep them short: a stop is only for what people can't work out by looking (a rule, something that
 * happens by itself). Pages that explain themselves (the shop, badges, the inbox) have no tour.
 * Prices and coins are the server's, the same ones the guides use (components/help/guides.ts).
 */

export interface Stop {
  /**
   * What to light up: the first of these on screen that leaves room for the card (an element taller
   * than half the window is passed over if a later one is showing).
   */
  targets: string[];
  title: string;
  text: string;
  /** The page tab this stop is on. It is opened on the way there. */
  tab?: string;
}

export interface SectionTour {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
  /** On the page once its content has loaded: the tour waits for this */
  ready: string;
  stops: Stop[];
}

const at = (name: string) => `[data-tour="${name}"]`;
const tab = (id: string) => `[role="tab"][data-tab="${id}"]`;

export const dashboardStops = (dailyCredits: number): Stop[] => [
  {
    targets: [at("streak")],
    title: "Your streak",
    text: "Finish every task you set for a day and this goes up by one.",
  },
  {
    targets: [at("credits")],
    title: "Your AI credits",
    text: `AI features use these. You get ${dailyCredits} new ones every day, and this is what you have left.`,
  },
  {
    targets: [at("help")],
    title: "Help is always here",
    text: "Short guides, answers and your first steps. Each step you finish earns a badge.",
  },
  {
    targets: [at("menu")],
    title: "Everything is in this menu",
    text: "Help & support is at the bottom of it, with short guides and your first steps.",
  },
];

/** In the order they follow each other: a tour ends by offering the next one */
export const TOURS: SectionTour[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/dashboard",
    ready: at("streak"),
    // Run by WelcomeTour, which knows the member's own daily credits
    stops: dashboardStops(30),
  },
  {
    id: "goals",
    label: "Tasks & goals",
    icon: Target,
    href: "/dashboard/goals?tab=daily",
    ready: `${at("task")}, ${at("empty-actions")}`,
    stops: [
      {
        targets: [at("ai-planner")],
        title: "Let AI plan it",
        text: "Say what you want to learn and for how long. Keep the tasks you like and they are added for you.",
      },
      {
        targets: [at("give-quiz")],
        title: "Check what stuck",
        text: "This turns the day's tasks into a short practice quiz.",
      },
    ],
  },
  {
    id: "notes",
    label: "Notes",
    icon: FileText,
    href: "/dashboard/notes",
    ready: `${at("note")}, ${at("notes-empty")}`,
    stops: [
      {
        targets: [at("note-new")],
        title: "Just start typing",
        text: "Notes save by themselves. Press Share inside one to add people, or to open it to anyone with the link.",
      },
    ],
  },
  {
    id: "quizzes",
    label: "Quizzes",
    icon: BrainCircuit,
    href: "/dashboard/quizzes?type=practice",
    ready: at("quiz-new"),
    stops: [
      {
        tab: tab("practice"),
        targets: [at("quiz-new")],
        title: "Practice any topic",
        text: "Type a topic or paste your notes, and AI writes the questions. Your first try earns the most coins.",
      },
      {
        tab: tab("hosted"),
        targets: [at("quiz-host")],
        title: "Or host one live",
        text: "You get a code to share with friends or a class, and you decide when it starts.",
      },
    ],
  },
  {
    id: "academia",
    label: "Academia",
    icon: GraduationCap,
    href: "/dashboard/academia",
    ready: at("semester-add"),
    stops: [
      {
        targets: [at("semester-add")],
        title: "Your grades add themselves up",
        text: "Add a semester and its courses. SGPA and CGPA are worked out for you, and each course counts the classes you miss.",
      },
    ],
  },
];

export const tourById = (id: string) => TOURS.find((t) => t.id === id);

/** The section's page, starting its tour straight away */
export const tourPath = (tour: SectionTour) => `${tour.href}${tour.href.includes("?") ? "&" : "?"}tour=1`;

/** Where a tour can lead when it ends */
export interface Onward {
  label: string;
  href: string;
}

/** The next section's tour. The last one leads to the things to try first. */
export function afterTour(id: string): Onward {
  const next = TOURS[TOURS.findIndex((t) => t.id === id) + 1];
  return next ? { label: next.label, href: tourPath(next) } : { label: "First steps", href: "/help#first-steps" };
}

/**
 * The address asked for a tour (?tour=1). Takes the request out of it, so a refresh or the back
 * button doesn't start the tour again; the rest of the address stays.
 */
export function clearTourRequest() {
  const url = new URL(window.location.href);
  url.searchParams.delete("tour");
  // null, not history.state: with its own state in there Next takes the change for one it made
  // itself, and useSearchParams would go on saying a tour is wanted
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}
