"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { API_ENDPOINTS, apiCall, apiCallWithAuth } from "@/config/api";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { showPointsPopup } from "@/components/PointsPopup";
import { closeSocket, reconnectSocket } from "@/services/socketClient";
import { unreadStore } from "@/lib/unreadStore";

interface User {
  _id: string;
  userId: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "student" | "admin";
  subscription: "basic" | "pro";
  isActive: boolean;
  isVerified: boolean;
  profilePicture?: string;
  phoneNumber?: string;
  autoStopQuizDuration?: number;
  createdAt: string;
  updatedAt: string;
  // Gamification fields
  points?: number;
  totalPointsEarned?: number;
  unlockedBorders?: string[];
  equippedBorder?: string;
  consecutiveLoginDays?: number;
  // 7-day login streak fields
  loginStreakDay?: number;
  loginStreakCompleted?: boolean;
  loginStreakClaimed?: boolean;
  aiGenerationCount?: number;
  studyPlanGenerationCount?: number;
  selectedBadges?: string[];
  displayBadge?: string;
  usernameChangesCount?: number;
  isProfilePublic?: boolean;
  hideProfileVisits?: boolean;
  preferences?: Partial<import("@/lib/preferences").Preferences>;
}

interface LoginReward {
  pointsAwarded: number;
  pointsBreakdown: { reason: string; points: number }[];
  consecutiveLoginDays: number;
}

interface StreakInfo {
  currentDay: number;
  completed: boolean;
  claimed: boolean;
  isWelcomeBack?: boolean;
}

interface AuthContextType {
  user: User | null;
  userId: string | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  login: (
    email: string,
    password: string,
  ) => Promise<{
    success: boolean;
    message: string;
    requiresVerification?: boolean;
    email?: string;
    loginReward?: LoginReward;
    streakInfo?: StreakInfo;
  }>;
  logout: () => Promise<void>;
  loginWithGoogle: (
    credential: string,
    luckyCode?: string | null,
  ) => Promise<{ success: boolean; message: string; streakInfo?: StreakInfo }>;
  checkSession: (silent?: boolean) => Promise<void>;
  sendOtp: (
    userData: SignupData,
  ) => Promise<{ success: boolean; message: string; email?: string }>;
  verifyOtp: (
    email: string,
    otp: string,
    luckyCode?: string | null,
  ) => Promise<{ success: boolean; message: string }>;
  resendOtp: (email: string) => Promise<{ success: boolean; message: string }>;
  refreshPoints: () => Promise<void>;
  updateUserPoints: (newPoints: number) => void;
}

interface SignupData {
  username: string;
  email: string;
  password: string;
  name: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  // Someone signed out, or someone else signed in: drop what was loaded for the last person, and
  // open the live connection again as the new one (the server reads who you are when it opens).
  // undefined: the first session check hasn't answered yet, so there is nobody to clean up after.
  const lastUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (isLoading) return;
    const last = lastUserIdRef.current;
    lastUserIdRef.current = userId;
    if (last === undefined || last === userId) return;
    if (last) {
      queryClient.clear();
      unreadStore.reset();
    }
    if (userId) reconnectSocket();
    else closeSocket();
  }, [isLoading, userId, queryClient]);

  // Function to get userId from cookies (client-side)
  // const getUserIdFromCookies = (): string | null => {
  //   if (typeof window === "undefined") return null;

  //   const cookies = document.cookie.split(";");
  //   const userIdCookie = cookies.find((cookie) =>
  //     cookie.trim().startsWith("userId=")
  //   );

  //   if (userIdCookie) {
  //     return userIdCookie.split("=")[1];
  //   }

  //   return null;
  // };

  // Check session status on component mount and when needed
  // Bug 9/15 fix: wrap in useCallback so the periodic interval and event
  // handlers always reference a stable function and never capture a stale closure.
  const checkSession = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      if (process.env.NODE_ENV === "development") {
        console.log("Checking session...");
      }

      // Use apiCallWithAuth to support both cookies and token-based auth
      const response = await apiCallWithAuth(
        API_ENDPOINTS.AUTH.SESSION_STATUS,
        {
          method: "GET",
        },
      );

      if (response.status === 429) {
        if (process.env.NODE_ENV === "development") {
          console.warn("Session check rate limited (429). Keeping current auth state.");
        }
        if (!silent && localStorage.getItem("authToken")) {
          // Optimistically keep logged in state if token exists during initial load
          setIsLoggedIn(true);
        }
        return;
      }

      const data = await response.json();
      if (process.env.NODE_ENV === "development") {
        console.log("Session check response:", data);
      }

      if (data.success && data.isLoggedIn) {
        setUser(data.user);
        setUserId(data.userId);
        setIsLoggedIn(true);
        if (process.env.NODE_ENV === "development") {
          console.log("User logged in:", data.user);
        }

        // Ensure token is stored if available (in case it wasn't stored before)
        if (data.token) {
          localStorage.setItem("authToken", data.token);
        }
      } else {
        setUser(null);
        setUserId(null);
        setIsLoggedIn(false);
        if (process.env.NODE_ENV === "development") {
          console.log("User not logged in");
        }
      }
    } catch (error) {
      console.error("Session check failed:", error);
      // Only reset auth state on initial check, not periodic silent checks
      if (!silent) {
        setUser(null);
        setUserId(null);
        setIsLoggedIn(false);
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []); // no deps — only touches state setters which are stable

  // Login function
  const login = async (
    email: string,
    password: string,
  ): Promise<{
    success: boolean;
    message: string;
    requiresVerification?: boolean;
    email?: string;
    loginReward?: LoginReward;
    streakInfo?: StreakInfo;
  }> => {
    try {
      if (process.env.NODE_ENV === "development") {
        console.log("Attempting login for:", email);
      }
      const response = await apiCall(API_ENDPOINTS.AUTH.LOGIN, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (process.env.NODE_ENV === "development") {
        console.log("Login response:", data);
      }

      if (data.success) {
        setUser(data.user);
        setUserId(data.userId);
        setIsLoggedIn(true);

        // Store token in localStorage as fallback for cookie issues
        if (data.token) {
          localStorage.setItem("authToken", data.token);
        }

        // Store streak info in localStorage if available (for immediate popup on redirect)
        if (
          data.streakInfo &&
          data.streakInfo.currentDay > 0 &&
          !data.streakInfo.claimed
        ) {
          localStorage.setItem(
            "pendingStreakInfo",
            JSON.stringify(data.streakInfo),
          );
        }

        // Coins for signing in today; the pop-up outlives the move to the dashboard
        showPointsPopup(data.loginReward?.pointsAwarded);

        if (process.env.NODE_ENV === "development") {
          console.log("Login successful, user:", data.user);
          console.log("UserId:", data.userId);
        }
        return {
          success: true,
          message: data.message,
          loginReward: data.loginReward,
          streakInfo: data.streakInfo,
        };
      } else {
        if (process.env.NODE_ENV === "development") {
          console.log("Login failed:", data.message);
        }
        return {
          success: false,
          message: data.message || "Login failed",
          requiresVerification: data.requiresVerification,
          email: data.email,
        };
      }
    } catch (error) {
      console.error("Login error:", error);
      return {
        success: false,
        message:
          "Network error. Please check if the backend server is running.",
      };
    }
  };

  // Send OTP function
  const sendOtp = async (
    userData: SignupData,
  ): Promise<{ success: boolean; message: string; email?: string }> => {
    try {
      const response = await apiCall(API_ENDPOINTS.AUTH.SEND_OTP, {
        method: "POST",
        body: JSON.stringify(userData),
      });

      const data = await response.json();

      if (data.success) {
        return { success: true, message: data.message, email: data.email };
      } else {
        return {
          success: false,
          message: data.message || "Failed to send OTP",
        };
      }
    } catch (error) {
      console.error("Send OTP error:", error);
      return {
        success: false,
        message:
          "Network error. Please check if the backend server is running.",
      };
    }
  };

  // Verify OTP function
  const verifyOtp = async (
    email: string,
    otp: string,
    luckyCode?: string | null,
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await apiCall(API_ENDPOINTS.AUTH.VERIFY_OTP, {
        method: "POST",
        body: JSON.stringify({ email, otp, luckyCode }),
      });

      const data = await response.json();

      if (data.success) {
        setUser(data.user);
        setUserId(data.userId);
        setIsLoggedIn(true);

        // Store token in localStorage as fallback for cookie issues
        if (data.token) {
          localStorage.setItem("authToken", data.token);
        }

        return { success: true, message: data.message };
      } else {
        return {
          success: false,
          message: data.message || "OTP verification failed",
        };
      }
    } catch (error) {
      console.error("Verify OTP error:", error);
      return {
        success: false,
        message:
          "Network error. Please check if the backend server is running.",
      };
    }
  };

  // Resend OTP function
  const resendOtp = async (
    email: string,
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await apiCall(API_ENDPOINTS.AUTH.RESEND_OTP, {
        method: "POST",
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.success) {
        return { success: true, message: data.message };
      } else {
        return {
          success: false,
          message: data.message || "Failed to resend OTP",
        };
      }
    } catch (error) {
      console.error("Resend OTP error:", error);
      return {
        success: false,
        message:
          "Network error. Please check if the backend server is running.",
      };
    }
  };

  // Google OAuth login function
  const loginWithGoogle = async (
    credential: string,
    luckyCode?: string | null,
  ): Promise<{
    success: boolean;
    message: string;
    streakInfo?: StreakInfo;
  }> => {
    try {
      if (process.env.NODE_ENV === "development") {
        console.log("Attempting Google login");
      }
      const response = await apiCall(API_ENDPOINTS.AUTH.GOOGLE, {
        method: "POST",
        body: JSON.stringify({ credential, luckyCode }),
      });

      const data = await response.json();
      if (process.env.NODE_ENV === "development") {
        console.log("Google login response:", data);
      }

      if (data.success) {
        setUser(data.user);
        setUserId(data.userId);
        setIsLoggedIn(true);

        // Store token in localStorage as fallback for cookie issues
        if (data.token) {
          localStorage.setItem("authToken", data.token);
        }

        // Store streak info in localStorage if available (for immediate popup on redirect)
        if (
          data.streakInfo &&
          data.streakInfo.currentDay > 0 &&
          !data.streakInfo.claimed
        ) {
          localStorage.setItem(
            "pendingStreakInfo",
            JSON.stringify(data.streakInfo),
          );
        }

        showPointsPopup(data.loginReward?.pointsAwarded);

        if (process.env.NODE_ENV === "development") {
          console.log("Google login successful, user:", data.user);
        }
        return {
          success: true,
          message: data.message,
          streakInfo: data.streakInfo,
        };
      } else {
        if (process.env.NODE_ENV === "development") {
          console.log("Google login failed:", data.message);
        }
        return {
          success: false,
          message: data.message || "Google login failed",
        };
      }
    } catch (error) {
      console.error("Google login error:", error);
      return {
        success: false,
        message:
          "Network error. Please check if the backend server is running.",
      };
    }
  };

  // Logout function
  const logout = async () => {
    try {
      // Send the fallback token too so the server can revoke it, not just the cookie
      const token = localStorage.getItem("authToken");
      await apiCall(API_ENDPOINTS.AUTH.LOGOUT, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setUser(null);
      setUserId(null);
      setIsLoggedIn(false);

      // Clear localStorage token
      localStorage.removeItem("authToken");
    }
  };

  // Refresh points from server
  const refreshPoints = useCallback(async () => {
    try {
      const token = localStorage.getItem("authToken");
      const response = await apiCall(API_ENDPOINTS.SHOP.POINTS, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const data = await response.json();
      if (data.success) {
        // From the latest user, not the one this call started with: a username or badge saved in
        // the meantime must not come undone
        setUser((now) =>
          now && {
            ...now,
            points: data.data.points,
            totalPointsEarned: data.data.totalPointsEarned,
            equippedBorder: data.data.equippedBorder,
          },
        );
      }
      // Points change after tasks, quizzes, goals… which can also unlock badges
      window.dispatchEvent(new Event("zg:check-badges"));
    } catch (error) {
      console.error("Error refreshing points:", error);
    }
  }, []);

  // Update user points locally (for optimistic updates)
  const updateUserPoints = useCallback((newPoints: number) => {
    setUser((now) => now && { ...now, points: newPoints });
  }, []);

  // Check session on mount
  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Periodic session check (silent — no loading state), only while the tab is visible
  const silentSessionCheck = useCallback(() => checkSession(true), [checkSession]);
  useVisibleInterval(silentSessionCheck, isLoggedIn ? 5 * 60 * 1000 : null);

  const value: AuthContextType = {
    user,
    userId,
    isLoggedIn,
    isLoading,
    setUser,
    login,
    logout,
    loginWithGoogle,
    checkSession,
    sendOtp,
    verifyOtp,
    resendOtp,
    refreshPoints,
    updateUserPoints,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;
