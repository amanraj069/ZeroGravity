"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { API_ENDPOINTS, apiCall } from "@/config/api";
import Link from "next/link";
import { AnimatedSection } from "@/components/AnimatedSection";
import { ArrowRight, Check, Clock, Info, Mail } from "lucide-react";

const label = "mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300";
const field =
  "w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 placeholder-gray-400 transition-colors focus:border-gray-400 focus:outline-none dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-100 dark:placeholder-gray-500 dark:focus:border-white/25";

export default function ContactPage() {
  const { user, isLoggedIn } = useAuth();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    contactNumber: "",
    message: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [ticketNumber, setTicketNumber] = useState<number | null>(null);
  const [sentTo, setSentTo] = useState("");

  // Pre-fill form if user is logged in
  useEffect(() => {
    if (isLoggedIn && user) {
      const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();
      setFormData({
        fullName: fullName || "",
        email: user.email || "",
        contactNumber: user.phoneNumber || "",
        message: "",
      });
    }
  }, [isLoggedIn, user]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    // Clear error when user starts typing
    if (error) setError("");
    if (success) setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess("");
    setTicketNumber(null);

    // Validation
    if (!formData.fullName || !formData.email || !formData.message) {
      setError("Please fill in all required fields");
      setIsLoading(false);
      return;
    }

    if (formData.message.trim().length < 10) {
      setError("Message must be at least 10 characters long");
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiCall(API_ENDPOINTS.CONTACT.SUBMIT, {
        method: "POST",
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          contactNumber: formData.contactNumber || null,
          message: formData.message,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSuccess("Your message has been submitted successfully!");
        setTicketNumber(data.data.ticketNumber);
        setSentTo(formData.email);
        // Reset form
        setFormData({
          fullName:
            isLoggedIn && user
              ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
              : "",
          email: isLoggedIn && user ? user.email || "" : "",
          contactNumber: isLoggedIn && user ? user.phoneNumber || "" : "",
          message: "",
        });
      } else {
        setError(data.message || "Failed to submit contact form");
      }
    } catch (err) {
      console.error("Contact form error:", err);
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const reachOut = [
    {
      icon: Mail,
      title: "Email",
      body: (
        <a href="mailto:amanraj3567@gmail.com" className="text-gray-900 underline-offset-4 hover:underline dark:text-white">
          amanraj3567@gmail.com
        </a>
      ),
    },
    { icon: Clock, title: "Response time", body: "Usually within 24–48 hours" },
    {
      icon: Info,
      title: "About ZeroGravity",
      body: (
        <Link href="/about" className="group inline-flex items-center gap-1.5 text-gray-900 dark:text-white">
          Who we are and what&apos;s coming
          <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      ),
    },
  ];

  return (
    <div className="flex-1 bg-white dark:bg-[#0a0a0a]">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-14 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
        <AnimatedSection>
          <h1 className="text-[2rem] font-light leading-tight tracking-tight text-gray-900 dark:text-white sm:text-5xl">Get in touch</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed sm:mt-5 sm:text-base text-gray-600 dark:text-gray-400">
            Have an idea, some feedback or a bug to report? Send a message and it goes straight to the team.
          </p>

          <ul className="mt-10 divide-y divide-gray-200 border-y border-gray-200 dark:divide-white/10 dark:border-white/10">
            {reachOut.map((r) => (
              <li key={r.title} className="flex items-center gap-4 py-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 dark:border-white/10">
                  <r.icon size={18} strokeWidth={1.5} className="text-gray-900 dark:text-white" />
                </span>
                <div className="min-w-0 text-sm">
                  <p className="text-gray-500 dark:text-gray-400">{r.title}</p>
                  <div className="mt-0.5 break-words">{r.body}</div>
                </div>
              </li>
            ))}
          </ul>
        </AnimatedSection>

        <AnimatedSection delay={0.1}>
          <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-white/10 dark:bg-white/[0.02] sm:p-8">
            {success ? (
              <div className="flex flex-col items-start py-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 dark:border-white/10">
                  <Check size={18} className="text-emerald-600 dark:text-emerald-400" />
                </span>
                <h2 className="mt-6 text-2xl font-light tracking-tight text-gray-900 dark:text-white">Message sent</h2>
                <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                  {ticketNumber ? <>Your ticket number is <span className="font-medium text-gray-900 dark:text-white">#{ticketNumber}</span>. </> : null}
                  We&apos;ll reply to {sentTo || "your email"} within 24–48 hours.
                </p>
                <button
                  type="button"
                  onClick={() => { setSuccess(""); setTicketNumber(null); }}
                  className="mt-8 inline-flex h-10 items-center rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/[0.04]"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="fullName" className={label}>Full name</label>
                    <input
                      type="text"
                      id="fullName"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                      autoComplete="name"
                      className={`${field} h-10 sm:h-11`}
                      placeholder="Your full name"
                    />
                  </div>
                  <div>
                    <label htmlFor="email" className={label}>Email</label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      autoComplete="email"
                      className={`${field} h-10 sm:h-11`}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contactNumber" className={label}>
                    Phone number <span className="font-normal text-gray-400 dark:text-gray-500">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    id="contactNumber"
                    name="contactNumber"
                    value={formData.contactNumber}
                    onChange={handleChange}
                    autoComplete="tel"
                    className={`${field} h-10 sm:h-11`}
                    placeholder="Your phone number"
                  />
                </div>

                <div>
                  <label htmlFor="message" className={label}>Message</label>
                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows={6}
                    maxLength={5000}
                    className={`${field} resize-none py-3 leading-relaxed`}
                    placeholder="Tell us about your idea, feedback or the bug you found"
                  />
                  <p className="mt-1.5 text-right text-xs tabular-nums text-gray-400 dark:text-gray-500">
                    {formData.message.length} / 5000
                  </p>
                </div>

                {error && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="group inline-flex h-10 w-full sm:h-11 items-center justify-center gap-2 rounded-lg bg-gray-900 px-6 text-sm font-medium text-white transition-all hover:bg-gray-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                >
                  {isLoading ? "Sending…" : "Send message"}
                  {!isLoading && <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />}
                </button>
              </form>
            )}
          </div>
        </AnimatedSection>
      </div>
    </div>
  );
}
