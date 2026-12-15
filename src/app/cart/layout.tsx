import type { Metadata } from "next";
import { getNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = getNoIndexMetadata(
  "Shopping Bag & Checkout",
  "Review your court bag items, shipping options, GST calculation, and complete your order at Feathers Badminton.",
  "/cart"
);

export default function CartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

