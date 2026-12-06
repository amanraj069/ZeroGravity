import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Shipping & Delivery",
  description: "How zeroGravity delivers digital purchases, like Pro plans and shop items, to your account.",
  path: "/shipping",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
