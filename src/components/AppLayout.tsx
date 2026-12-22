"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import AppShell from "@/components/app-shell/AppShell";
import PageSlot from "@/components/PageSlot";
import { useAuth } from "@/contexts/AuthContext";
import { isGuestAppPath, isGuestLockedPath, isPrivateAppPath, isPublicAppPath, isTakeQuizPath } from "@/components/app-shell/shellRoutes";

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname() || "";
  const { isLoggedIn, isLoading } = useAuth();

  const isNotesPage = pathname.startsWith("/notes") || pathname.startsWith("/dashboard/notes");
  const isTakeQuizPage = isTakeQuizPath(pathname);
  // The live quiz screens draw their own slim bar (LiveQuizFrame) and fill the window
  const isLiveQuizPage = pathname.startsWith("/hosted") || pathname.startsWith("/joinQuiz");
  const isFullScreenPage = isNotesPage || isTakeQuizPage;
  const hideNavigation =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    isTakeQuizPage ||
    isLiveQuizPage;

  const isPrivateApp = isPrivateAppPath(pathname);
  const isPublicApp = isPublicAppPath(pathname);
  const useShell =
    !isTakeQuizPage &&
    ((isPrivateApp && (isLoggedIn || isLoading)) ||
      (isPublicApp && isLoggedIn) ||
      isGuestAppPath(pathname) ||
      // Signed out: locked sections still open in the shell, showing what they hold
      (!isLoading && !isLoggedIn && isGuestLockedPath(pathname)));

  if (useShell) {
    return <AppShell fullScreen={isNotesPage}>{children}</AppShell>;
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
        <PageSlot>{children}</PageSlot>
      </main>

      {isFullScreenPage || hideNavigation ? null : (
        <div data-app-chrome>
          <Footer />
        </div>
      )}
    </div>
  );
}
