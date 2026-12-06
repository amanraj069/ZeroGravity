import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  title: "Profile",
  description: "Your zeroGravity profile.",
  path: "/profile",
});

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
