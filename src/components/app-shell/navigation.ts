import {
  Award,
  BrainCircuit,
  CircleHelp,
  FileText,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Rocket,
  Settings,
  ShoppingBag,
  Target,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Path prefixes that count as "inside" this section. Defaults to the href's path. */
  match?: string[];
  /** Only highlight on an exact path match (for parents like /dashboard). */
  exact?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** The app's sections, in sidebar order. Add a section here and it appears everywhere. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, exact: true },
      { label: "Inbox", href: "/dashboard/inbox", icon: Inbox },
      { label: "Tasks & goals", href: "/dashboard/goals", icon: Target },
      { label: "Notes", href: "/dashboard/notes", icon: FileText },
      { label: "Quizzes", href: "/dashboard/quizzes?type=practice", icon: BrainCircuit, match: ["/dashboard/quizzes"] },
      { label: "Academia", href: "/dashboard/academia", icon: GraduationCap },
    ],
  },
  {
    label: "Community",
    items: [
      { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
      { label: "Students Hub", href: "/studentsHub", icon: Rocket },
      { label: "Badges", href: "/badges", icon: Award },
      { label: "Shop", href: "/shop", icon: ShoppingBag },
    ],
  },
];

/** Tours, guides and answers. Sits at the foot of the sidebar, above the account row, so it never scrolls away. */
export const HELP_ITEM: NavItem = { label: "Help & support", href: "/help", icon: CircleHelp };

/** Titles for pages that live in the shell but not in the sidebar list. */
const EXTRA_TITLES: Record<string, { label: string; icon: LucideIcon }> = {
  "/profile": { label: "Profile", icon: User },
  "/profileVisitors": { label: "Profile visitors", icon: Users },
  "/settings": { label: "Settings", icon: Settings },
};

export function isActive(item: NavItem, pathname: string) {
  const prefixes = item.match ?? [item.href.split("?")[0]];
  return prefixes.some((p) =>
    item.exact ? pathname === p : pathname === p || pathname.startsWith(`${p}/`),
  );
}

/**
 * The section the current page belongs to, for the top bar. `href` is set when the page sits
 * inside a sidebar section rather than on its main page (a note, a quiz, a semester), so the
 * section's name can link back up to it.
 */
export function sectionFor(pathname: string): { label: string; icon?: LucideIcon; href?: string } | null {
  const item = [...NAV_GROUPS.flatMap((g) => g.items), HELP_ITEM].find((i) => isActive(i, pathname));
  if (item) {
    const deeper = pathname !== item.href.split("?")[0];
    return { label: item.label, icon: item.icon, href: deeper ? item.href : undefined };
  }
  const extra = Object.keys(EXTRA_TITLES).find((p) => pathname === p || pathname.startsWith(`${p}/`));
  return extra ? EXTRA_TITLES[extra] : null;
}
