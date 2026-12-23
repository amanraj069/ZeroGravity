"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { VERIFY_EMAIL_KEY } from "@/lib/verifyEmail";
import { safeNextPath } from "@/lib/nextPath";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { START_PAGE_PATH } from "@/lib/preferences";
import { API_ENDPOINTS, apiCall } from "@/config/api";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import AuthLayout from "@/components/auth/AuthLayout";
import { AuthHeader, FormAlert, OrDivider, PasswordField, SubmitButton, TextField } from "@/components/auth/AuthFields";

function LoginForm() {
  const { login, loginWithGoogle, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  useEffect(() => {
    // Signed in (already, or just now): go to the start page chosen in Settings
    if (user) {
      const start = user.preferences?.startPage;
      router.replace(safeNextPath(searchParams?.get("next")) ?? (start ? START_PAGE_PATH[start] : "/dashboard"));
    }
  }, [user, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    // Basic validation
    if (!formData.email || !formData.password) {
      setError("Please fill in all fields");
      setIsLoading(false);
      return;
    }

    try {
      // First, check if signin is enabled
      const signinStatusResponse = await apiCall(
        API_ENDPOINTS.AUTH.SIGNIN_STATUS,
      );
      const signinStatusData = await signinStatusResponse.json();

      if (!signinStatusData.success || !signinStatusData.enabled) {
        setError("Logging in is currently disabled");
        setIsLoading(false);
        return;
      }

      // Then, check if user exists
      const checkUserResponse = await apiCall(
        API_ENDPOINTS.AUTH.CHECK_USER(formData.email),
      );
      const checkUserData = await checkUserResponse.json();

      if (checkUserData.success && checkUserData.exists) {
        // User exists, proceed with login (no signup check needed)
        const result = await login(formData.email, formData.password);

        if (result.success) {
          // The effect above redirects once the user is set
        } else if (result.requiresVerification) {
          // Signed up but never entered the code: finish that step instead of a dead end
          sessionStorage.setItem(VERIFY_EMAIL_KEY, result.email || formData.email);
          const next = safeNextPath(searchParams?.get("next"));
          const nextQuery = next ? "&next=" + encodeURIComponent(next) : "";
          router.push(`/signup?verify=1${nextQuery}`);
        } else {
          setError(result.message);
        }
      } else {
        // User doesn't exist, check signup status before allowing signup
        const signupStatusResponse = await apiCall(
          API_ENDPOINTS.AUTH.SIGNUP_STATUS,
        );
        const signupStatusData = await signupStatusResponse.json();

        if (signupStatusData.success && signupStatusData.enabled) {
          // Signup is enabled, redirect to signup page
          setError("User not found. Please sign up first.");
          setTimeout(() => {
            router.push("/signup");
          }, 2000);
        } else {
          // Signup is disabled
          setError("User not found and signup is currently disabled.");
        }
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Memoize Google Sign-In callback to prevent rerenders when form inputs change
  const handleGoogleSignInSuccess = useCallback(
    async (credential: string) => {
      setIsGoogleLoading(true);
      setError("");

      try {
        const signinStatusResponse = await apiCall(
          API_ENDPOINTS.AUTH.SIGNIN_STATUS,
        );
        const signinStatusData = await signinStatusResponse.json();

        if (!signinStatusData.success || !signinStatusData.enabled) {
          setError("Logging in is currently disabled");
          setIsGoogleLoading(false);
          return;
        }

        const luckyCode = searchParams?.get("luckyCode");
        const result = await loginWithGoogle(credential, luckyCode);

        if (result.success) {
          // The effect above redirects once the user is set
        } else {
          setError(result.message || "Google authentication failed");
        }
      } catch (err) {
        console.error("Google login error:", err);
        setError("An unexpected error occurred during Google authentication");
      } finally {
        setIsGoogleLoading(false);
      }
    },
    [loginWithGoogle, searchParams],
  );

  const handleGoogleSignInError = useCallback(() => {
    setError("Google authentication failed. Please try again.");
    setIsGoogleLoading(false);
  }, []);

  // Don't render anything if user is logged in (will redirect)
  if (user) {
    return null;
  }

  return (
    <AuthLayout
      heading={<>Can you defy<br />the gravity?</>}
      subheading="Push your limits, earn streaks, and rise up the leaderboard, one task at a time."
    >
      <AuthHeader title="Welcome back" subtitle="Log in to your ZeroGravity account." />

      {error && <FormAlert>{error}</FormAlert>}

      <GoogleSignInButton
        onSuccess={handleGoogleSignInSuccess}
        onError={handleGoogleSignInError}
        disabled={isLoading}
        isLoading={isGoogleLoading}
      />

      <OrDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Email"
          type="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
        <PasswordField
          label="Password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          required
          autoComplete="current-password"
          labelAction={
            <Link
              href="/forgot-password"
              className="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
            >
              Forgot password?
            </Link>
          }
        />
        <div className="pt-2">
          <SubmitButton loading={isLoading} loadingText="Logging in..." disabled={isGoogleLoading}>
            Log in
          </SubmitButton>
        </div>
      </form>

      <p className="mt-8 text-center text-sm text-gray-500 dark:text-gray-400">
        Don&apos;t have an account?{" "}
        <Link
          href={searchParams?.toString() ? `/signup?${searchParams.toString()}` : "/signup"}
          className="font-medium text-gray-900 dark:text-white hover:underline underline-offset-4"
        >
          Sign up
        </Link>
      </p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
