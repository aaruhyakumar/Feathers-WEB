"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import {
  ArrowRight,
  Compass,
  Layers,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { MOTION, assetUrl } from "@/config/site";
import { formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { SplitBlurText } from "@/components/reactbits/SplitBlurText";

interface CriterionHighlight {
  id: "level" | "style" | "budget";
  title: string;
  detail: string;
  productSlug: string;
  Icon: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
  }>;
}

const CRITERIA: CriterionHighlight[] = [
  {
    id: "level",
    title: "Playing Level",
    detail: "Beginner, intermediate, or tour-level control.",
    productSlug: "arcsaber-11-pro-emerald",
    Icon: Layers,
  },
  {
    id: "style",
    title: "Playing Style",
    detail: "Power smashes, fast rallies, or all-round precision.",
    productSlug: "astrox-100-zz-kurenai",
    Icon: Compass,
  },
  {
    id: "budget",
    title: "Budget",
    detail: "Clear options across every price range.",
    productSlug: "nanoflare-1000-z-volt",
    Icon: Wallet,
  },
];

export function RacketFinderEntry() {
  const { reducedMotion } = useMotionContext();
  const [activeCriterion, setActiveCriterion] =
    useState<CriterionHighlight["id"]>("style");

  const rackets = useMemo(() => {
    return CRITERIA.map((c) => ({
      criterion: c,
      product: getProductBySlug(c.productSlug),
    })).filter((entry) => Boolean(entry.product));
  }, []);

  const activeEntry =
    rackets.find((r) => r.criterion.id === activeCriterion) ?? rackets[0];

  return (
    <section
      id="smart-racket-finder"
      data-theme="light"
      className="relative w-full bg-white text-[#111C28] pt-2 sm:pt-3 lg:pt-4 pb-16 sm:pb-20 lg:pb-24"
    >
      <div className="site-container">
        <div className="rounded-[24px] sm:rounded-[32px] lg:rounded-[36px] overflow-hidden border border-black/8 bg-[#FAFBFD] shadow-[0_18px_50px_rgba(17,28,40,0.05)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Side: Clean Off-White Editorial Panel */}
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 xl:p-14 flex flex-col justify-between gap-7 sm:gap-8">
            <div className="space-y-3.5">
              <div className="inline-flex items-center gap-2 text-[#2C4054]/70">
                <SlidersHorizontal size={14} strokeWidth={1.75} />
                <span className="type-label">SMART RACKET FINDER</span>
              </div>

              <SplitBlurText
                text="YOUR GAME. YOUR RACKET."
                as="h2"
                className="type-heading text-[#111C28]"
              />

              <p className="text-[14.5px] sm:text-[17px] text-[#33485C] max-w-[44ch] leading-snug sm:leading-relaxed">
                Find the perfect racket based on your playing style, experience
                and budget.
              </p>
            </div>

            {/* Interactive Three Selection Criteria */}
            <div
              className="space-y-2.5"
              role="group"
              aria-label="Key racket selection criteria"
            >
              {CRITERIA.map((item) => {
                const Icon = item.Icon;
                const isSelected = activeCriterion === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveCriterion(item.id)}
                    onFocus={() => setActiveCriterion(item.id)}
                    onClick={() => setActiveCriterion(item.id)}
                    aria-pressed={isSelected}
                    className={`group/item w-full text-left rounded-2xl px-4 py-3.5 transition-all duration-300 flex items-center justify-between gap-3.5 cursor-pointer border ${
                      isSelected
                        ? "bg-white border-[#162332]/22 shadow-[0_10px_26px_rgba(17,28,40,0.06)] translate-x-0"
                        : "bg-white/45 border-black/[0.06] hover:bg-white hover:border-[#162332]/18 hover:translate-x-0.5"
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-300 ${
                          isSelected
                            ? "bg-[#162332] text-white"
                            : "bg-[#EAECEF] text-[#1E2E3E] group-hover/item:bg-[#DCE1E7]"
                        }`}
                      >
                        <Icon size={15} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className="font-semibold text-[15px] sm:text-[16px] text-[#111C28] tracking-[-0.015em]"
                          style={{
                            fontFamily:
                              'var(--font-inter-tight), "Inter Tight", sans-serif',
                          }}
                        >
                          {item.title}
                        </p>
                        <p className="text-[12.5px] sm:text-[13.5px] text-[#33485C]/85 leading-snug mt-0.5">
                          {item.detail}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full shrink-0 transition-all duration-300 ${
                        isSelected
                          ? "bg-[#162332] scale-100"
                          : "bg-[#162332]/20 scale-75 group-hover/item:bg-[#162332]/45"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Hero-Matched Primary CTA */}
            <div className="pt-1">
              <TransitionLink
                href="/racket-finder"
                className="w-full sm:w-auto h-11 px-7 rounded-full bg-[#162332] text-white hover:bg-[#0B131C] text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(17,28,40,0.22)] transition-all duration-300 hover:-translate-y-0.5"
              >
                <span>Find My Racket</span>
                <ArrowRight size={14} strokeWidth={2} />
              </TransitionLink>
            </div>
          </div>

          {/* Right Side: Subtle Neutral-Grey Studio Product Stage (+25–30% Larger Rackets) */}
          <div className="lg:col-span-6 relative min-h-[430px] sm:min-h-[510px] lg:min-h-[580px] bg-gradient-to-b from-[#F2F3F5] via-[#ECEEF1] to-[#E5E7EB] border-t lg:border-t-0 lg:border-l border-black/[0.06] flex flex-col justify-between p-5 sm:p-8 lg:p-10 overflow-hidden">
            {/* Subtle Overhead Directional Studio Key Light */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 68% 60% at 32% 18%, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0) 64%), radial-gradient(ellipse 75% 50% at 50% 90%, rgba(17,28,40,0.06) 0%, rgba(17,28,40,0) 68%)",
              }}
            />

            {/* Enlarged Three-Racket Trio with Prominent Central Frame */}
            <div className="relative flex-1 flex items-center justify-center min-h-[320px] sm:min-h-[385px] lg:min-h-[435px] scale-[0.82] sm:scale-100 origin-center">
              {/* Soft Studio Contact Shadow Beneath Central Frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[170px] h-[24px] rounded-full blur-xl opacity-35"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(17,28,40,0.45) 0%, rgba(17,28,40,0) 75%)",
                }}
              />

              {rackets.map(({ criterion, product }, idx) => {
                if (!product) return null;
                const isActive = criterion.id === activeCriterion;

                const inactiveIndex = rackets
                  .filter((r) => r.criterion.id !== activeCriterion)
                  .findIndex((r) => r.criterion.id === criterion.id);

                const targetX = isActive
                  ? 0
                  : inactiveIndex === 0
                  ? -126
                  : 126;
                const targetRotate = isActive
                  ? -7
                  : inactiveIndex === 0
                  ? -16
                  : 8;
                const targetScale = isActive ? 1.12 : 0.78;
                const targetY = isActive ? -8 : 18;

                return (
                  <motion.button
                    key={product.slug}
                    type="button"
                    onClick={() => setActiveCriterion(criterion.id)}
                    aria-label={`Highlight ${product.name} for ${criterion.title}`}
                    initial={false}
                    animate={
                      reducedMotion
                        ? {
                            x: targetX,
                            y: targetY,
                            scale: targetScale,
                            rotate: targetRotate,
                            opacity: isActive ? 1 : 0.52,
                          }
                        : {
                            x: targetX,
                            y: isActive
                              ? [targetY, targetY - 7, targetY]
                              : targetY,
                            scale: targetScale,
                            rotate: targetRotate,
                            opacity: isActive ? 1 : 0.48,
                          }
                    }
                    transition={
                      reducedMotion
                        ? { duration: 0.15 }
                        : {
                            duration: 0.55,
                            ease: MOTION.easeMotion,
                            y: isActive
                              ? {
                                  repeat: Infinity,
                                  repeatType: "mirror",
                                  duration: 4.4 + idx * 0.35,
                                  ease: "easeInOut",
                                }
                              : { duration: 0.55, ease: MOTION.easeMotion },
                          }
                    }
                    style={{ zIndex: isActive ? 20 : 10 }}
                    className="absolute flex items-center justify-center cursor-pointer focus:outline-none"
                  >
                    <div className="relative h-[305px] sm:h-[385px] lg:h-[435px] w-[190px] sm:w-[240px] flex items-center justify-center">
                      <Image
                        src={assetUrl(product.front)}
                        alt={`${product.brand} ${product.name} badminton racket`}
                        width={520}
                        height={660}
                        sizes="(max-width: 640px) 200px, 260px"
                        quality={88}
                        loading="lazy"
                        className="max-h-full max-w-full w-auto h-auto object-contain"
                        style={{
                          filter: isActive
                            ? "drop-shadow(8px 22px 26px rgba(17, 28, 40, 0.22))"
                            : "drop-shadow(4px 12px 14px rgba(17, 28, 40, 0.10))",
                        }}
                      />
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Refined Floating Product Information Panel */}
            {activeEntry?.product && (
              <div className="relative z-30 mt-3 rounded-2xl bg-white/95 backdrop-blur-md border border-black/[0.07] px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-4 shadow-[0_12px_32px_rgba(17,28,40,0.08)]">
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2C4054]/65 block truncate">
                    {activeEntry.criterion.title} · {activeEntry.product.brand}{" "}
                    · {activeEntry.product.specs.balance}
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <p
                      className="font-bold text-[15px] sm:text-[17px] text-[#111C28] truncate"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      {activeEntry.product.name}
                    </p>
                    <span className="text-[14px] sm:text-[15.5px] font-semibold text-[#2C4054] tabular-nums">
                      {formatINR(activeEntry.product.price)}
                    </span>
                  </div>
                </div>

                <TransitionLink
                  href={`/products/${activeEntry.product.slug}`}
                  className="h-9 px-4 rounded-full bg-[#162332] text-white hover:bg-[#0B131C] text-[10.5px] font-semibold uppercase tracking-[0.11em] inline-flex items-center gap-1.5 shrink-0 transition-colors duration-250"
                >
                  <span>View Racket</span>
                  <ArrowRight size={13} strokeWidth={2} />
                </TransitionLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
