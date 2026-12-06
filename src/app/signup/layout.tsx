import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { Suspense } from "react";

export const metadata: Metadata = pageMetadata({
  title: "Sign Up",
  description: "Create a free zeroGravity account to plan goals, track daily tasks, keep streaks and practise with quizzes.",
  path: "/signup",
  indexable: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div />}>{children}</Suspense>;
}
