import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Badges",
  description: "Badges you've earned and the ones still ahead.",
  path: "/badges",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
