"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import AppShell from "@/components/app-shell/AppShell";
import { useAuth } from "@/contexts/AuthContext";

interface AppLayoutProps {
  children: React.ReactNode;
}

const startsWithAny = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Logged-in app pages get the sidebar shell. Private ones redirect to login when logged out,
// so they can show the shell while auth loads; public ones wait until we know you're logged in.
const PRIVATE_APP_ROUTES = ["/dashboard", "/shop", "/settings", "/badges", "/profileVisitors", "/studentsHub"];
const PUBLIC_APP_ROUTES = ["/profile", "/leaderboard"];

export default function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname() || "";
  const { isLoggedIn, isLoading } = useAuth();

  const isNotesPage = pathname.startsWith("/notes") || pathname.startsWith("/dashboard/notes");
  const isOrbitBoardPage = pathname.startsWith("/dashboard/orbit-board");
  const isHostedPage = pathname.startsWith("/hosted");
  const isTakeQuizPage = pathname.includes("/take");
  const isFullScreenPage = isNotesPage || isOrbitBoardPage || isHostedPage || isTakeQuizPage;
  const hideNavigation =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    isTakeQuizPage;

  const isPrivateApp = startsWithAny(pathname, PRIVATE_APP_ROUTES);
  const isPublicApp = startsWithAny(pathname, PUBLIC_APP_ROUTES);
  const useShell =
    !isTakeQuizPage && ((isPrivateApp && (isLoggedIn || isLoading)) || (isPublicApp && isLoggedIn));

  if (useShell) {
    return <AppShell fullScreen={isNotesPage || isOrbitBoardPage}>{children}</AppShell>;
  }

  return (
    <div
      className={`flex flex-col bg-transparent ${
        isFullScreenPage ? "h-[100dvh] overflow-hidden" : "min-h-dvh"
      }`}
    >
      {!hideNavigation && (
        <div data-app-chrome>
          <Navbar />
        </div>
      )}
      <main
        className={`flex-grow flex flex-col ${!hideNavigation ? "pt-16" : ""} ${isFullScreenPage ? "overflow-hidden min-h-0" : ""}`}
      >
        {children}
      </main>

      {isFullScreenPage || hideNavigation ? null : (
        <div data-app-chrome>
          <Footer />
        </div>
      )}
    </div>
  );
}
