"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsUpDown, LogOut, Menu, PanelLeft, Settings, User as UserIcon, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationBell from "@/components/NotificationBell";
import StreakIcon from "@/components/StreakIcon";
import BadgeUnlockWatcher from "@/components/badges/BadgeUnlockWatcher";
import PointsPopup from "@/components/PointsPopup";
import { NAV_GROUPS, isActive, sectionFor, type NavItem } from "./navigation";
import { usePendingNavigation } from "./usePendingNavigation";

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

/** Shown the moment a link is clicked, until the next page arrives (plain blocks, no detail) */
function PageSkeleton() {
  const block = "rounded-xl bg-gray-200/70 dark:bg-white/[0.05]";
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-4 py-6 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading page">
      <div className={`h-8 w-48 ${block}`} />
      <div className={`mt-3 h-4 w-72 max-w-full ${block}`} />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`h-36 ${block}`} />
        ))}
      </div>
    </div>
  );
}

function NavLink({
  item,
  pathname,
  collapsed,
  onNavigate,
  roomy = false,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
  /** Phone drawer: taller rows, larger text and icons for thumbs */
  roomy?: boolean;
}) {
  const active = isActive(item, pathname);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      // Current section: contrast, not colour (a soft filled pill, full-strength text and icon)
      className={`group flex items-center gap-3 rounded-lg transition-colors ${roomy ? "h-12 text-base sm:h-10 sm:text-[15px]" : "h-9 text-sm"} ${
        collapsed ? "justify-center px-0" : "px-2.5"
      } ${
        active
          ? "bg-gray-200/70 font-medium text-gray-900 dark:bg-white/[0.08] dark:text-white"
          : "text-gray-500 hover:bg-gray-200/50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.04] dark:hover:text-gray-100"
      }`}
    >
      <Icon
        size={roomy ? 22 : 18}
        strokeWidth={active ? 2 : 1.75}
        className={`shrink-0 transition-colors ${
          active
            ? "text-gray-900 dark:text-white"
            : "text-gray-400 group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-300"
        }`}
      />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
    </Link>
  );
}

function Avatar({ size = 32 }: { size?: number }) {
  const { user } = useAuth();
  const initials = `${user?.firstName?.charAt(0) || user?.username?.charAt(0) || ""}${user?.lastName?.charAt(0) || ""}`.toUpperCase();
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-200 text-xs font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300"
      style={{ width: size, height: size }}
    >
      {user?.profilePicture ? (
        <Image src={user.profilePicture} alt="" width={size} height={size} className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

/** You, at the bottom of the sidebar, with a menu for profile, settings and log out. */
function AccountMenu({
  collapsed,
  onNavigate,
  roomy = false,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  roomy?: boolean;
}) {
  const { user, logout } = useAuth();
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
            className={`absolute bottom-full z-50 mb-2 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#141416] ${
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
              onClick={() => { setOpen(false); logout(); }}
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
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-medium text-gray-900 dark:text-white ${roomy ? "text-base sm:text-sm" : "text-sm"}`}>
                {user ? `${user.firstName} ${user.lastName}` : " "}
              </span>
              <span className={`block truncate text-gray-500 ${roomy ? "text-sm sm:text-xs" : "text-xs"}`}>{user ? `@${user.username}` : " "}</span>
            </span>
            <ChevronsUpDown size={14} className="shrink-0 text-gray-400" />
          </>
        )}
      </button>
    </div>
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
  return (
    <div className="flex h-full flex-col">
      {/* Logo row: same height as the top bar */}
      <div className={`flex shrink-0 items-center ${roomy ? "h-[72px] sm:h-16" : "h-16"} ${collapsed ? "justify-center px-0" : "px-4"}`}>
        <Link
          href="/"
          onClick={onNavigate}
          title="ZeroGravity home"
          className={`font-light tracking-tight text-gray-900 transition-opacity hover:opacity-80 dark:text-white ${roomy ? "text-2xl sm:text-xl" : "text-xl"}`}
        >
          {collapsed ? "Z" : "ZeroGravity"}
        </Link>
      </div>

      <nav className={`flex-1 overflow-y-auto pb-4 ${collapsed ? "px-2.5" : "px-3"}`} aria-label="Main">
        {NAV_GROUPS.map((group, i) => (
          <div key={group.label} role="group" aria-label={group.label} className="mt-1">
            {/* A thin line between groups instead of headings, so expanded and collapsed look alike */}
            {i > 0 && (
              <div
                className={`my-3 h-px bg-gray-200 dark:bg-white/[0.08] ${collapsed ? "mx-auto w-6" : "mx-2.5"}`}
                aria-hidden
              />
            )}
            <div className={roomy ? "space-y-1" : "space-y-0.5"}>
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                  roomy={roomy}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* You */}
      <div className={`shrink-0 border-t border-gray-200 py-3 dark:border-white/[0.06] ${collapsed ? "px-2.5" : "px-3"}`}>
        <AccountMenu collapsed={collapsed} onNavigate={onNavigate} roomy={roomy} />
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
            className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="fixed inset-y-0 left-0 z-[70] w-[min(20rem,85vw)] border-r border-gray-200 bg-gray-100 shadow-2xl dark:border-white/[0.06] dark:bg-[#09090b]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="absolute right-3 top-[18px] rounded-lg p-2 text-gray-500 hover:bg-gray-200/60 hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-white sm:top-3"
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
 * The frame for every logged-in app page: a sidebar with all sections (collapsible on desktop,
 * a drawer on mobile) and a 64px top bar. Pages render inside unchanged.
 */
export default function AppShell({ children, fullScreen = false }: { children: React.ReactNode; fullScreen?: boolean }) {
  const pathname = usePathname() || "";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // The page that was just clicked, shown straight away while it loads
  const pendingPath = usePendingNavigation(pathname, samePage);
  const shownPath = pendingPath ?? pathname;
  const section = sectionFor(shownPath);

  // Remember the collapsed state (read after mount so server and client render the same first)
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {}
  }, []);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });

  // Tell page overlays how wide the sidebar is (--shell-left in globals.css)
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.shell = collapsed ? "collapsed" : "open";
    return () => {
      delete root.dataset.shell;
    };
  }, [collapsed]);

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
  }, []);

  // Close the mobile drawer whenever the page changes
  useEffect(() => setMobileOpen(false), [pathname]);

  const SectionIcon = section?.icon;
  const sidebarWidth = collapsed ? "lg:w-[68px]" : "lg:w-60";
  const contentOffset = collapsed ? "lg:pl-[68px]" : "lg:pl-60";

  return (
    // Three tones: canvas (frame + sidebar) -> page panel (floats, a step lighter) -> cards (another step)
    <div className="min-h-[100dvh] bg-gray-100 dark:bg-[#09090b]">
      {/* Desktop: covers the 8px gap above the floating panel so scrolled content doesn't peek through */}
      <div className="fixed inset-x-0 top-0 z-30 hidden h-2 bg-gray-100 dark:bg-[#09090b] lg:block" aria-hidden />

      {/* Desktop sidebar */}
      <aside
        data-app-chrome
        className={`fixed inset-y-0 left-0 z-40 hidden bg-gray-100 transition-[width] duration-200 dark:bg-[#09090b] lg:block ${sidebarWidth}`}
      >
        <SidebarContent pathname={shownPath} collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      <MobileNavDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} pathname={shownPath} />

      {/* Content column */}
      <div
        className={`flex flex-col transition-[padding] duration-200 ${contentOffset} ${
          fullScreen ? "h-[100dvh] overflow-hidden" : "min-h-[100dvh]"
        }`}
      >
        <div
          className={`flex flex-1 flex-col bg-[#fafafa] dark:bg-[#111113] lg:mr-2 lg:mt-2 lg:rounded-t-2xl lg:border lg:border-gray-200 lg:shadow-sm dark:lg:border-white/[0.07] ${
            fullScreen ? "min-h-0 overflow-hidden lg:border-b-0" : "lg:mb-2 lg:rounded-b-2xl"
          }`}
        >
        {/* Top bar: 72px on phones (bigger touch targets), 64px on tablets, 56px + 8px gap on desktop, so overlays start at the same line */}
        <header
          data-app-chrome
          className={`z-40 flex h-[72px] shrink-0 items-center gap-3 border-b border-gray-200 bg-[#fafafa]/80 px-4 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#111113]/80 sm:h-16 sm:px-6 lg:h-14 lg:rounded-t-2xl ${
            // Full-screen pages (Notes, Orbit) don't scroll the window, so the bar sits in place there
            fullScreen ? "relative" : "sticky top-0 lg:top-2"
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="-ml-1.5 rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-white lg:hidden"
          >
            <Menu className="h-6 w-6" />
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
              <span className="h-4 w-px bg-gray-200 dark:bg-white/10" aria-hidden />
              <div className="flex min-w-0 items-center gap-2.5 text-lg font-medium text-gray-900 dark:text-white sm:gap-2 sm:text-sm">
                {SectionIcon && <SectionIcon strokeWidth={1.75} className="h-5 w-5 shrink-0 text-gray-400 sm:h-4 sm:w-4" />}
                <span className="truncate">{section.label}</span>
              </div>
            </>
          )}

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <StreakIcon />
            <NotificationBell />
            <ThemeToggle />
          </div>

          {/* Loading bar while the clicked page is on its way */}
          {pendingPath && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" role="progressbar" aria-label="Loading page">
              <div className="nav-progress h-full w-1/3 rounded-full bg-gray-900/70 dark:bg-white/70" />
            </div>
          )}
        </header>

        <main className={`flex flex-1 flex-col ${fullScreen ? "min-h-0 overflow-hidden" : ""}`}>
          {/* Keyed by page so the same entrance plays on every page change (query-only changes don't replay) */}
          <div
            key={pageKey(pathname)}
            className={`page-enter flex flex-1 flex-col ${fullScreen ? "min-h-0" : ""} ${pendingPath ? "hidden" : ""}`}
          >
            {children}
          </div>
          {pendingPath && <PageSkeleton />}
        </main>
        <PointsPopup />
        <BadgeUnlockWatcher />
        </div>
      </div>
    </div>
  );
}
