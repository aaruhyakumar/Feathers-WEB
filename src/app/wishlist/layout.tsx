import type { Metadata } from "next";
import { getNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = getNoIndexMetadata(
  "Saved Gear Wishlist",
  "Manage saved badminton racquets, shoes, and court gear collections on Feathers Badminton.",
  "/wishlist"
);

export default function WishlistLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

