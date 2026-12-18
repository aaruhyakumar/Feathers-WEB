"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, BookOpen, Search, X } from "lucide-react";
import { assetUrl } from "@/config/site";
import {
  BUYING_GUIDES,
  GUIDE_CATEGORIES,
  getFeaturedGuide,
  type GuideCategory,
} from "@/data/guides";
import { PRODUCTS, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

type FilterCategory = "All" | GuideCategory;

const FILTER_OPTIONS: FilterCategory[] = ["All", ...GUIDE_CATEGORIES];

const FEATURED_PRODUCT_SLUGS = [
  "arcsaber-7-pro-tour",
  "astrox-100-zz-kurenai",
  "power-cushion-65z3-sand",
  "pro-racquet-bag-92429-obsidian",
  "aerosensa-50-shuttle-tube",
];

export function GuidesHubClient() {
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const featuredGuide = useMemo(() => getFeaturedGuide(), []);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGuides = useMemo(() => {
    return BUYING_GUIDES.filter((guide) => {
      const matchesCategory =
        selectedCategory === "All" || guide.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        guide.title,
        guide.excerpt,
        guide.category,
        guide.primaryKeyword,
        ...guide.secondaryKeywords,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [selectedCategory, normalizedQuery]);

  const relatedProducts = useMemo(() => {
    const map = new Map(PRODUCTS.map((p) => [p.slug, p]));
    return FEATURED_PRODUCT_SLUGS.map((slug) => map.get(slug)).filter(
      (p): p is NonNullable<typeof p> => Boolean(p)
    );
  }, []);

  const showFeaturedBanner =
    selectedCategory === "All" && normalizedQuery.length === 0;

  return (
    <div className="site-container space-y-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-[12px] text-black/55">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <TransitionLink href="/" className="hover:text-black transition-colors">
              Home
            </TransitionLink>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-black font-medium" aria-current="page">
            Buying Guides
          </li>
        </ol>
      </nav>

      {/* Editorial Header */}
      <header className="border-b border-black/12 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-3xl">
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-black/55">
            <BookOpen size={13} strokeWidth={1.75} />
            <span>FEATHERS EQUIPMENT JOURNAL · EXPERT GUIDES</span>
          </span>
          <h1
            className="text-[32px] sm:text-[44px] lg:text-[52px] font-bold tracking-[-0.03em] leading-[1.02] text-black"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Badminton Equipment Buying Guides
          </h1>
          <p className="text-[14px] sm:text-[16px] text-black/68 leading-relaxed max-w-2xl">
            Honest, specification-led guides covering 3U vs 4U racket weight,
            Head Heavy vs Head Light balance, non-marking indoor court shoes,
            string tension, and kit bag sizing—written around real court needs.
          </p>
        </div>

        {/* Search Input */}
        <div className="w-full lg:w-[340px] shrink-0">
          <label
            htmlFor="guides-search-input"
            className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#475569] block mb-2"
          >
            Search Guides by Topic or Spec
          </label>
          <div className="relative flex items-center">
            <Search
              size={15}
              className="absolute left-3.5 text-[#475569] pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="guides-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. 3U vs 4U, shoes, tension..."
              aria-label="Search badminton buying guides"
              className="w-full h-11 pl-10 pr-9 rounded-xl border border-black/18 bg-[#F8F9FA] text-[13px] text-black placeholder:text-black/40 focus:outline-none focus:border-black focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear guide search"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 text-[#475569] hover:text-black"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Category Filters */}
      <div
        role="region"
        aria-label="Filter guides by equipment category"
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((cat) => {
            const active = selectedCategory === cat;
            const count =
              cat === "All"
                ? BUYING_GUIDES.length
                : BUYING_GUIDES.filter((g) => g.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
                className={`h-9 px-4 rounded-full border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? "bg-[#162332] text-white border-[#162332] font-semibold"
                    : "bg-white text-[#111C28] border-[#111C28]/15 hover:border-[#111C28]"
                }`}
              >
                <span>{cat === "All" ? "All Guides" : cat}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? "text-white/80" : "text-[#475569]"
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-[12px] font-medium text-black/55 tabular-nums">
          Showing {filteredGuides.length} of {BUYING_GUIDES.length} guides
        </span>
      </div>

      {/* Featured Guide */}
      {showFeaturedBanner && (
        <section
          aria-label="Featured badminton buying guide"
          className="rounded-2xl border border-[#162332] bg-[#162332] text-white overflow-hidden grid grid-cols-1 lg:grid-cols-12"
        >
          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
                <span className="px-2.5 py-0.5 rounded-full bg-white text-black">
                  Featured Guide
                </span>
                <span>{featuredGuide.category}</span>
                <span>·</span>
                <span>{featuredGuide.readingTime}</span>
              </div>

              <h2
                className="text-[24px] sm:text-[32px] lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.12] text-white"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                {featuredGuide.title}
              </h2>

              <p className="text-[14px] sm:text-[15px] text-white/75 leading-relaxed max-w-2xl">
                {featuredGuide.excerpt}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <TransitionLink
                href={`/guides/${featuredGuide.slug}`}
                className="h-11 px-6 rounded-full bg-white text-black hover:bg-white/90 text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-2 transition-colors"
              >
                <span>Read Complete Racket Guide</span>
                <ArrowRight size={14} />
              </TransitionLink>

              <TransitionLink
                href="/racket-finder"
                className="h-11 px-5 rounded-full border border-white/25 text-white hover:border-white text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center transition-colors"
              >
                Launch Smart Racket Finder
              </TransitionLink>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[radial-gradient(circle_at_center,#D4DCE7_0%,#E7ECF2_100%)] flex items-center justify-center p-4 sm:p-5 min-h-[260px] lg:min-h-[340px]">
            <Image
              src={assetUrl(featuredGuide.coverImage)}
              alt={featuredGuide.coverImageAlt}
              width={460}
              height={460}
              sizes="(max-width: 1024px) 84vw, 400px"
              priority
              quality={85}
              className="max-h-[310px] lg:max-h-[325px] max-w-full w-auto h-auto object-contain drop-shadow-[0_12px_22px_rgba(17,28,40,0.24)]"
            />
          </div>
        </section>
      )}

      {/* Guides Grid */}
      <section aria-label="All badminton buying guides" className="space-y-5">
        {filteredGuides.length === 0 ? (
          <div className="rounded-2xl border border-black/12 bg-[#F8F9FA] p-10 text-center space-y-3">
            <h2 className="text-[20px] font-bold text-black">
              No matching buying guides found
            </h2>
            <p className="text-[13px] text-black/65 max-w-md mx-auto">
              Try searching a broader term like weight, balance, shoes, bags, or
              string tension, or reset your category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
              }}
              className="btn-solid-black px-6 py-2.5 text-[12px] font-semibold uppercase tracking-[0.08em]"
            >
              Show All Buying Guides
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGuides.map((guide) => (
              <article
                key={guide.slug}
                className="group rounded-2xl border border-[#111C28]/12 bg-white hover:border-[#111C28]/45 transition-colors flex flex-col justify-between h-full overflow-hidden"
              >
                <div className="flex-1 flex flex-col">
                  <TransitionLink
                    href={`/guides/${guide.slug}`}
                    className="h-[200px] shrink-0 bg-[radial-gradient(circle_at_center,#D4DCE7_0%,#E7ECF2_100%)] border-b border-[#111C28]/8 p-1.5 flex items-center justify-center overflow-hidden"
                  >
                    <Image
                      src={assetUrl(guide.coverImage)}
                      alt={guide.coverImageAlt}
                      width={380}
                      height={380}
                      sizes="(max-width: 768px) 85vw, 320px"
                      quality={82}
                      loading="lazy"
                      className="max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_12px_22px_rgba(17,28,40,0.28)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                    />
                  </TransitionLink>

                  <div className="p-6 flex-1 flex flex-col space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                      <span>{guide.category}</span>
                      <span>{guide.readingTime}</span>
                    </div>

                    <h2 className="text-[19px] font-bold tracking-[-0.02em] leading-snug text-[#111C28]">
                      <TransitionLink
                        href={`/guides/${guide.slug}`}
                        className="hover:underline underline-offset-4"
                      >
                        {guide.title}
                      </TransitionLink>
                    </h2>

                    <p className="text-[13.5px] text-[#475569] leading-relaxed line-clamp-3">
                      {guide.excerpt}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-3.5 border-t border-[#111C28]/8 flex items-center justify-between shrink-0">
                  <TransitionLink
                    href={`/guides/${guide.slug}`}
                    className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#162332] group-hover:gap-3 transition-all"
                  >
                    <span>Read Guide</span>
                    <ArrowRight size={14} />
                  </TransitionLink>
                  <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                    {guide.faqs.length} FAQs
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Related Catalog Products Referenced in Guides */}
      <section
        aria-label="Featured badminton gear covered in our guides"
        className="pt-8 border-t border-black/12 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#475569] block mb-1">
              CATALOGUE REFERENCE
            </span>
            <h2
              className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-black"
              style={{
                fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
              }}
            >
              Equipment Featured in These Guides
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <TransitionLink
              href="/collections/racquets"
              className="px-3.5 py-1.5 rounded-full border border-black/15 text-[12px] font-medium text-black hover:border-black transition-colors"
            >
              Shop Rackets
            </TransitionLink>
            <TransitionLink
              href="/collections/shoes"
              className="px-3.5 py-1.5 rounded-full border border-black/15 text-[12px] font-medium text-black hover:border-black transition-colors"
            >
              Shop Court Shoes
            </TransitionLink>
            <TransitionLink
              href="/collections/bags"
              className="px-3.5 py-1.5 rounded-full border border-black/15 text-[12px] font-medium text-black hover:border-black transition-colors"
            >
              Shop Kit Bags
            </TransitionLink>
            <TransitionLink
              href="/collections/accessories"
              className="px-3.5 py-1.5 rounded-full border border-black/15 text-[12px] font-medium text-black hover:border-black transition-colors"
            >
              Shop Accessories
            </TransitionLink>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {relatedProducts.map((product) => (
            <TransitionLink
              key={product.slug}
              href={`/products/${product.slug}`}
              className="group rounded-xl border border-black/10 bg-white hover:border-black/40 transition-colors p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="h-[135px] rounded-lg bg-[radial-gradient(circle_at_center,#D4DCE7_0%,#E7ECF2_100%)] p-1.5 flex items-center justify-center overflow-hidden">
                {product.front ? (
                  <Image
                    src={assetUrl(product.front)}
                    alt={`${product.brand} ${product.name}`}
                    width={280}
                    height={280}
                    sizes="(max-width: 640px) 46vw, 210px"
                    quality={82}
                    loading="lazy"
                    className="max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_10px_16px_rgba(17,28,40,0.22)] transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#475569] text-center">
                    {product.brand} {product.series}
                  </span>
                )}
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#475569] block">
                  {product.brand} · {product.specs.weight}
                </span>
                <h3 className="text-[13px] font-semibold text-black leading-snug line-clamp-2">
                  {product.name}
                </h3>
                <p className="text-[12.5px] font-bold text-black tabular-nums">
                  {formatINR(product.price)}
                </p>
              </div>
            </TransitionLink>
          ))}
        </div>
      </section>
    </div>
  );
}
