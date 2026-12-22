"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getSessionDetails } from "@/services/quizzesService";
import { useAuth } from "@/contexts/AuthContext";
import { QuizSessionDetail } from "@/types/quiz";
import { Clock, FileQuestion, Hash, Users } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import {
  ResultsList,
  ResultsSkeleton,
  ResultsSummary,
  type ResultMark,
  type ResultRow,
} from "@/components/quizzes/LiveQuizResults";
import { btnPrimary, pageMain, pageContainer, sectionTitle } from "@/lib/ui";

export default function SessionDetailPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const params = useParams();
  const router = useRouter();
  const quizId = String(params?.quizId || "");
  const sessionId = String(params?.sessionId || "");

  const [session, setSession] = useState<QuizSessionDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoggedIn, authLoading, router]);

  useEffect(() => {
    if (!quizId || !sessionId) return;
    void (async () => {
      try {
        const res = await getSessionDetails(quizId, sessionId);
        if (res?.success) {
          setSession(res.session);
        } else {
          setError("Session not found");
        }
      } catch (err) {
        console.error("Failed to load session:", err);
        setError("Failed to load session");
      } finally {
        setLoading(false);
      }
    })();
  }, [quizId, sessionId]);

  const hostHref = `/dashboard/quizzes/host/${quizId}`;

  if (authLoading || loading) {
    return (
      <div className="flex flex-1 flex-col bg-transparent">
        <main className={pageMain}>
          <div className={pageContainer}>
            <div className="mb-4 flex items-center gap-3 sm:mb-6">
              <BackButton href={hostHref} label="Back to the quiz" />
              <div className="space-y-2">
                <div className="skeleton h-7 w-40 rounded sm:h-8" />
                <div className="skeleton h-3.5 w-56 rounded sm:hidden" />
              </div>
            </div>
            <ResultsSkeleton />
          </div>
        </main>
      </div>
    );
  }

  if (!isLoggedIn) return null;

  if (error || !session) {
    return (
      <div className="flex flex-1 flex-col bg-transparent">
        <main className={pageMain}>
          <div className={pageContainer}>
            <PageHeader title="Session" backHref={hostHref} />
            <EmptyState
              icon={FileQuestion}
              title={error || "Session not found"}
              description="It may have been removed, or the link is wrong."
              action={
                <button type="button" onClick={() => router.push(hostHref)} className={btnPrimary}>
                  Back to the quiz
                </button>
              }
            />
          </div>
        </main>
      </div>
    );
  }

  const endedDate = session.endedAt ? new Date(session.endedAt) : null;
  const formattedDate = endedDate
    ? endedDate.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
  const formattedTime = endedDate
    ? endedDate.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  let durationStr = "—";
  if (session.duration) {
    durationStr =
      session.duration < 60
        ? `${session.duration}s`
        : `${Math.floor(session.duration / 60)}m ${session.duration % 60}s`;
  }
  const when = endedDate ? `${formattedDate}, ${formattedTime}` : "";

  // Each player as a row of the shared results list, in the server's order (best first)
  const rows: ResultRow[] = session.leaderboard.map((entry) => {
    const total = session.totalQuestions || 1;
    const marks: ResultMark[] = Array.from({ length: total }, (_, i) => {
      const answer = entry.responses?.find((a) => a.questionId === session.questions[i]?.questionId);
      if (!answer) return "none";
      return answer.isCorrect ? "right" : "wrong";
    });
    const answers = session.questions.map((q) => {
      const a = entry.responses?.find((x) => x.questionId === q.questionId);
      return a ? { key: a.selectedOptionKey, isCorrect: a.isCorrect } : null;
    });
    return {
      id: entry.quizUserId,
      name: entry.participantName,
      avatar: entry.participantAvatar,
      score: entry.totalScore || 0,
      correct: entry.correctAnswers || 0,
      incorrect: entry.incorrectAnswers || 0,
      accuracy: entry.accuracy || 0,
      marks,
      answers,
    };
  });

  return (
    <div className="flex flex-1 flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <PageHeader
            title={`Session ${session.sessionNumber}`}
            subtitle={when ? `${session.title} · ${when}` : session.title}
            backHref={hostHref}
          />

          <ResultsSummary
            rows={rows}
            facts={[
              { icon: Users, label: "Participants", value: session.totalParticipants },
              { icon: Hash, label: "Questions", value: session.totalQuestions },
              { icon: Clock, label: "Duration", value: durationStr },
            ]}
          />

          <h2 className={`${sectionTitle} mb-3 mt-6 sm:mt-8`}>Results</h2>
          <ResultsList rows={rows} questions={session.questions} emptyText="Nobody answered in this session." />
        </div>
      </main>
    </div>
  );
}
