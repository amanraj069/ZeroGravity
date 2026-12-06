import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Admin",
  description: "zeroGravity admin.",
  path: "/admin",
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
