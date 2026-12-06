import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Profile Visitors",
  description: "Who visited your profile recently.",
  path: "/profileVisitors",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
