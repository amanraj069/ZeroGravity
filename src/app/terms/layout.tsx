import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Terms & Conditions",
  description: "The terms that apply when you use zeroGravity, including accounts, Pro plans and acceptable use.",
  path: "/terms",
  indexable: true,
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
