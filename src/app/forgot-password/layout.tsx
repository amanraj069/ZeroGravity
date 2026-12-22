import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Reset password",
  description: "Reset your zeroGravity password.",
  path: "/forgot-password",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
