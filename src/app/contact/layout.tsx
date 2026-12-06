import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Questions, feedback or a bug to report? Reach the zeroGravity team and we'll get back to you.",
  path: "/contact",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
