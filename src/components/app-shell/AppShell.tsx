"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, ChevronsUpDown, Lock, LogIn, LogOut, UserPlus, Menu, PanelLeft, Settings, User as UserIcon, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationBell from "@/components/NotificationBell";
import StreakIcon from "@/components/StreakIcon";
import CreditsPill from "@/components/credits/CreditsPill";
import BadgeUnlockWatcher from "@/components/badges/BadgeUnlockWatcher";
import SectionTour from "@/components/tour/SectionTour";
import { HELP_ITEM, NAV_GROUPS, isActive, sectionFor, type NavItem } from "./navigation";
import { usePendingNavigation } from "./usePendingNavigation";
import RouteSkeleton from "./RouteSkeleton";
import PageSlot from "@/components/PageSlot";
import { isGuestAppPath, isGuestLockedPath } from "./shellRoutes";
import LockedPage from "./LockedPage";
import { withNext } from "@/lib/nextPath";
import SidebarResizer from "./SidebarResizer";
import { isSidebarCollapsed, setSidebarCollapsed, useSidebarCollapsed } from "@/lib/sidebar";
import { useHasUnreadNotifications } from "@/hooks/useUnreadNotifications";
import AvatarPlaceholder from "@/components/AvatarPlaceholder";

/** Signed out (and done checking): the shell shows guest pages with every other section locked */
function useIsGuest() {
  const { isLoggedIn, isLoading } = useAuth();
  return !isLoading && !isLoggedIn;
}

const COLLAPSED_KEY = "zg-sidebar-collapsed";

/**
 * Which page the entrance animation (and remount) is keyed on. Notes switches notes by
 * rewriting the URL itself (/dashboard/notes/<id>), so all of Notes counts as one page:
 * keying on the full path would remount it and throw away the note that was just opened.
 */
function pageKey(pathname: string) {
  return pathname.startsWith("/dashboard/notes") ? "/dashboard/notes" : pathname;
}
const samePage = (a: string, b: string) => pageKey(a) === pageKey(b);


function NavLink({
  item,
  pathname,
  collapsed,
  onNavigate,
  roomy = false,
  locked = false,
  dot = false,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
  /** Phone drawer: taller rows, larger text and icons for thumbs */
  roomy?: boolean;
  /** Guest: the section needs an account, so it opens the sign-in prompt instead */
  locked?: boolean;
  /** Something in this section needs attention (e.g. an unread notification) */
  dot?: boolean;
}) {
  const active = isActive(item, pathname);
  const Icon = item.icon;
  if (locked) {
    // Opens the section's locked page; no loading skeleton, since the real page won't load
    return (
      <Link
        href={item.href}
        data-no-pending
        onClick={onNavigate}
        title={collapsed ? `${item.label} (log in to open)` : undefined}
        aria-current={active ? "page" : undefined}
        data-sidebar-row
        className={`pressable press-soft group flex items-center gap-3 rounded-lg transition-colors ${roomy ? "h-10 text-sm" : "h-9 text-sm"} ${
          collapsed ? "justify-center px-0" : "px-2.5"
        } ${
          active
            ? "bg-white font-medium text-gray-900 shadow-sm ring-1 ring-black/[0.04] dark:bg-white/[0.08] dark:text-white dark:shadow-none dark:ring-0"
            : "text-gray-500 hover:bg-black/[0.04] hover:text-gray-700 dark:text-gray-500 dark:hover:bg-white/[0.04] dark:hover:text-gray-300"
        }`}
      >
        <span className="relative shrink-0">
          <Icon
            size={18}
            strokeWidth={active ? 2 : 1.75}
            className={active ? "text-gray-900 dark:text-white" : "text-gray-400/80 dark:text-gray-600"}
          />
          {collapsed && (
            <Lock size={10} strokeWidth={2.25} className="absolute -bottom-1 -right-1.5 rounded-sm bg-canvas text-gray-500 dark:text-gray-400" />
          )}
        </span>
        {!collapsed && (
          <>
            <span data-sidebar-label className="flex-1 truncate">{item.label}</span>
            <Lock data-sidebar-label size={14} className="shrink-0 text-gray-400 transition-colors group-hover:text-gray-600 dark:text-gray-600 dark:group-hover:text-gray-400" aria-label="Locked" />
          </>
        )}
      </Link>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      data-sidebar-row
      // Current section: contrast, not colour (a soft filled pill, full-strength text and icon)
      className={`pressable press-soft group flex items-center gap-3 rounded-lg transition-colors ${roomy ? "h-10 text-sm" : "h-9 text-sm"} ${
        collapsed ? "justify-center px-0" : "px-2.5"
      } ${
        active
          ? "bg-white font-medium text-gray-900 shadow-sm ring-1 ring-black/[0.04] dark:bg-white/[0.08] dark:text-white dark:shadow-none dark:ring-0"
          : "text-gray-600 hover:bg-black/[0.04] hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.04] dark:hover:text-gray-100"
      }`}
    >
      <span className="relative shrink-0">
        <Icon
          size={18}
          strokeWidth={active ? 2 : 1.75}
          className={`transition-colors ${
            active
              ? "text-gray-900 dark:text-white"
              : "text-gray-500 group-hover:text-gray-700 dark:text-gray-500 dark:group-hover:text-gray-300"
          }`}
        />
        {dot && (
          <span
            className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-red-500 ring-2 ring-canvas"
            aria-label="Needs attention"
          />
        )}
      </span>
      {!collapsed && <span data-sidebar-label className="flex-1 truncate">{item.label}</span>}
    </Link>
  );
}

/** Your profile picture (or the placeholder silhouette); also used by the landing navbar's account menu */
export function Avatar({ size = 32, round = false }: { size?: number; round?: boolean }) {
  const { user } = useAuth();
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden ${round ? "rounded-full" : "rounded-lg"} bg-gray-200 text-xs font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300`}
      style={{ width: size, height: size }}
    >
      {user?.profilePicture ? (
        <Image src={user.profilePicture} alt="" width={size} height={size} className="h-full w-full object-cover" />
      ) : (
        <AvatarPlaceholder />
      )}
    </span>
  );
}

/** You, at the bottom of the sidebar, with a menu for profile, settings and log out. */
function AccountMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/[0.06]";

  return (
    <div ref={ref} className="relative">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            role="menu"
            className={`absolute bottom-full z-50 mb-2 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-surface ${
              collapsed ? "left-0 w-56" : "inset-x-0"
            }`}
          >
            {collapsed && user && (
              <div className="px-2.5 pb-2 pt-1.5">
                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-xs text-gray-500">@{user.username}</p>
              </div>
            )}
            <Link href="/profile" role="menuitem" className={item} onClick={() => { setOpen(false); onNavigate?.(); }}>
              <UserIcon size={16} className="text-gray-400" /> Profile
            </Link>
            <Link href="/settings" role="menuitem" className={item} onClick={() => { setOpen(false); onNavigate?.(); }}>
              <Settings size={16} className="text-gray-400" /> Settings
            </Link>
            <div className="my-1 h-px bg-gray-100 dark:bg-white/[0.06]" />
            <button
              type="button"
              role="menuitem"
              onClick={async () => { setOpen(false); await logout(); router.replace("/login"); }}
              className={`${item} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10`}
            >
              <LogOut size={16} /> Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={collapsed ? "Account" : undefined}
        className={`flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-gray-200/60 dark:hover:bg-white/[0.05] ${
          collapsed ? "justify-center" : ""
        }`}
      >
        <Avatar />
        {!collapsed && (
          <>
            <span data-sidebar-label className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
                {user ? `${user.firstName} ${user.lastName}` : " "}
              </span>
              <span className="block truncate text-xs text-gray-600 dark:text-gray-400">{user ? `@${user.username}` : " "}</span>
            </span>
            <ChevronsUpDown data-sidebar-label size={14} className="shrink-0 text-gray-400" />
          </>
        )}
      </button>
    </div>
  );
}

/** Guest: a generic account row in place of yours, with the way in behind it */
function GuestAccount({ collapsed, pathname }: { collapsed: boolean; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/[0.06]";

  return (
    <div ref={ref} className="relative">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            role="menu"
            className={`absolute bottom-full z-50 mb-2 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-surface ${
              collapsed ? "left-0 w-56" : "inset-x-0"
            }`}
          >
            <Link href={withNext("/signup", pathname)} role="menuitem" className={item} onClick={() => setOpen(false)}>
              <UserPlus size={16} className="text-gray-400" /> Create a free account
            </Link>
            <Link href={withNext("/login", pathname)} role="menuitem" className={item} onClick={() => setOpen(false)}>
              <LogIn size={16} className="text-gray-400" /> Log in
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={collapsed ? "Guest" : undefined}
        className={`flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-gray-200/60 dark:hover:bg-white/[0.05] ${
          collapsed ? "justify-center" : ""
        }`}
      >
        <GenericAvatar />
        {!collapsed && (
          <>
            <span data-sidebar-label className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">Guest</span>
              <span className="block truncate text-xs text-gray-600 dark:text-gray-400">Not logged in</span>
            </span>
            <ChevronsUpDown data-sidebar-label size={14} className="shrink-0 text-gray-400" />
          </>
        )}
      </button>
    </div>
  );
}

/** A plain person silhouette, for when there's no one signed in */
function GenericAvatar({ size = 32 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-end justify-center overflow-hidden rounded-lg bg-gray-200 dark:bg-white/10"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" className="h-[88%] w-[88%] text-gray-400 dark:text-gray-500" fill="currentColor">
        <circle cx="16" cy="12" r="6" />
        <path d="M4 32c0-7 5.4-11.5 12-11.5S28 25 28 32z" />
      </svg>
    </span>
  );
}

function SidebarContent({
  pathname,
  collapsed,
  onNavigate,
  roomy = false,
}: {
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
  /** Phone drawer: bigger rows and logo row matching the taller phone top bar */
  roomy?: boolean;
}) {
  const guest = useIsGuest();
  // Only once the session is confirmed. `!guest` is also true while the session
  // is still being checked, which made signed-out visitors hit this
  // authenticated endpoint once and get a 401.
  const { isLoggedIn } = useAuth();
  const hasUnread = useHasUnreadNotifications(isLoggedIn);
  return (
    <div className="flex h-full flex-col">
      {/* Logo row: same height as the top bar */}
      <div data-sidebar-row className={`flex shrink-0 items-center ${roomy ? "h-14 sm:h-16" : "h-16"} ${collapsed ? "justify-center px-0" : "px-4"}`}>
        <Link
          href="/"
          onClick={onNavigate}
          title="ZeroGravity home"
          className={`font-light tracking-tight text-gray-900 transition-opacity hover:opacity-80 dark:text-white text-xl`}
        >
          Z{!collapsed && <span data-sidebar-label>eroGravity</span>}
        </Link>
      </div>

      <nav data-sidebar-pad className={`scrollbar-hide flex-1 overflow-y-auto pb-4 ${collapsed ? "px-2.5" : "px-3"}`} aria-label="Main">
        {NAV_GROUPS.map((group, i) => (
          <div key={group.label} role="group" aria-label={group.label} className="mt-1">
            {/* A thin line between groups instead of headings, so expanded and collapsed look alike */}
            {i > 0 && (
              <div
                className={`my-3 h-px bg-gray-200 dark:bg-white/[0.08] ${collapsed ? "mx-auto w-6" : "mx-2.5"}`}
                aria-hidden
              />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                  roomy={roomy}
                  locked={guest && !isGuestAppPath(item.href)}
                  dot={item.href === "/dashboard/inbox" && hasUnread}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Help, then you */}
      <div data-sidebar-pad className={`shrink-0 space-y-1.5 border-t border-gray-200 py-3 dark:border-white/[0.06] ${collapsed ? "px-2.5" : "px-3"}`}>
        {/* data-tour: what the tours point at (components/tour/tours.ts) */}
        <div data-tour="help">
          <NavLink item={HELP_ITEM} pathname={pathname} collapsed={collapsed} onNavigate={onNavigate} roomy={roomy} />
        </div>
        {guest ? (
          <GuestAccount collapsed={collapsed} pathname={pathname} />
        ) : (
          <AccountMenu collapsed={collapsed} onNavigate={onNavigate} />
        )}
      </div>
    </div>
  );
}

/**
 * The phone/tablet menu: the full sidebar sliding in from the left. Shared by the app shell and the
 * home page's top bar, so there is one menu everywhere.
 */
export function MobileNavDrawer({ open, onClose, pathname }: { open: boolean; onClose: () => void; pathname: string }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[60] bg-scrim backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="fixed inset-y-0 left-0 z-[70] w-[min(20rem,85vw)] border-r border-gray-200 bg-canvas shadow-2xl dark:border-white/[0.06]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="absolute right-3 top-2.5 rounded-lg p-2 text-gray-500 hover:bg-gray-200/60 hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-white sm:top-3"
            >
              <X size={20} />
            </button>
            <SidebarContent pathname={pathname} collapsed={false} onNavigate={onClose} roomy />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * The frame for every logged-in app page: a sidebar with all sections (on desktop it can be resized
 * and collapsed; a drawer on mobile) and a 64px top bar. Pages render inside unchanged.
 */
export default function AppShell({ children, fullScreen = false }: { children: React.ReactNode; fullScreen?: boolean }) {
  const pathname = usePathname() || "";
  const { isLoggedIn, isLoading } = useAuth();
  const guest = useIsGuest();
  // Signed out on a section that needs an account: its locked view instead of the page
  const locked = guest && isGuestLockedPath(pathname);
  const { user } = useAuth();
  const collapsed = useSidebarCollapsed();
  const [mobileOpen, setMobileOpen] = useState(false);
  // The page that was just clicked, shown straight away while it loads
  const pendingPath = usePendingNavigation(pathname, samePage);
  const shownPath = pendingPath ?? pathname;
  const section = sectionFor(shownPath);

  // Remember the collapsed state per account, so a new account always starts with the
  // sidebar open. Until it's known whose it is, and for guests, it stays as it was last seen
  // (lib/sidebarBoot.ts)
  const collapsedKey = user?.userId ? `${COLLAPSED_KEY}:${user.userId}` : null;
  const collapsedKeyRef = useRef(collapsedKey);
  collapsedKeyRef.current = collapsedKey;
  useEffect(() => {
    if (isLoading) return;
    try {
      localStorage.removeItem(COLLAPSED_KEY); // old browser-wide setting
      if (collapsedKey) setSidebarCollapsed(localStorage.getItem(collapsedKey) === "1");
    } catch {}
  }, [collapsedKey, isLoading]);
  const setCollapsed = useCallback((value: boolean) => {
    try {
      if (collapsedKeyRef.current) localStorage.setItem(collapsedKeyRef.current, value ? "1" : "0");
    } catch {}
    setSidebarCollapsed(value);
  }, []);
  const toggleCollapsed = useCallback(() => setCollapsed(!isSidebarCollapsed()), [setCollapsed]);

  // Tell page overlays there is a sidebar to stay clear of (--shell-left in globals.css)
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.shell = "";
    return () => {
      delete root.dataset.shell;
    };
  }, []);

  // ⌘B / Ctrl+B toggles the sidebar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b" && !e.shiftKey && !e.altKey) {
        const t = e.target as HTMLElement | null;
        if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  // Close the mobile drawer whenever the page changes
  useEffect(() => setMobileOpen(false), [pathname]);

  // Breadcrumb: "Dashboard › Page"; on the dashboard itself just "Dashboard"
  const onDashboard = section?.label === "Dashboard";
  const memberActions = isLoggedIn ? (
    <>
      {/* Their pop-ups are placed against this wrapper, so all three end at the bell's right edge */}
      <div className="relative flex items-center gap-0.5 sm:gap-2">
        <StreakIcon />
        <CreditsPill />
        <NotificationBell />
      </div>
      <ThemeToggle />
    </>
  ) : (
    // Still checking who you are: nothing that needs an account yet
    <ThemeToggle />
  );

  return (
    // Three tones: canvas (frame + sidebar) -> page panel (floats, a step lighter) -> cards (another step)
    <div className="min-h-[100dvh] bg-canvas">
      {/* Desktop: covers the 8px gap above the floating panel so scrolled content doesn't peek through */}
      <div className="fixed inset-x-0 top-0 z-30 hidden h-2 bg-canvas lg:block" aria-hidden />

      {/* Desktop sidebar */}
      <aside
        id="app-sidebar"
        data-app-chrome
        data-app-sidebar
        className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-now)] bg-canvas transition-[width] duration-200 lg:block"
      >
        <SidebarContent pathname={shownPath} collapsed={collapsed} />
        <SidebarResizer collapsed={collapsed} onCollapse={setCollapsed} />
      </aside>

      {/* Mobile drawer */}
      <MobileNavDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} pathname={shownPath} />

      {/* Content column */}
      <div
        data-app-column
        className={`flex flex-col transition-[padding] duration-200 lg:pl-[var(--sidebar-now)] ${
          fullScreen ? "h-[100dvh] overflow-hidden" : "min-h-[100dvh]"
        }`}
      >
        <div
          className={`flex flex-1 flex-col bg-panel lg:mr-2 lg:mt-2 lg:rounded-t-2xl lg:border lg:border-gray-200 lg:shadow-sm dark:lg:border-white/[0.07] ${
            fullScreen ? "min-h-0 overflow-hidden lg:border-b-0" : "lg:mb-2 lg:rounded-b-2xl"
          }`}
        >
        {/* Top bar: 56px on phones, 64px on tablets, 56px + 8px gap on desktop, so overlays start at the same line */}
        <header
          data-app-chrome
          className={`z-40 flex h-14 shrink-0 items-center gap-2 border-b border-gray-200 bg-panel/80 px-4 backdrop-blur-md dark:border-white/[0.06] sm:h-16 sm:gap-3 sm:px-6 lg:h-14 lg:rounded-t-2xl ${
            // Full-screen pages (Notes) don't scroll the window, so the bar sits in place there
            fullScreen ? "relative" : "sticky top-0 lg:top-2"
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            data-tour="menu"
            className="-ml-1.5 rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={`${collapsed ? "Expand" : "Collapse"} sidebar (⌘B)`}
            className="-ml-1.5 hidden rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-white lg:block"
          >
            <PanelLeft size={18} />
          </button>

          {section && (
            <>
              {/* Not on phones: its room lets the longest page names show in full */}
              <span className="hidden h-4 w-px bg-gray-200 dark:bg-white/10 sm:block" aria-hidden />
              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px] sm:text-sm">
                {/* Phones: just the page name, there's no room for the trail */}
                {!onDashboard && !guest && (
                  <span className="hidden items-center gap-1.5 sm:flex">
                    <Link
                      href="/dashboard"
                      className="shrink-0 rounded text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    >
                      Dashboard
                    </Link>
                    <ChevronRight size={14} className="shrink-0 text-gray-400 dark:text-gray-600" aria-hidden />
                  </span>
                )}
                {section.href ? (
                  // Inside a section (an open note, a quiz…): its name leads back to the section's page
                  <Link
                    href={section.href}
                    className="truncate rounded font-medium text-gray-900 transition-colors hover:text-gray-500 dark:text-white dark:hover:text-gray-400"
                  >
                    {section.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="truncate font-medium text-gray-900 dark:text-white">
                    {section.label}
                  </span>
                )}
              </nav>
            </>
          )}

          <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
            {guest ? (
              <>
                <ThemeToggle />
                <Link
                  href={withNext("/login", pathname)}
                  className="hidden h-8 items-center rounded-lg px-3 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/[0.06] dark:hover:text-white sm:flex"
                >
                  Log in
                </Link>
                <Link
                  href={withNext("/signup", pathname)}
                  className="ml-1.5 flex h-8 items-center rounded-lg sm:ml-0 bg-gray-900 px-3 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                >
                  Sign up
                </Link>
              </>
            ) : (
              memberActions
            )}
          </div>

          {/* Loading bar while the clicked page is on its way */}
          {pendingPath && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" role="progressbar" aria-label="Loading page">
              <div className="nav-progress h-full w-1/3 rounded-full bg-gray-900/70 dark:bg-white/70" />
            </div>
          )}
        </header>

        <main data-shell-main className={`flex flex-1 flex-col ${fullScreen ? "min-h-0 overflow-hidden" : ""}`}>
          {/* Keyed by page so the same entrance plays on every page change (query-only changes don't replay) */}
          <div
            key={pageKey(pathname)}
            className={`page-enter flex flex-1 flex-col ${fullScreen ? "min-h-0" : ""} ${pendingPath ? "hidden" : ""}`}
          >
            {locked ? <LockedPage pathname={pathname} /> : <PageSlot>{children}</PageSlot>}
          </div>
          {pendingPath && <RouteSkeleton path={pageKey(pendingPath.split("?")[0])} />}
        </main>
        {isLoggedIn && (
          <>
            <BadgeUnlockWatcher />
            <SectionTour />
          </>
        )}
        </div>
      </div>
    </div>
  );
}
