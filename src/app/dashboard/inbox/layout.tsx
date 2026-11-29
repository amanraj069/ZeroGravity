import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inbox",
  description: "Your rewards, updates and reminders.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
