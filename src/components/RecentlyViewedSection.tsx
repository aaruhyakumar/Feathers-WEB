"use client";

import React, { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { PRODUCTS, formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";

interface RecentlyViewedSectionProps {
  excludeSlug?: string;
  limit?: number;
}

export function RecentlyViewedSection({
  excludeSlug,
  limit = 4,
}: RecentlyViewedSectionProps) {
  const { recentlyViewedSlugs } = useMotionContext();

  const items = useMemo(() => {
    const filtered = recentlyViewedSlugs
      .filter((s) => s !== excludeSlug)
      .slice(0, limit);
    return filtered
      .map(
        (slug) =>
          getProductBySlug(slug) ??
          PRODUCTS.find((p) => p.slug === slug) ??
          null
      )
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [recentlyViewedSlugs, excludeSlug, limit]);

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Recently Viewed Products"
      className="mt-16 pt-12 border-t border-black/15"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
        <div>
          <span className="type-label text-black/55 block mb-1.5">
            RECENTLY VIEWED · YOUR BROWSING HISTORY
          </span>
          <h2 className="type-heading text-[26px] sm:text-[32px] text-black">
            Pick Up Where You Left Off
          </h2>
        </div>
        <TransitionLink
          href="/collections/racquets"
          className="type-label text-black inline-flex items-center gap-1.5 hover:opacity-65"
        >
          <span>Browse All Gear</span>
          <ArrowRight size={14} />
        </TransitionLink>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {items.map((item) => (
          <TransitionLink
            key={item.slug}
            href={`/products/${item.slug}`}
            className="group border border-black/15 rounded-[24px] p-5 bg-white hover:border-black transition-colors flex flex-col justify-between"
          >
            <div className="h-44 flex items-center justify-center mb-4">
              <AccessoryArtwork
                product={item}
                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
              />
            </div>

            <div className="space-y-1.5 pt-3 border-t border-black/10">
              <span className="type-label text-black/50 block">
                {item.brand} · {item.series}
              </span>
              <h3 className="font-semibold text-sm text-black leading-snug group-hover:underline underline-offset-4">
                {item.name}
              </h3>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-xs font-semibold text-black">
                  {formatINR(item.price)}
                </span>
                <span className="text-[10px] font-mono uppercase text-black/55">
                  {item.inStock ? "In Stock" : "Out of Stock"}
                </span>
              </div>
            </div>
          </TransitionLink>
        ))}
      </div>
    </section>
  );
}
