import React from "react";
import Image from "next/image";
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight } from "lucide-react";
import { assetUrl } from "@/config/site";
import { BUYING_GUIDES, type BuyingGuideArticle } from "@/data/guides";
import { PRODUCTS, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

export function GuideArticleView({ guide }: { guide: BuyingGuideArticle }) {
  const productMap = new Map(PRODUCTS.map((p) => [p.slug, p]));
  const recommendedProducts = guide.recommendedProductSlugs
    .map((slug) => productMap.get(slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const guideMap = new Map(BUYING_GUIDES.map((g) => [g.slug, g]));
  const relatedGuides = guide.relatedGuideSlugs
    .map((slug) => guideMap.get(slug))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <article className="site-container max-w-[1120px] space-y-12">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-[12px] text-black/55">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <TransitionLink href="/" className="hover:text-black transition-colors">
              Home
            </TransitionLink>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <TransitionLink
              href="/guides"
              className="hover:text-black transition-colors"
            >
              Buying Guides
            </TransitionLink>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-black font-medium truncate max-w-[260px] sm:max-w-none" aria-current="page">
            {guide.title}
          </li>
        </ol>
      </nav>

      {/* Editorial Article Header */}
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-black/12 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-black/55">
            <span className="inline-flex items-center gap-1.5 text-black">
              <BookOpen size={13} strokeWidth={1.75} />
              <span>{guide.category}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{guide.readingTime}</span>
            <span aria-hidden="true">·</span>
            <span>By {guide.author}</span>
          </div>

          <h1
            className="text-[28px] sm:text-[38px] lg:text-[42px] font-bold tracking-[-0.03em] leading-[1.08] text-black"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            {guide.title}
          </h1>

          <p className="text-[15px] sm:text-[16.5px] text-black/72 leading-[1.65] max-w-[65ch]">
            {guide.intro}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {guide.categoryLinks.map((lnk) => (
              <TransitionLink
                key={lnk.href + lnk.label}
                href={lnk.href}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/15 bg-[#F8F9FA] text-[12px] font-medium text-black hover:border-black hover:bg-black hover:text-white transition-colors"
              >
                <span>{lnk.label}</span>
                <ArrowRight size={13} />
              </TransitionLink>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-black/10 bg-[#F5F6F8] h-[250px] sm:h-[300px] p-6 flex items-center justify-center">
            <Image
              src={assetUrl(guide.coverImage)}
              alt={guide.coverImageAlt}
              width={420}
              height={420}
              sizes="(max-width: 1024px) 82vw, 360px"
              priority
              quality={82}
              className="max-h-full max-w-[85%] w-auto h-auto object-contain"
            />
          </div>
        </div>
      </header>

      {/* Main Layout: Table of Contents Sidebar + Readable Article Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Table of Contents */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[92px] space-y-5">
          <nav
            aria-label="Table of contents"
            className="rounded-2xl border border-black/10 bg-[#F8F9FA] p-5 space-y-3"
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/50 block">
              Table of Contents
            </span>
            <ol className="space-y-2 text-[13px]">
              {guide.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-start gap-2 text-black/75 hover:text-black font-medium transition-colors leading-snug"
                  >
                    <ChevronRight
                      size={14}
                      className="shrink-0 mt-0.5 text-black/40"
                      aria-hidden="true"
                    />
                    <span>{section.heading}</span>
                  </a>
                </li>
              ))}
              {guide.faqs.length > 0 && (
                <li>
                  <a
                    href="#guide-faq"
                    className="flex items-start gap-2 text-black/75 hover:text-black font-medium transition-colors leading-snug"
                  >
                    <ChevronRight
                      size={14}
                      className="shrink-0 mt-0.5 text-black/40"
                      aria-hidden="true"
                    />
                    <span>Frequently Asked Questions</span>
                  </a>
                </li>
              )}
              {recommendedProducts.length > 0 && (
                <li>
                  <a
                    href="#recommended-gear"
                    className="flex items-start gap-2 text-black/75 hover:text-black font-medium transition-colors leading-snug"
                  >
                    <ChevronRight
                      size={14}
                      className="shrink-0 mt-0.5 text-black/40"
                      aria-hidden="true"
                    />
                    <span>Verified Feathers Equipment</span>
                  </a>
                </li>
              )}
            </ol>
          </nav>

          {/* Interactive Tool Callout */}
          <div className="rounded-2xl border border-black/12 bg-black text-white p-5 space-y-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60 block">
              NEED A PERSONALIZED MATCH?
            </span>
            <p className="text-[14px] font-semibold leading-snug">
              Compare live specs side-by-side with our Smart Racket Finder or
              Court Kit Builder.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <TransitionLink
                href="/racket-finder"
                className="px-3.5 py-1.5 rounded-full bg-white text-black text-[11px] font-semibold uppercase tracking-[0.06em] hover:bg-white/90 transition-colors"
              >
                Racket Finder
              </TransitionLink>
              <TransitionLink
                href="/court-kit-builder"
                className="px-3.5 py-1.5 rounded-full border border-white/25 text-white text-[11px] font-semibold uppercase tracking-[0.06em] hover:border-white transition-colors"
              >
                Court Kit Builder
              </TransitionLink>
            </div>
          </div>
        </aside>

        {/* Readable Article Content */}
        <div className="lg:col-span-8 space-y-10 min-w-0">
          {guide.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 space-y-4 pb-8 border-b border-black/10"
            >
              <h2
                className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-black leading-snug"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                {section.heading}
              </h2>

              <div className="space-y-3.5 text-[15px] sm:text-[16px] text-black/78 leading-[1.72] max-w-[70ch]">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>

              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-1 max-w-[70ch]">
                  {section.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-[14.5px] sm:text-[15.5px] text-black/80 leading-[1.6]"
                    >
                      <CheckCircle2
                        size={16}
                        className="shrink-0 mt-1 text-black/70"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}

              {section.subsections && section.subsections.length > 0 && (
                <div className="space-y-4 pt-2">
                  {section.subsections.map((sub) => (
                    <div
                      key={sub.heading}
                      className="rounded-xl border border-black/10 bg-[#FAFAFA] p-4 sm:p-5 space-y-1.5"
                    >
                      <h3 className="text-[16px] sm:text-[17px] font-semibold text-black">
                        {sub.heading}
                      </h3>
                      <p className="text-[14.5px] text-black/75 leading-[1.65]">
                        {sub.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {section.table && (
                <div className="pt-2">
                  <div className="overflow-x-auto rounded-xl border border-black/12 bg-white">
                    <table className="w-full text-left border-collapse text-[13.5px]">
                      <caption className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-black/55 bg-[#F8F9FA] border-b border-black/10">
                        {section.table.caption}
                      </caption>
                      <thead>
                        <tr className="border-b border-black/12 bg-[#FAFAFA]">
                          {section.table.headers.map((head) => (
                            <th
                              key={head}
                              scope="col"
                              className="px-4 py-3 font-semibold text-black whitespace-nowrap"
                            >
                              {head}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/8">
                        {section.table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="align-top">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-4 py-3 leading-relaxed ${
                                  cIdx === 0
                                    ? "font-semibold text-black whitespace-nowrap"
                                    : "text-black/75"
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          ))}

          {/* FAQ Section */}
          {guide.faqs.length > 0 && (
            <section
              id="guide-faq"
              aria-label="Frequently Asked Questions"
              className="scroll-mt-24 space-y-4 pb-8 border-b border-black/10"
            >
              <h2
                className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-black"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                Frequently Asked Questions
              </h2>

              <div className="space-y-3">
                {guide.faqs.map((faq) => (
                  <div
                    key={faq.question}
                    className="rounded-xl border border-black/10 bg-[#F8F9FA] p-5 space-y-1.5"
                  >
                    <h3 className="text-[15.5px] font-semibold text-black">
                      {faq.question}
                    </h3>
                    <p className="text-[14px] text-black/72 leading-relaxed">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Recommended Products from Verified Feathers Catalogue */}
      {recommendedProducts.length > 0 && (
        <section
          id="recommended-gear"
          aria-label="Verified Feathers products matching this guide"
          className="scroll-mt-24 pt-6 border-t border-black/12 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/45 block mb-1">
                VERIFIED CATALOGUE PICKS
              </span>
              <h2
                className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-black"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                Recommended Equipment Mentioned in This Guide
              </h2>
            </div>

            <TransitionLink
              href={guide.categoryLinks[0]?.href ?? "/collections/racquets"}
              className="text-[12px] font-semibold uppercase tracking-[0.08em] text-black hover:opacity-70 transition-opacity inline-flex items-center gap-1.5"
            >
              <span>{guide.categoryLinks[0]?.label ?? "Browse Collection"}</span>
              <ArrowRight size={13} />
            </TransitionLink>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {recommendedProducts.map((product) => (
              <TransitionLink
                key={product.slug}
                href={`/products/${product.slug}`}
                className="group rounded-xl border border-black/10 bg-white hover:border-black/40 transition-colors p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="h-[140px] rounded-lg bg-[#F5F6F8] p-3 flex items-center justify-center overflow-hidden">
                  {product.front ? (
                    <Image
                      src={assetUrl(product.front)}
                      alt={`${product.brand} ${product.name}`}
                      width={240}
                      height={240}
                      sizes="(max-width: 640px) 44vw, 180px"
                      quality={78}
                      loading="lazy"
                      className="max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-black/50 text-center">
                      {product.brand} {product.series}
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-black/45 block truncate">
                    {product.specs.weight} · {product.specs.balance}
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
      )}

      {/* Related Guides */}
      {relatedGuides.length > 0 && (
        <section
          aria-label="Related badminton buying guides"
          className="pt-8 border-t border-black/12 space-y-5"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/45 block mb-1">
                KEEP READING
              </span>
              <h2
                className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-black"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                Related Buying Guides
              </h2>
            </div>

            <TransitionLink
              href="/guides"
              className="text-[12px] font-semibold uppercase tracking-[0.08em] text-black hover:opacity-70 transition-opacity inline-flex items-center gap-1.5"
            >
              <span>All Buying Guides</span>
              <ArrowRight size={13} />
            </TransitionLink>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedGuides.map((rel) => (
              <TransitionLink
                key={rel.slug}
                href={`/guides/${rel.slug}`}
                className="group rounded-xl border border-black/10 bg-[#FAFAFA] hover:border-black/45 hover:bg-white transition-colors p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/50 block">
                    {rel.category} · {rel.readingTime}
                  </span>
                  <h3 className="text-[14.5px] font-semibold text-black leading-snug group-hover:underline underline-offset-4">
                    {rel.title}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-black/75 group-hover:text-black">
                  <span>Read Guide</span>
                  <ArrowRight size={12} />
                </span>
              </TransitionLink>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
