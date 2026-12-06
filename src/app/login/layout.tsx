import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Log In",
  description: "Log in to zeroGravity to pick up your tasks, goals, streaks and notes where you left off.",
  path: "/login",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
