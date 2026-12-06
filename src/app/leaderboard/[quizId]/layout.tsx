import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Quiz Results",
  description: "Final standings for a live quiz.",
  path: "/leaderboard",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
