import React, { useEffect, useRef, useState } from "react";
import Pagination from "@/components/ui/Pagination";
import { btnIconDanger, btnPrimary, btnSecondary, cardTitle, chip, quizCard, quizCardAction, quizCardFoot, quizGrid } from "@/lib/ui";
import { pageFromResponse, usePagination } from "@/hooks/usePagination";
import { useRouter } from "next/navigation";
import { getPracticeQuizzes, deletePracticeQuiz, PracticeQuiz, QUIZ_READY_EVENT } from "@/services/practiceQuizService";
import { Plus, Brain, Clock, Folder, Trash2, Search } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/contexts/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { QuizCardsSkeleton } from "@/components/quizzes/QuizzesSkeleton";
import { useNavigateTo } from "@/lib/useNavigateTo";

/**
 * Practice quizzes per page. With the "Generate" tile in front that is 6 cards: two full rows in
 * the 3-column grid, three in the 2-column one, so a page reads at a glance.
 */
const PAGE_SIZE = 5;

/** Chip colours for a quiz's difficulty */
function difficultyClass(difficulty: PracticeQuiz["difficulty"]) {
  if (difficulty === "god") return "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800/40";
  if (difficulty === "hard") return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
  if (difficulty === "medium") return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
  return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
}

export default function PracticeQuizzesTab({ searchTerm }: { searchTerm: string }) {
  const [deletingQuizId, setDeletingQuizId] = useState<string | null>(null);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();
  const { showToast, confirmDelete } = useToast();
  const router = useRouter();

  const listTop = useRef<HTMLDivElement>(null);

  // One page at a time; the search runs on the server, over every practice quiz
  const list = usePagination<PracticeQuiz>({
    search: searchTerm,
    pageSize: PAGE_SIZE,
    urlParam: "page",
    getKey: (quiz) => quiz.quizId,
    fetchPage: async ({ page, limit, search }) =>
      pageFromResponse<PracticeQuiz>(
        await getPracticeQuizzes({ page, limit, search }),
        search,
        (quiz, term) =>
          (quiz.name || "").toLowerCase().includes(term) || (quiz.topic || "").toLowerCase().includes(term),
      ),
  });
  // A quiz left generating in the background just finished
  const { reload } = list;
  useEffect(() => {
    window.addEventListener(QUIZ_READY_EVENT, reload);
    return () => window.removeEventListener(QUIZ_READY_EVENT, reload);
  }, [reload]);
  const quizzes = list.items;
  const filteredQuizzes = list.items;
  // Also while a page is refilled after its last quiz was deleted
  const loading = list.loading || (quizzes.length === 0 && list.pageLoading);
  const nothingToShow = !loading && !list.error && quizzes.length === 0;

  const handleDelete = async (quizId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const quiz = list.items.find((q) => q.quizId === quizId);
    const confirmed = await confirmDelete({
      what: "practice quiz",
      name: quiz?.name || quiz?.topic,
      toTrash: true,
    });

    if (!confirmed) return;

    setDeletingQuizId(quizId);
    try {
      const response = await deletePracticeQuiz(quizId);
      if (response.success) {
        list.removeItem(quizId);
        showToast("Practice quiz deleted.", "success");
      } else {
        showToast(response.message || "Failed to delete quiz", "error");
      }
    } catch (error) {
      console.error("Error deleting practice quiz:", error);
      showToast("Failed to delete quiz", "error");
    } finally {
      setDeletingQuizId(null);
    }
  };


  if (loading) return <QuizCardsSkeleton type="practice" />;

  return (
    // Fills the rest of the page, so the pager can rest at its foot
    <div ref={listTop} className="flex w-full flex-1 flex-col scroll-mt-24">
      {/* The list could not be loaded */}
      {list.error && (
        <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400">{list.error}</p>
          <button type="button" onClick={list.reload} className={btnSecondary}>
            Try again
          </button>
        </div>
      )}

      {/* Empty State */}
      <AnimatePresence>
        {nothingToShow && !list.appliedSearch && !list.searching && (
          <motion.div
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
          >
            <EmptyState
              icon={Brain}
              title="No practice quizzes yet"
              description="Generate a quiz on any topic and see how you improve over time."
              action={
                <button
                  onClick={() => handleNavigate("/dashboard/quizzes/practice/generate")}
                  data-tour="quiz-new"
                  onMouseEnter={() => router.prefetch("/dashboard/quizzes/practice/generate")}
                  className={btnPrimary}
                >
                  {navigatingTo === "/dashboard/quizzes/practice/generate" ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Generate quiz
                    </>
                  )}
                </button>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* No Search Results */}
      {nothingToShow && list.appliedSearch && !list.searching && (
        <EmptyState icon={Search} title="No quizzes found" description="Try a different search." />
      )}

      {/* Quizzes Grid */}
      {!loading && filteredQuizzes.length > 0 && (
        <div
          aria-busy={list.pageLoading}
          className={`${quizGrid} transition-opacity ${list.pageLoading ? "opacity-60" : ""}`}
        >
          <motion.button
            onClick={() => handleNavigate("/dashboard/quizzes/practice/generate")}
            data-tour="quiz-new"
            onMouseEnter={() => router.prefetch("/dashboard/quizzes/practice/generate")}
            whileHover={{ y: -2 }}
            className="relative flex flex-col items-center justify-center border-2 border-dashed border-gray-200 dark:border-white/10 bg-white dark:bg-surface/40 hover:border-gray-400 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-raised shadow-sm hover:shadow-md transition-all duration-200 min-h-[160px] p-4 rounded-xl sm:min-h-[192px] sm:p-5 group"
          >
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-colors group-hover:border-gray-400 dark:border-white/15 dark:bg-raised">
              {navigatingTo === "/dashboard/quizzes/practice/generate" ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-400 border-t-transparent dark:border-gray-500"></div>
              ) : (
                <Plus className="h-5 w-5 text-gray-400 transition-colors group-hover:text-black dark:text-gray-500 dark:group-hover:text-white" />
              )}
            </div>
            <span className="text-sm font-medium text-gray-500 transition-colors group-hover:text-black dark:text-gray-400 dark:group-hover:text-white">
              {navigatingTo === "/dashboard/quizzes/practice/generate" ? "Preparing…" : "Generate AI quiz"}
            </span>
          </motion.button>

          <AnimatePresence initial={false} mode="popLayout">
            {filteredQuizzes.map((quiz) => (
              <motion.div
                key={quiz.quizId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                whileHover={{ y: -2 }}
                onClick={() => handleNavigate(`/dashboard/quizzes/practice/${quiz.quizId}`)}
                onMouseEnter={() => router.prefetch(`/dashboard/quizzes/practice/${quiz.quizId}`)}
                className={`${quizCard} relative flex flex-col h-full bg-white dark:bg-surface shadow-sm transition-all duration-300 ease-out cursor-pointer border border-gray-100 dark:border-white/10 hover:shadow-xl dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.8)] hover:border-gray-200 dark:hover:border-white/15 group rounded-xl`}
              >
                {/* Header: Title and Actions */}
                <div className="flex items-start justify-between gap-3">
                  <h3 className={`${cardTitle} min-w-0 line-clamp-2 break-words`}>
                    {quiz.name || quiz.topic}
                  </h3>
                  <div className={`${quizCardAction} flex-col gap-2`}>
                    {navigatingTo === `/dashboard/quizzes/practice/${quiz.quizId}` && (
                      <div className="absolute inset-0 bg-white/50 dark:bg-surface/50 backdrop-blur-[1px] flex items-center justify-center rounded-xl z-10 transition-all">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-black border-t-transparent dark:border-white"></div>
                      </div>
                    )}
                    <button
                      onClick={(e) => handleDelete(quiz.quizId, e)}
                      disabled={deletingQuizId === quiz.quizId}
                      className={`${btnIconDanger} relative z-20`}
                      title="Delete practice quiz"
                    >
                      {deletingQuizId === quiz.quizId ? (
                        <div className="w-4 h-4 border-2 border-red-500 dark:border-red-400 border-t-transparent animate-spin rounded-full"></div>
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Categories */}
                {quiz.categories && quiz.categories.length > 0 && (
                  <div className="mb-auto mt-2 flex flex-row flex-wrap items-center gap-1.5">
                    {quiz.categories.slice(0, 3).map((cat, idx) => (
                      <div key={idx} className={`${chip} max-w-full max-sm:px-1.5 max-sm:text-[11px] ${idx > 1 ? "max-sm:hidden" : ""} border border-gray-100 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-raised/50 dark:text-gray-400`}>
                        <Folder className="h-3 w-3 shrink-0 max-sm:hidden" />
                        <span className="truncate">{cat}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bottom: Stats and Badges */}
                <div className={`${quizCardFoot} mt-4 pr-6 sm:pr-0`}>
                  <div className="flex items-center gap-4 whitespace-nowrap text-xs text-gray-600 sm:text-[13px] dark:text-gray-400">
                    <div className="flex items-center gap-1.5">
                      <Brain className="h-4 w-4 text-gray-400 max-sm:hidden" />
                      <span>{quiz.numberOfQuestions} {quiz.numberOfQuestions === 1 ? "Q" : "Qs"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 max-sm:hidden">
                      <Clock className="w-4 h-4 text-gray-400" />
                      {/* Hard and god quizzes time each question on its own */}
                      <span>{quiz.timePerQuestion ? `${quiz.timePerQuestion}s / Q` : "Timed"}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`${chip} max-sm:px-1.5 max-sm:text-[11px] border border-transparent capitalize ${difficultyClass(quiz.difficulty)}`}>
                      {quiz.difficulty}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      {quizzes.length > 0 && (
        <Pagination
          page={list.page}
          totalPages={list.totalPages}
          onChange={list.setPage}
          total={list.total}
          pageSize={PAGE_SIZE}
          noun={["practice quiz", "practice quizzes"]}
          loading={list.pageLoading}
          anchorRef={listTop}
        />
      )}
    </div>
  );
}
