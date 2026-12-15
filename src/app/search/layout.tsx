import type { Metadata } from "next";
import { getNoIndexMetadata } from "@/lib/seo";

export const metadata: Metadata = getNoIndexMetadata(
  "Catalogue Search",
  "Search Feathers Badminton products by name, brand, weight, balance, and SKU.",
  "/search"
);

export default function SearchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

