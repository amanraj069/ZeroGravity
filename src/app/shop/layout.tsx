import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Shop",
  description: "Spend your Osmic Coins on profile frames and more.",
  path: "/shop",
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
