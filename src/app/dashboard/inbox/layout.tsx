import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Inbox",
  description: "Your rewards, updates and reminders.",
  path: "/dashboard/inbox",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
