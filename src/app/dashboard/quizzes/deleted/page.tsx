"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import Pagination from "@/components/ui/Pagination";
import { pageFromResponse, usePagination } from "@/hooks/usePagination";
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
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/PageHeader";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { btnSecondary, cardTitle, chip, pageContainerPaged, pageMainPaged, quizCard, quizCardAction, quizCardFoot, quizGrid, searchBox, searchInput, toolbarRow, toolbarTall } from "@/lib/ui";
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
  questionCount?: number;
  numberOfQuestions?: number;
  status?: string;
  createdAt?: string | Date;
  deletedAt?: string | Date;
  difficulty?: string;
  timePerQuestion?: number;
  isGivenUp?: boolean;
};

/** Deleted quizzes per page: two full rows in the 3-column grid, three in the 2-column one */
const PAGE_SIZE = 6;

function DeletedQuizzesContent() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { showToast, showDialog, confirmDelete } = useToast();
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

  const listTop = useRef<HTMLDivElement>(null);

  // A page at a time for both kinds; the search runs on the server, over the whole trash
  const trash = usePagination<DeletedQuizCard>({
    enabled: isLoggedIn,
    resetKey: activeTab,
    search: searchTerm,
    pageSize: PAGE_SIZE,
    urlParam: "page",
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
  // Also while a page is refilled after its last quiz was restored or deleted
  const loading = trash.loading || (quizzes.length === 0 && trash.pageLoading);
  const searchLoading = trash.searching;
  const nothingToShow = !loading && !trash.error && quizzes.length === 0;

  const handleRestoreQuiz = async (quizId: string, event: React.MouseEvent) => {
    event.stopPropagation();

    const target = quizzes.find((q) => q.quizId === quizId);
    const confirmed = await showDialog({
      title: activeTab === "hosted" ? "Restore quiz?" : "Restore practice quiz?",
      name: target && (target.title || target.name || target.topic),
      message: "It goes back to your quizzes, just as it was.",
      confirmLabel: "Restore",
      icon: "restore",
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

    const target = quizzes.find((q) => q.quizId === quizId);
    const confirmed = await confirmDelete({
      what: activeTab === "hosted" ? "quiz" : "practice quiz",
      name: target && (target.title || target.name || target.topic),
      detail: activeTab === "hosted" ? "Its questions and past session results go with it." : "Its attempts and answers go with it.",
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
    quiz.questionCount ?? quiz.questions?.length ?? quiz.numberOfQuestions ?? 0;
  const getStatus = (quiz: DeletedQuizCard) =>
    quiz.status || (quiz.isGivenUp ? "Given up" : "Practice");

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
      <main className={pageMainPaged}>
        <div className={pageContainerPaged}>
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
                { id: "practice", label: "Practice quizzes" },
                { id: "hosted", label: "Hosted quizzes" },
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
              <EmptyState
                icon={Trash2}
                title="No deleted quizzes"
                description="Quizzes you delete show up here. You can restore them or delete them for good."
                action={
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
                      "Back to quizzes"
                    )}
                  </button>
                }
              />
            )}

          {nothingToShow && searchLoading && <DeletedQuizCardsSkeleton />}

          {nothingToShow && trash.appliedSearch && !searchLoading && (
              <EmptyState
                icon={Search}
                title="No deleted quizzes found"
                description="Try a different search."
                action={
                  <button onClick={() => setSearchTerm("")} className={btnSecondary}>
                    Clear search
                  </button>
                }
              />
            )}

          {!loading && displayedQuizzes.length > 0 && (
            <div
              ref={listTop}
              aria-busy={trash.pageLoading}
              className={`${quizGrid} scroll-mt-24 transition-opacity ${trash.pageLoading ? "opacity-60" : ""}`}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {displayedQuizzes.map((quiz) => (
                  <motion.div
                    key={quiz.quizId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className={`${quizCard} relative flex flex-col h-full bg-white dark:bg-surface shadow-sm transition-all duration-200 border border-gray-100 dark:border-white/10 hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-md rounded-xl`}
                  >
                    {/* Header: Title and Actions */}
                    <div className="flex items-start justify-between gap-3">
                      <h3 className={`${cardTitle} min-w-0 line-clamp-2 break-words`}>
                        {getQuizTitle(quiz)}
                      </h3>
                      <div className={`${quizCardAction} gap-0.5`}>
                        <button
                          onClick={(e) => handleRestoreQuiz(quiz.quizId, e)}
                          disabled={processingQuizId === quiz.quizId}
                          className="relative z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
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
                            className={`${chip} max-w-full max-sm:px-1.5 max-sm:text-[11px] ${idx > 1 ? "max-sm:hidden" : ""} border border-gray-100 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-raised/50 dark:text-gray-400`}
                          >
                            <Folder className="h-3 w-3 shrink-0 max-sm:hidden" />
                            <span className="truncate">{cat}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mb-auto mt-2 flex flex-row flex-wrap items-center gap-1.5">
                        <div className={`${chip} max-w-full max-sm:px-1.5 max-sm:text-[11px] border border-gray-100 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-raised/50 dark:text-gray-400`}>
                          <Folder className="h-3 w-3 shrink-0 max-sm:hidden" />
                          <span className="truncate">{quiz.topic || "General"}</span>
                        </div>
                      </div>
                    )}

                    {/* Bottom: Stats and Badges */}
                    <div className={`${quizCardFoot} mt-4 pr-14 sm:pr-0`}>
                      <div className="flex items-center gap-4 whitespace-nowrap text-xs text-gray-600 sm:text-[13px] dark:text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <Brain className="h-4 w-4 text-gray-400 max-sm:hidden" />
                          <span>
                            {getQuestionsCount(quiz)} {getQuestionsCount(quiz) === 1 ? "Q" : "Qs"}
                          </span>
                        </div>
                        {quiz.timePerQuestion != null && quiz.timePerQuestion > 0 && (
                          <div className="flex items-center gap-1.5 max-sm:hidden">
                            <Clock className="w-4 h-4 text-gray-400" />
                            <span>
                              {quiz.timePerQuestion}s / Q
                            </span>
                          </div>
                        )}
                      </div>
                      {/* Phones: the actions take this corner; the tab already names the kind */}
                      <div className="flex items-center gap-2 shrink-0 max-sm:hidden">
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
          {!loading && quizzes.length > 0 && (
            <Pagination
              page={trash.page}
              totalPages={trash.totalPages}
              onChange={trash.setPage}
              total={trash.total}
              pageSize={PAGE_SIZE}
              noun={["deleted quiz", "deleted quizzes"]}
              loading={trash.pageLoading}
              anchorRef={listTop}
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
