import type { Metadata } from "next";
import { OffersClient } from "@/components/offers/OffersClient";
import { getProductsByCategory, type Product } from "@/data/products";
import { mapStaticProductToFilterable } from "@/lib/collectionFilter";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Special Offers | FEATHERS Badminton",
  description:
    "Discover special offers and discounted badminton equipment at FEATHERS. Save on premium rackets, shoes, bags and accessories.",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: "Special Offers | FEATHERS Badminton",
    description:
      "Discover special offers and discounted badminton equipment at FEATHERS. Save on premium rackets, shoes, bags and accessories.",
    type: "website",
  },
};

export default function OffersPage() {
  const allProducts: Product[] = [
    ...getProductsByCategory("racquets"),
    ...getProductsByCategory("shoes"),
    ...getProductsByCategory("bags"),
    ...getProductsByCategory("accessories"),
    ...getProductsByCategory("apparel"),
  ];

  const initialDiscounted = allProducts
    .filter(
      (product) =>
        product.compareAtPrice && product.compareAtPrice > product.price
    )
    .map(mapStaticProductToFilterable);

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-12 lg:pb-16"
    >
      <OffersClient initialDiscounted={initialDiscounted} />
    </div>
  );
}
