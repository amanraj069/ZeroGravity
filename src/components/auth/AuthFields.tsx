"use client";

import { forwardRef, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";

export const inputClass =
  "w-full h-10 px-3 sm:h-11 sm:px-3.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-white/[0.03] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none transition focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5 dark:focus:border-white/40 dark:focus:ring-white/10";

export const otpInputClass =
  "w-full h-11 sm:h-12 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-white/[0.03] text-center text-lg font-semibold text-gray-900 dark:text-white outline-none transition focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5 dark:focus:border-white/40 dark:focus:ring-white/10";

export function AuthHeader({ title, subtitle }: { title: string; subtitle: React.ReactNode }) {
  return (
    <div className="mb-6 sm:mb-8">
      <h1 className="text-[22px] font-semibold leading-tight sm:text-2xl tracking-tight text-gray-900 dark:text-white">{title}</h1>
      <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400 sm:mt-2">{subtitle}</p>
    </div>
  );
}

interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  labelAction?: React.ReactNode; // e.g. a "Forgot password?" link beside the label
  hint?: string;
  trailing?: React.ReactNode; // e.g. a show/hide button inside the input's right edge
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, labelAction, hint, trailing, id, className = "", ...props },
  ref,
) {
  const fieldId = id || props.name;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={fieldId} className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <input ref={ref} id={fieldId} className={`${inputClass} ${className}`} {...props} />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div>}
      </div>
      {hint && <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  );
});

export function PasswordField(props: Omit<TextFieldProps, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      className="pr-11"
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      }
    />
  );
}

interface SubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
}

export function SubmitButton({ loading, loadingText, children, disabled, ...props }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className="w-full h-10 sm:h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 dark:bg-white text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {loading ? loadingText || children : children}
    </button>
  );
}

export function OrDivider() {
  return (
    <div className="my-6 flex items-center gap-3">
      <div className="h-px flex-1 bg-gray-200 dark:bg-white/10" />
      <span className="text-xs text-gray-400 dark:text-gray-500">or</span>
      <div className="h-px flex-1 bg-gray-200 dark:bg-white/10" />
    </div>
  );
}

export function FormAlert({ type = "error", children }: { type?: "error" | "success"; children: React.ReactNode }) {
  const isError = type === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`mb-5 flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${
        isError
          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
          : "border-gray-200 bg-gray-50 text-gray-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-300"
      }`}
    >
      <Icon
        size={16}
        className={`mt-0.5 flex-shrink-0 ${isError ? "" : "text-emerald-600 dark:text-emerald-400"}`}
      />
      <span>{children}</span>
    </div>
  );
}
