"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { getQuiz, leaderboard } from "@/services/quizzesService";
import {
  getSocket,
  joinQuizHostRoom,
  joinQuizRoom,
} from "@/services/socketClient";
import { Quiz, QuizLeaderboardEntry } from "@/types/quiz";
import { useAuth } from "@/contexts/AuthContext";
import { Activity, Hash, LayoutDashboard, MonitorPlay, Trophy, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import {
  ResultsList,
  ResultsSkeleton,
  ResultsSummary,
  type ResultMark,
  type ResultRow,
} from "@/components/quizzes/LiveQuizResults";
import { btnPrimary, btnSecondary, chip, chipTone, pageContainer, pageMain, sectionTitle } from "@/lib/ui";

export default function LeaderboardPage() {
  const params = useParams();
  const router = useRouter();
  const quizId = String(params?.quizId || "");
  const { user } = useAuth();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [board, setBoard] = useState<QuizLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Scroll to top on page load
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Function to fetch leaderboard data
  const fetchLeaderboard = React.useCallback(async () => {
    try {
      const b = await leaderboard(quizId);
      if (b?.success) {
        setBoard(b.leaderboard);
      }
    } catch (error) {
      console.error("Failed to update leaderboard:", error);
    }
  }, [quizId]);

  useEffect(() => {
    if (!quizId) return;

    (async () => {
      setLoading(true);
      setFailed(false);
      try {
        const [q, b] = await Promise.all([
          getQuiz(quizId),
          leaderboard(quizId),
        ]);

        if (q?.success) {
          setQuiz(q.quiz);
        }

        if (b?.success) setBoard(b.leaderboard);
        else setFailed(true);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    })();

    // Fallback polling only while the socket is down; live updates come over the socket
    pollingRef.current = setInterval(() => {
      if (!getSocket().connected) fetchLeaderboard();
    }, 5000);

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, [quizId, fetchLeaderboard, attempt]);

  useEffect(() => {
    if (!quizId) return;

    joinQuizRoom(quizId);
    joinQuizHostRoom(quizId);
    const s = getSocket();

    // Votes arrive in bursts while a question is open: refetch at most once a second
    let voteRefreshTimer: NodeJS.Timeout | null = null;
    const onVotes = () => {
      if (voteRefreshTimer) return;
      voteRefreshTimer = setTimeout(() => {
        voteRefreshTimer = null;
        fetchLeaderboard();
      }, 1000);
    };

    // Refresh leaderboard on various events
    s.on("votes:update", onVotes);
    s.on("question:timeup", fetchLeaderboard);
    s.on("question:pushed", fetchLeaderboard);
    s.on("quiz:ended", fetchLeaderboard);

    return () => {
      if (voteRefreshTimer) clearTimeout(voteRefreshTimer);
      s.off("votes:update", onVotes);
      s.off("question:timeup", fetchLeaderboard);
      s.off("question:pushed", fetchLeaderboard);
      s.off("quiz:ended", fetchLeaderboard);
    };
  }, [quizId, fetchLeaderboard]);

  const handleBackToHosted = () => {
    router.push(`/hosted/${quizId}`);
  };

  const handleBackToPortal = () => {
    router.push(`/dashboard/quizzes/host/${quizId}`);
  };

  const codeQuery = quiz?.joinCode ? `?code=${quiz.joinCode}` : "";
  const hostHref = `/dashboard/quizzes/host/${quizId}${codeQuery}`;
  const isOwner = !!user && quiz?.ownerUserId === user.userId;
  const questions = quiz?.questions ?? [];
  const live = quiz?.status === "active";

  // Highest score first; each player as a row of the shared results list
  const rows: ResultRow[] = board
    .slice()
    .sort((a, b) => (b.totalScore || 0) - (a.totalScore || 0))
    .map((entry) => {
      const correct = entry.correctAnswers || 0;
      const incorrect = entry.incorrectAnswers || 0;
      const total = questions.length || correct + incorrect || 1;
      const marks: ResultMark[] = Array.from({ length: total }, (_, i) => {
        const answer = entry.answers?.find((a) => a.questionId === questions[i]?.questionId);
        if (answer) return answer.isCorrect ? "right" : "wrong";
        // No answers list but counts: colour in order, right ones first
        if (i < correct + incorrect) return i < correct ? "right" : "wrong";
        return "none";
      });
      const answers = questions.map((q, idx) => {
        const a =
          entry.answers?.find((x) => x.questionId === q.questionId) ||
          (entry.answers && entry.answers.length === questions.length ? entry.answers[idx] : undefined);
        return a ? { key: a.selectedOptionKey, isCorrect: a.isCorrect, seconds: a.responseTimeSeconds } : null;
      });
      return {
        id: entry.quizUserId,
        name: entry.participantName,
        avatar: entry.participantAvatar,
        score: entry.totalScore || 0,
        correct,
        incorrect,
        accuracy: entry.accuracy || 0,
        deleted: !!entry.isDeleted,
        marks,
        answers,
      };
    });

  const people = `${board.length} participant${board.length !== 1 ? "s" : ""}`;
  const actions = isOwner && (
    <>
      <button type="button" onClick={handleBackToHosted} className={`${btnSecondary} max-sm:w-9 max-sm:px-0`} title="Control panel">
        <MonitorPlay className="h-4 w-4" />
        <span className="hidden sm:inline">Control panel</span>
      </button>
      <button type="button" onClick={handleBackToPortal} className={`${btnSecondary} max-sm:w-9 max-sm:px-0`} title="Portal">
        <LayoutDashboard className="h-4 w-4" />
        <span className="hidden sm:inline">Portal</span>
      </button>
    </>
  );

  return (
    <div className="flex flex-1 flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <PageHeader
            title="Leaderboard"
            subtitle={quiz?.title || "Quiz results"}
            wideSubtitle={quiz ? `${quiz.title} · ${people}` : undefined}
            backHref={hostHref}
            actions={actions || undefined}
          />

          {loading ? (
            <ResultsSkeleton />
          ) : failed ? (
            <EmptyState
              icon={Trophy}
              title="Couldn't load the results"
              description="Check your connection and try again."
              action={
                <button type="button" onClick={() => setAttempt((n) => n + 1)} className={btnPrimary}>
                  Try again
                </button>
              }
            />
          ) : (
            <>
              <ResultsSummary
                rows={rows}
                facts={[
                  { icon: Users, label: "Participants", value: board.length },
                  { icon: Hash, label: "Questions", value: questions.length },
                  {
                    icon: Activity,
                    label: "Status",
                    value: (
                      <span className={`${chip} ${live ? chipTone.green : chipTone.neutral}`}>
                        {live ? "Live" : "Finished"}
                      </span>
                    ),
                  },
                ]}
              />
              <h2 className={`${sectionTitle} mb-3 mt-6 sm:mt-8`}>Results</h2>
              <ResultsList rows={rows} questions={questions} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
