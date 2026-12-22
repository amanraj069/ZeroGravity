"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getQuiz,
  listParticipants,
  pushQuestion,
  endQuestion,
  endQuiz,
} from "@/services/quizzesService";
import {
  getSocket,
  joinQuizHostRoom,
  joinQuizRoom,
} from "@/services/socketClient";
import NextImage from "next/image";
import QRCode from "qrcode";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Quiz, QuizParticipant } from "@/types/quiz";
import { Check, CheckCircle2, Clock, Eye, FileQuestion, LayoutDashboard, ListOrdered, Play } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import { BackButton } from "@/components/BackButton";
import LiveQuizFrame from "@/components/quizzes/LiveQuizFrame";
import { btnPrimary, btnSecondary, btnSize, card, cardTitle, chip, chipTone, dangerTint, metaText } from "@/lib/ui";

export default function HostedQuizPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const params = useParams();
  const router = useRouter();
  const quizId = String(params?.quizId || "");

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [participants, setParticipants] = useState<QuizParticipant[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [voteCounts, setVoteCounts] = useState<Record<string, number>>({});
  const [isActive, setIsActive] = useState<boolean>(false);
  const [quizStatus, setQuizStatus] = useState<string>("");
  const [currentQuestionTimeLeft, setCurrentQuestionTimeLeft] =
    useState<number>(0);
  const [currentQuestionStartTime, setCurrentQuestionStartTime] =
    useState<Date | null>(null);
  const [currentQuestionTimeLimit, setCurrentQuestionTimeLimit] =
    useState<number>(0);
  const [isQuestionActive, setIsQuestionActive] = useState<boolean>(false);
  const [showCorrectAnswer, setShowCorrectAnswer] = useState<boolean>(false);
  const [isPresentationMode, setIsPresentationMode] = useState<boolean>(false);

  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  // Finish was pressed here: the "ended" event that follows must not pull us off to the portal
  const finishingRef = useRef(false);
  const [finishing, setFinishing] = useState(false);

  // The quiz as the server has it: on opening the page, after sending a question, and after every
  // reconnect, so a missed socket event never leaves the presenter a question behind
  const sync = useCallback(async () => {
    if (!quizId) return;
    try {
      const q = await getQuiz(quizId);
      if (q?.success) {
        setQuiz(q.quiz);
        setQuizStatus(q.quiz?.status || "");
        setIsActive(q.quiz?.status === "active");

        // If there's an active question, set it up
        if (q.quiz?.currentQuestionIndex >= 0) {
          const index = q.quiz.currentQuestionIndex;
          setCurrentIndex((shown) => {
            if (shown !== index) {
              setVoteCounts({});
              setShowCorrectAnswer(false);
            }
            return index;
          });

          // Check if question is still active based on timing
          if (
            q.quiz.currentQuestionStartTime &&
            q.quiz.currentQuestionTimeLimit
          ) {
            const startTime = new Date(q.quiz.currentQuestionStartTime);
            const timeLimit = q.quiz.currentQuestionTimeLimit;
            const elapsed = Math.floor(
              (new Date().getTime() - startTime.getTime()) / 1000,
            );
            const remaining = Math.max(0, timeLimit - elapsed);

            setCurrentQuestionStartTime(startTime);
            setCurrentQuestionTimeLimit(timeLimit);
            setCurrentQuestionTimeLeft(remaining);
            setIsQuestionActive(remaining > 0);
          }
        }
      }
      setLoadState("ready");
      const p = await listParticipants(quizId);
      if (p?.success) setParticipants(p.participants);
    } catch {
      setLoadState((state) => (state === "ready" ? state : "failed"));
    }
  }, [quizId]);

  useEffect(() => {
    sync();
  }, [sync]);

  useEffect(() => {
    if (!quizId) return;
    joinQuizRoom(quizId);
    joinQuizHostRoom(quizId);
    const s = getSocket();

    const onQuestion = (payload: {
      quizId: string;
      index: number;
      startTime?: string;
      timeLimit?: number;
    }) => {
      if (payload?.quizId !== quizId) return;
      setCurrentIndex(payload.index);
      setVoteCounts({});
      setIsQuestionActive(true);
      setShowCorrectAnswer(false);

      if (payload.startTime && payload.timeLimit) {
        setCurrentQuestionStartTime(new Date(payload.startTime));
        setCurrentQuestionTimeLimit(payload.timeLimit);
        const elapsed = Math.floor(
          (new Date().getTime() - new Date(payload.startTime).getTime()) / 1000,
        );
        const remaining = Math.max(0, payload.timeLimit - elapsed);
        setCurrentQuestionTimeLeft(remaining);
      }
    };

    const onVotes = (payload: {
      quizId: string;
      counts: Record<string, number>;
    }) => {
      if (payload?.quizId !== quizId) return;
      setVoteCounts(payload.counts || {});
    };

    const onQuestionTimeUp = async () => {
      setCurrentQuestionTimeLeft(0);
      setIsQuestionActive(false);

      // Fetch final vote counts and participants when question ends
      try {
        const p = await listParticipants(quizId);
        if (p?.success) setParticipants(p.participants);
      } catch (error) {
        console.error("Failed to fetch final results:", error);
      }
    };

    const onEnded = () => {
      if (finishingRef.current) return;
      setCurrentIndex(-1);
      setIsActive(false);
      setQuizStatus("published");
      router.push(`/dashboard/quizzes/host/${quizId}`);
    };

    s.on("question:pushed", onQuestion);
    s.on("votes:update", onVotes);
    s.on("question:timeup", onQuestionTimeUp);
    s.on("quiz:ended", onEnded);
    s.io.on("reconnect", sync);

    return () => {
      s.io.off("reconnect", sync);
      s.off("question:pushed", onQuestion);
      s.off("votes:update", onVotes);
      s.off("question:timeup", onQuestionTimeUp);
      s.off("quiz:ended", onEnded);
    };
  }, [quizId, router, sync]);

  // Timer for host display
  useEffect(() => {
    if (
      currentQuestionStartTime &&
      currentQuestionTimeLimit > 0 &&
      isQuestionActive
    ) {
      const timer = setInterval(() => {
        const elapsed = Math.floor(
          (new Date().getTime() - currentQuestionStartTime.getTime()) / 1000,
        );
        const remaining = Math.max(0, currentQuestionTimeLimit - elapsed);
        setCurrentQuestionTimeLeft(remaining);

        if (remaining === 0) {
          setIsQuestionActive(false);
        }
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [currentQuestionStartTime, currentQuestionTimeLimit, isQuestionActive]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoggedIn, authLoading, router]);

  const questions = useMemo(() => quiz?.questions || [], [quiz]);

  // The lobby shows the join link as a QR code, so people can scan it off a shared screen
  const joinCode = quiz?.joinCode || "";
  const [joinQr, setJoinQr] = useState<{ host: string; image: string } | null>(null);
  useEffect(() => {
    if (!joinCode) return;
    let alive = true;
    QRCode.toDataURL(`${window.location.origin}/joinQuiz?code=${joinCode}`, {
      width: 320,
      margin: 1,
      color: { dark: "#000000", light: "#FFFFFF" },
    })
      .then((image) => alive && setJoinQr({ host: window.location.host, image }))
      .catch(() => alive && setJoinQr({ host: window.location.host, image: "" }));
    return () => {
      alive = false;
    };
  }, [joinCode]);

  if (authLoading) {
    return (
      <ZeroGravityLoading
        title="Authenticating"
        subtitle="Verifying your cosmic credentials..."
      />
    );
  }

  if (!isLoggedIn) {
    return null; // Will redirect to login
  }

  const currentQuestion = currentIndex >= 0 ? questions[currentIndex] : null;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(1, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleStopQuestion = async () => {
    const r = await endQuestion(quizId).catch(() => null);
    if (!r?.success) {
      showToast("Couldn't end the question. Try again.", "error");
    } else {
      setCurrentQuestionTimeLeft(0);
      setIsQuestionActive(false);

      // We keep the current index so the host can show the correct answer
      // and see the histogram. The host will have to manually click "End Quiz".

      const p = await listParticipants(quizId);
      if (p?.success) setParticipants(p.participants);
    }
  };

  const handlePushNext = async () => {
    const nextIndex = currentIndex + 1;
    if (nextIndex >= questions.length) return;

    const r = await pushQuestion(quizId, nextIndex).catch(() => null);
    if (!r?.success) {
      showToast("Couldn't send the next question. Try again.", "error");
    } else if (!getSocket().connected) {
      sync();
    }
  };

  // The last question is done: close the quiz for everyone, which saves the results, then show them
  const handleFinish = async () => {
    if (finishing) return;
    finishingRef.current = true;
    setFinishing(true);
    const r = await endQuiz(quizId).catch(() => null);
    // "Not active": the time limit ended it first, and the results are there all the same
    if (r?.success || r?.message === "Quiz is not active") {
      router.push(`/leaderboard/${quizId}`);
      return;
    }
    finishingRef.current = false;
    setFinishing(false);
    showToast("Couldn't finish the quiz. Try again.", "error");
  };

  const handleViewLeaderboard = () => {
    router.push(`/leaderboard/${quizId}`);
  };

  const handleBackToPortal = () => {
    router.push(`/dashboard/quizzes/host/${quizId}`);
  };

  const frame = (content: React.ReactNode) => <LiveQuizFrame fit>{content}</LiveQuizFrame>;

  const stateCard = (node: React.ReactNode) => (
    <div className={`${card} zg-rise flex flex-1 flex-col items-center justify-center px-4 py-10`}>{node}</div>
  );

  if (!quiz && loadState === "loading") {
    return <ZeroGravityLoading title="Opening the quiz" subtitle="Getting your presenter screen ready..." />;
  }

  if (!quiz && loadState === "failed") {
    return frame(
      stateCard(
        <EmptyState
          icon={FileQuestion}
          title="Couldn't load this quiz"
          description="Check your connection and try again."
          action={
            <button
              type="button"
              onClick={() => {
                setLoadState("loading");
                sync();
              }}
              className={btnPrimary}
            >
              Try again
            </button>
          }
        />,
      ),
    );
  }

  if (!quiz) {
    return frame(
      stateCard(
        <EmptyState
          icon={FileQuestion}
          title="Quiz not found"
          description="It may have been deleted, or the link is wrong."
          action={
            <button type="button" onClick={handleBackToPortal} className={btnPrimary}>
              Back to portal
            </button>
          }
        />,
      ),
    );
  }

  const totalVotes = Object.values(voteCounts).reduce((sum, c) => sum + (c as number), 0);
  const people = `${participants.length} ${participants.length === 1 ? "person" : "people"}`;
  // On phones the buttons keep to icons so the title keeps its room
  const iconOnPhone = "max-sm:w-9 max-sm:px-0";

  // A player as their avatar, or their initial when they picked none
  const face = (p: QuizParticipant, size: string) =>
    p.participantAvatar ? (
      <span className={`block shrink-0 overflow-hidden rounded-full ${size}`}>
        <NextImage
          src={`/quiz/avatars/${p.participantAvatar}`}
          alt=""
          width={64}
          height={64}
          className="h-full w-full scale-110 object-cover"
        />
      </span>
    ) : (
      <span
        className={`flex shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-600 dark:bg-white/[0.06] dark:text-gray-300 ${size}`}
      >
        {p.participantName?.charAt(0)?.toUpperCase() || "?"}
      </span>
    );

  // Numbers beside the main card: one card of rows, label left and value right
  const rows = (items: Array<[string, React.ReactNode]>) => (
    <div className={`${card} zg-rise divide-y divide-gray-100 dark:divide-white/[0.06]`} style={{ animationDelay: "60ms" }}>
      {items.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
          <span className="text-sm font-medium tabular-nums text-gray-900 dark:text-white">{value}</span>
        </div>
      ))}
    </div>
  );

  // Everyone who has joined; it takes the rest of the side column and scrolls inside
  const room = (
    <div className={`${card} zg-rise flex min-h-0 flex-col p-4 sm:p-5 lg:min-h-[8.5rem] lg:flex-1`} style={{ animationDelay: "120ms" }}>
      <div className="flex items-center justify-between gap-3">
        <h3 className={cardTitle}>In the room</h3>
        <span className={`${metaText} tabular-nums`}>{participants.length}</span>
      </div>
      {participants.length > 0 ? (
        <ul className="mt-3 grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-x-3 gap-y-2.5 overflow-y-auto">
          {participants.map((p) => (
            <li key={p.quizUserId} className="flex min-w-0 items-center gap-2">
              {face(p, "h-7 w-7")}
              <span className="truncate text-sm text-gray-700 dark:text-gray-300">{p.participantName}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${metaText} mt-2`}>No one has joined yet.</p>
      )}
    </div>
  );

  // Title row: back and the quiz; presentation switch, portal and leaderboard on the right
  const titleRow = (
    <div className="mb-4 flex shrink-0 items-center justify-between gap-3 sm:mb-6 sm:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <BackButton onClick={handleBackToPortal} label="Back to portal" />
        <h1 className="truncate text-[22px] font-light text-black dark:text-white sm:text-3xl">{quiz.title}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => setIsPresentationMode(!isPresentationMode)}
          aria-pressed={isPresentationMode}
          title="Presentation: hide the votes on a shared screen"
          className={`${btnSecondary} max-sm:px-2.5`}
        >
          <span
            className={`relative h-4 w-7 shrink-0 rounded-full transition-colors duration-200 ${
              isPresentationMode ? "bg-emerald-500" : "bg-gray-200 dark:bg-white/15"
            }`}
            aria-hidden="true"
          >
            <span
              className={`absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                isPresentationMode ? "translate-x-3" : ""
              }`}
            />
          </span>
          <span className="hidden sm:inline">Presentation</span>
        </button>
        <button type="button" onClick={handleBackToPortal} className={`${btnSecondary} ${iconOnPhone}`} title="Portal">
          <LayoutDashboard className="h-4 w-4" />
          <span className="hidden sm:inline">Portal</span>
        </button>
        <button type="button" onClick={handleViewLeaderboard} className={`${btnSecondary} ${iconOnPhone}`} title="Leaderboard">
          <ListOrdered className="h-4 w-4" />
          <span className="hidden sm:inline">Leaderboard</span>
        </button>
      </div>
    </div>
  );

  // The two-column bento every live state shares: the main card, and a side column from 1024px
  const bento = (main: React.ReactNode, side: React.ReactNode) => (
    <div className="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)] lg:gap-4">
      {main}
      <div className="flex min-h-0 flex-col gap-3 lg:gap-4 lg:overflow-y-auto">{side}</div>
    </div>
  );

  const inLobby = currentIndex === -1 && isActive && quizStatus !== "ended";

  // The lobby: the join code large enough to read off a projector, and a QR code beside it
  const lobby = bento(
    <div className={`${card} zg-rise flex flex-col items-center justify-center gap-8 px-6 py-10 text-center sm:px-10 lg:flex-row lg:gap-14 lg:text-left`}>
      {joinQr?.image && (
        // A data URL made on this page: next/image has nothing to optimise
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={joinQr.image}
          alt="QR code that opens the join page"
          className="h-44 w-44 shrink-0 rounded-xl border border-gray-200 bg-white p-2 dark:border-white/10 sm:h-56 sm:w-56"
        />
      )}
      <div className="min-w-0">
        <p className="text-sm text-gray-600 dark:text-gray-400 sm:text-base">
          Go to <span className="font-medium text-gray-900 dark:text-white">{joinQr?.host || "this site"}/joinQuiz</span> and enter
        </p>
        <p className="mt-3 font-mono text-5xl font-light tracking-[0.2em] text-gray-900 dark:text-white sm:text-7xl">
          {joinCode || "------"}
        </p>
        <p className={`${metaText} mt-4 sm:text-sm`}>Or scan the code with a phone camera.</p>
      </div>
    </div>,
    <>
      <div className={`${card} zg-rise p-4 sm:p-5`}>
        <h3 className={cardTitle}>Ready when you are</h3>
        <p className={`${metaText} mt-1 leading-relaxed`}>
          {participants.length > 0
            ? `${people} waiting. They all see the first question the moment you send it.`
            : "Share the code. Players appear in the room as they join."}
        </p>
        <button type="button" onClick={handlePushNext} className={`${btnPrimary} mt-4 w-full`}>
          <Play className="h-4 w-4" />
          Send first question
        </button>
      </div>
      {rows([
        ["Participants", participants.length],
        ["Questions", questions.length],
      ])}
      {room}
    </>,
  );

  let live: React.ReactNode = null;
  if (currentQuestion) {
    const limit = currentQuestionTimeLimit || currentQuestion.timeLimitSeconds || 0;
    const left = Math.max(0, Math.min(1, limit > 0 ? currentQuestionTimeLeft / limit : 0));
    const urgent = isQuestionActive && currentQuestionTimeLeft <= 10;
    const soon = isQuestionActive && currentQuestionTimeLeft <= 30;
    const ring = urgent ? "text-red-500" : soon ? "text-amber-500" : "text-gray-900 dark:text-white";
    const R = 44;
    const C = 2 * Math.PI * R;
    const hasNext = currentIndex + 1 < questions.length;

    live = bento(
      /* The open question, then every option as a bar that fills with its share of the votes */
      <div className={`${card} zg-rise flex min-h-0 flex-col overflow-hidden`}>
        <div className="shrink-0 border-b border-gray-100 p-4 dark:border-white/[0.06] sm:p-6">
          <p className={`${metaText} tabular-nums sm:text-sm`}>
            Question {currentIndex + 1} of {questions.length}
          </p>
          <h2 className="mt-1.5 text-lg font-normal leading-snug text-gray-900 dark:text-white sm:text-xl lg:text-2xl">
            {currentQuestion.text}
          </h2>
        </div>
        <ul className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-4 sm:gap-3 sm:p-6">
          {currentQuestion.options.map((option) => {
            const count = voteCounts[option.key] || 0;
            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
            const correct = showCorrectAnswer && option.isCorrect;
            return (
              <li
                key={option.key}
                className={`relative flex min-h-14 flex-1 overflow-hidden rounded-xl border transition-colors duration-300 lg:max-h-32 ${
                  correct ? "border-green-300 dark:border-green-500/40" : "border-gray-200 dark:border-white/10"
                }`}
              >
                {!isPresentationMode && (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 transition-[width,background-color] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] ${
                      correct ? "bg-green-100 dark:bg-green-500/15" : "bg-gray-100 dark:bg-white/[0.07]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                )}
                <div className="relative flex w-full items-center gap-3 px-3 py-2.5 sm:gap-4 sm:px-4">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold transition-colors duration-300 sm:h-9 sm:w-9 ${
                      correct
                        ? "border-green-500 bg-green-500 text-white"
                        : "border-gray-200 bg-white text-gray-700 dark:border-white/10 dark:bg-[#131313] dark:text-gray-200"
                    }`}
                  >
                    {option.key}
                  </span>
                  <span
                    className={`min-w-0 flex-1 text-[15px] leading-snug sm:text-base lg:text-lg ${
                      correct ? "font-medium text-green-800 dark:text-green-300" : "text-gray-800 dark:text-gray-200"
                    }`}
                  >
                    {option.text}
                  </span>
                  {correct && <Check className="h-5 w-5 shrink-0 text-green-600 dark:text-green-400" aria-label="Correct answer" />}
                  {!isPresentationMode && (
                    <span className="w-12 shrink-0 text-right sm:w-14">
                      <span className="block text-lg font-semibold tabular-nums text-gray-900 dark:text-white sm:text-xl">{count}</span>
                      <span className={`${metaText} block tabular-nums`}>{pct}%</span>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>,
      <>
        {/* The countdown and what to do next */}
        <div className={`${card} zg-rise flex flex-col p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-3">
            <h3 className={cardTitle}>Time left</h3>
            <span className={`${chip} ${isQuestionActive ? chipTone.green : chipTone.neutral}`}>
              {isQuestionActive ? "Live" : "Answers closed"}
            </span>
          </div>
          <div className="relative mx-auto my-4 h-32 w-32 sm:h-36 sm:w-36">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="5" className="stroke-gray-100 dark:stroke-white/[0.07]" />
              {left > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={R}
                  fill="none"
                  strokeWidth="5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - left)}
                  className={`${ring} transition-[stroke-dashoffset] duration-1000 ease-linear`}
                />
              )}
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center" aria-label="Time left">
              <span
                className={`text-3xl font-light tabular-nums ${
                  urgent ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-white"
                }`}
              >
                {formatTime(currentQuestionTimeLeft)}
              </span>
              <span className={metaText}>{isQuestionActive ? `of ${formatTime(limit)}` : "Time's up"}</span>
            </span>
          </div>
          <div className="grid gap-2">
            {isQuestionActive ? (
              <button type="button" onClick={handleStopQuestion} className={`${btnSize} ${dangerTint} w-full`}>
                Stop answers
              </button>
            ) : (
              <>
                {!showCorrectAnswer && (
                  <button type="button" onClick={() => setShowCorrectAnswer(true)} className={`${btnSecondary} w-full`}>
                    <Eye className="h-4 w-4" />
                    Show answer
                  </button>
                )}
                {hasNext ? (
                  <button type="button" onClick={handlePushNext} className={`${btnPrimary} w-full`}>
                    Next question
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinish}
                    disabled={finishing}
                    className={`${btnPrimary} w-full`}
                  >
                    {finishing ? "Finishing..." : "Finish"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {rows([
          ["Answered", participants.length > 0 ? `${totalVotes} of ${participants.length}` : totalVotes],
          [isQuestionActive ? "Still answering" : "Didn't answer", Math.max(0, participants.length - totalVotes)],
          ["Questions left", Math.max(0, questions.length - currentIndex - 1)],
        ])}
        {room}
      </>,
    );
  }

  return frame(
    <>
      {titleRow}
      {inLobby
        ? lobby
        : live ??
          (quizStatus === "ended"
            ? stateCard(
                <EmptyState
                  icon={CheckCircle2}
                  title="Quiz complete"
                  description="Every question is done. See the final standings on the leaderboard."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={handleViewLeaderboard} className={btnPrimary}>
                        View leaderboard
                      </button>
                      <button type="button" onClick={handleBackToPortal} className={btnSecondary}>
                        Back to portal
                      </button>
                    </div>
                  }
                />,
              )
            : !isActive
              ? stateCard(
                  <EmptyState
                    icon={Clock}
                    title="Quiz not started"
                    description="Start the quiz from the portal, then run it from here."
                    action={
                      <button type="button" onClick={handleBackToPortal} className={btnPrimary}>
                        Back to portal
                      </button>
                    }
                  />,
                )
              : lobby)}
    </>,
  );
}
