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
      className="mt-10 pt-8 border-t border-black/10"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/45 block mb-1">
            RECENTLY VIEWED
          </span>
          <h2 className="text-[20px] sm:text-[24px] font-bold tracking-[-0.02em] text-black">
            Pick Up Where You Left Off
          </h2>
        </div>
        <TransitionLink
          href="/collections/racquets"
          className="text-[12px] font-semibold text-black inline-flex items-center gap-1 hover:opacity-65"
        >
          <span>Browse All Gear</span>
          <ArrowRight size={13} />
        </TransitionLink>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
        {items.map((item) => (
          <TransitionLink
            key={item.slug}
            href={`/products/${item.slug}`}
            className="group border border-black/10 rounded-xl p-3 bg-white hover:border-black/30 hover:shadow-sm transition-all flex flex-col justify-between"
          >
            <div className="h-[115px] sm:h-[130px] rounded-lg bg-[#F5F6F8] flex items-center justify-center p-2.5 mb-2.5 overflow-hidden">
              <AccessoryArtwork
                product={item}
                className="max-h-[82%] max-w-[80%] object-contain group-hover:scale-105 transition-transform duration-300"
              />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-black/45 block truncate">
                {item.brand} · {item.series}
              </span>
              <h3 className="font-semibold text-[13px] sm:text-[14px] text-black leading-snug group-hover:underline underline-offset-2 line-clamp-2">
                {item.name}
              </h3>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[13px] font-bold text-black tabular-nums">
                  {formatINR(item.price)}
                </span>
                <span
                  className={`text-[10px] font-medium ${
                    item.inStock ? "text-emerald-700" : "text-black/45"
                  }`}
                >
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
