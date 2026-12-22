"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { DashboardLayout } from "@/components/dashboard";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import { motion, AnimatePresence } from "framer-motion";
import { BackButton } from "@/components/BackButton";
import { Lock } from "lucide-react";
import {
  academiaService,
  type Semester,
  calculateSGPA,
  calculateCGPA,
} from "@/services/academiaService";
import AcademiaSkeleton, { AcademiaGridSkeleton } from "@/components/academia/AcademiaSkeleton";
import { useNavigateTo } from "@/lib/useNavigateTo";
import { btnSmSize } from "@/lib/ui";

export default function AcademiaPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const { confirmDelete } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addingSemester, setAddingSemester] = useState(false);
  const [editingSemesterId, setEditingSemesterId] = useState<string | null>(
    null,
  );
  const [editSemesterName, setEditSemesterName] = useState("");
  const [showCGPAError, setShowCGPAError] = useState(false);
  const [deletingSemesterId, setDeletingSemesterId] = useState<string | null>(
    null,
  );
  const [draggedSemesterId, setDraggedSemesterId] = useState<string | null>(
    null,
  );
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [justSwapped, setJustSwapped] = useState<string | null>(null);
  // Latest click wins: another button or link cancels this spinner (see useNavigateTo)
  const { navigatingTo, navigate: handleNavigate } = useNavigateTo();


  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn) {
      fetchSemesters();
    }
  }, [isLoggedIn, authLoading, router]);

  const fetchSemesters = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await academiaService.getSemesters();
      setSemesters(data);
    } catch (err: unknown) {
      console.error("Error fetching semesters:", err);
      setError(err instanceof Error ? err.message : "Failed to load semesters");
    } finally {
      setLoading(false);
    }
  };

  const handleAddSemester = async () => {
    try {
      setAddingSemester(true);
      setError("");
      const semesterNumber = semesters.length + 1;
      const name = `Semester ${semesterNumber}`;

      // Check if semester name already exists
      const existingSemester = semesters.find(
        (s) => s.name.toLowerCase() === name.toLowerCase(),
      );

      if (existingSemester) {
        // If name exists, try with next number
        let newNumber = semesterNumber + 1;
        while (
          semesters.find(
            (s) =>
              s.name.toLowerCase() === `Semester ${newNumber}`.toLowerCase(),
          )
        ) {
          newNumber++;
        }
        const newName = `Semester ${newNumber}`;
        const newSemester = await academiaService.createSemester({
          name: newName,
        });
        setSemesters([...semesters, newSemester]);
      } else {
        const newSemester = await academiaService.createSemester({ name });
        setSemesters([...semesters, newSemester]);
      }
    } catch (err: unknown) {
      console.error("Error adding semester:", err);
      setError(err instanceof Error ? err.message : "Failed to add semester");
    } finally {
      setAddingSemester(false);
    }
  };

  const handleEditSemester = (semester: Semester) => {
    setEditingSemesterId(semester.semesterId);
    setEditSemesterName(
      semester.name.includes(":")
        ? `Semester ${semester.order + 1}`
        : semester.name,
    );
  };

  const handleSaveEdit = async (semesterId: string) => {
    if (!editSemesterName.trim()) {
      setError("Semester name cannot be empty");
      return;
    }

    // Check if semester name already exists
    const existingSemester = semesters.find(
      (s) =>
        s.semesterId !== semesterId &&
        s.name.toLowerCase() === editSemesterName.trim().toLowerCase(),
    );

    if (existingSemester) {
      setError("A semester with this name already exists");
      return;
    }

    try {
      setError("");
      const updatedSemester = await academiaService.updateSemester(semesterId, {
        name: editSemesterName.trim(),
      });
      setSemesters(
        semesters.map((s) =>
          s.semesterId === semesterId ? updatedSemester : s,
        ),
      );
      setEditingSemesterId(null);
      setEditSemesterName("");
    } catch (err: unknown) {
      console.error("Error updating semester:", err);
      setError(
        err instanceof Error ? err.message : "Failed to update semester",
      );
    }
  };

  const handleCancelEdit = () => {
    setEditingSemesterId(null);
    setEditSemesterName("");
  };

  const handleDeleteSemester = async (semesterId: string) => {
    const target = semesters.find((s) => s.semesterId === semesterId);
    const courses = target?.courses?.length ?? 0;
    const confirmed = await confirmDelete({
      what: "semester",
      name: target?.name,
      detail:
        courses > 0
          ? `Its ${courses === 1 ? "course is" : courses + " courses are"} deleted with it, and your CGPA is worked out again without them.`
          : undefined,
    });
    if (!confirmed) return;

    try {
      setDeletingSemesterId(semesterId);
      setError("");
      await academiaService.deleteSemester(semesterId);
      setSemesters(semesters.filter((s) => s.semesterId !== semesterId));
    } catch (err: unknown) {
      console.error("Error deleting semester:", err);
      setError(
        err instanceof Error ? err.message : "Failed to delete semester",
      );
    } finally {
      setDeletingSemesterId(null);
    }
  };

  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    semesterId: string,
  ) => {
    setDraggedSemesterId(semesterId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/html", "");
  };

  const handleDragEnd = () => {
    // Small delay to let the swap animation complete
    setTimeout(() => {
      setDraggedSemesterId(null);
      setDragOverIndex(null);
    }, 100);
  };

  const handleDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    index: number,
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverIndex(index);
  };

  const handleDrop = async (
    e: React.DragEvent<HTMLDivElement>,
    dropIndex: number,
  ) => {
    e.preventDefault();
    setDragOverIndex(null);

    if (!draggedSemesterId) return;

    const draggedIndex = semesters.findIndex(
      (s) => s.semesterId === draggedSemesterId,
    );

    if (draggedIndex === dropIndex || draggedIndex === -1) {
      setDraggedSemesterId(null);
      return;
    }

    // Swap the two semesters
    const newSemesters = [...semesters];
    const draggedSemester = newSemesters[draggedIndex];
    const dropSemester = newSemesters[dropIndex];
    const temp = draggedSemester;
    newSemesters[draggedIndex] = dropSemester;
    newSemesters[dropIndex] = temp;

    // Mark both semesters as just swapped for animation
    setJustSwapped(`${draggedSemester.semesterId}-${dropSemester.semesterId}`);
    setTimeout(() => setJustSwapped(null), 600);

    // Optimistically update UI
    setSemesters(newSemesters);

    // Update backend
    try {
      const semesterIds = newSemesters.map((s) => s.semesterId);
      await academiaService.reorderSemesters(semesterIds);
    } catch (err: unknown) {
      console.error("Error reordering semesters:", err);
      setError(
        err instanceof Error ? err.message : "Failed to reorder semesters",
      );
      // Revert on error
      fetchSemesters();
    }
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  if (authLoading) {
    return <AcademiaSkeleton />;
  }

  if (!isLoggedIn) {
    return (
      <ZeroGravityLoading
        title="Redirecting"
        subtitle="Redirecting to login..."
        showNavigation={false}
      />
    );
  }

  return (
    <DashboardLayout fill>
      <div className="mt-2 flex flex-1 flex-col sm:mt-4">
        {/* Header */}
        <div className="mb-4 sm:mb-6">
          <div>
            {/* Title and CGPA on same row on mobile */}
            <div className="flex items-center gap-3">
              <BackButton />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl sm:text-3xl font-light text-black dark:text-white">
                  Academia
                </h1>
              </div>
              {(() => {
                const cgpaResult = calculateCGPA(semesters);
                return (
                  <div className="flex-shrink-0">
                    <button
                      onClick={() => {
                        if (cgpaResult.cgpa === null) {
                          setShowCGPAError(true);
                          setTimeout(() => setShowCGPAError(false), 3000);
                        }
                      }}
                      // One line, the same 36px box as the header buttons on other pages
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 transition-colors hover:border-gray-300 dark:border-white/10 dark:bg-[#131313] dark:hover:border-white/20"
                    >
                      <span className="text-sm text-gray-500 dark:text-gray-400">CGPA</span>
                      <span className="text-base font-semibold tabular-nums text-gray-900 dark:text-white">
                        {cgpaResult.cgpa !== null
                          ? cgpaResult.cgpa.toFixed(2)
                          : "—"}
                      </span>
                    </button>
                  </div>
                );
              })()}
            </div>
            {/* CGPA error message */}
            {showCGPAError && (
              <p className="mt-1.5 text-right text-xs text-red-600 dark:text-red-400">
                You need grades in all courses of one sem to see CGPA
              </p>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-3 sm:mb-6 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border-2 border-red-300 dark:border-red-800 shadow-sm rounded-lg">
            <p className="text-red-600 dark:text-red-400 text-sm">
              {error}
            </p>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <AcademiaGridSkeleton />
        ) : (
          <>
            {/* Semesters Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-6">
              <AnimatePresence initial={false} mode="popLayout">
                {semesters.map((semester, index) => (
                  <motion.div
                    key={semester.semesterId}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity: 1,
                      scale:
                        draggedSemesterId === semester.semesterId ? 0.95 : 1,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      layout: {
                        type: "spring",
                        stiffness: 350,
                        damping: 25,
                        mass: 0.7,
                      },
                      opacity: { duration: 0.15, ease: "easeOut" },
                      scale: {
                        duration: 0.2,
                        ease: "easeOut",
                      },
                    }}
                    draggable
                    onDragStart={(e) => {
                      if ("dataTransfer" in e && e.dataTransfer) {
                        handleDragStart(
                          e as unknown as React.DragEvent<HTMLDivElement>,
                          semester.semesterId,
                        );
                      }
                    }}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => {
                      if ("dataTransfer" in e && e.dataTransfer) {
                        handleDragOver(
                          e as unknown as React.DragEvent<HTMLDivElement>,
                          index,
                        );
                      }
                    }}
                    onDrop={(e) => {
                      if ("dataTransfer" in e && e.dataTransfer) {
                        handleDrop(
                          e as unknown as React.DragEvent<HTMLDivElement>,
                          index,
                        );
                      }
                    }}
                    onDragLeave={handleDragLeave}
                    className={`group border border-gray-200 dark:border-white/10 bg-white dark:bg-[#101010] hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] shadow-sm transition-all duration-300 p-4 sm:p-5 relative cursor-move rounded-xl ${draggedSemesterId === semester.semesterId
                      ? "opacity-90 z-50"
                      : ""
                      } ${dragOverIndex === index &&
                        draggedSemesterId !== semester.semesterId
                        ? "border-gray-400 dark:border-white/30 bg-gray-50 dark:bg-white/[0.04] ring-1 ring-gray-300 dark:ring-white/20"
                        : ""
                      } ${justSwapped && justSwapped.includes(semester.semesterId)
                        ? "ring-1 ring-gray-400 dark:ring-white/30"
                        : ""
                      }`}
                  >
                    {editingSemesterId === semester.semesterId ? (
                      /* Edit Mode */
                      <div className="space-y-3 sm:space-y-4">
                        <input
                          type="text"
                          value={editSemesterName}
                          onChange={(e) => setEditSemesterName(e.target.value)}
                          onKeyPress={(e) => {
                            if (e.key === "Enter") {
                              handleSaveEdit(semester.semesterId);
                            } else if (e.key === "Escape") {
                              handleCancelEdit();
                            }
                          }}
                          className="w-full h-10 rounded-lg px-3 border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-[#252525] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white focus:border-transparent text-sm font-medium"
                          autoFocus
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSaveEdit(semester.semesterId)}
                            className={`${btnSmSize} bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200`}
                          >
                            Save
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className={`${btnSmSize} bg-gray-200 dark:bg-[#252525] text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600`}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* View Mode */
                      <>
                        {/* Current Badge / Course Count */}
                        {index === semesters.length - 1 ? (
                          <div className="absolute top-4 sm:top-5 right-4 sm:right-5 transition-opacity duration-200 pointer-events-none max-sm:top-auto max-sm:bottom-4 sm:group-hover:opacity-0">
                            <span className="px-2 py-0.5 text-xs font-medium bg-emerald-950/80 dark:bg-emerald-400/10 text-white dark:text-emerald-400 border border-emerald-500/20 rounded-md shadow-sm">
                              Current
                            </span>
                          </div>
                        ) : (
                          <div className="absolute top-4 sm:top-5 right-4 sm:right-5 transition-opacity duration-200 pointer-events-none max-sm:top-auto max-sm:bottom-4 sm:group-hover:opacity-0">
                            <p className="text-xs font-medium text-gray-400 dark:text-gray-500">
                              {semester.courses.length} course{semester.courses.length !== 1 ? "s" : ""}
                            </p>
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div className="absolute top-2.5 sm:top-3.5 right-2.5 sm:right-3.5 flex gap-1 transition-opacity duration-200 sm:opacity-0 sm:focus-within:opacity-100 sm:group-hover:opacity-100">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              handleEditSemester(semester);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white transition-colors"
                            title="Edit semester name"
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
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                          </button>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              handleDeleteSemester(semester.semesterId);
                            }}
                            disabled={
                              deletingSemesterId === semester.semesterId
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Delete semester"
                          >
                            {deletingSemesterId === semester.semesterId ? (
                              <div className="w-4 h-4 border-2 border-red-600 dark:border-red-400 border-t-transparent rounded-full animate-spin"></div>
                            ) : (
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
                            )}
                          </button>
                        </div>

                        <div
                          onClick={(e) => {
                            // Prevent navigation when dragging
                            if (draggedSemesterId) {
                              e.preventDefault();
                              return;
                            }
                            handleNavigate(`/dashboard/academia/${semester.semesterId}`);
                          }}
                          onMouseEnter={() => router.prefetch(`/dashboard/academia/${semester.semesterId}`)}
                          className="flex flex-col h-full cursor-pointer"
                        >
                          {navigatingTo === `/dashboard/academia/${semester.semesterId}` && (
                            <div className="absolute inset-0 bg-white/50 dark:bg-[#101010]/50 backdrop-blur-[1px] flex items-center justify-center rounded-xl z-30 transition-all">
                              <div className="w-7 h-7 border-[3px] border-black dark:border-white border-t-transparent rounded-full animate-spin" />
                            </div>
                          )}
                          <div className="flex items-center gap-2 mb-3 max-sm:pr-[72px]">
                            <h3 className="text-[15px] sm:text-base font-medium leading-snug text-gray-900 dark:text-white transition-colors truncate">
                              {semester.name.includes(":")
                                ? `Semester ${semester.order + 1}`
                                : semester.name}
                            </h3>
                          </div>
                          <div className="mb-2">
                            {(() => {
                              const sgpa = calculateSGPA(semester.courses);
                              return sgpa !== null ? (
                                <p className="text-sm font-semibold text-black dark:text-white">
                                  SGPA: {sgpa.toFixed(2)}
                                </p>
                              ) : (
                                <p className="text-sm font-semibold text-gray-400 dark:text-gray-500">
                                  No grades yet
                                </p>
                              );
                            })()}
                          </div>
                          {(() => {
                            const coursesWithAbsents = semester.courses.filter(
                              (c) => c.absents > 0,
                            );
                            if (coursesWithAbsents.length === 0) return null;
                            const totalAbsents = coursesWithAbsents.reduce(
                              (sum, c) => sum + c.absents,
                              0,
                            );
                            return (
                              <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                                {totalAbsents} absent
                                {totalAbsents !== 1 ? "s" : ""}
                              </p>
                            );
                          })()}
                          <div className="flex items-center text-gray-400 dark:text-gray-500 group-hover:text-black dark:group-hover:text-white transition-colors text-xs">
                            <span className="mr-2">View Details</span>
                            <span className="transform group-hover:translate-x-1 transition-transform duration-300">
                              →
                            </span>
                          </div>
                        </div>
                      </>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Add Semester Button */}
              <button
                onClick={handleAddSemester}
                disabled={addingSemester}
                className="border-2 border-dashed border-gray-200 dark:border-white/10 bg-white dark:bg-[#101010]/40 hover:border-gray-400 dark:hover:border-white/25 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] shadow-sm transition-all duration-300 press-soft hover:-translate-y-0.5 p-4 sm:p-5 flex items-center justify-center min-h-[111px] sm:min-h-[120px] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl group/add"
              >
                {addingSemester ? (
                  <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm font-medium">Adding...</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 rounded-full bg-gray-50 dark:bg-[#1a1a1a] flex items-center justify-center transition-colors border border-gray-200 dark:border-white/15 group-hover/add:border-gray-400 dark:group-hover/add:border-white/30">
                      <span className="text-2xl text-gray-400 dark:text-gray-500 group-hover/add:text-black dark:group-hover/add:text-white transition-colors">
                        +
                      </span>
                    </div>
                    <span className="text-sm font-medium text-gray-400 dark:text-gray-500 group-hover/add:text-black dark:group-hover/add:text-white transition-colors">
                      Add semester
                    </span>
                  </div>
                )}
              </button>
            </div>
          </>
        )}

        {/* The page's one-line description: pinned to the bottom of the page while the semesters are
            few, and pushed down after them (scrolling with the page) once there are more */}
        <p className="mt-auto flex items-center justify-center gap-1.5 pt-6 text-xs text-gray-500 dark:text-gray-400 sm:pt-8">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Your academics are stored in encrypted format
        </p>
      </div>
    </DashboardLayout>
  );
}
