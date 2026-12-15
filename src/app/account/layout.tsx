import type { Metadata } from "next";
import { getNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = getNoIndexMetadata(
  "Customer Account & Gear Hub",
  "Manage your Feathers Badminton profile, orders, equipment locker, and racket maintenance schedule.",
  "/account"
);

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

