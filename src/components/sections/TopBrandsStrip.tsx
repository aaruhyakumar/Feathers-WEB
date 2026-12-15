"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { PRODUCTS } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

interface BrandSeriesTile {
  id: string;
  name: string;
  subtitle: string;
  count: number;
  href: string;
  featured: boolean;
}

const YONEX_COUNT = PRODUCTS.filter((p) => p.brand === "Yonex").length;

const SERIES_LIST = [
  {
    id: "yonex-all",
    name: "YONEX",
    subtitle: "Official Catalog",
    count: YONEX_COUNT,
    href: "/collections/racquets?brands=Yonex",
    featured: true,
  },
  {
    id: "astrox",
    name: "ASTROX",
    subtitle: "Head-Heavy Power",
    count: PRODUCTS.filter((p) => p.series === "Astrox").length,
    href: "/collections/racquets?series=Astrox",
    featured: false,
  },
  {
    id: "nanoflare",
    name: "NANOFLARE",
    subtitle: "Head-Light Speed",
    count: PRODUCTS.filter((p) => p.series === "Nanoflare").length,
    href: "/collections/racquets?series=Nanoflare",
    featured: false,
  },
  {
    id: "arcsaber",
    name: "ARCSABER",
    subtitle: "All-Round Control",
    count: PRODUCTS.filter((p) => p.series === "Arcsaber").length,
    href: "/collections/racquets?series=Arcsaber",
    featured: false,
  },
  {
    id: "aerus",
    name: "AERUS",
    subtitle: "Featherweight Shoes",
    count: PRODUCTS.filter((p) => p.series === "Aerus").length,
    href: "/collections/shoes",
    featured: false,
  },
  {
    id: "65z",
    name: "65Z SERIES",
    subtitle: "Pro Court Cushion",
    count: PRODUCTS.filter((p) => p.series === "65Z").length,
    href: "/collections/shoes",
    featured: false,
  },
  {
    id: "tournament-bags",
    name: "PRO CARRY",
    subtitle: "Kit & Duffel Bags",
    count: PRODUCTS.filter((p) => p.category === "bags").length,
    href: "/collections/bags",
    featured: false,
  },
] satisfies BrandSeriesTile[];

export function TopBrandsStrip() {
  const activeTiles = SERIES_LIST.filter((t) => t.count > 0);

  return (
    <section
      id="top-brands"
      data-theme="light"
      className="w-full bg-white text-black border-b border-black/10 py-6 sm:py-7"
    >
      <div className="site-container">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15px] sm:text-[17px] font-bold tracking-[-0.01em] text-black">
              Top Brands &amp; Series
            </h2>
            <span className="text-[11px] font-medium text-black/45 hidden sm:inline">
              Verified live catalogue
            </span>
          </div>

          <TransitionLink
            href="/search"
            className="text-[12px] font-semibold text-black hover:opacity-70 inline-flex items-center gap-1 transition-opacity"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </TransitionLink>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
          {activeTiles.map((tile) => (
            <TransitionLink
              key={tile.id}
              href={tile.href}
              className={`group rounded-lg border px-3.5 py-3 flex flex-col justify-between transition-all duration-200 ${
                tile.featured
                  ? "bg-black text-white border-black hover:bg-black/90"
                  : "bg-[#F6F7F9] text-black border-black/8 hover:bg-white hover:border-black/30 hover:shadow-sm"
              }`}
            >
              <span
                className="font-bold tracking-[-0.02em] text-[14px] leading-tight"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                {tile.name}
              </span>
              <div className="flex items-center justify-between gap-1 mt-1.5">
                <span
                  className={`text-[10px] truncate ${
                    tile.featured ? "text-white/70" : "text-black/55"
                  }`}
                >
                  {tile.subtitle}
                </span>
                <span
                  className={`text-[10px] font-semibold tabular-nums shrink-0 ${
                    tile.featured ? "text-white/85" : "text-black/75"
                  }`}
                >
                  {tile.count}
                </span>
              </div>
            </TransitionLink>
          ))}
        </div>
      </div>
    </section>
  );
}
