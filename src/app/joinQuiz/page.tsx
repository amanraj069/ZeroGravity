"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import NextImage from "next/image";
import {
  joinQuiz,
  submitAnswer,
  getCurrentQuestion,
  obfuscate,
  deobfuscate,
  leaveQuiz,
  listParticipantsPublic,
  getQuizPublicInfo,
} from "@/services/quizzesService";
import { QuizParticipant } from "@/types/quiz";
import { getSocket, joinQuizRoom } from "@/services/socketClient";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { QuizQuestion } from "@/services/quizzesService";
import { useNavigation } from "@/contexts/NavigationContext";
import { useToast } from "@/contexts/ToastContext";
import PageHeader from "@/components/PageHeader";
import LiveQuizFrame from "@/components/quizzes/LiveQuizFrame";
import EmptyState from "@/components/ui/EmptyState";
import {
  Check,
  CheckCircle2,
  Clock,
  LogOut,
  UserRound,
  UserX,
  Users,
} from "lucide-react";
import {
  btnPrimary,
  btnSize,
  card,
  cardTitle,
  chip,
  chipTone,
  dangerTint,
  field,
  fieldLabel,
  metaText,
} from "@/lib/ui";

/**
 * The 25 avatars, a 5 by 5 grid, ordered so it reads as a mix: the seven animals in a diamond round
 * the owl in the middle, no two orange or red ones side by side, girls and boys and skin tones spread
 * out. 1 to 12 are the original drawings (PNG; 9 and 12 stay on disk for past results but are no
 * longer offered), 13 up are SVGs drawn to match them.
 */
const AVATARS = [
  19, 14, 21, 13, 6, 15, 23, 5, 20, 24, 26, 3, 27, 2, 18, 16, 4, 25, 8, 17, 1,
  11, 10, 7, 22,
].map((n) => `Avatar${n}.${n <= 12 ? "png" : "svg"}`);
const avatarLabel = (file: string) =>
  `Avatar ${file.replace(/\.(png|svg)$/, "")}`;

function JoinQuizContent() {
  const search = useSearchParams();
  const { goBack } = useNavigation();
  const { showDialog, showToast } = useToast();
  const prefill = search.get("code") || "";
  const [joinCode, setJoinCode] = useState(prefill);
  const [name, setName] = useState<string>("");
  const [selectedAvatar, setSelectedAvatar] = useState<string>("");
  const [showAvatarError, setShowAvatarError] = useState<boolean>(false);
  const [mounted, setMounted] = useState(false);

  const STORAGE_KEY = "zg_current_quiz";
  const REJOIN_TOKEN_KEY = "zg_quiz_rejoin_token";
  const [rejoinToken, setRejoinToken] = useState<string>("");
  const [savedJoinCode, setSavedJoinCode] = useState<string>("");
  const [savedName, setSavedName] = useState<string>("");
  const [joined, setJoined] = useState<{
    quizId: string;
    quizUserId: string;
  } | null>(null);
  const [participants, setParticipants] = useState<QuizParticipant[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion | null>(
    null,
  );
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(-1);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [hasAnswered, setHasAnswered] = useState<boolean>(false);
  const [isTimeUp, setIsTimeUp] = useState<boolean>(false);
  const [stoppedByHost, setStoppedByHost] = useState<boolean>(false);
  const [picked, setPicked] = useState<{
    questionId: string;
    key: string;
  } | null>(null);
  const [showQuizEnded, setShowQuizEnded] = useState<boolean>(false);
  const [showKickedOut, setShowKickedOut] = useState<boolean>(false);
  const [serverStartTime, setServerStartTime] = useState<Date | null>(null);
  const [serverTimeLimit, setServerTimeLimit] = useState<number>(0);
  // When this session was picked up again from storage. A ref: the socket handlers below are set up
  // once per join and must see the current value.
  const restoredAtRef = useRef(0);
  const [joining, setJoining] = useState(false);
  // The question on screen, for answers and reconnects that come back after it changed
  const questionRef = useRef<QuizQuestion | null>(null);
  questionRef.current = currentQuestion;
  const [quizTitle, setQuizTitle] = useState<string>("");
  const [totalQuestions, setTotalQuestions] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Function to generate consistent colors for avatars
  const getAvatarColor = (name: string) => {
    const colors = [
      "bg-pink-400",
      "bg-orange-400",
      "bg-red-400",
      "bg-emerald-400",
      "bg-blue-400",
      "bg-green-400",
      "bg-yellow-400",
      "bg-teal-400",
      "bg-cyan-400",
      "bg-teal-400",
      "bg-lime-400",
      "bg-rose-400",
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  // Handle hydration-safe initialization
  useEffect(() => {
    setMounted(true);

    // Initialize name from localStorage
    try {
      const o = localStorage.getItem("zg_name_obf");
      if (o) {
        const decodedName = deobfuscate(o);
        setName(decodedName);
        setSavedName(decodedName);
      }
    } catch {
      // Ignore errors
    }

    // Initialize join code from localStorage for quick rejoin
    try {
      const savedJoinCode = localStorage.getItem("zg_join_code");
      if (savedJoinCode) {
        setSavedJoinCode(savedJoinCode.toUpperCase());
        setJoinCode((prev) =>
          prev && prev.trim() ? prev : savedJoinCode.toUpperCase(),
        );
      }
    } catch {
      // Ignore errors
    }

    // Initialize avatar from localStorage
    try {
      const savedAvatar = localStorage.getItem("zg_avatar");
      if (savedAvatar) {
        setSelectedAvatar(savedAvatar);
      }
    } catch {
      // Ignore errors
    }

    // Initialize joined state from localStorage
    try {
      const saved = localStorage.getItem("zg_current_quiz");
      if (saved) {
        const parsed = JSON.parse(saved);
        // A link to another quiz wins over the one left open last time
        const savedCode = localStorage.getItem("zg_join_code")?.toUpperCase();
        const otherQuiz = !!prefill && !!savedCode && prefill.trim().toUpperCase() !== savedCode;
        if (parsed?.quizId && parsed?.quizUserId && !otherQuiz) {
          setJoined(parsed);
          restoredAtRef.current = Date.now();
        }
      }
    } catch {
      // Ignore errors
    }

    // Initialize rejoin token for resume flow
    try {
      const savedRejoinToken = localStorage.getItem(REJOIN_TOKEN_KEY);
      if (savedRejoinToken) {
        setRejoinToken(savedRejoinToken);
      }
    } catch {
      // Ignore errors
    }
    // Once, on opening the page: the code in the address is only a starting point
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clear avatar error when avatar is selected
  useEffect(() => {
    if (selectedAvatar) {
      setShowAvatarError(false);
      // Immediately save to localStorage when avatar is selected
      try {
        localStorage.setItem("zg_avatar", selectedAvatar);
      } catch {
        // Ignore errors
      }
    }
  }, [selectedAvatar]);

  useEffect(() => {
    if (!joined?.quizId) return;
    joinQuizRoom(joined.quizId);
    const s = getSocket();
    const onQuestion = (payload: {
      quizId: string;
      question: QuizQuestion;
      index?: number;
      startTime?: string;
      timeLimit?: number;
    }) => {
      if (payload?.quizId !== joined.quizId) return;
      setCurrentQuestion(payload.question);
      setCurrentQuestionIndex(payload.index ?? -1);
      setHasAnswered(false);
      setIsTimeUp(false);
      setStoppedByHost(false);

      if (payload.startTime && payload.timeLimit) {
        setServerStartTime(new Date(payload.startTime));
        setServerTimeLimit(payload.timeLimit);
        // Calculate initial remaining time
        const elapsed = Math.floor(
          (new Date().getTime() - new Date(payload.startTime).getTime()) / 1000,
        );
        const remaining = Math.max(0, payload.timeLimit - elapsed);
        setTimeLeft(remaining);
      } else {
        // Fallback to client-side timer
        setTimeLeft(payload.question.timeLimitSeconds);
        setServerStartTime(null);
        setServerTimeLimit(0);
      }
    };
    const onQuestionTimeUp = (payload?: { stoppedByHost?: boolean }) => {
      setIsTimeUp(true);
      setStoppedByHost(payload?.stoppedByHost || false);
      setTimeLeft(0);
    };
    const onEnded = () => {
      setCurrentQuestion(null);
      setShowQuizEnded(true);
      setHasAnswered(false);
      setIsTimeUp(false);
      setStoppedByHost(false);
      setTimeLeft(0);
      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
    };
    const onKickedOut = (payload: {
      quizId: string;
      quizUserId: string;
      participantName: string;
    }) => {
      if (
        payload?.quizId !== joined.quizId ||
        payload?.quizUserId !== joined.quizUserId
      )
        return;

      // Don't show kicked out message immediately after restoring session
      // Give some time for the session to stabilize (only for the first few seconds)
      if (Date.now() - restoredAtRef.current < 3000) return;

      setCurrentQuestion(null);
      setShowKickedOut(true);
      setHasAnswered(false);
      setIsTimeUp(false);
      setTimeLeft(0);
      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
    };
    const onParticipantsCleared = (payload: { quizId: string }) => {
      if (payload?.quizId !== joined.quizId) return;

      // When admin clears all participants, always show kicked out message
      setCurrentQuestion(null);
      setShowKickedOut(true);
      setHasAnswered(false);
      setIsTimeUp(false);
      setTimeLeft(0);
      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
    };
    s.on("question:pushed", onQuestion);
    s.on("question:timeup", onQuestionTimeUp);
    s.on("quiz:ended", onEnded);
    s.on("participant:left", onKickedOut);
    s.on("participants:cleared", onParticipantsCleared);

    // Listen for new participants joining
    const onParticipantJoined = (payload: {
      quizId: string;
      participant: QuizParticipant;
    }) => {
      if (payload?.quizId !== joined.quizId) return;
      setParticipants((prev) => {
        // Check if participant already exists to avoid duplicates
        const exists = prev.find(
          (p) => p.quizUserId === payload.participant.quizUserId,
        );
        if (exists) return prev;
        return [...prev, payload.participant];
      });
    };
    s.on("participant:joined", onParticipantJoined);

    // Listen for participants leaving/being removed
    const onParticipantRemoved = (payload: {
      quizId: string;
      quizUserId: string;
    }) => {
      if (payload?.quizId !== joined.quizId) return;
      // Remove the participant from the list (unless it's the current user, which is handled by onKickedOut)
      if (payload.quizUserId !== joined.quizUserId) {
        setParticipants((prev) =>
          prev.filter((p) => p.quizUserId !== payload.quizUserId),
        );
      }
    };
    // participant:left is used for both kicked out notification and updating participant list
    s.on("participant:left", onParticipantRemoved);

    // Catch up over HTTP: on mount in case we refreshed mid-question, and on every reconnect, since
    // whatever the host sent while we were offline never arrived
    const catchUp = async () => {
      const invalidateLocalSession = () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {}
        setJoined(null);
        setCurrentQuestion(null);
        setHasAnswered(false);
        setIsTimeUp(false);
        setStoppedByHost(false);
        setTimeLeft(0);
        setShowQuizEnded(false);
        setShowKickedOut(false);
      };

      const before = questionRef.current;
      let cur: Awaited<ReturnType<typeof getCurrentQuestion>>;
      try {
        cur = await getCurrentQuestion(joined.quizId, joined.quizUserId);
      } catch {
        return; // Offline: the next reconnect tries again
      }
      // A question was open and now there is none: the quiz ended while we were away
      if (before && (cur?.message === "Participant not in quiz" || (cur?.success && cur.index < 0))) {
        onEnded();
        return;
      }
      if (!cur?.success) {
        if (cur?.message === "Participant not in quiz") {
          invalidateLocalSession();
          return;
        }
      }

      if (cur?.success && cur.index >= 0) {
        setCurrentQuestion(cur.question);
        setCurrentQuestionIndex(cur.index);
        // Set hasAnswered and isTimeUp based on server response
        setHasAnswered(cur.hasAnswered || false);
        setIsTimeUp(cur.isTimeUp || false);

        if (cur.startTime && cur.timeLimit && cur.remainingTime !== undefined) {
          setServerStartTime(new Date(cur.startTime));
          setServerTimeLimit(cur.timeLimit);
          // If time is up, set to 0, otherwise use server's remaining time
          setTimeLeft(cur.isTimeUp ? 0 : cur.remainingTime);
        } else {
          // Fallback to client-side timer
          setTimeLeft(cur.isTimeUp ? 0 : cur.question.timeLimitSeconds);
          setServerStartTime(null);
          setServerTimeLimit(0);
        }
      }

      // Fetch initial participants list and quiz info
      try {
        const p = await listParticipantsPublic(
          joined.quizId,
          joined.quizUserId,
        );
        if (p?.success && p.participants) {
          setParticipants(p.participants);

          // Hard guard: if the server no longer has this session's user in the quiz, the local
          // session is stale: send them back to the join entry. The server answers that
          // directly (isMember). Only an older server, which does not, is judged by the list,
          // and then only when the list is known to be the whole room.
          const inList = p.participants.some(
            (participant: QuizParticipant) =>
              participant.quizUserId === joined.quizUserId,
          );
          const listIsComplete = p.pagination?.hasNext !== true;
          const isCurrentUserInQuiz =
            typeof p.isMember === "boolean"
              ? p.isMember
              : inList || !listIsComplete;

          if (!isCurrentUserInQuiz) {
            invalidateLocalSession();
            return;
          }
        }
      } catch (error) {
        console.error("Failed to fetch participants:", error);
      }

      // Fetch quiz metadata
      try {
        const quizData = await getQuizPublicInfo(joined.quizId);
        if (quizData?.success && quizData.quiz) {
          setQuizTitle(quizData.quiz.title || "Quiz");
          setTotalQuestions(quizData.quiz.questions?.length || 0);
        }
      } catch (error) {
        console.error("Failed to fetch quiz data:", error);
      }
    };
    catchUp();
    s.io.on("reconnect", catchUp);
    return () => {
      s.io.off("reconnect", catchUp);
      s.off("question:pushed", onQuestion);
      s.off("question:timeup", onQuestionTimeUp);
      s.off("quiz:ended", onEnded);
      s.off("participant:left", onKickedOut);
      s.off("participant:left", onParticipantRemoved);
      s.off("participants:cleared", onParticipantsCleared);
      s.off("participant:joined", onParticipantJoined);
    };
  }, [joined]);

  useEffect(() => {
    if (!currentQuestion) return;
    // Don't start timer if already time up
    if (isTimeUp) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      if (serverStartTime && serverTimeLimit > 0) {
        // Use server-side timer synchronization
        const elapsed = Math.floor(
          (new Date().getTime() - serverStartTime.getTime()) / 1000,
        );
        const remaining = Math.max(0, serverTimeLimit - elapsed);
        setTimeLeft(remaining);

        if (remaining === 0) {
          setIsTimeUp(true);
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
        }
      } else {
        // Fallback to client-side timer
        setTimeLeft((t) => {
          const newTime = Math.max(0, t - 1);
          if (newTime === 0) {
            setIsTimeUp(true);
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }
          }
          return newTime;
        });
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentQuestion, serverStartTime, serverTimeLimit, isTimeUp]);

  const normalizedJoinCode = joinCode.trim().toUpperCase();
  const normalizedName = name.trim();
  const canUseRejoinFlow = Boolean(
    rejoinToken &&
    savedJoinCode &&
    savedName &&
    normalizedJoinCode === savedJoinCode &&
    normalizedName === savedName,
  );

  const handleJoin = async () => {
    if (!joinCode || !name) return;

    if (!selectedAvatar) {
      setShowAvatarError(true);
      return;
    }

    if (joining) return;
    setShowAvatarError(false);
    setJoining(true);
    let res: Awaited<ReturnType<typeof joinQuiz>>;
    try {
      res = await joinQuiz(
        normalizedJoinCode,
        normalizedName,
        selectedAvatar,
        canUseRejoinFlow ? rejoinToken : undefined,
      );
    } catch {
      showToast("Couldn't join the quiz. Check your connection and try again.", "error");
      return;
    } finally {
      setJoining(false);
    }
    if (res?.success) {
      setJoined({ quizId: res.quizId, quizUserId: res.quizUserId });
      restoredAtRef.current = 0; // This is a fresh join, not a restored session
      try {
        if (res.rejoinToken) {
          setRejoinToken(res.rejoinToken);
          localStorage.setItem(REJOIN_TOKEN_KEY, res.rejoinToken);
        }
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ quizId: res.quizId, quizUserId: res.quizUserId }),
        );
        localStorage.setItem("zg_join_code", joinCode.trim().toUpperCase());
        localStorage.setItem("zg_name_obf", obfuscate(name.trim()));
        localStorage.setItem("zg_avatar", selectedAvatar);
      } catch {}
    } else {
      showToast(res?.message || "Couldn't join the quiz", "error");
    }
  };

  const sendAnswer = async (key: string) => {
    if (
      !joined ||
      !currentQuestion ||
      !currentQuestion.questionId ||
      hasAnswered ||
      isTimeUp
    )
      return;

    const questionId = currentQuestion.questionId;
    setHasAnswered(true);
    setPicked({ questionId, key });

    // It never reached the host: say so, and let them tap again (unless the quiz has moved on)
    const notSent = () => {
      if (questionRef.current?.questionId !== questionId) return;
      setHasAnswered(false);
      setPicked(null);
      showToast("Your answer didn't go through. Tap it again.", "error");
    };

    try {
      const result = await submitAnswer(
        joined.quizId,
        {
          quizUserId: joined.quizUserId,
          questionId,
          selectedOptionKey: key,
          timeLeftSeconds: timeLeft,
        },
        rejoinToken,
      );
      if (!result?.success) {
        // If time is up on server side, don't revert - the answer window has closed
        if (/time|no longer accepting/i.test(result?.message || "")) {
          if (questionRef.current?.questionId === questionId) {
            // The tap came too late to count, so it mustn't read as "Answer in"
            setHasAnswered(false);
            setPicked(null);
            setIsTimeUp(true);
          }
        } else {
          notSent();
        }
      }
    } catch {
      notSent();
    }
  };

  const handleExit = async () => {
    // Don't show confirmation dialog if user is already kicked out
    if (showKickedOut) {
      // User is already kicked out, just go back without confirmation
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
      goBack();
      return;
    }

    const confirmExit = await showDialog({
      title: "Leave this quiz?",
      message:
        "Rejoin with the same code while it's live and your score picks up where you left off.",
      confirmLabel: "Leave quiz",
      cancelLabel: "Stay",
      variant: "danger",
      icon: "warning",
    });
    if (confirmExit) {
      // If we're currently in a quiz, attempt to remove from backend
      if (joined?.quizId && joined?.quizUserId) {
        try {
          await leaveQuiz(joined.quizId, joined.quizUserId, rejoinToken);
        } catch (error) {
          console.error("Failed to leave quiz on backend:", error);
          // Continue with local cleanup even if backend call fails
        }
      }

      try {
        // Clear active session only; keep profile data for quick rejoin
        localStorage.removeItem(STORAGE_KEY);
      } catch {}

      // Reset all state to take user back to entry screen
      setJoined(null);
      setCurrentQuestion(null);
      setShowQuizEnded(false);
      setShowKickedOut(false);
      setHasAnswered(false);
      setIsTimeUp(false);
      setTimeLeft(0);
      restoredAtRef.current = 0;
      setSelectedAvatar("");

      // Clear timer if running
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  // Prevent hydration mismatch - show loading until mounted
  if (!mounted) {
    return (
      <ZeroGravityLoading
        title="Initialising ZeroGravity"
        subtitle="Preparing your cosmic experience..."
      />
    );
  }

  if (!joined) {
    const canJoin = joinCode.trim().length === 6 && !!name.trim();
    const shownName = name.trim();
    // One button, placed twice: in the details card from 1024px, after the avatars on phones
    const joinLabel = canUseRejoinFlow ? "Join again" : "Join quiz";
    const joinButton = (shown: string) => (
      <button
        type="button"
        className={`${btnPrimary} !h-10 w-full sm:!h-11 ${shown}`}
        onClick={handleJoin}
        disabled={!canJoin || joining}
      >
        {joining ? "Joining..." : joinLabel}
      </button>
    );
    return (
      <LiveQuizFrame fit>
        <PageHeader
          title="Join quiz"
          subtitle="Enter the code your host shared"
          className="shrink-0"
        />

        {/* From 1024px the form is held to the window: the avatars and the preview shrink to fit, so the
            Join button never drops out of sight however far the page is zoomed. Below 1024px (phones, or a
            desktop zoomed past that) the page scrolls and Join sits in a bar pinned to the bottom. */}
        <div className="grid flex-1 grid-cols-1 content-start gap-3 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)] lg:gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
          {/* Code and name: first on phones; from 1024px beside the avatars, under a preview of how you'll appear */}
          <section
            className={`${card} zg-rise flex flex-col gap-5 p-4 sm:p-6 lg:order-2 lg:min-h-0`}
          >
            <div className="hidden min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-gray-50/70 px-6 py-4 text-center [container-type:size] dark:border-white/[0.06] dark:bg-white/[0.02] lg:flex">
              {selectedAvatar ? (
                <span
                  key={selectedAvatar}
                  className="zg-rise block aspect-square h-[min(8rem,42cqh)] shrink-0 overflow-hidden rounded-full"
                >
                  <NextImage
                    src={`/quiz/avatars/${selectedAvatar}`}
                    alt=""
                    width={128}
                    height={128}
                    className="h-full w-full scale-110 object-cover"
                    draggable={false}
                  />
                </span>
              ) : (
                <span className="flex aspect-square h-[min(8rem,42cqh)] shrink-0 items-center justify-center rounded-full border-2 border-dashed border-gray-300 text-gray-400 dark:border-white/15 dark:text-gray-500">
                  <UserRound className="h-2/5 w-2/5" strokeWidth={1.5} />
                </span>
              )}
              <p
                className={`mt-3 max-w-full shrink-0 truncate text-xl font-light [@container(max-height:120px)]:hidden ${
                  shownName
                    ? "text-gray-900 dark:text-white"
                    : "text-gray-400 dark:text-gray-500"
                }`}
              >
                {shownName || "Your name"}
              </p>
              <p
                className={`${metaText} mt-1 shrink-0 [@container(max-height:170px)]:hidden`}
              >
                {selectedAvatar
                  ? "How the host and the others will see you"
                  : "Pick an avatar to see how you'll appear"}
              </p>
            </div>

            <div className="shrink-0 space-y-4">
              <div>
                <label htmlFor="join-code" className={fieldLabel}>
                  Quiz code
                </label>
                <input
                  id="join-code"
                  className={`${field} ${joinCode ? "font-mono tracking-[0.3em]" : ""}`}
                  placeholder="Enter 6-letter code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="join-name" className={fieldLabel}>
                  Your name
                </label>
                <input
                  id="join-name"
                  className={field}
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            {joinButton("hidden shrink-0 lg:inline-flex")}
          </section>

          {/* Avatars: 5 by 5 at every width; from 1024px each one is sized to whichever runs out first,
              the card's width or its height, and the gaps tighten on short windows */}
          <section
            className={`${card} zg-rise flex flex-col p-4 sm:p-6 lg:order-1 lg:min-h-0`}
            style={{ animationDelay: "60ms" }}
          >
            <h2 className={cardTitle}>Choose an avatar</h2>
            <p
              className={`mt-1 text-xs ${showAvatarError ? "text-red-600 dark:text-red-400" : "text-gray-500 dark:text-gray-400"}`}
              role={showAvatarError ? "alert" : undefined}
            >
              {showAvatarError
                ? "Please select an avatar to continue"
                : "This is how you show up to the host and the others."}
            </p>
            <div className="mt-4 sm:mt-5 lg:min-h-0 lg:flex-1 lg:[container-type:size]">
              <div className="grid grid-cols-5 gap-2.5 sm:gap-4 lg:mx-auto lg:h-full lg:w-fit lg:grid-cols-[repeat(5,auto)] lg:content-center lg:gap-[min(1rem,2.5cqh)]">
                {AVATARS.map((avatar) => {
                  const chosen = selectedAvatar === avatar;
                  return (
                    <button
                      key={avatar}
                      type="button"
                      aria-pressed={chosen}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedAvatar(avatar);
                      }}
                      className={`relative mx-auto aspect-square w-full max-w-[100px] rounded-full border-2 lg:w-[min(112px,calc((100cqw-4*min(1rem,2.5cqh))/5),calc((100cqh-4*min(1rem,2.5cqh))/5))] lg:max-w-none transition-[border-color,transform] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 [@media(hover:hover)]:hover:-translate-y-0.5 ${
                        chosen
                          ? "border-emerald-500"
                          : "border-gray-200 dark:border-white/10 [@media(hover:hover)]:hover:border-gray-400 dark:[@media(hover:hover)]:hover:border-white/25"
                      }`}
                    >
                      <span className="block h-full w-full overflow-hidden rounded-full">
                        <NextImage
                          src={`/quiz/avatars/${avatar}`}
                          alt={avatarLabel(avatar)}
                          className="h-full w-full scale-110 object-cover"
                          draggable={false}
                          width={112}
                          height={112}
                        />
                      </span>
                      {chosen && (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white dark:border-surface">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="sticky bottom-0 z-10 -mx-4 -mb-4 bg-white/90 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md dark:bg-panel/90 sm:-mx-6 sm:-mb-6 sm:px-6 lg:hidden">
            {joinButton("")}
          </div>
        </div>
      </LiveQuizFrame>
    );
  }

  const lastQuestion =
    totalQuestions > 0 && currentQuestionIndex === totalQuestions - 1;

  const pickedKey =
    picked && picked.questionId === currentQuestion?.questionId
      ? picked.key
      : null;
  const closed = hasAnswered || isTimeUp;
  let status = "";
  if (hasAnswered) {
    status = lastQuestion
      ? "Answer in. That was the last question: your host has the results."
      : "Answer in. Waiting for the host to send the next question.";
  } else if (isTimeUp) {
    const stoppedText = stoppedByHost
      ? "The host stopped taking answers."
      : "Time's up.";
    const nextText = lastQuestion
      ? "That was the last question."
      : "Waiting for the next question.";
    status = `${stoppedText} ${nextText}`;
  }

  let timerTone =
    "border-gray-200 bg-gray-50 text-gray-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-gray-200";
  if (closed) timerTone = chipTone.neutral;
  else if (timeLeft <= 10) timerTone = chipTone.red;
  else if (timeLeft <= 30) timerTone = chipTone.amber;

  return (
    <LiveQuizFrame>
      {/* Title row: the quiz, its length, and Leave */}
      <div className="mb-4 flex shrink-0 items-center justify-between gap-3 sm:mb-6">
        <div className="min-w-0">
          <h1 className="truncate text-[22px] font-light text-black dark:text-white sm:text-3xl">
            {quizTitle || "Live quiz"}
          </h1>
          {totalQuestions > 0 && (
            <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">
              {totalQuestions} questions
            </p>
          )}
        </div>
        {!showKickedOut && (
          <button
            onClick={handleExit}
            className={`${btnSize} ${dangerTint}`}
            title="Leave quiz"
          >
            <LogOut className="h-4 w-4" />
            Leave
          </button>
        )}
      </div>

      {showKickedOut && (
        <div
          className={`${card} zg-rise flex flex-1 items-center justify-center px-4 py-10`}
        >
          <EmptyState
            icon={UserX}
            title="Removed from the quiz"
            description="The host has removed you from this quiz."
            action={
              <button onClick={() => goBack()} className={btnPrimary}>
                Go back
              </button>
            }
          />
        </div>
      )}
      {!showKickedOut && showQuizEnded && (
        <div
          className={`${card} zg-rise flex flex-1 items-center justify-center px-4 py-10`}
        >
          <EmptyState
            icon={CheckCircle2}
            title="Quiz complete"
            description="Thanks for taking part. Your host has the final standings."
            action={
              <button onClick={handleExit} className={btnPrimary}>
                Back to join
              </button>
            }
          />
        </div>
      )}
      {!showKickedOut && !showQuizEnded && currentQuestion && (
        <div className={`${card} zg-rise flex flex-1 flex-col overflow-hidden`}>
          {/* Question, its number and the time left */}
          <div className="shrink-0 border-b border-gray-100 p-4 dark:border-white/[0.06] sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className={`${metaText} tabular-nums sm:text-sm`}>
                Question {currentQuestionIndex + 1} of {totalQuestions}
              </p>
              <span
                className={`inline-flex h-8 min-w-[4rem] items-center justify-center rounded-lg border px-3 text-sm font-semibold tabular-nums ${timerTone}`}
                aria-label="Time left"
              >
                {Math.floor(timeLeft / 60)}:
                {(timeLeft % 60).toString().padStart(2, "0")}
              </span>
            </div>
            <h2 className="text-lg font-medium leading-snug text-gray-900 dark:text-white sm:text-2xl">
              {currentQuestion.text}
            </h2>
          </div>

          {/* The options as large tiles that share the card's height; once answered, the pick stays marked */}
          <div className="grid flex-1 grid-cols-1 gap-3 p-4 sm:p-6 md:auto-rows-fr md:grid-cols-2">
            {currentQuestion.options.map((o) => {
              const chosen = pickedKey === o.key;
              let optionTone =
                "border-gray-200 bg-white dark:border-white/10 dark:bg-surface [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-gray-400 dark:[@media(hover:hover)]:hover:border-white/25";
              if (chosen)
                optionTone =
                  "border-green-400 bg-green-50 dark:border-green-500/50 dark:bg-green-500/10";
              else if (closed)
                optionTone =
                  "border-gray-200 bg-white opacity-40 dark:border-white/10 dark:bg-surface";
              return (
                <button
                  key={o.key}
                  className={`group flex min-h-16 w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-[border-color,background-color,opacity,transform] duration-200 disabled:cursor-default sm:px-5 sm:py-4 ${optionTone}`}
                  onClick={() => sendAnswer(o.key)}
                  disabled={closed}
                  aria-pressed={chosen}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[13px] font-semibold transition-colors ${
                      chosen
                        ? "bg-green-500 text-white"
                        : "bg-gray-100 text-gray-500 group-hover:text-gray-700 dark:bg-white/[0.06] dark:text-gray-400 dark:group-hover:text-gray-200"
                    }`}
                  >
                    {chosen ? (
                      <Check className="h-4 w-4" strokeWidth={3} />
                    ) : (
                      o.key
                    )}
                  </span>
                  <span
                    className={`text-[15px] font-medium leading-snug sm:text-lg ${
                      chosen
                        ? "text-green-800 dark:text-green-300"
                        : "text-gray-700 dark:text-gray-200"
                    }`}
                  >
                    {o.text}
                  </span>
                </button>
              );
            })}
          </div>

          {status && (
            <p
              className="flex shrink-0 items-center justify-center gap-2 border-t border-gray-100 px-4 py-3 text-center text-sm text-gray-600 dark:border-white/[0.06] dark:text-gray-400"
              role="status"
            >
              {hasAnswered ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600 dark:text-green-400" />
              ) : (
                <Clock className="h-4 w-4 shrink-0" />
              )}
              {status}
            </p>
          )}
        </div>
      )}
      {!showKickedOut && !showQuizEnded && !currentQuestion && (
        /* The lobby: everyone who has joined, until the host sends the first question */
        <div className={`${card} zg-rise flex flex-1 flex-col overflow-hidden`}>
          <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3.5 dark:border-white/[0.06] sm:px-5">
            <div className="min-w-0">
              <h3 className={cardTitle}>You&apos;re in</h3>
              <p className={`${metaText} mt-0.5`}>
                The quiz starts when your host sends the first question.
              </p>
            </div>
            <span className={`${chip} ${chipTone.neutral} shrink-0`}>
              {participants.length} joined
            </span>
          </div>
          <div className="p-4 sm:p-5">
            {participants.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-6 lg:grid-cols-8">
                {participants.map((p) => {
                  const me = p.quizUserId === joined?.quizUserId;
                  return (
                    <div
                      key={p.quizUserId}
                      className={`flex min-w-0 flex-col items-center rounded-xl border p-2 text-center sm:p-3 ${
                        me
                          ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/25 dark:bg-emerald-500/[0.06]"
                          : "border-transparent"
                      }`}
                    >
                      {p.participantAvatar ? (
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full sm:h-16 sm:w-16">
                          <NextImage
                            src={`/quiz/avatars/${p.participantAvatar}`}
                            alt={`Avatar for ${p.participantName}`}
                            className="h-full w-full scale-110 object-cover"
                            width={64}
                            height={64}
                          />
                        </div>
                      ) : (
                        <div
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-medium leading-none text-white sm:h-16 sm:w-16 ${getAvatarColor(
                            p.participantName || "U",
                          )}`}
                        >
                          {p.participantName?.charAt(0)?.toUpperCase() || "?"}
                        </div>
                      )}
                      <div className="mt-2 w-full min-w-0 sm:mt-2.5">
                        <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
                          {p.participantName}
                        </span>
                        {me && <span className={`${metaText} block`}>You</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                compact
                icon={Users}
                title="Waiting for others to join"
              />
            )}
          </div>
        </div>
      )}
    </LiveQuizFrame>
  );
}

export default function JoinQuizPage() {
  return (
    <Suspense
      fallback={
        <ZeroGravityLoading
          title="Loading quiz"
          subtitle="Preparing your quiz experience..."
        />
      }
    >
      <JoinQuizContent />
    </Suspense>
  );
}

// Force dynamic rendering
export const dynamic = "force-dynamic";
