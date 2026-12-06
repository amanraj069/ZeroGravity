import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Cancellation & Refunds",
  description: "How to cancel a zeroGravity Pro plan and when a refund applies.",
  path: "/cancellation",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
