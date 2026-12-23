"use client";

import Link from "next/link";
import { safeNextPath } from "@/lib/nextPath";
import { VERIFY_EMAIL_KEY } from "@/lib/verifyEmail";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import ZeroGravityLoading from "@/components/ZeroGravityLoading";
import AuthLayout from "@/components/auth/AuthLayout";
import { AuthHeader, FormAlert, OrDivider, PasswordField, SubmitButton, TextField, otpInputClass } from "@/components/auth/AuthFields";

const BRAND_HEADING = <>Start your<br />journey now.</>;
const BRAND_SUBHEADING = "Push your limits, earn streaks, and rise up the leaderboard, one task at a time.";

export default function Signup() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const luckyCode = searchParams?.get("luckyCode");
  // Back to the page they wanted (e.g. a locked section they tried as a guest)
  const afterSignup = safeNextPath(searchParams?.get("next")) ?? "/dashboard";
  const { sendOtp, verifyOtp, resendOtp, loginWithGoogle, user } = useAuth();
  const [isLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [isSignupInProgress, setIsSignupInProgress] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // OTP verification state
  const [showOtpScreen, setShowOtpScreen] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpError, setOtpError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    // Redirect to dashboard if user is already logged in (but not during signup process)
    if (user && !isSignupInProgress) {
      router.push(afterSignup);
    }
  }, [user, router, isSignupInProgress, afterSignup]);

  // Sent here by the login page: the account exists, its email just isn't confirmed yet. The first
  // code has usually expired, so a new one can be sent right away.
  const [fromLogin, setFromLogin] = useState(false);
  const verifyOnly = searchParams?.get("verify") === "1";
  useEffect(() => {
    if (!verifyOnly) return;
    const email = sessionStorage.getItem(VERIFY_EMAIL_KEY);
    if (!email) return;
    setFromLogin(true);
    setVerificationEmail(email);
    setShowOtpScreen(true);
    setIsSignupInProgress(true);
  }, [verifyOnly]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(
        () => setResendCooldown(resendCooldown - 1),
        1000,
      );
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setIsSignupInProgress(true);
    setError("");

    if (
      !formData.name ||
      !formData.username ||
      !formData.email ||
      !formData.password
    ) {
      setError("Please fill in all fields");
      setIsSubmitting(false);
      setIsSignupInProgress(false);
      return;
    }

    const passwordError = validatePassword(formData.password);
    if (passwordError) {
      setError(passwordError);
      setIsSubmitting(false);
      setIsSignupInProgress(false);
      return;
    }

    try {
      const result = await sendOtp(formData);

      if (result.success) {
        // Show OTP verification screen
        setVerificationEmail(result.email || formData.email);
        setShowOtpScreen(true);
        setResendCooldown(60); // 60 seconds cooldown
      } else {
        setError(result.message);
        setIsSignupInProgress(false);
      }
    } catch (err) {
      console.error("Signup error:", err);
      setError("An unexpected error occurred");
      setIsSignupInProgress(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const validatePassword = (password: string) => {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    if (password.length < minLength) {
      return "Password must be at least 8 characters long";
    }
    if (!hasUpperCase) {
      return "Password must contain at least one uppercase letter";
    }
    if (!hasNumber) {
      return "Password must contain at least one number";
    }
    if (!hasSpecialChar) {
      return "Password must contain at least one special character";
    }
    return null;
  };

  // OTP input handlers
  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) {
      // Handle paste
      const digits = value.replace(/\D/g, "").slice(0, 6);
      const newOtp = [...otp];
      digits.split("").forEach((digit, i) => {
        if (index + i < 6) {
          newOtp[index + i] = digit;
        }
      });
      setOtp(newOtp);
      // Focus on the next empty input or the last one
      const nextIndex = Math.min(index + digits.length, 5);
      otpInputRefs.current[nextIndex]?.focus();
    } else {
      // Handle single digit input
      const newOtp = [...otp];
      newOtp[index] = value.replace(/\D/g, "");
      setOtp(newOtp);

      // Auto-focus next input
      if (value && index < 5) {
        otpInputRefs.current[index + 1]?.focus();
      }
    }
    setOtpError("");
  };

  const handleOtpPaste = (
    index: number,
    e: React.ClipboardEvent<HTMLInputElement>,
  ) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text");
    if (!paste) return;
    const digits = paste.replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    const newOtp = [...otp];
    digits.split("").forEach((digit, i) => {
      if (index + i < 6) newOtp[index + i] = digit;
    });
    setOtp(newOtp);
    const nextIndex = Math.min(index + digits.length, 5);
    otpInputRefs.current[nextIndex]?.focus();
    setOtpError("");
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async () => {
    const otpCode = otp.join("");
    if (otpCode.length !== 6) {
      setOtpError("Enter all 6 digits of the code");
      return;
    }

    setIsVerifying(true);
    setOtpError("");

    try {
      const result = await verifyOtp(verificationEmail, otpCode, luckyCode);

      if (result.success) {
        sessionStorage.removeItem(VERIFY_EMAIL_KEY);
        setSuccessMessage("Email verified successfully! Redirecting...");
        setTimeout(() => {
          router.push(afterSignup);
        }, 1500);
      } else {
        setOtpError(result.message);
      }
    } catch (err) {
      console.error("OTP verification error:", err);
      setOtpError("An unexpected error occurred");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;

    setIsResending(true);
    setOtpError("");

    try {
      const result = await resendOtp(verificationEmail);

      if (result.success) {
        setSuccessMessage("New code sent. Check your inbox.");
        setResendCooldown(60);
        setOtp(["", "", "", "", "", ""]);
        setTimeout(() => setSuccessMessage(""), 3000);
      } else {
        setOtpError(result.message);
      }
    } catch (err) {
      console.error("Resend OTP error:", err);
      setOtpError("Couldn't send a new code. Try again.");
    } finally {
      setIsResending(false);
    }
  };

  const handleBackToSignup = () => {
    sessionStorage.removeItem(VERIFY_EMAIL_KEY);
    if (fromLogin) {
      router.push("/login");
      return;
    }
    setShowOtpScreen(false);
    setOtp(["", "", "", "", "", ""]);
    setOtpError("");
    setSuccessMessage("");
    setIsSignupInProgress(false);
  };

  // Memoize Google Sign-In callback to prevent rerenders when form inputs change
  const handleGoogleSignInSuccess = useCallback(
    async (credential: string) => {
      setIsGoogleLoading(true);
      setIsSignupInProgress(true);
      setError("");
      try {
        const result = await loginWithGoogle(credential, luckyCode);
        if (result.success) router.push(afterSignup);
        else {
          setError(result.message || "Google authentication failed");
          setIsSignupInProgress(false);
        }
      } catch (err) {
        console.error("Google login error:", err);
        setError("An unexpected error occurred during Google authentication");
        setIsSignupInProgress(false);
      } finally {
        setIsGoogleLoading(false);
      }
    },
    [loginWithGoogle, router, luckyCode, afterSignup],
  );

  const handleGoogleSignInError = useCallback(() => {
    setError("Google authentication failed. Please try again.");
    setIsGoogleLoading(false);
    setIsSignupInProgress(false);
  }, []);

  // Don't render anything if user is logged in and not during signup (will redirect)
  if (user && !isSignupInProgress) {
    return null;
  }

  if (isLoading) {
    return (
      <ZeroGravityLoading
        title="Checking signup status"
        subtitle="Verifying registration availability..."
        showNavigation={false}
      />
    );
  }

  // Show OTP verification screen
  if (showOtpScreen) {
    const resendLabel = fromLogin ? "Send a new code" : "Resend code";
    return (
      <AuthLayout heading={BRAND_HEADING} subheading={BRAND_SUBHEADING}>
        <AuthHeader
          title={fromLogin ? "Confirm your email" : "Check your email"}
          subtitle={
            <>
              {fromLogin ? "One step left. Enter the 6-digit code we emailed to " : "We sent a 6-digit code to "}
              <span className="font-medium text-gray-900 dark:text-white">{verificationEmail}</span>
              {fromLogin && ", or send a new one below."}
            </>
          }
        />

        {otpError && <FormAlert>{otpError}</FormAlert>}
        {successMessage && <FormAlert type="success">{successMessage}</FormAlert>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleVerifyOtp();
          }}
        >
          <div className="grid grid-cols-6 gap-2 mb-6">
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  otpInputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                aria-label={`Digit ${index + 1}`}
                maxLength={1}
                onPaste={(e) => handleOtpPaste(index, e)}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(index, e)}
                className={otpInputClass}
                autoFocus={index === 0}
              />
            ))}
          </div>

          <SubmitButton
            loading={isVerifying}
            loadingText="Verifying..."
            disabled={otp.join("").length !== 6}
          >
            Verify email
          </SubmitButton>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          {fromLogin ? "Code expired or missing?" : "Didn\u2019t get the code?"}{" "}
          {resendCooldown > 0 ? (
            <span>Resend in {resendCooldown}s</span>
          ) : (
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isResending}
              className="font-medium text-gray-900 dark:text-white hover:underline underline-offset-4 disabled:opacity-50"
            >
              {isResending ? "Sending..." : resendLabel}
            </button>
          )}
        </p>

        <p className="mt-3 text-center text-sm">
          <button
            type="button"
            onClick={handleBackToSignup}
            className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
          >
            {fromLogin ? "Back to log in" : "Use a different email"}
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout heading={BRAND_HEADING} subheading={BRAND_SUBHEADING}>
      <AuthHeader title="Create your account" subtitle="Join ZeroGravity and start building your streak." />

      {error && <FormAlert>{error}</FormAlert>}

      <GoogleSignInButton
        onSuccess={handleGoogleSignInSuccess}
        onError={handleGoogleSignInError}
        disabled={isSubmitting}
        isLoading={isGoogleLoading}
      />

      <OrDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField
            label="Full name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            autoComplete="name"
          />
          <TextField
            label="Username"
            name="username"
            value={formData.username}
            onChange={handleChange}
            required
            autoComplete="username"
          />
        </div>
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
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters, with an uppercase letter, a number and a symbol."
        />
        <div className="pt-2">
          <SubmitButton loading={isSubmitting} loadingText="Sending code..." disabled={isGoogleLoading}>
            Create account
          </SubmitButton>
        </div>
      </form>

      <p className="mt-4 text-center text-xs text-gray-500 dark:text-gray-400">
        By creating an account, you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-gray-900 dark:hover:text-white">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-gray-900 dark:hover:text-white">
          Privacy Policy
        </Link>
        .
      </p>

      <p className="mt-8 text-center text-sm text-gray-500 dark:text-gray-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-gray-900 dark:text-white hover:underline underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
