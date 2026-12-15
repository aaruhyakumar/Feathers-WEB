"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, GitCompareArrows } from "lucide-react";
import { PRODUCTS, Product } from "@/data/products";
import {
  FilterableProduct,
  mapStaticProductToFilterable,
} from "@/lib/collectionFilter";
import { assetUrl, SITE } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";
import { CompactProductCard } from "@/components/CompactProductCard";
import { QuickViewDrawer } from "@/components/QuickViewDrawer";
import { CollectionCompareModal } from "@/components/CollectionCompareModal";
import { TransitionLink } from "@/components/TransitionLink";

const ALL_ITEMS: FilterableProduct[] = PRODUCTS.map(mapStaticProductToFilterable);

// Select 10 verified top flagship & discounted in-stock products for Best Sellers row
const BEST_SELLERS: FilterableProduct[] = [
  ...ALL_ITEMS.filter(
    (p) =>
      p.inStock &&
      p.compareAtPricePaise &&
      p.compareAtPricePaise > p.pricePaise
  ),
  ...ALL_ITEMS.filter(
    (p) =>
      p.inStock &&
      !(p.compareAtPricePaise && p.compareAtPricePaise > p.pricePaise)
  ),
].slice(0, 10);

const CATEGORY_TABS = [
  { id: "racquets", label: "Racquets", href: "/collections/racquets" },
  { id: "shoes", label: "Court Shoes", href: "/collections/shoes" },
  { id: "bags", label: "Bags", href: "/collections/bags" },
  { id: "apparel", label: "Apparel", href: "/collections/apparel" },
  { id: "accessories", label: "Accessories", href: "/collections/accessories" },
] as const;

export function HomeProductShowcases() {
  const { wishlistSlugs, toggleWishlist } = useMotionContext();
  const [activeTab, setActiveTab] =
    useState<(typeof CATEGORY_TABS)[number]["id"]>("racquets");
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const toggleCompare = (slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const compareItems = useMemo(
    () =>
      compareSlugs
        .map((s) => ALL_ITEMS.find((p) => p.slug === s))
        .filter((p): p is FilterableProduct => Boolean(p)),
    [compareSlugs]
  );

  const tabItems = useMemo(
    () => ALL_ITEMS.filter((p) => p.category === activeTab).slice(0, 5),
    [activeTab]
  );

  const activeTabMeta =
    CATEGORY_TABS.find((t) => t.id === activeTab) ?? CATEGORY_TABS[0];

  return (
    <div data-theme="light" className="w-full bg-white text-black">
      {/* ─── BEST SELLERS GRID (5 cols desktop / 4 laptop / 3 tablet / 2 mobile) ─── */}
      <section className="py-10 sm:py-12 border-b border-black/10">
        <div className="site-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-[20px] sm:text-[24px] font-bold tracking-[-0.02em] text-black">
                Best Sellers
              </h2>
              <p className="text-[12px] sm:text-[13px] text-black/55 mt-0.5">
                Tournament-spec favourites and verified markdowns in live stock.
              </p>
            </div>

            <div className="flex items-center gap-4">
              {compareItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="text-[12px] font-semibold px-3.5 py-1.5 rounded-full bg-black text-white inline-flex items-center gap-1.5"
                >
                  <GitCompareArrows size={13} />
                  <span>Compare ({compareItems.length})</span>
                </button>
              )}
              <TransitionLink
                href="/collections/racquets"
                className="text-[12px] font-semibold text-black hover:opacity-70 inline-flex items-center gap-1 transition-opacity"
              >
                <span>View All</span>
                <ArrowRight size={13} />
              </TransitionLink>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {BEST_SELLERS.map((product) => (
              <CompactProductCard
                key={product.slug}
                product={product}
                isWishlisted={wishlistSlugs.includes(product.slug)}
                isCompared={compareSlugs.includes(product.slug)}
                onToggleWishlist={toggleWishlist}
                onToggleCompare={toggleCompare}
                onQuickView={(fallback) => setQuickViewProduct(fallback)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ─── WIDE PROMOTIONAL CAMPAIGN BANNER (Real Verified Store Offers Only) ─── */}
      <section className="py-8 sm:py-10 border-b border-black/10 bg-[#F6F7F9]">
        <div className="site-container">
          <div className="rounded-2xl bg-[#111317] text-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center border border-black/10">
            <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-white/12 text-white text-[10px] font-semibold uppercase tracking-[0.14em]">
                  Code WELCOME10 · 10% Off First Order (₹1,999+)
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-white/80 text-[10px] font-semibold uppercase tracking-[0.14em]">
                  Free Shipping ₹{SITE.freeShippingThreshold.toLocaleString("en-IN")}+
                </span>
              </div>

              <h2
                className="text-[28px] sm:text-[38px] lg:text-[44px] font-bold tracking-[-0.03em] leading-[1.04]"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                Upgrade Your Game.
              </h2>

              <p className="text-[14px] sm:text-[15px] text-white/75 max-w-xl leading-relaxed">
                Shop precision-strung Yonex frames, high-cushion court footwear,
                or build a custom court kit with server-validated checkout offers
                (<span className="text-white font-semibold">COURT500</span> for
                ₹500 off orders ₹4,999+).
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <TransitionLink
                  href="/collections/racquets"
                  className="h-10 px-6 rounded-full bg-white text-black text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-2 hover:bg-white/90 transition-colors"
                >
                  <span>Shop Racquets</span>
                  <ArrowRight size={14} />
                </TransitionLink>
                <TransitionLink
                  href="/court-kit-builder"
                  className="h-10 px-6 rounded-full border border-white/30 text-white text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center hover:border-white hover:bg-white/10 transition-colors"
                >
                  Build Your Court Kit
                </TransitionLink>
              </div>
            </div>

            <div className="lg:col-span-5 relative h-[220px] sm:h-[260px] lg:h-[300px] bg-gradient-to-br from-[#191C22] to-[#0B0C10] flex items-center justify-center p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/hero/arena-racket.png")}
                alt="Yonex performance badminton racket campaign visual"
                loading="lazy"
                decoding="async"
                className="h-full w-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.8)]"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/images/find-your-gear-shuttlecock.png")}
                alt="Tournament feather shuttlecock"
                loading="lazy"
                decoding="async"
                className="h-[72px] sm:h-[88px] w-auto object-contain ml-4 -rotate-12 opacity-95"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── DISCIPLINE SHOWCASE BY CATEGORY (5-Column Compact Tabs) ─── */}
      <section className="py-10 sm:py-12 border-b border-black/10">
        <div className="site-container">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_TABS.map((tab) => {
                const selected = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-9 px-4 rounded-full text-[12px] font-semibold border transition-colors ${
                      selected
                        ? "bg-black text-white border-black"
                        : "bg-[#F6F7F9] text-black/75 border-black/10 hover:border-black/35 hover:text-black"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <TransitionLink
              href={activeTabMeta.href}
              className="text-[12px] font-semibold text-black hover:opacity-70 inline-flex items-center gap-1 transition-opacity"
            >
              <span>Shop All {activeTabMeta.label}</span>
              <ArrowRight size={13} />
            </TransitionLink>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {tabItems.map((product) => (
              <CompactProductCard
                key={product.slug}
                product={product}
                isWishlisted={wishlistSlugs.includes(product.slug)}
                isCompared={compareSlugs.includes(product.slug)}
                onToggleWishlist={toggleWishlist}
                onToggleCompare={toggleCompare}
                onQuickView={(fallback) => setQuickViewProduct(fallback)}
              />
            ))}
          </div>
        </div>
      </section>

      <QuickViewDrawer
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />

      <CollectionCompareModal
        open={compareOpen}
        items={compareItems}
        catalogProducts={PRODUCTS}
        onClose={() => setCompareOpen(false)}
        onRemove={(s) =>
          setCompareSlugs((prev) => prev.filter((item) => item !== s))
        }
        onClear={() => setCompareSlugs([])}
      />
    </div>
  );
}
