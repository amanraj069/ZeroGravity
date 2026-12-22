"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { DashboardLayout } from "@/components/dashboard";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import {
  academiaService,
  type Semester,
  type Course,
  GRADE_OPTIONS,
} from "@/services/academiaService";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { BookOpen, Plus } from "lucide-react";
import { btnPrimary } from "@/lib/ui";
import SemesterDetailSkeleton from "@/components/academia/SemesterDetailSkeleton";

export default function SemesterDetailPage() {
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const semesterId = params?.semesterId as string;

  const [semester, setSemester] = useState<Semester | null>(null);
  const { confirmDelete } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedCourses, setExpandedCourses] = useState<Set<string>>(
    new Set(),
  );

  // New course form
  const [addingCourse, setAddingCourse] = useState(false);
  const [showAddCoursePrompt, setShowAddCoursePrompt] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseGrade, setNewCourseGrade] = useState("");
  const [newCourseCredits, setNewCourseCredits] = useState(4);
  const [newCourseAdditionalInfo, setNewCourseAdditionalInfo] = useState("");
  const [newCourseAbsents, setNewCourseAbsents] = useState(0);

  // Editing states
  const [editingCourse, setEditingCourse] = useState<string | null>(null);
  const [editCourseName, setEditCourseName] = useState("");
  const [editCourseGrade, setEditCourseGrade] = useState("");
  const [editCourseCredits, setEditCourseCredits] = useState(4);
  const [editCourseAdditionalInfo, setEditCourseAdditionalInfo] = useState("");
  const [editCourseAbsents, setEditCourseAbsents] = useState(0);

  const fetchSemester = useCallback(async () => {
    if (!semesterId) return;
    try {
      setLoading(true);
      setError("");
      const data = await academiaService.getSemester(semesterId);
      setSemester(data);
    } catch (err: unknown) {
      console.error("Error fetching semester:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load semester";
      setError(errorMessage);
      if (errorMessage.includes("not found")) {
        router.push("/dashboard/academia");
      }
    } finally {
      setLoading(false);
    }
  }, [semesterId, router]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    } else if (isLoggedIn && semesterId) {
      fetchSemester();
    }
  }, [isLoggedIn, authLoading, semesterId, router, fetchSemester]);

  const handleAddCourseClick = () => {
    setShowAddCoursePrompt(true);
    setNewCourseName("");
    setNewCourseGrade("");
    setNewCourseCredits(4);
    setNewCourseAdditionalInfo("");
    setNewCourseAbsents(0);
  };

  const handleAddCourse = async () => {
    if (!newCourseName.trim()) {
      setError("Please enter a course name");
      return;
    }

    try {
      setAddingCourse(true);
      setError("");
      const newCourse = await academiaService.addCourse(semesterId, {
        name: newCourseName.trim(),
        grade: newCourseGrade.trim() || undefined,
        credits: newCourseCredits,
        additionalInfo: newCourseAdditionalInfo.trim() || undefined,
        absents: newCourseAbsents,
      });
      setSemester((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          courses: [...prev.courses, newCourse],
        };
      });
      setNewCourseName("");
      setNewCourseGrade("");
      setNewCourseCredits(4);
      setNewCourseAdditionalInfo("");
      setNewCourseAbsents(0);
      setShowAddCoursePrompt(false);
    } catch (err: unknown) {
      console.error("Error adding course:", err);
      setError(err instanceof Error ? err.message : "Failed to add course");
    } finally {
      setAddingCourse(false);
    }
  };

  const handleCancelAddCourse = () => {
    setShowAddCoursePrompt(false);
    setNewCourseName("");
    setNewCourseGrade("");
    setNewCourseCredits(4);
    setNewCourseAdditionalInfo("");
    setNewCourseAbsents(0);
  };

  const handleUpdateCourse = async (courseId: string) => {
    try {
      setError("");
      const updatedCourse = await academiaService.updateCourse(
        semesterId,
        courseId,
        {
          name: editCourseName.trim(),
          grade: editCourseGrade.trim(),
          credits: editCourseCredits,
          additionalInfo: editCourseAdditionalInfo.trim(),
          absents: editCourseAbsents,
        },
      );
      setSemester((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          courses: prev.courses.map((c) =>
            c.courseId === courseId ? updatedCourse : c,
          ),
        };
      });
      setEditingCourse(null);
      setEditCourseName("");
      setEditCourseGrade("");
      setEditCourseCredits(4);
      setEditCourseAdditionalInfo("");
      setEditCourseAbsents(0);
    } catch (err: unknown) {
      console.error("Error updating course:", err);
      setError(err instanceof Error ? err.message : "Failed to update course");
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    const course = semester?.courses.find((c) => c.courseId === courseId);
    const confirmed = await confirmDelete({
      what: "course",
      name: course?.name,
      detail: "Its grade, credits and notes go with it, and this semester's SGPA is worked out again.",
    });
    if (!confirmed) return;

    try {
      setError("");
      await academiaService.deleteCourse(semesterId, courseId);
      setSemester((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          courses: prev.courses.filter((c) => c.courseId !== courseId),
        };
      });
      setExpandedCourses((prev) => {
        const newSet = new Set(prev);
        newSet.delete(courseId);
        return newSet;
      });
    } catch (err: unknown) {
      console.error("Error deleting course:", err);
      setError(err instanceof Error ? err.message : "Failed to delete course");
    }
  };

  const toggleCourseExpand = (courseId: string) => {
    setExpandedCourses((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(courseId)) {
        newSet.delete(courseId);
      } else {
        newSet.add(courseId);
      }
      return newSet;
    });
  };

  const startEditing = (course: Course) => {
    setEditingCourse(course.courseId);
    setEditCourseName(course.name);
    setEditCourseGrade(course.grade || "");
    setEditCourseCredits(course.credits ?? 4);
    setEditCourseAdditionalInfo(course.additionalInfo || "");
    setEditCourseAbsents(course.absents || 0);
  };

  const cancelEditing = () => {
    setEditingCourse(null);
    setEditCourseName("");
    setEditCourseGrade("");
    setEditCourseCredits(4);
    setEditCourseAdditionalInfo("");
    setEditCourseAbsents(0);
  };

  if (authLoading || loading) {
    return <SemesterDetailSkeleton />;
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

  if (!semester) {
    return (
      <DashboardLayout>
        <div className="mt-2 sm:mt-4">
          <PageHeader title="Semester Not Found" backHref="/dashboard/academia" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mt-2 sm:mt-4">
        {/* Header */}
        <PageHeader
          backHref="/dashboard/academia"
          title={
            semester.name.includes(":")
              ? `Semester ${semester.order + 1}`
              : semester.name
          }
          subtitle="Manage your Courses"
          actions={
            <button
              onClick={handleAddCourseClick}
              disabled={addingCourse || showAddCoursePrompt}
              className="group relative inline-flex h-9 items-center gap-1.5 whitespace-nowrap px-3.5 text-sm font-medium tracking-wide text-white dark:text-black transition-all duration-300 rounded-lg overflow-hidden shrink-0"
            >
              <div className="absolute inset-0 bg-black dark:bg-white transition-all duration-300 group-hover:opacity-90" />
              <span className="relative text-base leading-none">+</span>
              <span className="relative text-sm font-medium hidden sm:inline">
                Add course
              </span>
              <span className="relative text-sm font-medium sm:hidden">
                Add
              </span>
            </button>
          }
        />

        {/* Add Course Prompt Modal */}
        {showAddCoursePrompt && (
          <div className="mb-3 sm:mb-6 border border-gray-200 dark:border-white/10 bg-white dark:bg-[#101010] shadow-sm dark:shadow-[0_12px_25px_rgba(0,0,0,0.45)] p-4 sm:p-5 rounded-xl">
            <h3 className="text-base font-medium text-black dark:text-white mb-3 sm:mb-4">
              Add New Course
            </h3>
            <div className="space-y-3 sm:space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                <div className="sm:col-span-5">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Course Name
                  </label>
                  <input
                    type="text"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    placeholder="Enter course name"
                    className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                    autoFocus
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Grade
                  </label>
                  <select
                    value={newCourseGrade}
                    onChange={(e) => setNewCourseGrade(e.target.value)}
                    className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                    style={{
                      paddingRight: "2rem",
                      minHeight: "2.5rem",
                    }}
                  >
                    <option value="" className="text-sm">
                      Select Grade
                    </option>
                    {GRADE_OPTIONS.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                        className="text-sm"
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Credits
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={newCourseCredits}
                    onChange={(e) =>
                      setNewCourseCredits(Number(e.target.value))
                    }
                    className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                <div className="sm:col-span-12">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Absents
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newCourseAbsents}
                    onChange={(e) =>
                      setNewCourseAbsents(Number(e.target.value))
                    }
                    className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Additional Info
                </label>
                <textarea
                  value={newCourseAdditionalInfo}
                  onChange={(e) => setNewCourseAdditionalInfo(e.target.value)}
                  placeholder={`e.g., Mid1: 19/20
Mid1 Evaluation: 13/15
Assignment: 8/10
...`}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 font-mono text-sm rounded-lg transition-all"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Write additional information like evaluations, assignments,
                  etc.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 mt-2">
                <button
                  onClick={handleAddCourse}
                  disabled={addingCourse}
                  className="w-full h-9 px-3.5 bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm rounded-lg font-medium shadow-sm"
                >
                  {addingCourse ? "Adding..." : "Add"}
                </button>
                <button
                  onClick={handleCancelAddCourse}
                  className="w-full h-9 px-3.5 bg-gray-100 dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-[#252525] transition-all text-sm rounded-lg font-medium border border-gray-200 dark:border-white/15 shadow-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-3 sm:mb-6 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-red-600 dark:text-red-400 text-sm">
              {error}
            </p>
          </div>
        )}

        {/* Courses List */}
        {semester.courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses yet"
            description="Add your courses to track grades and attendance for this semester."
            action={
              <button onClick={handleAddCourseClick} className={btnPrimary}>
                <Plus className="h-4 w-4" />
                Add course
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 md:grid-cols-2">
            {/* Two courses a row from md up, like the semester list; a course being edited takes the
                full row for its form. items-start: opening one course doesn't stretch its neighbour. */}
            {semester.courses.map((course) => (
              <div
                key={course.courseId}
                className={`group/card border border-gray-200 dark:border-white/10 bg-white dark:bg-[#101010] hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-[#1a1a1a] shadow-sm transition-all duration-300 rounded-xl p-4 sm:p-5 ${
                  editingCourse === course.courseId ? "md:col-span-2" : ""
                }`}
              >
                {editingCourse === course.courseId ? (
                  /* Edit Mode */
                  <div className="space-y-3 sm:space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                      <div className="sm:col-span-5">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                          Course Name
                        </label>
                        <input
                          type="text"
                          value={editCourseName}
                          onChange={(e) => setEditCourseName(e.target.value)}
                          className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                          Grade
                        </label>
                        <select
                          value={editCourseGrade}
                          onChange={(e) => setEditCourseGrade(e.target.value)}
                          className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                          style={{
                            paddingRight: "2rem",
                            minHeight: "2.5rem",
                          }}
                        >
                          <option value="" className="text-sm">
                            Select Grade
                          </option>
                          {GRADE_OPTIONS.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                              className="text-sm"
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                          Credits
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={editCourseCredits}
                          onChange={(e) =>
                            setEditCourseCredits(Number(e.target.value))
                          }
                          className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                      <div className="sm:col-span-12">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                          Absents
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editCourseAbsents}
                          onChange={(e) =>
                            setEditCourseAbsents(Number(e.target.value))
                          }
                          className="w-full h-10 px-3 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 text-sm rounded-lg transition-all"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                        Additional Info
                      </label>
                      <textarea
                        value={editCourseAdditionalInfo}
                        onChange={(e) =>
                          setEditCourseAdditionalInfo(e.target.value)
                        }
                        placeholder={`e.g., Mid1: 19/20
Mid1 Evaluation: 13/15
Assignment: 8/10
...`}
                        rows={6}
                        className="w-full px-3 py-2 border border-gray-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-black dark:text-white focus:outline-none focus:border-gray-400 dark:focus:border-white/25 font-mono text-sm rounded-lg transition-all"
                      />
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        Write additional information like evaluations,
                        assignments, etc.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 mt-2">
                      <button
                        onClick={() => handleUpdateCourse(course.courseId)}
                        className="w-full h-9 px-3.5 bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition-all text-sm rounded-lg font-medium shadow-sm"
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEditing}
                        className="w-full h-9 px-3.5 bg-gray-100 dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-[#252525] transition-all text-sm rounded-lg font-medium border border-gray-200 dark:border-white/15 shadow-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  /* View Mode */
                  <>
                    <div
                      className="flex items-start justify-between mb-3 sm:mb-4 cursor-pointer"
                      onClick={() => toggleCourseExpand(course.courseId)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-3">
                          <h3 className="text-[15px] sm:text-base font-medium leading-snug text-gray-900 dark:text-white transition-colors truncate">
                            {course.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
                          {course.grade && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                                Grade
                              </span>
                              <span className="text-sm text-gray-900 dark:text-gray-100 font-bold">
                                {course.grade}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                              Credits
                            </span>
                            <span className="text-sm text-gray-900 dark:text-gray-100 font-bold">
                              {course.credits ?? 4}
                            </span>
                          </div>
                          {course.absents > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                                Absents
                              </span>
                              <span className="text-sm text-red-500 dark:text-red-400 font-bold">
                                {course.absents}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCourseExpand(course.courseId);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                          title="Toggle additional info"
                        >
                          {expandedCourses.has(course.courseId) ? (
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
                                d="M5 15l7-7 7 7"
                              />
                            </svg>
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
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditing(course);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                          title="Edit course"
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
                            e.stopPropagation();
                            handleDeleteCourse(course.courseId);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 transition-colors"
                          title="Delete course"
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
                      </div>
                    </div>

                    {/* Expanded Additional Info */}
                    {expandedCourses.has(course.courseId) && (
                      <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-200 dark:border-white/15">
                        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Additional Information
                        </h4>
                        {course.additionalInfo ? (
                          <div className="p-3 sm:p-4 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-lg">
                            <pre className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300 font-mono">
                              {course.additionalInfo}
                            </pre>
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                            No additional information added yet. Click edit to
                            add details like evaluations, assignments, etc.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}

            {/* Add course: the same dashed card as Add semester on the Academia page, last in the
                grid; hidden while the add form is open */}
            {!showAddCoursePrompt && (
              <button
                type="button"
                onClick={handleAddCourseClick}
                disabled={addingCourse}
                className="group/add flex min-h-[104px] items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-white p-4 shadow-sm transition-all duration-300 press-soft hover:-translate-y-0.5 hover:border-gray-400 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-[#101010]/40 dark:hover:border-white/25 dark:hover:bg-[#1a1a1a] sm:min-h-[112px] sm:p-5"
              >
                <span className="flex flex-col items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-colors group-hover/add:border-gray-400 dark:border-white/15 dark:bg-[#1a1a1a] dark:group-hover/add:border-white/30">
                    <Plus className="h-5 w-5 text-gray-400 transition-colors group-hover/add:text-black dark:text-gray-500 dark:group-hover/add:text-white" />
                  </span>
                  <span className="text-sm font-medium text-gray-400 transition-colors group-hover/add:text-black dark:text-gray-500 dark:group-hover/add:text-white">
                    Add course
                  </span>
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
