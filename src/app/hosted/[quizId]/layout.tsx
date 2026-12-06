import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Live Quiz",
  description: "Run your live quiz.",
  path: "/hosted",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
