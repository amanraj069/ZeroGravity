import React, { useState } from "react";
import LoadMore from "@/components/ui/LoadMore";
import { btnIconDanger, btnPrimary, btnSecondary, cardPad, cardTitle, chip, emptyText, emptyTitle } from "@/lib/ui";
import { usePagedList, pageFromResponse } from "@/hooks/usePagedList";
import { useRouter } from "next/navigation";
import { getPracticeQuizzes, deletePracticeQuiz, PracticeQuiz } from "@/services/practiceQuizService";
import { Plus, Brain, Clock, Folder, Trash2 } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { QuizCardsSkeleton } from "@/components/quizzes/QuizzesSkeleton";
import Image from "next/image";
import { useNavigateTo } from "@/lib/useNavigateTo";

/** Practice quizzes fetched per request. More come in with "Load more". */
const PAGE_SIZE = 24;

export default function PracticeQuizzesTab({ searchTerm }: { searchTerm: string }) {
  const [deletingQuizId, setDeletingQuizId] = useState<string | null>(null);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();
  const { showToast, showDialog } = useToast();
  const router = useRouter();

  // A page at a time; the search runs on the server, over every practice quiz
  const list = usePagedList<PracticeQuiz>({
    search: searchTerm,
    pageSize: PAGE_SIZE,
    getKey: (quiz) => quiz.quizId,
    fetchPage: async ({ page, limit, search }) =>
      pageFromResponse<PracticeQuiz>(
        await getPracticeQuizzes({ page, limit, search }),
        search,
        (quiz, term) =>
          (quiz.name || "").toLowerCase().includes(term) || (quiz.topic || "").toLowerCase().includes(term),
      ),
  });
  const quizzes = list.items;
  const filteredQuizzes = list.items;
  // Also while the next page is fetched after the last loaded quiz was deleted
  const loading = list.loading || (quizzes.length === 0 && list.hasMore && !list.moreError);
  const nothingToShow = !loading && !list.error && !list.moreError && quizzes.length === 0;

  const handleDelete = async (quizId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const confirmed = await showDialog({
      title: "Delete Practice Quiz",
      message: "Are you sure you want to delete this practice quiz? This action cannot be undone.",
      confirmLabel: "Delete",
      variant: "danger",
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
    <div className="w-full">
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
            className="px-4 py-8 sm:py-12"
          >
            <div className="max-w-5xl mx-auto">
              <div className="flex flex-col lg:flex-row items-center gap-2 sm:gap-12 lg:gap-16">
                {/* Image Container - Left Side */}
                <div className="flex-shrink-0 lg:w-1/2">
                  <div className="relative mx-auto h-56 w-56 sm:h-64 sm:w-64 lg:h-80 lg:w-80">
                    <Image
                      src="/quiz/noQuizzes.png"
                      alt="No practice quizzes illustration"
                      fill
                      sizes="320px"
                      className="object-cover"
                      priority
                    />
                  </div>
                </div>

                {/* Content - Right Side */}
                <div className="flex-1 lg:w-1/2 text-center lg:text-left">
                  <div className="flex flex-col gap-3 sm:gap-4">
                    <h2 className={`hidden lg:block ${emptyTitle}`}>
                      Ready for your first practice quiz?
                    </h2>
                    <p className={emptyText}>
                      Generate AI-powered practice quizzes tailored to your needs and track your progress over time.
                    </p>

                    {/* Feature List - Desktop Only */}
                    <div className="hidden lg:block space-y-2 max-w-md mx-auto lg:mx-0 pt-1">
                      {[
                        "AI-generated questions on any topic",
                        "Adaptive difficulty levels",
                        "Detailed performance analytics",
                        "Instant feedback and explanations",
                      ].map((feature, i) => (
                        <motion.div
                          key={i}
                          initial={false}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.5 + i * 0.1 }}
                          className="flex items-center space-x-3"
                        >
                          <div className="w-1.5 h-1.5 bg-black dark:bg-white rounded-full"></div>
                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            {feature}
                          </span>
                        </motion.div>
                      ))}
                    </div>

                    {/* Action Button */}
                    <div className="pt-2">
                      <motion.button
                        onClick={() => handleNavigate("/dashboard/quizzes/practice/generate")}
                        onMouseEnter={() => router.prefetch("/dashboard/quizzes/practice/generate")}
                        className={btnPrimary}
                      >
                        {navigatingTo === "/dashboard/quizzes/practice/generate" ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        ) : (
                          "Generate AI Quiz"
                        )}
                      </motion.button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* No Search Results */}
      {nothingToShow && list.appliedSearch && !list.searching && (
        <div className="flex flex-col items-center justify-center py-16 px-4">
          <div className="max-w-md mx-auto text-center">
            {/* Search Icon */}
            <div>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center">
                <svg
                  className="h-12 w-12 text-black opacity-20 dark:text-white dark:opacity-40"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
            </div>

            {/* Content */}
            <div className="space-y-1.5">
              <h2 className={emptyTitle}>
                No quizzes found
              </h2>
              <p className={emptyText}>
                Try adjusting your search terms to find what you&apos;re
                looking for
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Quizzes Grid */}
      {!loading && filteredQuizzes.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <motion.button
            onClick={() => handleNavigate("/dashboard/quizzes/practice/generate")}
            onMouseEnter={() => router.prefetch("/dashboard/quizzes/practice/generate")}
            whileHover={{ y: -2 }}
            className="relative flex flex-col items-center justify-center border-2 border-dashed border-gray-200 dark:border-white/10 bg-white dark:bg-[#151515]/40 hover:border-gray-400 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] shadow-sm hover:shadow-md transition-all duration-200 p-5 rounded-xl group"
            style={{ minHeight: "192px" }}
          >
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-colors group-hover:border-gray-400 dark:border-white/15 dark:bg-[#1a1a1a]">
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
                className={`${cardPad} relative flex flex-col h-full bg-white dark:bg-[#151515] shadow-sm transition-all duration-300 ease-out cursor-pointer border border-gray-100 dark:border-white/10 hover:shadow-xl dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.8)] hover:border-gray-200 dark:hover:border-white/15 group rounded-xl`}
                style={{ minHeight: "192px" }}
              >
                {/* Header: Title and Actions */}
                <div className="flex items-start justify-between gap-3">
                  <h3 className={`${cardTitle} line-clamp-2`}>
                    {quiz.name || quiz.topic}
                  </h3>
                  <div className="-mr-1.5 -mt-1.5 flex shrink-0 flex-col items-end gap-2">
                    {navigatingTo === `/dashboard/quizzes/practice/${quiz.quizId}` && (
                      <div className="absolute inset-0 bg-white/50 dark:bg-[#151515]/50 backdrop-blur-[1px] flex items-center justify-center rounded-xl z-10 transition-all">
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
                      <div key={idx} className={`${chip} border border-gray-100 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-[#1a1a1a]/50 dark:text-gray-400`}>
                        <Folder className="w-3 h-3" />
                        {cat}
                      </div>
                    ))}
                  </div>
                )}

                {/* Bottom: Stats and Badges */}
                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
                  <div className="flex items-center gap-4 text-[13px] text-gray-600 dark:text-gray-400">
                    <div className="flex items-center gap-1.5">
                      <Brain className="w-4 h-4 text-gray-400" />
                      <span>{quiz.numberOfQuestions} Qs</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-gray-400" />
                      <span>{quiz.timePerQuestion}s / Q</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`${chip} border border-transparent capitalize ${
                      quiz.difficulty === "god" ? "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800/40" :
                      quiz.difficulty === "hard" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                      quiz.difficulty === "medium" ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" :
                      "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    }`}>
                      {quiz.difficulty}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      {(quizzes.length > 0 || list.moreError) && (
        <LoadMore
          className="mt-6 sm:mt-8"
          shown={list.items.length}
          total={list.total}
          hasMore={list.hasMore}
          loading={list.loadingMore}
          error={list.moreError}
          onLoadMore={list.loadMore}
          pageSize={PAGE_SIZE}
        />
      )}
    </div>
  );
}
