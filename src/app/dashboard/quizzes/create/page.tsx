"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createQuiz,
  publishQuiz,
  QuizQuestion,
  updateDraft,
  getQuiz,
  generateQuizWithAI,
} from "@/services/quizzesService";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import {
  Save,
  Rocket,
  ChevronUp,
  ChevronDown,
  Settings2,
  RefreshCw,
  Check,
  Sparkles,
} from "lucide-react";
import { BackButton } from "@/components/BackButton";
import { pageContainer } from "@/lib/ui";
import CreateQuizSkeleton from "@/components/quizzes/CreateQuizSkeleton";
import LoadingSpinner from "@/components/LoadingSpinner";
import { motion } from "framer-motion";

const emptyQuestion = (): QuizQuestion => ({
  text: "",
  options: [
    { key: "1", text: "" },
    { key: "2", text: "" },
  ],
  timeLimitSeconds: 60,
  maxMarks: 100,
});

function CreateQuizContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading } = useAuth();
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([emptyQuestion()]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [quizId, setQuizId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [titleError, setTitleError] = useState(false);

  const [isQuestionPanelOpen, setIsQuestionPanelOpen] = useState(false);
  const [modifiedQuestions, setModifiedQuestions] = useState<Set<number>>(
    new Set(),
  );
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [jsonInput, setJsonInput] = useState("");

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiConfigExpanded, setAiConfigExpanded] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiNumOptions, setAiNumOptions] = useState("4");
  const [aiDifficulty, setAiDifficulty] = useState("Medium");
  const [aiNumQuestions, setAiNumQuestions] = useState("5");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<QuizQuestion[]>(
    [],
  );

  const [selectedAiIndices, setSelectedAiIndices] = useState<Set<number>>(
    new Set(),
  );
  const [localAiCount, setLocalAiCount] = useState<number>(
    user?.aiGenerationCount || 0,
  );
  // Limit calculation: 100 for basic, 200 for pro. 
  const limit = user?.subscription === "pro" ? 200 : 100;
  const [aiError, setAiError] = useState<string | null>(null);
  const aiPromptRef = useRef<HTMLTextAreaElement>(null);
  const [quizLoadingMsgIdx, setQuizLoadingMsgIdx] = useState(0);

  const quizLoadingMessages = [
    "Crafting your quiz questions...",
    "Analyzing the topic deeply...",
    "Generating challenging options...",
    "Fine-tuning difficulty levels...",
    "Validating answer accuracy...",
    "Polishing the final questions...",
  ];

  // Rotate loading messages during generation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isGenerating) {
      interval = setInterval(() => {
        setQuizLoadingMsgIdx((prev) => (prev + 1) % quizLoadingMessages.length);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isGenerating, quizLoadingMessages.length]);

  // Sync local count with user object
  useEffect(() => {
    if (user?.aiGenerationCount !== undefined) {
      setLocalAiCount(user.aiGenerationCount);
    }
  }, [user?.aiGenerationCount]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (showAiModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [showAiModal]);
  const handleGenerateAI = async () => {
    if (!aiPrompt.trim()) {
      setAiError("Please enter a prompt describing the quiz.");
      return;
    }
    setAiError(null);
    setIsGenerating(true);
    setGeneratedQuestions([]);
    setSelectedAiIndices(new Set());
    try {
      const response = await generateQuizWithAI(
        aiPrompt,
        parseInt(aiNumOptions, 10),
        parseInt(aiNumQuestions, 10),
        aiDifficulty,
      );
      if (response.success && response.questions) {
        setGeneratedQuestions(response.questions);
        setSelectedAiIndices(
          new Set(response.questions.map((_: unknown, i: number) => i)),
        );
        if (response.aiGenerationCount !== undefined) {
          setLocalAiCount(response.aiGenerationCount);
        }
      } else {
        setAiError(response.message || "Failed to generate questions.");
      }
    } catch (e) {
      console.error(e);
      setAiError("An error occurred while generating questions.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddSelectedQuestions = () => {
    // Collect all selected questions
    const unAdded = generatedQuestions.filter((_, idx) =>
      selectedAiIndices.has(idx),
    );
    if (unAdded.length === 0) return;

    setQuestions((prev) => {
      // If we only have one empty question, replace it, otherwise append.
      if (
        prev.length === 1 &&
        prev[0].text === "" &&
        prev[0].options[0].text === ""
      ) {
        return [...unAdded];
      }
      return [...prev, ...unAdded];
    });

    // Auto-update modified status
    setModifiedQuestions((prev) => {
      const nextIdx =
        questions.length === 1 && questions[0].text === ""
          ? 0
          : questions.length;
      const next = new Set(prev);
      unAdded.forEach((_, i) => next.add(nextIdx + i));
      return next;
    });

    // Close the modal and reset states
    setShowAiModal(false);
    setGeneratedQuestions([]);
    setAiPrompt("");
    setSelectedAiIndices(new Set());
    setAiError(null);
    setAiConfigExpanded(false);
  };


  // Load existing quiz or prefill from /createQuiz
  useEffect(() => {
    const loadSearchParams = () => {
      // Load quiz using 'quizId' or 'edit' parameter (support both)
      const existingQuizId =
        searchParams?.get("quizId") || searchParams?.get("edit");
      const initTitle = searchParams?.get("title");
      const initDesc = searchParams?.get("desc");

      if (existingQuizId && !isLoading && user) {
        // Load existing quiz data
        setLoadingExisting(true);
        setQuizId(existingQuizId);

        getQuiz(existingQuizId)
          .then((response) => {
            if (response?.success && response?.quiz) {
              const quiz = response.quiz;
              setTitle(quiz.title || "");
              setDescription(quiz.description || "");
              if (quiz.questions && quiz.questions.length > 0) {
                setQuestions(quiz.questions);
                setCurrentIndex(0);
              }
            } else {
              console.error("Failed to load quiz:", response?.message);
              // If quiz not found, just start with defaults
              if (initTitle) setTitle(initTitle);
              if (initDesc) setDescription(initDesc);
            }
          })
          .catch((error) => {
            console.error("Error loading quiz:", error);
            // If error loading quiz, just start with defaults
            if (initTitle) setTitle(initTitle);
            if (initDesc) setDescription(initDesc);
          })
          .finally(() => {
            setLoadingExisting(false);
          });
      } else {
        // Prefill from /createQuiz or start fresh
        if (initTitle) setTitle(initTitle);
        if (initDesc) setDescription(initDesc);
      }
    };

    loadSearchParams();
  }, [searchParams, user, isLoading]);

  const addQuestion = () => {
    if (questions.length >= 100) return;
    const newIndex = questions.length;
    setQuestions((q) => [...q, emptyQuestion()]);
    setCurrentIndex(newIndex);
    // Mark the new question as modified
    setModifiedQuestions((prev) => new Set(prev).add(newIndex));
  };

  const updateQuestion = (idx: number, updates: Partial<QuizQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...updates } : q)),
    );
    // Mark question as modified
    setModifiedQuestions((prev) => new Set(prev).add(idx));
  };

  const updateOption = (
    qIdx: number,
    oIdx: number,
    text: string,
    isCorrect?: boolean,
  ) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const options = q.options.map((o, j) =>
          j === oIdx ? { ...o, text, isCorrect: isCorrect ?? o.isCorrect } : o,
        );
        return { ...q, options };
      }),
    );
    // Mark question as modified
    setModifiedQuestions((prev) => new Set(prev).add(qIdx));
  };

  const addOption = (qIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextKey = String(q.options.length + 1);
        return { ...q, options: [...q.options, { key: nextKey, text: "" }] };
      }),
    );
  };

  const deleteOption = (qIdx: number, oIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        if (q.options.length <= 2) return q;

        const newOptions = q.options.filter((_, j) => j !== oIdx);
        const updatedOptions = newOptions.map((option, index) => ({
          ...option,
          key: String(index + 1),
        }));

        return { ...q, options: updatedOptions };
      }),
    );
  };

  const markCorrect = (qIdx: number, key: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        return {
          ...q,
          options: q.options.map((o) => ({ ...o, isCorrect: o.key === key })),
        };
      }),
    );
  };

  const deleteQuestion = (qIdx: number) => {
    if (questions.length <= 1) return; // Don't delete if it's the only question

    setQuestions((prev) => prev.filter((_, i) => i !== qIdx));

    // Navigate to previous question or stay at index 0
    const newIndex = qIdx > 0 ? qIdx - 1 : 0;
    setCurrentIndex(Math.min(newIndex, questions.length - 2)); // -2 because we're removing one question
  };

  const validateCurrentQuestion = () => {
    const q = questions[currentIndex];
    if (!q) return { isValid: false, message: "No question found" };

    if (!q.text || q.text.trim() === "") {
      return { isValid: false, message: "Please add a question title" };
    }

    // Check if any options have no content
    const emptyOptions = q.options?.filter(
      (o) => !o.text || o.text.trim() === "",
    );
    if (emptyOptions && emptyOptions.length > 0) {
      return {
        isValid: false,
        message: "Please add content to all answer options",
      };
    }

    // Check if at least one correct answer is marked
    const correctOptions = q.options?.filter((o) => o.isCorrect);
    if (!correctOptions || correctOptions.length === 0) {
      return {
        isValid: false,
        message: "Please mark at least one answer as correct",
      };
    }

    // Check if correct answers have content
    const hasCorrectOptionWithContent =
      q.options &&
      q.options.some((o) => o.isCorrect && o.text && o.text.trim() !== "");
    if (!hasCorrectOptionWithContent) {
      return {
        isValid: false,
        message: "Correct answer options must have content",
      };
    }

    return { isValid: true, message: "" };
  };

  const saveCurrent = async () => {
    try {
      setSaving(true);

      // Validate current question
      const validation = validateCurrentQuestion();
      if (!validation.isValid) {
        showToast(validation.message, "error");
        setSaving(false);
        return;
      }

      // Check for valid title
      const quizTitle = title.trim();
      if (
        !quizTitle ||
        quizTitle.toLowerCase() === "untitled" ||
        quizTitle.toLowerCase() === "untitled quiz"
      ) {
        setTitleError(true);
        setSaving(false);
        // Remove error state after animation completes
        setTimeout(() => setTitleError(false), 1000);
        return;
      }

      if (!quizId) {
        const created = await createQuiz({
          title: quizTitle,
          description,
          questions,
        });
        if (!created?.success)
          throw new Error(created?.message || "Create failed");
        const newQuizId = created.quiz.quizId;
        setQuizId(newQuizId);
        // Clear modified questions after successful create
        setModifiedQuestions(new Set());
        // Update URL with quizId and savedStatus (only for new quizzes)
        router.replace(
          `/dashboard/quizzes/create?quizId=${newQuizId}&savedStatus=true`,
        );
        return;
      }
      const result = await updateDraft(quizId, {
        title: quizTitle,
        description,
        questions,
      });
      if (!result?.success) throw new Error(result?.message || "Save failed");
      // Clear modified questions after successful save
      setModifiedQuestions(new Set());
      // Don't modify the URL when editing an existing quiz - keep the original URL format
    } catch (e) {
      showToast((e as Error)?.message || "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  const onPublish = async () => {
    try {
      setPublishing(true);

      // Validate current question
      const validation = validateCurrentQuestion();
      if (!validation.isValid) {
        showToast(validation.message, "error");
        setPublishing(false);
        return;
      }

      // Check for valid title
      const quizTitle = title.trim();
      if (
        !quizTitle ||
        quizTitle.toLowerCase() === "untitled" ||
        quizTitle.toLowerCase() === "untitled quiz"
      ) {
        setTitleError(true);
        setPublishing(false);
        setTimeout(() => setTitleError(false), 1000);
        return;
      }

      let id = quizId;
      if (!id) {
        const created = await createQuiz({
          title: quizTitle,
          description,
          questions,
        });
        if (!created?.success)
          throw new Error(created?.message || "Create failed");
        id = created.quiz.quizId;
        setQuizId(id);
        setModifiedQuestions(new Set());
      } else {
        // Auto-save existing quiz before publishing
        const result = await updateDraft(id, {
          title: quizTitle,
          description,
          questions,
        });
        if (!result?.success) throw new Error(result?.message || "Save failed before publishing");
        setModifiedQuestions(new Set());
      }

      const pub = await publishQuiz(id!);
      if (!pub?.success) throw new Error(pub?.message || "Publish failed");
      router.push(`/dashboard/quizzes/host/${id}?code=${pub.joinCode}`);
    } catch (e) {
      showToast((e as Error)?.message || "Failed to publish quiz", "error");
    } finally {
      setPublishing(false);
    }
  };

  if (isLoading || loadingExisting) return <CreateQuizSkeleton />;

  const q = questions[currentIndex];

  return (
    <div className="bg-transparent flex-1 flex flex-col">
      {/* Full-width header matching website design theme */}
      <div className="bg-transparent">
        <div className={`${pageContainer} py-4 sm:py-8`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 flex-1 overflow-hidden">
              <BackButton
                href={
                  // Bug 16 fix: only link to the host page if the quiz was
                  // loaded from URL params (an existing, already-published quiz).
                  // For a brand-new draft, quizId is set in state after first save
                  // but the quiz is still in 'draft' status — the host page doesn't
                  // exist yet, so we always fall back to the quizzes list.
                  quizId && searchParams?.get("quizId")
                    ? `/dashboard/quizzes/host/${quizId}`
                    : "/dashboard/quizzes"
                }
                className="text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors shrink-0"
              />

              <div className="flex-1 min-w-0">
                <style jsx>{`
                  @keyframes shake {
                    0%,
                    100% {
                      transform: translateX(0);
                    }
                    10%,
                    30%,
                    50%,
                    70%,
                    90% {
                      transform: translateX(-4px);
                    }
                    20%,
                    40%,
                    60%,
                    80% {
                      transform: translateX(4px);
                    }
                  }
                  .shake-animation {
                    animation: shake 0.5s ease-in-out;
                  }
                `}</style>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className={`min-w-0 text-2xl sm:text-3xl font-light text-black dark:text-white !bg-transparent outline-none w-full placeholder-gray-300 dark:placeholder-gray-400 border-b-2 pb-1 transition-colors duration-300 ${titleError
                      ? "border-red-500 shake-animation"
                      : title.trim()
                        ? "border-transparent"
                        : "border-gray-200 dark:border-white/15"
                      }`}
                    placeholder="Enter Quiz Title..."
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (titleError) setTitleError(false);
                    }}
                  />

                  <div className="flex items-center gap-2 sm:hidden shrink-0">
                    <button
                      className="h-9 w-9 shrink-0 flex items-center justify-center border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors disabled:opacity-50 rounded-lg"
                      onClick={saveCurrent}
                      disabled={saving}
                      aria-label="Save Progress"
                      title="Save Progress"
                    >
                      {saving ? (
                        <div className="w-4 h-4 border-2 border-gray-500 dark:border-gray-300 border-t-transparent animate-spin rounded-full" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      className="h-9 w-9 shrink-0 flex items-center justify-center bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 rounded-lg"
                      onClick={onPublish}
                      disabled={publishing || !title || questions.length === 0}
                      aria-label="Publish & Host"
                      title="Publish & Host"
                    >
                      {publishing ? (
                        <div className="w-4 h-4 border-2 border-white dark:border-black border-t-transparent animate-spin rounded-full" />
                      ) : (
                        <Rocket className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  className="text-black dark:text-white !bg-transparent border-b border-transparent focus:border-gray-200 dark:focus:border-white/15 outline-none w-full text-sm mt-1 placeholder-gray-300 dark:placeholder-gray-400 transition-colors"
                  placeholder="Add a description (optional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
            <div className="hidden sm:flex sm:ml-4 items-center gap-2">
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap px-3.5 w-full sm:w-auto bg-white dark:bg-[#1a1a1a] border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors text-sm font-medium rounded-lg"
                onClick={saveCurrent}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Progress"}
              </button>
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap px-3.5 w-full sm:w-auto bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors text-sm font-medium disabled:opacity-50 rounded-lg"
                onClick={onPublish}
                disabled={publishing || !title || questions.length === 0}
              >
                {publishing ? "Publishing..." : "Publish & Host"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <main className="flex-1 pb-24 sm:pb-8">
        <div className={`${pageContainer} grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6`}>
          <aside className="hidden md:block order-2 md:order-1 md:col-span-3 lg:col-span-3">
            <div className="bg-white dark:bg-[#1a1a1a] shadow-sm border border-gray-100 dark:border-white/15 flex flex-col h-auto md:h-[600px] rounded-xl">
              <div className="p-4 sm:p-5 pb-3 sm:pb-4 border-b border-gray-100 dark:border-white/15 flex-shrink-0">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Question Panel
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 pt-3 sm:pt-4">
                <div className="grid grid-cols-3 gap-2">
                  {questions.map((_, i) => (
                    <button
                      key={i}
                      className={`border-2 p-2 text-sm transition-all rounded-lg ${i === currentIndex
                        ? modifiedQuestions.has(i)
                          ? "bg-black dark:bg-white text-white dark:text-black border-orange-400 dark:border-orange-500 shadow-sm"
                          : "bg-black dark:bg-white text-white dark:text-black border-black dark:border-white shadow-sm"
                        : modifiedQuestions.has(i)
                          ? "bg-white dark:bg-[#252525] border-orange-400 dark:border-orange-500 text-gray-900 dark:text-gray-100 hover:border-orange-500"
                          : "bg-white dark:bg-[#252525] hover:border-gray-300 dark:hover:border-gray-500 hover:shadow-sm border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100"
                        }`}
                      onClick={() => setCurrentIndex(i)}
                      title={`Go to question ${i + 1}${modifiedQuestions.has(i) ? " (unsaved changes)" : ""}`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
              {/* Add Question Button at Bottom */}
              <div className="p-4 border-t border-gray-100 dark:border-white/15 flex-shrink-0 flex flex-col gap-2">
                <button
                  className="w-full h-9 shrink-0 border border-dashed border-gray-300 dark:border-gray-600 px-3 text-sm bg-white dark:bg-[#1a1a1a] hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-all text-gray-600 dark:text-gray-300 flex items-center justify-center gap-2 rounded-lg"
                  onClick={addQuestion}
                  disabled={questions.length >= 100}
                  title="Add question"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Add Question
                </button>
                <button
                  className="w-full h-9 shrink-0 border border-gray-200 dark:border-white/15 px-3 text-sm bg-white dark:bg-[#1a1a1a] text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-all font-medium flex items-center justify-center rounded-lg"
                  onClick={() => {
                    setJsonInput(JSON.stringify(questions, null, 2));
                    setShowJsonModal(true);
                  }}
                  title="Add questions with JSON"
                >
                  Add questions with JSON
                </button>
              </div>
            </div>
          </aside>

          <section className="order-1 md:order-2 md:col-span-9 lg:col-span-9">
            <div className="bg-white dark:bg-[#1a1a1a] shadow-sm border border-gray-100 dark:border-white/15 overflow-hidden h-[calc(100dvh-180px)] md:min-h-[600px] md:h-[580px] flex flex-col rounded-xl relative">
              {/* Question Header */}
              <div className="border-b border-gray-100 dark:border-white/15 bg-gray-50 dark:bg-[#131313] px-3 sm:px-5 py-2.5 sm:py-3">
                <div className="flex items-center justify-between gap-2 sm:gap-4">
                  <div className="min-w-0">
                    <span className="text-[15px] sm:text-base font-medium text-gray-900 dark:text-white whitespace-nowrap">
                      Question {currentIndex + 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                    <label className="flex items-center gap-1 sm:gap-2 text-[11px] sm:text-sm text-gray-700 dark:text-gray-300">
                      <span className="font-medium whitespace-nowrap tracking-wide">
                        Time
                      </span>
                      <input
                        type="number"
                        min={5}
                        max={600}
                        className="h-8 w-12 sm:w-20 border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#252525] text-gray-900 dark:text-white px-1 sm:px-3 text-xs sm:text-sm text-center focus:outline-none focus:border-black dark:focus:border-white focus:ring-1 focus:ring-black dark:focus:ring-white rounded-lg"
                        value={q?.timeLimitSeconds || 60}
                        onChange={(e) =>
                          updateQuestion(currentIndex, {
                            timeLimitSeconds: Number(e.target.value),
                          })
                        }
                        placeholder="60"
                        title="Time limit (seconds)"
                      />
                    </label>
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <label className="flex items-center gap-1 sm:gap-2 text-[11px] sm:text-sm text-gray-700 dark:text-gray-300">
                        <span className="font-medium whitespace-nowrap tracking-wide">
                          Marks
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          className="h-8 w-11 sm:w-16 border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#252525] text-gray-900 dark:text-white px-1 sm:px-3 text-xs sm:text-sm text-center focus:outline-none focus:border-black dark:focus:border-white focus:ring-1 focus:ring-black dark:focus:ring-white rounded-lg"
                          value={q?.maxMarks || 100}
                          onChange={(e) =>
                            updateQuestion(currentIndex, {
                              maxMarks: Number(e.target.value),
                            })
                          }
                          placeholder="100"
                          title="Max marks"
                        />
                      </label>
                      {questions.length > 1 && (
                        <button
                          onClick={() => deleteQuestion(currentIndex)}
                          className="inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors rounded-lg"
                          title="Delete this question"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Question Content */}
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {/* Sticky Question Text Input */}
                <div className="p-4 sm:p-5 pb-3 sm:pb-4 flex-shrink-0 bg-white dark:bg-[#1a1a1a]">
                  <label className="block text-sm font-medium text-gray-900 dark:text-white mb-1.5">
                    Question Text
                  </label>
                  <input
                    className="w-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#252525] text-gray-900 dark:text-white h-10 px-3 text-sm focus:outline-none focus:border-black dark:focus:border-white focus:ring-1 focus:ring-black dark:focus:ring-white transition-all placeholder-gray-400 dark:placeholder-gray-500 rounded-lg"
                    placeholder="Enter your question here..."
                    value={q?.text || ""}
                    onChange={(e) =>
                      updateQuestion(currentIndex, { text: e.target.value })
                    }
                  />
                </div>

                {/* Sticky Answer Options Label */}
                <div className="px-4 sm:px-5 pb-2 flex-shrink-0 bg-white dark:bg-[#1a1a1a]">
                  <label className="block text-sm font-medium text-gray-900 dark:text-white">
                    Answer Options
                  </label>
                </div>

                {/* Scrollable Options List */}
                <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 pb-5 sm:pb-6 overscroll-auto">
                  <div className="space-y-2">
                    {(q?.options || []).map((o, oi) => (
                      <div
                        key={o.key}
                        className={`flex h-10 items-center gap-2 sm:gap-3 px-3 border border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 transition-colors rounded-lg ${o.isCorrect
                          ? "bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-700"
                          : "bg-white dark:bg-[#252525]"
                          }`}
                      >
                        <input
                          type="radio"
                          name={`correct-${currentIndex}`}
                          checked={!!o.isCorrect}
                          onChange={() => markCorrect(currentIndex, o.key)}
                          title="Mark as correct answer"
                          className="w-4 h-4 text-green-600 focus:ring-green-500 focus:ring-2 cursor-pointer"
                        />
                        <input
                          className="min-w-0 flex-1 border-none !bg-transparent focus:outline-none text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                          placeholder={`Enter Option ${o.key}`}
                          value={o.text}
                          onChange={(e) =>
                            updateOption(currentIndex, oi, e.target.value)
                          }
                        />
                        {(q?.options || []).length > 2 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteOption(currentIndex, oi);
                            }}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                            title="Delete this option"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        )}
                      </div>
                    ))}

                    {/* Add option button */}
                    <button
                      className="flex h-10 items-center gap-2 px-3 border border-dashed border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500 transition-colors text-sm text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 w-full rounded-lg"
                      onClick={() => addOption(currentIndex)}
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                      Add option
                    </button>
                  </div>
                </div>

                {/* Sticky Action Buttons at Bottom */}
                <div className="p-4 pb-[76px] md:pb-4 lg:px-5 border-t border-gray-100 dark:border-white/15 flex-shrink-0 bg-white dark:bg-[#1a1a1a]">
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end sm:gap-2">
                    <div className="relative group col-span-2 sm:col-span-1 min-w-[140px] sm:mr-auto">
                      <div className="ai-glow" aria-hidden />
                      <button
                        className="relative w-full h-9 border border-gray-900 dark:border-gray-100 px-2.5 sm:px-3.5 text-xs sm:text-sm whitespace-nowrap bg-black dark:bg-white text-white dark:text-black hover:bg-gray-900 dark:hover:bg-gray-100 transition-all font-medium flex items-center justify-center gap-1.5 rounded-lg"
                        onClick={() => setShowAiModal(true)}
                        title="Generate with AI"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>Generate with AI</span>
                      </button>
                    </div>
                    <button
                      className="w-full sm:w-auto h-9 px-2.5 sm:px-3.5 whitespace-nowrap bg-white dark:bg-[#1a1a1a] border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors text-xs sm:text-sm font-medium rounded-lg"
                      onClick={addQuestion}
                      disabled={questions.length >= 100}
                      title="Add question"
                    >
                      <span className="sm:hidden">
                        Add ({questions.length}/100)
                      </span>
                      <span className="hidden sm:inline">
                        Add Question ({questions.length}/100)
                      </span>
                    </button>
                    <button
                      className="w-full sm:w-auto h-9 px-2.5 sm:px-3.5 whitespace-nowrap bg-white dark:bg-[#1a1a1a] border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors text-xs sm:text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
                      onClick={saveCurrent}
                      disabled={saving || !q?.options?.some((o) => o.isCorrect)}
                      title={
                        !q?.options?.some((o) => o.isCorrect)
                          ? "Please select a correct answer before saving"
                          : ""
                      }
                    >
                      <span className="sm:hidden">
                        {saving ? "Saving..." : "Save"}
                      </span>
                      <span className="hidden sm:inline">
                        {saving ? "Saving..." : "Save this question"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Mobile Question Panel - Bottom Sheet inside the container */}
              <div
                className={`block md:hidden absolute bottom-0 left-0 right-0 bg-white/80 dark:bg-[#131313]/80 backdrop-blur-xl border-t border-gray-200 dark:border-white/15 flex flex-col transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] rounded-xl shadow-[0_-12px_40px_rgba(0,0,0,0.1)] dark:shadow-[0_-12px_40px_rgba(0,0,0,0.5)] z-20 ${isQuestionPanelOpen ? 'h-[60%]' : 'h-[60px]'
                  }`}
              >
                <div className="p-4 flex flex-col h-full">
                  <button
                    onClick={() => setIsQuestionPanelOpen((prev) => !prev)}
                    className="flex items-center justify-between mb-3 shrink-0 cursor-pointer w-full bg-transparent border-none outline-none"
                  >
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      Question Panel
                    </span>
                    <div className={`transition-transform duration-500 ${isQuestionPanelOpen ? 'rotate-180' : ''}`}>
                      <ChevronUp className="w-4 h-4 text-gray-400" />
                    </div>
                  </button>

                  <div className={`flex-1 flex flex-col overflow-y-auto pr-1 transition-all duration-500 delay-75 ${isQuestionPanelOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
                    <div className="grid grid-cols-5 gap-2 sm:gap-3 mb-4">
                      {questions.map((_, i) => (
                        <button
                          key={i}
                          className={`border-2 p-2 text-sm transition-all rounded-lg ${i === currentIndex
                            ? modifiedQuestions.has(i)
                              ? "bg-black dark:bg-white text-white dark:text-black border-orange-400 dark:border-orange-500 shadow-sm"
                              : "bg-black dark:bg-white text-white dark:text-black border-black dark:border-white shadow-sm"
                            : modifiedQuestions.has(i)
                              ? "bg-white dark:bg-[#252525] border-orange-400 dark:border-orange-500 text-gray-900 dark:text-gray-100 hover:border-orange-500"
                              : "bg-white dark:bg-[#252525] hover:border-gray-300 dark:hover:border-gray-500 hover:shadow-sm border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100"
                            }`}
                          onClick={() => {
                            setCurrentIndex(i);
                            setIsQuestionPanelOpen(false);
                          }}
                          title={`Go to question ${i + 1}${modifiedQuestions.has(i) ? " (unsaved changes)" : ""}`}
                        >
                          {i + 1}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-2 mt-auto pb-4">
                      <button
                        className="w-full h-9 shrink-0 border border-dashed border-gray-300 dark:border-gray-600 px-3 text-sm bg-white dark:bg-[#252525] hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-600 transition-all text-gray-600 dark:text-gray-300 flex items-center justify-center gap-2 rounded-lg"
                        onClick={addQuestion}
                        disabled={questions.length >= 100}
                        title="Add question"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 4v16m8-8H4"
                          />
                        </svg>
                        Add Question
                      </button>
                      <button
                        className="w-full h-9 shrink-0 border border-gray-200 dark:border-white/15 px-3 text-sm bg-gray-50 dark:bg-[#1a1a1a] text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-[#252525] transition-all font-medium flex items-center justify-center rounded-lg"
                        onClick={() => {
                          setJsonInput(JSON.stringify(questions, null, 2));
                          setIsQuestionPanelOpen(false);
                          setShowJsonModal(true);
                        }}
                        title="Add questions with JSON"
                      >
                        Add questions with JSON
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {showJsonModal && (
        <div 
          className="fixed top-[72px] sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm px-6 py-4 sm:p-4 overflow-hidden"
          onClick={() => setShowJsonModal(false)}
        >
          <div 
            className="bg-white dark:bg-[#131313] w-full max-w-4xl p-4 sm:p-5 shadow-xl flex flex-col gap-4 max-h-full rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium text-gray-900 dark:text-gray-100">
                Add questions with JSON
              </h2>
              <button
                onClick={() => setShowJsonModal(false)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="flex gap-2">
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap px-3.5 border border-gray-300 dark:border-white/15 text-sm font-medium bg-gray-50 dark:bg-[#1a1a1a] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#252525] transition-colors rounded-lg"
                onClick={() => {
                  const prompt = `Here is the current set of questions in my quiz format. 
Please generate new questions and add them to this array, maintaining the exact same JSON structure.

Required structure for each question:
- "text": The question text
- "options": An array of at least 2 options, where each option has a "key", "text", and "isCorrect" boolean (ensure exactly one option is true)
- "timeLimitSeconds": Number (e.g. 60)
- "maxMarks": Number (e.g. 100)

Make sure to return ONLY the final combined JSON array, with the previous questions included along with the new ones.

Current questions:
${JSON.stringify(questions, null, 2)}


Give me the final combined JSON array with the new questions added:`;
                  navigator.clipboard.writeText(prompt);
                  showToast("Prompt with current questions copied to clipboard! Paste it to an LLM.", "success");
                }}
              >
                Copy format for LLMs
              </button>
            </div>

            <textarea
              className="flex-1 w-full min-h-[400px] p-3 border border-gray-300 dark:border-white/15 bg-transparent text-black dark:text-white font-mono text-sm resize-none focus:outline-none focus:ring-1 focus:ring-black dark:focus:ring-gray-500 overflow-auto rounded-lg"
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder="Paste the array of questions JSON here..."
            />

            <div className="flex justify-end gap-2">
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap px-3.5 text-sm border border-gray-300 dark:border-white/15 font-medium text-black dark:text-white hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors rounded-lg"
                onClick={() => setShowJsonModal(false)}
              >
                Cancel
              </button>
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap px-3.5 text-sm bg-black dark:bg-white text-white dark:text-black font-medium hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors rounded-lg"
                onClick={() => {
                  try {
                    const parsed = JSON.parse(jsonInput);
                    if (!Array.isArray(parsed))
                      throw new Error(
                        "The submitted JSON must be an array of question objects.",
                      );
                    if (parsed.length > 0) {
                      interface ParsedOption {
                        key?: string;
                        text?: string;
                        isCorrect?: boolean;
                      }
                      interface ParsedQuestion {
                        text?: string;
                        timeLimitSeconds?: number;
                        maxMarks?: number;
                        options?: ParsedOption[];
                      }
                      // Basic structure validation
                      const validated = parsed.map((pq: ParsedQuestion) => ({
                        text: pq.text || "",
                        timeLimitSeconds: Number(pq.timeLimitSeconds) || 60,
                        maxMarks: Number(pq.maxMarks) || 100,
                        options: Array.isArray(pq.options)
                          ? pq.options.map((o: ParsedOption, oIdx: number) => ({
                            key: o.key || String(oIdx + 1),
                            text: o.text || "",
                            isCorrect: !!o.isCorrect,
                          }))
                          : [{ key: "1", text: "", isCorrect: true }],
                      }));
                      setQuestions(validated);
                      setCurrentIndex(0);
                      setShowJsonModal(false);
                      setModifiedQuestions(
                        new Set(validated.map((_: unknown, i: number) => i)),
                      );
                    } else {
                      showToast("Question array cannot be empty.", "error");
                    }
                  } catch (err: unknown) {
                    showToast(
                      "Failed to parse JSON: " +
                      (err instanceof Error ? err.message : String(err)),
                      "error",
                    );
                  }
                }}
              >
                Replace & Apply JSON
              </button>
            </div>
          </div>
        </div>
      )}

      {showAiModal && (
        <div 
          className="fixed top-[72px] sm:top-[64px] left-[var(--shell-left)] right-0 bottom-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6 py-4 sm:p-4 overflow-hidden"
          onClick={() => setShowAiModal(false)}
        >
          <div 
            className="bg-white dark:bg-[#131313] w-full max-w-6xl shadow-xl flex flex-col max-h-full rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 sm:px-5 border-b border-gray-200 dark:border-white/15 flex-shrink-0 gap-2">
              <h2 className="text-base font-medium text-gray-900 dark:text-gray-100 flex items-center gap-2 whitespace-nowrap">
                <Sparkles className="w-4 h-4 text-gray-900 dark:text-gray-100 shrink-0" />
                AI Quiz Generator
              </h2>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-[11px] sm:text-xs font-medium px-2 py-0.5 bg-gray-100 dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/15 text-gray-500 dark:text-gray-400 whitespace-nowrap rounded-md">
                  {Math.max(0, limit - localAiCount)} Ques left
                </span>
                <button
                  onClick={() => setShowAiModal(false)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors -mr-1"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-hidden flex flex-col p-4 sm:p-5 min-h-0">
              {aiError && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 p-3 flex items-start gap-3 mb-4 animate-in fade-in slide-in-from-top-1 duration-200 rounded-lg">
                  <svg
                    className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800 dark:text-red-300">
                      {aiError}
                    </p>
                  </div>
                  <button
                    onClick={() => setAiError(null)}
                    className="text-red-400 hover:text-red-600 dark:hover:text-red-200 transition-colors"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-4 flex-shrink-0">
                {/* Topic */}
                {/* Topic & Config Toggle */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Prompt / Topic
                    </label>
                    {generatedQuestions.length > 0 && !isGenerating && (
                      <button
                        className="flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                        onClick={() => setAiConfigExpanded(!aiConfigExpanded)}
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">
                          Configure settings
                        </span>
                        <span className="sm:hidden">Configure</span>
                        {aiConfigExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Collapsible Config Row — After Generation (Moved up above text area) */}
                  {generatedQuestions.length > 0 &&
                    !isGenerating &&
                    aiConfigExpanded && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 mb-1 bg-gray-50 dark:bg-[#1a1a1a]/50 border border-gray-200 dark:border-white/15 animate-in fade-in slide-in-from-top-1 duration-200 rounded-lg">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Questions
                          </label>
                          <div className="flex h-8 bg-gray-100/80 dark:bg-[#131313]/80 p-0.5 rounded-lg border border-gray-200/50 dark:border-white/5 relative z-0">
                            {[1, 5, 10, 15].map((num) => {
                              const isActive = aiNumQuestions === String(num);
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  onClick={() => setAiNumQuestions(String(num))}
                                  disabled={isGenerating}
                                  className={`flex-1 relative px-1 text-xs font-medium rounded-md transition-colors z-10 ${
                                    isActive
                                      ? "text-black dark:text-white"
                                      : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                  }`}
                                >
                                  {isActive && (
                                    <motion.div
                                      layoutId="ai-questions-tab-after"
                                      className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md"
                                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                      style={{ zIndex: -1 }}
                                    />
                                  )}
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Options per Q
                          </label>
                          <div className="flex h-8 bg-gray-100/80 dark:bg-[#131313]/80 p-0.5 rounded-lg border border-gray-200/50 dark:border-white/5 relative z-0">
                            {[2, 3, 4, 5, 6].map((num) => {
                              const isActive = aiNumOptions === String(num);
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  onClick={() => setAiNumOptions(String(num))}
                                  disabled={isGenerating}
                                  className={`flex-1 relative px-1 text-xs font-medium rounded-md transition-colors z-10 ${
                                    isActive
                                      ? "text-black dark:text-white"
                                      : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                  }`}
                                >
                                  {isActive && (
                                    <motion.div
                                      layoutId="ai-options-tab-after"
                                      className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md"
                                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                      style={{ zIndex: -1 }}
                                    />
                                  )}
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1.5 col-span-1 sm:col-span-1">
                          <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            Difficulty
                          </label>
                          <div className="flex h-8 bg-gray-100/80 dark:bg-[#131313]/80 p-0.5 rounded-lg border border-gray-200/50 dark:border-white/5 relative z-0">
                            {["Easy", "Medium", "Hard"].map((level) => {
                              const isActive = aiDifficulty === level;
                              return (
                                <button
                                  key={level}
                                  type="button"
                                  onClick={() => setAiDifficulty(level)}
                                  disabled={isGenerating}
                                  className={`flex-1 relative px-1 text-xs font-medium rounded-md transition-colors z-10 ${
                                    isActive
                                      ? "text-black dark:text-white"
                                      : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                  }`}
                                >
                                  {isActive && (
                                    <motion.div
                                      layoutId="ai-difficulty-tab-after"
                                      className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md"
                                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                      style={{ zIndex: -1 }}
                                    />
                                  )}
                                  {level.charAt(0)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                  <textarea
                    ref={aiPromptRef}
                    className="w-full p-3 border border-gray-300 dark:border-white/15 bg-transparent text-black dark:text-white text-sm resize-none focus:outline-none focus:ring-1 focus:ring-black dark:focus:ring-gray-500 transition-all duration-300 ease-in-out rounded-lg"
                    rows={
                      generatedQuestions.length > 0 || isGenerating
                        ? Math.min(
                          3,
                          Math.max(
                            1,
                            aiPrompt
                              .split("\n")
                              .reduce(
                                (acc, line) =>
                                  acc +
                                  Math.max(1, Math.ceil(line.length / 80)),
                                0,
                              ),
                          ),
                        )
                        : 8
                    }
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="E.g., Generate a 5 question quiz about history of space exploration suitable for high school students."
                    disabled={isGenerating}
                    maxLength={500}
                  />
                </div>

                {/* Config Row — Before Generation */}
                {generatedQuestions.length === 0 && (
                  <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Number of Questions */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Questions
                        </label>
                        <div className="flex h-10 bg-gray-100/80 dark:bg-[#131313]/80 p-1 rounded-lg border border-gray-200/50 dark:border-white/5 relative z-0">
                          {[1, 5, 10, 15].map((num) => {
                            const isActive = aiNumQuestions === String(num);
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setAiNumQuestions(String(num))}
                                disabled={isGenerating}
                                className={`flex-1 relative px-2 text-[13px] sm:text-sm font-medium rounded-md whitespace-nowrap transition-colors z-10 ${
                                  isActive
                                    ? "text-black dark:text-white"
                                    : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                }`}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="ai-questions-tab-before"
                                    className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_4px_12px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md"
                                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                    style={{ zIndex: -1 }}
                                  />
                                )}
                                {num}Q
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Options per Question */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Options per Q
                        </label>
                        <div className="flex h-10 bg-gray-100/80 dark:bg-[#131313]/80 p-1 rounded-lg border border-gray-200/50 dark:border-white/5 relative z-0">
                          {[2, 3, 4, 5, 6].map((num) => {
                            const isActive = aiNumOptions === String(num);
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setAiNumOptions(String(num))}
                                disabled={isGenerating}
                                className={`flex-1 relative px-2 text-[13px] sm:text-sm font-medium rounded-md whitespace-nowrap transition-colors z-10 ${
                                  isActive
                                    ? "text-black dark:text-white"
                                    : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                }`}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="ai-options-tab-before"
                                    className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_4px_12px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md"
                                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                    style={{ zIndex: -1 }}
                                  />
                                )}
                                {num}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                      {/* Difficulty */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Difficulty
                        </label>
                        <div className="flex h-10 bg-gray-100/80 dark:bg-[#131313]/80 p-1 rounded-lg border border-gray-200/50 dark:border-white/5 relative z-0">
                          {["Easy", "Medium", "Hard"].map((level) => {
                            const isActive = aiDifficulty === level;
                            return (
                              <button
                                key={level}
                                type="button"
                                onClick={() => setAiDifficulty(level)}
                                disabled={isGenerating}
                                className={`flex-1 relative px-2 text-[13px] sm:text-sm font-medium rounded-md whitespace-nowrap transition-colors z-10 ${
                                  isActive
                                    ? "text-black dark:text-white"
                                    : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                }`}
                              >
                                {isActive && (
                                  <motion.div
                                    layoutId="ai-difficulty-tab-before"
                                    className="absolute inset-0 bg-white dark:bg-[#1e1e1e] shadow-[0_4px_12px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.2)] border border-gray-200/50 dark:border-white/10 rounded-md"
                                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                    style={{ zIndex: -1 }}
                                  />
                                )}
                                {level}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Generate Button */}
                      <div className="flex flex-col gap-2">
                        <button
                          className="w-full px-3.5 text-sm bg-black dark:bg-white text-white dark:text-black font-medium hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 h-10 rounded-lg flex items-center justify-center gap-1.5"
                          onClick={handleGenerateAI}
                          disabled={
                            isGenerating ||
                            !aiPrompt.trim() ||
                            localAiCount >= limit
                          }
                        >
                          <Sparkles className="w-4 h-4" />
                          {localAiCount >= limit
                            ? "Out of Credits"
                            : isGenerating
                              ? "Generating..."
                              : "Generate"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Loading State */}
              {isGenerating && (
                <div className="flex flex-col items-center justify-center py-6 sm:py-8 gap-4 animate-in fade-in zoom-in duration-500">
                  <LoadingSpinner size="lg" showText={false} />
                  <div className="text-center space-y-2">
                    <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                      {quizLoadingMessages[quizLoadingMsgIdx]}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      This may take a moment while the AI generates your quiz.
                    </p>
                  </div>
                </div>
              )}

              {/* Generated results area */}
              {generatedQuestions.length > 0 && !isGenerating && (
                <div className="flex-1 mt-3 flex flex-col min-h-0">
                  <div className="flex items-center justify-between mb-3 flex-shrink-0">
                    <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                      Generated Questions ({selectedAiIndices.size}/
                      {generatedQuestions.length} selected)
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors underline"
                        onClick={() => {
                          if (
                            selectedAiIndices.size === generatedQuestions.length
                          ) {
                            setSelectedAiIndices(new Set());
                          } else {
                            setSelectedAiIndices(
                              new Set(generatedQuestions.map((_, i) => i)),
                            );
                          }
                        }}
                      >
                        {selectedAiIndices.size === generatedQuestions.length
                          ? "Deselect All"
                          : "Select All"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 overflow-y-auto flex-1 min-h-0 scrollbar-hide">
                    {generatedQuestions.map((gq, idx) => {
                      return (
                        <div
                          key={idx}
                          className={`border p-3 transition-all cursor-pointer rounded-lg ${selectedAiIndices.has(idx)
                            ? "border-green-300 dark:border-green-700 bg-green-50/50 dark:bg-green-950/20"
                            : "border-gray-200 dark:border-white/15 bg-gray-50/50 dark:bg-[#1a1a1a]/50 opacity-60"
                            }`}
                          onClick={() => {
                            setSelectedAiIndices((prev) => {
                              const next = new Set(prev);
                              if (next.has(idx)) next.delete(idx);
                              else next.add(idx);
                              return next;
                            });
                          }}
                        >
                          <div className="flex items-start gap-3">
                            {/* Checkbox */}
                            <div
                              className={`flex-shrink-0 w-5 h-5 border-2 flex items-center justify-center mt-0.5 transition-colors rounded ${selectedAiIndices.has(idx)
                                ? "bg-green-600 dark:bg-green-700 border-green-600 dark:border-green-700 text-white"
                                : "border-gray-300 dark:border-gray-600"
                                }`}
                            >
                              {selectedAiIndices.has(idx) && (
                                <Check className="w-3 h-3" />
                              )}
                            </div>

                            {/* Content */}
                            <div className="flex-1 space-y-3">
                              <h4 className="font-medium text-gray-900 dark:text-gray-100 text-[13px] sm:text-sm">
                                {idx + 1}. {gq.text}
                              </h4>
                              <ul className="space-y-2">
                                {gq.options.map((opt, oIdx) => (
                                  <li
                                    key={oIdx}
                                    className={`text-xs p-2 border rounded-lg ${opt.isCorrect
                                      ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-800 dark:text-green-300"
                                      : "bg-white dark:bg-[#252525] border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                                      }`}
                                  >
                                    {opt.isCorrect && (
                                      <span className="font-bold mr-1">✓</span>
                                    )}
                                    {opt.text}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            {generatedQuestions.length > 0 && !isGenerating && (
              <div className="px-4 py-3 sm:px-5 border-t border-gray-200 dark:border-white/15 flex-shrink-0">
                <div className="flex items-center gap-2">
                  {/* Generate New */}
                  <button
                    className="flex-1 sm:flex-none h-9 px-3 sm:px-3.5 text-[13px] sm:text-sm border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors font-medium truncate rounded-lg"
                    onClick={() => {
                      setGeneratedQuestions([]);
                      setAiPrompt("");
                      setAiError(null);
                      setSelectedAiIndices(new Set());
                      setAiConfigExpanded(false);
                    }}
                  >
                    Generate New
                  </button>

                  {/* Regenerate */}
                  <button
                    className="flex-shrink-0 w-9 h-9 flex items-center justify-center border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] hover:text-black dark:hover:text-white transition-colors rounded-lg"
                    title="Regenerate quiz"
                    onClick={handleGenerateAI}
                    disabled={isGenerating || localAiCount >= limit}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>

                  {/* Add X Questions */}
                  <button
                    className="flex-1 sm:flex-none ml-auto h-9 px-3 sm:px-3.5 text-[13px] sm:text-sm bg-black dark:bg-white text-white dark:text-black font-medium hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 truncate rounded-lg"
                    onClick={handleAddSelectedQuestions}
                    disabled={selectedAiIndices.size === 0}
                  >
                    Add {selectedAiIndices.size} Question
                    {selectedAiIndices.size !== 1 ? "s" : ""}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CreateQuizPage() {
  return (
    <Suspense
      fallback={
        <ZeroGravityLoading
          title="Loading Quiz Creator"
          subtitle="Preparing your quiz..."
          showNavigation={false}
        />
      }
    >
      <CreateQuizContent />
    </Suspense>
  );
}
