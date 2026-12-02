"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationBell from "@/components/NotificationBell";
import StreakIcon from "@/components/StreakIcon";
import { MobileNavDrawer } from "@/components/app-shell/AppShell";
import { Menu } from "lucide-react";

function Navbar() {
  const { isLoggedIn, isLoading, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname() || "/";
  // Close the menu whenever the page changes
  useEffect(() => setIsMenuOpen(false), [pathname]);

  return (
    <>
      <header className="fixed top-0 left-0 right-0 w-full backdrop-blur-md bg-white/80 dark:bg-[#0a0a0a]/80 border-b border-gray-200/70 dark:border-white/[0.06] z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex justify-between items-center">
          <div className="flex items-center gap-1">
          {/* Phones: the same left-hand menu as the rest of the app */}
          {!isLoading && isLoggedIn && (
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="Open menu"
              className="-ml-2 rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-white sm:hidden"
            >
              <Menu className="h-6 w-6" />
            </button>
          )}
          <Link
            href="/"
            className="text-xl sm:text-2xl font-light text-black dark:text-white hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            ZeroGravity
          </Link>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-4">
            <ThemeToggle />
            {!isLoading && isLoggedIn && (
              <>
                <StreakIcon />
                <NotificationBell />
              </>
            )}
            {!isLoading && (
              <>
                {isLoggedIn ? (
                  <>
                    {/* Desktop: Show Goals, Dashboard and Profile links */}
                    <Link
                      href="/dashboard/goals"
                      className="hidden sm:inline-block text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white text-xs sm:text-sm px-2 sm:px-3 py-2 hover:bg-gray-50 dark:hover:bg-white/[0.06] transition-colors rounded-lg"
                    >
                      Goals
                    </Link>
                    <Link
                      href="/dashboard"
                      className="hidden sm:inline-block text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white text-xs sm:text-sm px-2 sm:px-3 py-2 hover:bg-gray-50 dark:hover:bg-white/[0.06] transition-colors rounded-lg"
                    >
                      Dashboard
                    </Link>
                    <Link
                      href="/profile"
                      className="hidden sm:inline-block text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white text-xs sm:text-sm px-2 sm:px-3 py-2 hover:bg-gray-50 dark:hover:bg-white/[0.06] transition-colors rounded-lg"
                    >
                      Profile
                    </Link>
                    <button
                      onClick={logout}
                      className="hidden sm:inline-block bg-black dark:bg-white text-white dark:text-black px-2 sm:px-4 py-2 text-xs sm:text-sm hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors rounded-lg"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/about"
                      className="text-black dark:text-white hover:text-gray-800 dark:hover:text-gray-300 text-xs sm:text-sm border border-gray-300 dark:border-white/15 px-2 sm:px-4 py-2 hover:border-black dark:hover:border-gray-500 transition-colors rounded-lg"
                    >
                      About
                    </Link>
                    <Link
                      href="/login"
                      className="bg-black dark:bg-white text-white dark:text-black px-2 sm:px-4 py-2 text-xs sm:text-sm hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors rounded-lg"
                    >
                      Login
                    </Link>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Phones: the app's sidebar as a drawer from the left */}
      {isLoggedIn && <MobileNavDrawer open={isMenuOpen} onClose={() => setIsMenuOpen(false)} pathname={pathname} />}
    </>
  );
}

export default memo(Navbar);
