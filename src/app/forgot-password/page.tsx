"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { API_ENDPOINTS, apiCall } from "@/config/api";
import AuthLayout from "@/components/auth/AuthLayout";
import { AuthHeader, FormAlert, PasswordField, SubmitButton, TextField, otpInputClass } from "@/components/auth/AuthFields";

export default function ForgotPassword() {
  const router = useRouter();
  const { user } = useAuth();

  // State management
  const [step, setStep] = useState<"email" | "password">("email");
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      router.push("/dashboard");
    }
  }, [user, router]);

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

  // Stage 1 Action: Handles both Send OTP and Verify OTP depending on otpSent state
  const handleStage1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email) {
      setError("Please enter your email address");
      return;
    }

    if (!otpSent) {
      // 1. Send OTP
      setIsLoading(true);
      try {
        const response = await apiCall(
          API_ENDPOINTS.AUTH.FORGOT_PASSWORD_SEND_OTP,
          {
            method: "POST",
            body: JSON.stringify({ email }),
          },
        );

        const data = await response.json();

        if (data.success) {
          setOtpSent(true);
          setResendCooldown(60);
          setSuccess("Code sent. Check your inbox.");
          // Focus first OTP digit input field
          setTimeout(() => {
            otpInputRefs.current[0]?.focus();
          }, 100);
          // Auto-clear success banner after 4 seconds
          setTimeout(() => {
            setSuccess("");
          }, 4000);
        } else {
          setError(
            data.message || "Failed to send reset OTP. Please try again.",
          );
        }
      } catch (err) {
        console.error("Forgot password send OTP error:", err);
        const error = err as Error;
        setError(
          error.message || "An unexpected error occurred. Please try again.",
        );
      } finally {
        setIsLoading(false);
      }
    } else {
      // 2. Verify OTP
      const otpCode = otp.join("");
      if (otpCode.length !== 6) {
        setError("Please enter the complete 6-digit OTP code");
        return;
      }

      setIsLoading(true);
      try {
        const response = await apiCall(
          API_ENDPOINTS.AUTH.FORGOT_PASSWORD_VERIFY_OTP,
          {
            method: "POST",
            body: JSON.stringify({ email, otp: otpCode }),
          },
        );

        const data = await response.json();

        if (data.success) {
          setSuccess("Code verified.");
          setTimeout(() => {
            setStep("password");
            setError("");
            setSuccess("");
          }, 1000);
        } else {
          setError(data.message || "Invalid OTP code. Please try again.");
        }
      } catch (err) {
        console.error("Forgot password verify OTP error:", err);
        const error = err as Error;
        setError(
          error.message || "An unexpected error occurred. Please try again.",
        );
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Resend OTP handler
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiCall(
        API_ENDPOINTS.AUTH.FORGOT_PASSWORD_SEND_OTP,
        {
          method: "POST",
          body: JSON.stringify({ email }),
        },
      );
      const data = await response.json();

      if (data.success) {
        setSuccess("A new code is on its way.");
        setResendCooldown(60);
        setOtp(["", "", "", "", "", ""]);
        setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
        // Auto-clear success message after 4 seconds
        setTimeout(() => {
          setSuccess("");
        }, 4000);
      } else {
        setError(data.message || "Failed to resend OTP");
      }
    } catch (err) {
      console.error("Resend OTP error:", err);
      setError("Failed to resend OTP code. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  // Stage 2 Action: Resets the password
  const handleStage2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpCode = otp.join("");

    if (!newPassword || !confirmPassword) {
      setError("Please fill in all password fields");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiCall(API_ENDPOINTS.AUTH.FORGOT_PASSWORD_RESET, {
        method: "POST",
        body: JSON.stringify({
          email,
          otp: otpCode,
          newPassword,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSuccess(
          "Password has been reset successfully! Redirecting to login...",
        );
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      } else {
        setError(data.message || "Failed to reset password. Please try again.");
      }
    } catch (err) {
      console.error("Forgot password reset error:", err);
      const error = err as Error;
      setError(
        error.message || "An unexpected error occurred. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // OTP input handlers
  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) {
      const digits = value.replace(/\D/g, "").slice(0, 6);
      const newOtp = [...otp];
      digits.split("").forEach((digit, i) => {
        if (index + i < 6) {
          newOtp[index + i] = digit;
        }
      });
      setOtp(newOtp);
      const nextIndex = Math.min(index + digits.length, 5);
      otpInputRefs.current[nextIndex]?.focus();
    } else {
      const cleanValue = value.replace(/\D/g, "");
      const newOtp = [...otp];
      newOtp[index] = cleanValue;
      setOtp(newOtp);

      if (cleanValue && index < 5) {
        otpInputRefs.current[index + 1]?.focus();
      }
    }
    setError("");
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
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
    setError("");
  };

  const resetOtpStep = () => {
    setOtpSent(false);
    setOtp(["", "", "", "", "", ""]);
    setError("");
    setSuccess("");
  };

  return (
    <AuthLayout
      heading={<>Restore your<br />access now.</>}
      subheading="Every setback is a setup for a stronger comeback. Recover your account and pick your streak back up."
    >
      {step === "email" ? (
        <>
          <AuthHeader
            title="Reset your password"
            subtitle="Enter the email linked to your account and we'll send you a 6-digit code."
          />

          {error && <FormAlert>{error}</FormAlert>}
          {success && <FormAlert type="success">{success}</FormAlert>}

          <form onSubmit={handleStage1Submit} className="space-y-5">
            <TextField
              label="Email"
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={otpSent}
              autoComplete="email"
              placeholder="you@example.com"
              className="disabled:opacity-60 disabled:cursor-not-allowed"
              labelAction={
                otpSent && (
                  <button
                    type="button"
                    onClick={resetOtpStep}
                    className="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
                  >
                    Change email
                  </button>
                )
              }
            />

            {otpSent && (
              <div>
                <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Verification code</p>
                <div className="grid grid-cols-6 gap-2">
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      aria-label={`Digit ${idx + 1}`}
                      maxLength={1}
                      onPaste={(e) => handleOtpPaste(idx, e)}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className={otpInputClass}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                  Didn&apos;t get the code?{" "}
                  {resendCooldown > 0 ? (
                    <span>Resend in {resendCooldown}s</span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isResending}
                      className="font-medium text-gray-900 dark:text-white hover:underline underline-offset-4 disabled:opacity-50"
                    >
                      {isResending ? "Sending..." : "Resend code"}
                    </button>
                  )}
                </p>
              </div>
            )}

            <div className="pt-1">
              <SubmitButton
                loading={isLoading}
                loadingText={otpSent ? "Verifying..." : "Sending code..."}
              >
                {otpSent ? "Verify code" : "Send code"}
              </SubmitButton>
            </div>
          </form>
        </>
      ) : (
        <>
          <AuthHeader
            title="Set a new password"
            subtitle={
              <>
                Choose a new password for{" "}
                <span className="font-medium text-gray-900 dark:text-white">{email}</span>
              </>
            }
          />

          {error && <FormAlert>{error}</FormAlert>}
          {success && <FormAlert type="success">{success}</FormAlert>}

          <form onSubmit={handleStage2Submit} className="space-y-4">
            <PasswordField
              label="New password"
              name="newPassword"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoComplete="new-password"
              hint="At least 8 characters."
            />
            <PasswordField
              label="Confirm new password"
              name="confirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
            <div className="pt-2">
              <SubmitButton loading={isLoading} loadingText="Saving...">
                Reset password
              </SubmitButton>
            </div>
          </form>
        </>
      )}

      <p className="mt-8 text-center text-sm text-gray-500 dark:text-gray-400">
        Remember your password?{" "}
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
