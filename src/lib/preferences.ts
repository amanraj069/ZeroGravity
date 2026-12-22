"use client";

import { useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { API_ENDPOINTS, apiCallWithAuth } from "@/config/api";

/** Settings that change how the app behaves. Stored on the account, so they follow the user. */
export interface Preferences {
  /** Where signing in takes you */
  startPage: "dashboard" | "tasks" | "notes";
  /** Which half of Tasks & goals opens first */
  tasksDefaultView: "daily" | "goals";
  defaultTaskPriority: "low" | "medium" | "high";
  /** How many days a new daily task runs by default */
  defaultTaskLength: 1 | 7 | 14 | 30;
  /** The "+10" points animation after completing a task */
  pointsPopup: boolean;
  /** Turn off animations across the app */
  reduceMotion: boolean;
  notesSort: "recent" | "oldest" | "title";
  quizDifficulty: "easy" | "medium" | "hard" | "god";
  quizQuestions: 5 | 10 | 15;
  /** Show the AI credits balance in the top bar */
  creditsInTopBar: boolean;
  /** The welcome tour: the server sets "pending" on new accounts only; finishing or skipping it says "done" */
  intro: "pending" | "done";
}

export const DEFAULT_PREFERENCES: Preferences = {
  startPage: "dashboard",
  tasksDefaultView: "daily",
  defaultTaskPriority: "medium",
  defaultTaskLength: 7,
  pointsPopup: true,
  reduceMotion: false,
  notesSort: "recent",
  quizDifficulty: "medium",
  quizQuestions: 5,
  creditsInTopBar: true,
  intro: "done",
};

export const START_PAGE_PATH: Record<Preferences["startPage"], string> = {
  dashboard: "/dashboard",
  tasks: "/dashboard/goals",
  notes: "/dashboard/notes",
};

/** The user's preferences with defaults filled in (defaults while signed out or loading) */
export function usePreferences(): Preferences {
  const { user } = useAuth();
  return { ...DEFAULT_PREFERENCES, ...(user?.preferences || {}) };
}

/** Saves one preference. Applies at once, and rolls back if the server refuses it. */
export function useSetPreference() {
  const { user, setUser } = useAuth();
  return useCallback(
    async <K extends keyof Preferences>(key: K, value: Preferences[K]): Promise<boolean> => {
      if (!user) return false;
      const before = user;
      setUser({ ...user, preferences: { ...(user.preferences || {}), [key]: value } });
      try {
        const res = await apiCallWithAuth(API_ENDPOINTS.AUTH.UPDATE_PROFILE, {
          method: "PUT",
          body: JSON.stringify({ preferences: { [key]: value } }),
        });
        const data = await res.json();
        if (data.success && data.user) {
          setUser(data.user);
          return true;
        }
      } catch {}
      setUser(before);
      return false;
    },
    [user, setUser],
  );
}
