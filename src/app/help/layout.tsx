import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Help & support",
  description: "Short guides and quick tours for ZeroGravity: tasks, goals, notes, quizzes, grades, streaks and AI credits.",
  path: "/help",
  indexable: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
