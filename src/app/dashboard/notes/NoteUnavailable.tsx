"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, WifiOff } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import LockedPage from "@/components/app-shell/LockedPage";
import { modalButtonPrimary, modalButtonSecondary } from "@/components/ui/Modal";
import { useAuth } from "@/contexts/AuthContext";
import { withNext } from "@/lib/nextPath";
import { btnGhost, btnSecondary } from "@/lib/ui";
import { NotesApiError } from "@/services/notesService";

/**
 * Why a note's address shows no note:
 *   closed  this person can't open it, or it doesn't exist (the server never says which)
 *   ended   it was open here a moment ago, then access was taken away or the note was deleted
 *   failed  it couldn't be reached: no connection, or the server had a problem
 */
export type NoteProblem = "closed" | "ended" | "failed";

/** What a failed load means, given what is already on screen. A quiet check that couldn't get through changes nothing. */
export function problemFrom(err: unknown, before: NoteProblem | null): NoteProblem {
  const refused = err instanceof NotesApiError && [400, 403, 404].includes(err.status);
  if (before === "closed" || before === "ended") return before;
  return refused ? "closed" : "failed";
}

const button = "sm:min-w-[9rem]";

/** What someone sees at the address of a note they can't open, signed in or not */
export default function NoteUnavailable({
  noteId,
  problem,
  onRetry,
  onRecheck,
  onBack,
}: {
  noteId: string;
  problem: NoteProblem;
  /** "Try again" */
  onRetry: () => void;
  /** Look again without showing it: they came back to this tab, perhaps after asking for access */
  onRecheck: () => void;
  /** To their own notes; not given when signed out */
  onBack?: () => void;
}) {
  const { user, isLoggedIn, logout } = useAuth();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const path = `/dashboard/notes/${noteId}`;

  const recheck = useRef(onRecheck);
  recheck.current = onRecheck;
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") recheck.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  if (problem === "failed") {
    return (
      <div className="flex min-h-[calc(100dvh-11rem)] flex-1 items-center justify-center">
        <EmptyState
          icon={WifiOff}
          title="Couldn't open this note"
          description="Check your connection and try again."
          action={
            <div className="flex items-center gap-2">
              <button type="button" onClick={onRetry} className={btnSecondary}>
                Try again
              </button>
              {onBack && (
                <button type="button" onClick={onBack} className={btnGhost}>
                  Back to my notes
                </button>
              )}
            </div>
          }
        />
      </div>
    );
  }

  const ended = problem === "ended";
  if (!isLoggedIn) {
    return (
      <LockedPage
        pathname={path}
        title={ended ? "This note is no longer open to everyone" : "You need access to this note"}
        blurb={
          ended
            ? "Its link was closed, or the note was deleted. If it was shared with your email, log in to open it."
            : "Log in or sign up with the email it was shared with. If it wasn't, ask whoever sent you the link."
        }
        actions={
          <>
            <Link href={withNext("/login", path)} className={`${modalButtonPrimary} ${button}`}>
              Log in
            </Link>
            <Link href={withNext("/signup", path)} className={`${modalButtonSecondary} ${button}`}>
              Create an account
            </Link>
          </>
        }
      />
    );
  }

  const switchAccount = async () => {
    setLeaving(true);
    await logout();
    router.replace(withNext("/login", path));
  };
  const you = <span className="break-words font-medium text-gray-700 dark:text-gray-200">{user?.email}</span>;
  return (
    <LockedPage
      pathname={path}
      title={ended ? "You no longer have access to this note" : "You don't have access to this note"}
      blurb={
        ended ? (
          <>Its owner stopped sharing it or deleted it. To open it again, ask them to share it with {you}.</>
        ) : (
          <>You&apos;re logged in as {you}. Ask its owner to share it with this email, or switch to the one they used.</>
        )
      }
      actions={
        <>
          <button type="button" onClick={onBack} className={`${modalButtonPrimary} ${button}`}>
            Back to my notes
          </button>
          <button type="button" onClick={() => void switchAccount()} disabled={leaving} className={`${modalButtonSecondary} ${button}`}>
            {leaving && <Loader2 size={14} className="animate-spin" />}
            Switch account
          </button>
        </>
      }
    />
  );
}
