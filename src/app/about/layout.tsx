import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description: "Why zeroGravity exists and how it helps students plan goals, build daily habits and stay consistent with streaks, quizzes and notes.",
  path: "/about",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
