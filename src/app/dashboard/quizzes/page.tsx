"use client";

import React, { useState, useEffect, Suspense } from "react";
import LoadMore from "@/components/ui/LoadMore";
import { usePagedList, pageFromResponse } from "@/hooks/usePagedList";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { listUserQuizzes, deleteQuiz } from "@/services/quizzesService";
import { Quiz } from "@/types/quiz";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import Image from "next/image";
import { Plus, Trash2, Search, BarChart2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import PageHeader from "@/components/PageHeader";
import SlidingTabs from "@/components/ui/SlidingTabs";
import { btnSize, btnSecondary, btnPrimary, btnIconDanger, cardPad, cardTitle, chip, emptyText, emptyTitle, metaText, pageContainer, pageMain, searchBox, searchInput, toolbarRow, toolbarTall } from "@/lib/ui";
import QuizzesSkeleton, {
  QuizCardsSkeleton,
} from "@/components/quizzes/QuizzesSkeleton";
import PracticeQuizzesTab from "./PracticeQuizzesTab";
import { useNavigateTo } from "@/lib/useNavigateTo";

/** Hosted quizzes fetched per request. More come in with "Load more". */
const PAGE_SIZE = 20;

function QuizzesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");
  const [activeTab, setActiveTab] = useState<"hosted" | "practice">(
    typeParam === "host" ? "hosted" : "practice"
  );

  useEffect(() => {
    if (!typeParam) {
      router.replace("/dashboard/quizzes?type=practice");
    } else {
      setActiveTab(typeParam === "host" ? "hosted" : "practice");
    }
  }, [typeParam, router]);

  const { isLoggedIn, isLoading: authLoading, user } = useAuth();
  const { showToast, showDialog } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [deletingQuizId, setDeletingQuizId] = useState<string | null>(null);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();


  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoggedIn, authLoading, user, router]);

  // Hosted quizzes come a page at a time; the search runs on the server, over all of them
  const hosted = usePagedList<Quiz>({
    enabled: isLoggedIn && activeTab === "hosted",
    search: activeTab === "hosted" ? searchTerm : "",
    pageSize: PAGE_SIZE,
    getKey: (quiz) => quiz.quizId,
    fetchPage: async ({ page, limit, search }) =>
      pageFromResponse(await listUserQuizzes({ page, limit, search }), search),
  });
  const quizzes = hosted.items;
  // Also while the next page is fetched after the last loaded quiz was deleted
  const loading = hosted.loading || (quizzes.length === 0 && hosted.hasMore && !hosted.moreError);
  const searchLoading = hosted.searching;
  const nothingToShow = !loading && !hosted.error && !hosted.moreError && quizzes.length === 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "bg-gray-100 dark:bg-[#252525] text-gray-700 dark:text-gray-300";
      case "published":
        return "bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300";
      case "ended":
        return "bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300";
      case "active":
        return "bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300";
      default:
        return "bg-gray-100 dark:bg-[#252525] text-gray-700 dark:text-gray-300";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "draft":
        return "Draft";
      case "published":
        return "Published";
      case "ended":
        return "Ended";
      case "active":
        return "Active";
      default:
        return "Unknown";
    }
  };

  const handleQuizClick = (quiz: Quiz) => {
    let path: string;
    if (quiz.status === "active") {
      path = `/hosted/${quiz.quizId}`;
    } else if (quiz.status === "published") {
      path = `/dashboard/quizzes/host/${quiz.quizId}${quiz.joinCode ? `?code=${quiz.joinCode}` : ""}`;
    } else {
      path = `/dashboard/quizzes/create?quizId=${quiz.quizId}&edit=true`;
    }
    handleNavigate(path);
  };

  const handleDeleteQuiz = async (
    quizId: string,
    event: React.MouseEvent,
    status: string,
  ) => {
    event.stopPropagation(); // Prevent triggering the quiz click

    if (status === "active") {
      showToast("Cannot delete an active quiz. Please end the quiz first.", "error");
      return;
    }

    const confirmed = await showDialog({
      title: "Delete Quiz",
      message: "Are you sure you want to delete this quiz?",
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!confirmed) {
      return;
    }

    setDeletingQuizId(quizId);
    try {
      const response = await deleteQuiz(quizId);
      if (response.success) {
        hosted.removeItem(quizId);
        showToast("Quiz deleted.", "success");
      } else {
        showToast(`Failed to delete quiz: ${response.message || "Unknown error"}`, "error");
      }
    } catch (error) {
      console.error("Error deleting quiz:", error);
      showToast("Failed to delete quiz. Please try again.", "error");
    } finally {
      setDeletingQuizId(null);
    }
  };

  if (authLoading) {
    return <QuizzesSkeleton />;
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


  const trashPath = `/dashboard/quizzes/deleted?type=${activeTab === "hosted" ? "host" : "practice"}`;

  return (
    <div className="flex-1 flex flex-col bg-transparent">
      <main className={pageMain}>
        <div className={pageContainer}>
          <PageHeader
            title="My Quizzes"
            actions={
              <>
                <button
                  onClick={() => handleNavigate("/joinQuiz")}
                  onMouseEnter={() => router.prefetch("/joinQuiz")}
                  className={`${btnSize} max-sm:px-2.5 border border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-[#1a1a1a] dark:text-white dark:hover:bg-white dark:hover:text-black`}
                >
                  {navigatingTo === "/joinQuiz" ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <span className="sm:hidden">Join</span>
                      <span className="hidden sm:inline">Join Quiz</span>
                    </>
                  )}
                </button>
                {activeTab === "practice" && (
                  <div className="relative group">
                    <div className="ai-glow" aria-hidden />
                    <button
                      onClick={() => handleNavigate("/dashboard/quizzes/practice/progress")}
                      onMouseEnter={() => router.prefetch("/dashboard/quizzes/practice/progress")}
                      className={`relative ${btnSize} max-sm:px-2.5 bg-black text-white hover:bg-gray-900 dark:bg-white dark:text-black dark:hover:bg-gray-100`}
                    >
                      {navigatingTo === "/dashboard/quizzes/practice/progress" ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : (
                        <BarChart2 className="h-4 w-4" />
                      )}
                      <span className="sm:hidden">Progress</span>
                      <span className="hidden sm:inline">AI Progress</span>
                    </button>
                  </div>
                )}
                {/* On a phone the trash sits beside the tabs, where there is room for it */}
                <button
                  onClick={() => handleNavigate(trashPath)}
                  onMouseEnter={() => router.prefetch(trashPath)}
                  className={`${btnSize} max-sm:hidden border border-gray-300 bg-white text-gray-700 hover:border-gray-400 hover:bg-gray-50 dark:border-white/15 dark:bg-[#1a1a1a] dark:text-gray-300 dark:hover:border-gray-600`}
                >
                  {navigatingTo?.startsWith("/dashboard/quizzes/deleted") ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <Trash2 className="h-4 w-4 text-red-500 dark:text-red-400" />
                  )}
                  Trash
                </button>
              </>
            }
          />

          {/* Tabs and search */}
          <div className={toolbarRow}>
            <div className="flex items-center gap-2 md:w-full md:max-w-md">
              <SlidingTabs
                size="md"
                className="min-w-0 flex-1"
                active={activeTab}
                onChange={(tab) => {
                  setActiveTab(tab);
                  setSearchTerm("");
                  router.push(`/dashboard/quizzes?type=${tab === "hosted" ? "host" : "practice"}`);
                }}
                tabs={[
                  { id: "practice", label: "Practice Quizzes" },
                  { id: "hosted", label: "Hosted Quizzes" },
                ]}
              />
              <button
                onClick={() => handleNavigate(trashPath)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200/50 bg-gray-100/80 transition-colors hover:border-red-200 hover:bg-red-50 dark:border-white/5 dark:bg-[#131313]/80 dark:hover:border-red-900/50 dark:hover:bg-red-900/20 sm:hidden"
                aria-label="View deleted quizzes"
                title="View deleted quizzes"
              >
                {navigatingTo?.startsWith("/dashboard/quizzes/deleted") ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-red-500 border-t-transparent dark:border-red-400" />
                ) : (
                  <Trash2 className="h-4 w-4 text-red-500 dark:text-red-400" />
                )}
              </button>
            </div>

            <div className="flex min-w-0 flex-1 items-center gap-2">
              <label className={`${searchBox} ${toolbarTall}`}>
                <Search size={15} className="shrink-0 text-gray-400" />
                <input
                  type="text"
                  placeholder={`Search ${activeTab === "hosted" ? "hosted" : "practice"} quizzes...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={searchInput}
                />
                {searchLoading && activeTab === "hosted" && (
                  <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-black dark:border-white/15 dark:border-t-white" />
                )}
              </label>
            </div>
          </div>

          {activeTab === "practice" ? (
            <PracticeQuizzesTab searchTerm={searchTerm} />
          ) : (
            <>

          {/* Loading State */}
          {loading && <QuizCardsSkeleton type="hosted" />}

          {/* The list could not be loaded */}
          {!loading && hosted.error && (
            <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">{hosted.error}</p>
              <button
                type="button"
                onClick={hosted.reload}
                className="inline-flex h-9 items-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:bg-[#131313] dark:text-gray-200 dark:hover:bg-[#1a1a1a]"
              >
                Try again
              </button>
            </div>
          )}

          {/* Empty State */}
          <AnimatePresence>
            {nothingToShow && !hosted.appliedSearch && !searchLoading && (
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
                            alt="No quizzes illustration"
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
                            Ready to create your first quiz?
                          </h2>
                          <p className={emptyText}>
                            Build engaging quizzes that captivate your audience
                            and make learning interactive.
                          </p>

                          {/* Feature List - Desktop Only */}
                          <div className="hidden lg:block space-y-2 max-w-md mx-auto lg:mx-0 pt-1">
                            {[
                              "Real-time results and analytics",
                              "Support for multiple participants",
                              "Easy sharing with join codes",
                              "Detailed performance insights",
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
                              onClick={() => handleNavigate("/createQuiz")}
                              onMouseEnter={() => router.prefetch("/createQuiz")}
                              className={btnPrimary}
                            >
                              {navigatingTo === "/createQuiz" ? (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                              ) : (
                                "Create Your First Quiz"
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
          {nothingToShow && hosted.appliedSearch && !searchLoading && (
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

                  {/* Action Button */}
                  <div className="mt-5">
                    <button
                      onClick={() => setSearchTerm("")}
                      className={btnSecondary}
                    >
                      Clear Search
                    </button>
                  </div>
                </div>
              </div>
            )}

          {/* Quizzes Grid */}
          {!loading && quizzes.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <motion.button
                onClick={() => handleNavigate("/createQuiz")}
                onMouseEnter={() => router.prefetch("/createQuiz")}
                whileHover={{ y: -2 }}
                className="relative flex flex-col items-center justify-center border-2 border-dashed border-gray-200 dark:border-white/10 bg-white dark:bg-[#151515]/40 hover:border-gray-400 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] shadow-sm hover:shadow-md transition-all duration-200 p-5 rounded-xl group/add disabled:opacity-70"
                style={{ minHeight: "192px" }}
              >
                {/* Actual button content */}
                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-colors group-hover/add:border-gray-400 dark:border-white/15 dark:bg-[#1a1a1a]">
                  {navigatingTo === "/createQuiz" ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-400 border-t-transparent dark:border-gray-500" />
                  ) : (
                    <Plus className="h-5 w-5 text-gray-400 transition-colors group-hover/add:text-black dark:text-gray-500 dark:group-hover/add:text-white" />
                  )}
                </div>
                <span className="text-sm font-medium text-gray-500 transition-colors group-hover/add:text-black dark:text-gray-400 dark:group-hover/add:text-white">
                  {navigatingTo === "/createQuiz" ? "Preparing…" : "New quiz"}
                </span>
              </motion.button>
              <AnimatePresence initial={false} mode="popLayout">
                {quizzes.map((quiz) => (
                  <motion.div
                    key={quiz.quizId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    whileHover={{ y: -2 }}
                    onClick={() => handleQuizClick(quiz)}
                    onMouseEnter={() => {
                      const path = quiz.status === "active"
                        ? `/hosted/${quiz.quizId}`
                        : quiz.status === "published"
                        ? `/dashboard/quizzes/host/${quiz.quizId}`
                        : `/dashboard/quizzes/create?quizId=${quiz.quizId}&edit=true`;
                      router.prefetch(path);
                    }}
                    className={`${cardPad} relative flex flex-col h-full bg-white dark:bg-[#151515] shadow-sm transition-all duration-300 ease-out cursor-pointer border border-gray-100 dark:border-white/10 hover:shadow-xl dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.8)] hover:border-gray-200 dark:hover:border-white/15 group rounded-xl`}
                    style={{ minHeight: "192px" }}
                  >
                    {/* Loading overlay */}
                    {navigatingTo !== null && (
                      (() => {
                        const path = quiz.status === "active"
                          ? `/hosted/${quiz.quizId}`
                          : quiz.status === "published"
                          ? `/dashboard/quizzes/host/${quiz.quizId}${quiz.joinCode ? `?code=${quiz.joinCode}` : ""}`
                          : `/dashboard/quizzes/create?quizId=${quiz.quizId}&edit=true`;
                        return navigatingTo === path ? (
                          <div className="absolute inset-0 bg-white/50 dark:bg-[#151515]/50 backdrop-blur-[1px] flex items-center justify-center rounded-xl z-10 transition-all">
                            <div className="h-5 w-5 animate-spin rounded-full border-2 border-black border-t-transparent dark:border-white" />
                          </div>
                        ) : null;
                      })()
                    )}
                    {/* Header with Title and Actions */}
                    <div className="mb-auto flex items-start justify-between gap-3">
                      <h3 className={`${cardTitle} line-clamp-2`}>
                        {quiz.title}
                      </h3>
                      <div className="-mr-1.5 -mt-1.5 flex shrink-0 flex-col items-end gap-2">
                        <button
                          onClick={(e) =>
                            handleDeleteQuiz(quiz.quizId, e, quiz.status)
                          }
                          disabled={
                            deletingQuizId === quiz.quizId ||
                            quiz.status === "active"
                          }
                          className={btnIconDanger}
                          title={
                            quiz.status === "active"
                              ? "Cannot delete an active quiz"
                              : "Delete quiz"
                          }
                        >
                          {deletingQuizId === quiz.quizId ? (
                            <div className="w-4 h-4 border-2 border-red-500 dark:border-red-400 border-t-transparent animate-spin rounded-full"></div>
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className={`${metaText} mb-3 mt-1.5 flex items-center justify-between gap-2`}>
                      <span className="truncate">
                        Created {new Date(quiz.createdAt).toLocaleDateString()}
                      </span>
                      <span className="shrink-0">
                        Updated {new Date(quiz.updatedAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Quiz Description */}
                    {quiz.description && (
                      <p className="hidden sm:block text-gray-600 dark:text-gray-400 text-sm mb-3 line-clamp-2">
                        {quiz.description}
                      </p>
                    )}

                    {/* Quiz Stats */}
                    <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-3 dark:border-white/10">
                      <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-black dark:text-white">
                            {quiz.questions.length}
                          </span>
                          <span>Qs</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center shrink-0">
                        <span
                          className={`${chip} ${getStatusColor(
                            quiz.status,
                          )}`}
                        >
                          {getStatusText(quiz.status)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
          {!loading && (quizzes.length > 0 || hosted.moreError) && (
            <LoadMore
              className="mt-6 sm:mt-8"
              shown={hosted.items.length}
              total={hosted.total}
              hasMore={hosted.hasMore}
              loading={hosted.loadingMore}
              error={hosted.moreError}
              onLoadMore={hosted.loadMore}
              pageSize={PAGE_SIZE}
            />
          )}
          </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function QuizzesPage() {
  return (
    <Suspense fallback={<QuizzesSkeleton />}>
      <QuizzesContent />
    </Suspense>
  );
}
