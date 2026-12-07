"use client";

import React, { useEffect, useState, Suspense } from "react";
import LoadMore from "@/components/ui/LoadMore";
import { usePagedList, pageFromResponse } from "@/hooks/usePagedList";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import {
  listDeletedQuizzes,
  restoreQuiz,
  permanentlyDeleteQuiz,
} from "@/services/quizzesService";
import {
  listDeletedPracticeQuizzes,
  restorePracticeQuiz,
  permanentlyDeletePracticeQuiz,
} from "@/services/practiceQuizService";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Clock, Folder, Trash2, RotateCcw, Search } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { btnSecondary, cardPad, cardTitle, chip, emptyText, emptyTitle, pageContainer, pageMain, searchBox, searchInput, toolbarRow, toolbarTall } from "@/lib/ui";
import DeletedQuizzesSkeleton, {
  DeletedQuizCardsSkeleton,
} from "@/components/quizzes/DeletedQuizzesSkeleton";
import { useNavigateTo } from "@/lib/useNavigateTo";

type DeletedQuizCard = {
  quizId: string;
  title?: string;
  name?: string;
  topic?: string;
  description?: string;
  categories?: string[];
  questions?: unknown[];
  numberOfQuestions?: number;
  status?: string;
  createdAt?: string | Date;
  deletedAt?: string | Date;
  difficulty?: string;
  timePerQuestion?: number;
  isGivenUp?: boolean;
};

/** Deleted quizzes fetched per request. More come in with "Load more". */
const PAGE_SIZE = 20;

function DeletedQuizzesContent() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast, showDialog } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");

  const [activeTab, setActiveTab] = useState<"hosted" | "practice">(
    typeParam === "host" ? "hosted" : "practice",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [processingQuizId, setProcessingQuizId] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<
    "restore" | "permanent" | null
  >(null);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();


  useEffect(() => {
    if (!typeParam) {
      router.replace("/dashboard/quizzes/deleted?type=practice");
    } else {
      setActiveTab(typeParam === "host" ? "hosted" : "practice");
    }
  }, [typeParam, router]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoggedIn, authLoading, router]);

  // A page at a time for both kinds; the search runs on the server, over the whole trash
  const trash = usePagedList<DeletedQuizCard>({
    enabled: isLoggedIn,
    resetKey: activeTab,
    search: searchTerm,
    pageSize: PAGE_SIZE,
    getKey: (quiz) => quiz.quizId,
    fetchPage: async ({ page, limit, search }) => {
      const response =
        activeTab === "hosted"
          ? await listDeletedQuizzes({ page, limit, search })
          : await listDeletedPracticeQuizzes({ page, limit, search });
      if (!response.success && response.message?.includes("Pro subscription required")) {
        showToast("Pro subscription required to access deleted quizzes.", "error");
        router.push("/dashboard/quizzes");
      }
      return pageFromResponse<DeletedQuizCard>(response, search, (quiz, term) =>
        [quiz.title, quiz.name, quiz.topic, quiz.description, ...(quiz.categories || [])]
          .join(" ")
          .toLowerCase()
          .includes(term),
      );
    },
  });
  const quizzes = trash.items;
  const displayedQuizzes = trash.items;
  // Also while the next page is fetched after the last loaded quiz was restored or deleted
  const loading = trash.loading || (quizzes.length === 0 && trash.hasMore && !trash.moreError);
  const searchLoading = trash.searching;
  const nothingToShow = !loading && !trash.error && !trash.moreError && quizzes.length === 0;

  const handleRestoreQuiz = async (quizId: string, event: React.MouseEvent) => {
    event.stopPropagation();

    const confirmed = await showDialog({
      title: "Restore Quiz",
      message: "Are you sure you want to restore this quiz?",
      confirmLabel: "Restore",
    });
    if (!confirmed) return;

    setProcessingQuizId(quizId);
    setProcessingAction("restore");
    try {
      const response =
        activeTab === "hosted"
          ? await restoreQuiz(quizId)
          : await restorePracticeQuiz(quizId);

      if (response.success) {
        trash.removeItem(quizId);
        showToast("Quiz restored successfully!", "success");
      } else if (response.message?.includes("Pro subscription required")) {
        showToast("Pro subscription required to restore quizzes.", "error");
        router.push("/dashboard/quizzes");
      } else {
        showToast(
          `Failed to restore quiz: ${response.message || "Unknown error"}`,
          "error",
        );
      }
    } catch (error) {
      console.error("Error restoring quiz:", error);
      showToast("Failed to restore quiz. Please try again.", "error");
    } finally {
      setProcessingQuizId(null);
      setProcessingAction(null);
    }
  };

  const handlePermanentDelete = async (
    quizId: string,
    event: React.MouseEvent,
  ) => {
    event.stopPropagation();

    const confirmed = await showDialog({
      title: "Permanently delete quiz",
      message: "Permanently delete this quiz? This action cannot be undone.",
      confirmLabel: "Delete permanently",
      variant: "danger",
    });
    if (!confirmed) return;

    setProcessingQuizId(quizId);
    setProcessingAction("permanent");
    try {
      const response =
        activeTab === "hosted"
          ? await permanentlyDeleteQuiz(quizId)
          : await permanentlyDeletePracticeQuiz(quizId);

      if (response.success) {
        trash.removeItem(quizId);
        showToast("Quiz permanently deleted", "success");
      } else if (response.message?.includes("Pro subscription required")) {
        showToast(
          "Pro subscription required to permanently delete quizzes.",
          "error",
        );
        router.push("/dashboard/quizzes");
      } else {
        showToast(
          `Failed to permanently delete quiz: ${response.message || "Unknown error"}`,
          "error",
        );
      }
    } catch (error) {
      console.error("Error permanently deleting quiz:", error);
      showToast(
        "Failed to permanently delete quiz. Please try again.",
        "error",
      );
    } finally {
      setProcessingQuizId(null);
      setProcessingAction(null);
    }
  };

  const getQuizTitle = (quiz: DeletedQuizCard) =>
    quiz.title || quiz.name || quiz.topic || "Untitled Quiz";
  const getQuestionsCount = (quiz: DeletedQuizCard) =>
    quiz.questions?.length ?? quiz.numberOfQuestions ?? 0;
  const getStatus = (quiz: DeletedQuizCard) =>
    quiz.status || (quiz.isGivenUp ? "Given Up" : "Practice");

  if (authLoading) {
    return <DeletedQuizzesSkeleton />;
  }

  if (!isLoggedIn) {
    return (
      <ZeroGravityLoading
        title="Redirecting"
        subtitle="Taking you to the login portal..."
        showNavigation={false}
      />
    );
  }


  return (
    <div className="flex-1 flex flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <PageHeader
            title="Trash"
            backHref={`/dashboard/quizzes?type=${activeTab === "hosted" ? "host" : "practice"}`}
          />

          {/* Tabs and search */}
          <div className={toolbarRow}>
            <SlidingTabs
              size="md"
              className="md:max-w-md"
              active={activeTab}
              onChange={(tab) => {
                setActiveTab(tab);
                setSearchTerm("");
                router.push(`/dashboard/quizzes/deleted?type=${tab === "hosted" ? "host" : "practice"}`);
              }}
              tabs={[
                { id: "practice", label: "Practice Quizzes" },
                { id: "hosted", label: "Hosted Quizzes" },
              ]}
            />
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <label className={`${searchBox} ${toolbarTall}`}>
                <Search size={15} className="shrink-0 text-gray-400" />
                <input
                  type="text"
                  placeholder={`Search deleted ${activeTab === "hosted" ? "hosted" : "practice"} quizzes...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={searchInput}
                />
                {searchLoading && (
                  <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-black dark:border-white/15 dark:border-t-white" />
                )}
              </label>
            </div>
          </div>

          {loading && <DeletedQuizCardsSkeleton />}

          {/* The list could not be loaded */}
          {!loading && trash.error && (
            <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">{trash.error}</p>
              <button type="button" onClick={trash.reload} className={btnSecondary}>
                Try again
              </button>
            </div>
          )}

          {nothingToShow && !trash.appliedSearch && !searchLoading && (
              <div className="flex min-h-[360px] items-center justify-center px-4 py-16 text-center">
                <div className="max-w-md mx-auto">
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
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </div>
                  </div>
                  <h2 className={`${emptyTitle} mb-1.5`}>
                    No deleted quizzes
                  </h2>
                  <p className={`${emptyText} mb-5`}>
                    Quizzes you delete will appear here. You can restore them or
                    permanently delete them.
                  </p>
                  <button
                    onClick={() =>
                      handleNavigate(
                        `/dashboard/quizzes?type=${activeTab === "hosted" ? "host" : "practice"}`,
                      )
                    }
                    onMouseEnter={() =>
                      router.prefetch(
                        `/dashboard/quizzes?type=${activeTab === "hosted" ? "host" : "practice"}`,
                      )
                    }
                    className={btnSecondary}
                  >
                    {navigatingTo?.startsWith("/dashboard/quizzes?") ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      "Back to Quizzes"
                    )}
                  </button>
                </div>
              </div>
            )}

          {nothingToShow && searchLoading && <DeletedQuizCardsSkeleton />}

          {nothingToShow && trash.appliedSearch && !searchLoading && (
              <div className="flex flex-col items-center justify-center py-16 px-4">
                <div className="max-w-md mx-auto text-center">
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
                  <h2 className={`${emptyTitle} mb-1.5`}>
                    No deleted quizzes found
                  </h2>
                  <p className={`${emptyText} mb-5`}>
                    Try adjusting your search terms
                  </p>
                  <button
                    onClick={() => setSearchTerm("")}
                    className={btnSecondary}
                  >
                    Clear Search
                  </button>
                </div>
              </div>
            )}

          {!loading && displayedQuizzes.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence initial={false} mode="popLayout">
                {displayedQuizzes.map((quiz) => (
                  <motion.div
                    key={quiz.quizId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className={`${cardPad} flex flex-col h-full bg-white dark:bg-[#151515] shadow-sm transition-all duration-200 border border-gray-100 dark:border-white/10 hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-md rounded-xl`}
                    style={{ minHeight: "192px" }}
                  >
                    {/* Header: Title and Actions */}
                    <div className="flex items-start justify-between gap-3">
                      <h3 className={`${cardTitle} line-clamp-2`}>
                        {getQuizTitle(quiz)}
                      </h3>
                      <div className="-mr-1.5 -mt-1.5 flex shrink-0 items-center gap-0.5">
                        <button
                          onClick={(e) => handleRestoreQuiz(quiz.quizId, e)}
                          disabled={processingQuizId === quiz.quizId}
                          className="relative z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          title="Restore quiz"
                          aria-label="Restore quiz"
                        >
                          {processingQuizId === quiz.quizId &&
                          processingAction === "restore" ? (
                            <div className="w-4 h-4 border-2 border-green-600 dark:border-green-400 border-t-transparent animate-spin rounded-full" />
                          ) : (
                            <RotateCcw className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          onClick={(e) => handlePermanentDelete(quiz.quizId, e)}
                          disabled={processingQuizId === quiz.quizId}
                          className="relative z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          title="Permanently delete quiz"
                          aria-label="Permanently delete quiz"
                        >
                          {processingQuizId === quiz.quizId &&
                          processingAction === "permanent" ? (
                            <div className="w-4 h-4 border-2 border-red-600 dark:border-red-400 border-t-transparent animate-spin rounded-full" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Categories */}
                    {quiz.categories && quiz.categories.length > 0 ? (
                      <div className="mb-auto mt-2 flex flex-row flex-wrap items-center gap-1.5">
                        {quiz.categories.slice(0, 3).map((cat, idx) => (
                          <div
                            key={idx}
                            className={`${chip} border border-gray-100 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-[#1a1a1a]/50 dark:text-gray-400`}
                          >
                            <Folder className="w-3 h-3" />
                            {cat}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mb-auto mt-2 flex flex-row flex-wrap items-center gap-1.5">
                        <div className={`${chip} border border-gray-100 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-[#1a1a1a]/50 dark:text-gray-400`}>
                          <Folder className="w-3 h-3" />
                          {quiz.topic || "General"}
                        </div>
                      </div>
                    )}

                    {/* Bottom: Stats and Badges */}
                    <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
                      <div className="flex items-center gap-4 text-[13px] text-gray-600 dark:text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <Brain className="w-4 h-4 text-gray-400" />
                          <span>
                            {getQuestionsCount(quiz)} Qs
                          </span>
                        </div>
                        {quiz.timePerQuestion != null && quiz.timePerQuestion > 0 && (
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-gray-400" />
                            <span>
                              {quiz.timePerQuestion}s / Q
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`${chip} bg-red-100 capitalize text-red-700 dark:bg-red-900/30 dark:text-red-400`}>
                          {getStatus(quiz)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
          {!loading && (quizzes.length > 0 || trash.moreError) && (
            <LoadMore
              className="mt-6 sm:mt-8"
              shown={quizzes.length}
              total={trash.total}
              hasMore={trash.hasMore}
              loading={trash.loadingMore}
              error={trash.moreError}
              onLoadMore={trash.loadMore}
              pageSize={PAGE_SIZE}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default function DeletedQuizzesPage() {
  return (
    <Suspense fallback={<DeletedQuizzesSkeleton />}>
      <DeletedQuizzesContent />
    </Suspense>
  );
}
