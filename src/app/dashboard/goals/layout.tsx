import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Tasks & goals",
  description: "Plan daily tasks and long-term goals.",
  path: "/dashboard/goals",
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
