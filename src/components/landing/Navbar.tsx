"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Settings, User as UserIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import { Avatar } from "@/components/app-shell/AppShell";

/** Your picture in the navbar; opens a small menu with profile, settings and log out */
function AccountMenu() {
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
    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/[0.06]";

  return (
    // ml-1: the ring sits outside the picture, so this keeps the gap to the Dashboard button even
    <div ref={ref} className="relative ml-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account"
        // 30px picture + 2px gap + 1px ring = 36px, the Dashboard button's height
        // A thin border that follows the theme: black on light, white on dark
        className={`flex h-[30px] w-[30px] items-center justify-center rounded-full ring-1 ring-offset-2 ring-offset-white transition-opacity dark:ring-offset-[#0a0a0a] ${
          open ? "ring-black dark:ring-white" : "ring-black/80 hover:ring-black dark:ring-white/80 dark:hover:ring-white"
        }`}
      >
        <Avatar size={30} round />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            // Grows out of the avatar's corner
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            role="menu"
            className="absolute right-0 top-full z-50 mt-3 w-64 origin-top-right rounded-2xl border border-gray-200 bg-white p-2 shadow-[0_16px_40px_-12px_rgba(16,24,40,0.22)] dark:border-white/10 dark:bg-[#0f0f0f] dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
          >
            {user && (
              <div className="flex items-center gap-3 px-3 pb-3 pt-2">
                <Avatar size={40} round />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="truncate text-xs text-gray-500">@{user.username}</p>
                </div>
              </div>
            )}
            <div className="mx-1 mb-1.5 h-px bg-gray-100 dark:bg-white/[0.06]" />
            <Link href="/profile" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <UserIcon size={16} className="text-gray-400" /> Profile
            </Link>
            <Link href="/settings" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <Settings size={16} className="text-gray-400" /> Settings
            </Link>
            <div className="mx-1 my-1.5 h-px bg-gray-100 dark:bg-white/[0.06]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                logout();
              }}
              className={`${item} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10`}
            >
              <LogOut size={16} /> Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Navbar() {
  const { isLoggedIn, isLoading } = useAuth();

  return (
    <header className="fixed top-0 left-0 right-0 w-full backdrop-blur-md bg-white/80 dark:bg-[#0a0a0a]/80 border-b border-gray-200/70 dark:border-white/[0.06] z-50">
      <div className="max-w-6xl mx-auto px-4 h-14 sm:h-16 flex justify-between items-center">
        <Link
          href="/"
          className="text-xl sm:text-2xl font-light text-black dark:text-white hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          ZeroGravity
        </Link>
        <div className="flex items-center">
          {!isLoading &&
            (isLoggedIn ? (
              // Logged in: everything else lives inside the dashboard
              <div className="flex items-center gap-3 sm:gap-4">
                {/* 24px: reads clearly beside the 36px buttons */}
                <div className="flex h-9 w-8 items-center justify-center [&_button]:!text-[1.5rem]">
                  <ThemeToggle />
                </div>
                <Link
                  href="/dashboard"
                  className="inline-flex h-9 items-center rounded-lg bg-black px-3 text-[13px] sm:px-4 sm:text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200"
                >
                  Dashboard
                </Link>
                <AccountMenu />
              </div>
            ) : (
              // Signed out: About as a quiet text link, Log in as the one filled button (sign-up is in the hero)
              <div className="flex items-center gap-1 sm:gap-1.5">
                <div className="mr-1 flex h-9 w-8 items-center justify-center [&_button]:!text-[1.5rem]">
                  <ThemeToggle />
                </div>
                <Link
                  href="/about"
                  className="hidden h-9 items-center rounded-lg px-3 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white sm:inline-flex"
                >
                  About
                </Link>
                <Link
                  href="/login"
                  className="ml-1 inline-flex h-9 items-center rounded-lg bg-black px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200 sm:px-4 sm:text-sm"
                >
                  Log in
                </Link>
              </div>
            ))}
        </div>
      </div>
    </header>
  );
}

export default memo(Navbar);
