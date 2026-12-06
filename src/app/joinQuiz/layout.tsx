import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Join a Live Quiz",
  description: "Enter a game code to join a live quiz hosted on zeroGravity.",
  path: "/joinQuiz",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
