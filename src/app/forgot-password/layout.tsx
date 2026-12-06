import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Reset Password",
  description: "Reset your zeroGravity password.",
  path: "/forgot-password",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
