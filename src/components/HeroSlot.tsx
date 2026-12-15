"use client";

import React, { useEffect } from "react";
import { ArrowRight, Target } from "lucide-react";
import { HERO_CONFIG, assetUrl } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";

export function HeroSlot() {
  const { reducedMotion, refreshThemeTriggers } = useMotionContext();

  // Keep fixed header contrast synchronized to dark over the full-viewport arena hero
  useEffect(() => {
    const raf = requestAnimationFrame(() => refreshThemeTriggers());
    return () => cancelAnimationFrame(raf);
  }, [refreshThemeTriggers]);

  return (
    <section
      id={HERO_CONFIG.id}
      data-theme="dark"
      aria-label="Feathers Badminton Opening Hero"
      className="relative w-full min-h-[100svh] lg:h-[100svh] overflow-hidden bg-[#060709] text-white"
    >
      {/* ─── LAYER 1: INDOOR STADIUM ENVIRONMENT ─── */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={assetUrl("/hero/arena-stadium-bg.jpg")}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        fetchPriority="high"
        className={`absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none ${
          reducedMotion ? "opacity-85 scale-[1.02]" : "hero-arena-anim"
        }`}
      />

      {/* Deep obsidian readability gradient over left copy zone */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(90deg, rgba(5,6,8,0.92) 0%, rgba(5,6,8,0.72) 40%, rgba(5,6,8,0.22) 72%, rgba(5,6,8,0.18) 100%)",
        }}
      />

      {/* Top navbar blend + bottom court horizon grounding vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(5,6,8,0.72) 0%, rgba(5,6,8,0) 20%, rgba(5,6,8,0) 76%, rgba(5,6,8,0.78) 100%)",
        }}
      />

      {/* Subtle overhead volumetric spotlight cones + crimson court bounce */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 46% 52% at 62% 38%, rgba(255,255,255,0.06) 0%, rgba(220,38,38,0.04) 44%, transparent 72%)",
        }}
      />

      {/* Low floor smoke haze gradient band */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-[10%] h-[22%] pointer-events-none opacity-45"
        style={{
          background:
            "radial-gradient(ellipse 68% 60% at 62% 65%, rgba(200,210,225,0.14) 0%, rgba(160,170,185,0.05) 45%, transparent 75%)",
        }}
      />

      {/* ─── LAYER 2: RESPONSIVE FULL-VIEWPORT HERO CONTENT ─── */}
      <div className="relative z-10 min-h-[100svh] lg:h-full w-full flex flex-col justify-between pt-[82px] pb-14 sm:pb-16 site-container">
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8 min-h-0">
          {/* LEFT SIDE: Editorial Copy + CTAs */}
          <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col justify-center">
            {/* Small Intro Text + Delicate Hairline Rule */}
            <div className="flex items-center gap-4 mb-4 sm:mb-5">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.26em] whitespace-nowrap text-white/75">
                PLAY  •  PERFORM  •  PREVAIL
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:block h-px w-20 bg-white/20"
              />
            </div>

            {/* Prominent Bold Uppercase Editorial Headline */}
            <h1
              className="font-extrabold italic uppercase tracking-[-0.03em] leading-[0.90]"
              style={{
                fontFamily:
                  'var(--font-inter-tight), "Inter Tight", sans-serif',
                fontSize: "clamp(46px, 5.7vw, 90px)",
              }}
            >
              <span className="block text-white">OWN EVERY</span>
              <span className="block text-[#C4212A]">RALLY.</span>
            </h1>

            {/* Two-Line Supporting Copy */}
            <p className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] leading-[1.55] max-w-[40ch] text-white/78">
              Specialist badminton equipment online in India — performance rackets,
              non-marking court shoes, kit bags &amp; match gear.
            </p>

            {/* Dual CTA Pills Connected to Collection & Smart Racket Finder */}
            <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3.5">
              <TransitionLink
                href="/collections/racquets"
                className="h-11 px-7 rounded-full border inline-flex items-center gap-2.5 type-label transition-all duration-300 hover:-translate-y-0.5 bg-white text-black border-white hover:bg-white/92 shadow-[0_6px_26px_rgba(255,255,255,0.14)]"
              >
                <span>Explore Collection</span>
                <ArrowRight size={14} strokeWidth={2} />
              </TransitionLink>

              <TransitionLink
                href="/racket-finder"
                className="h-11 px-7 rounded-full border inline-flex items-center gap-2.5 type-label transition-all duration-300 hover:-translate-y-0.5 border-white/35 bg-black/45 text-white hover:border-white hover:bg-white/10 backdrop-blur-sm"
              >
                <span>Find Your Racket</span>
                <Target size={14} strokeWidth={1.75} />
              </TransitionLink>
            </div>
          </div>

          {/* RIGHT SIDE: Oversized Racket, Floating Shuttlecock, Red Light Trails & Court Reflections */}
          <div
            aria-hidden="true"
            className="order-1 lg:order-2 lg:col-span-7 relative w-full h-[330px] sm:h-[420px] lg:h-[80vh] lg:max-h-[780px] flex items-center justify-center pointer-events-none select-none"
          >
            <div className="relative w-full h-full max-w-[700px] flex items-center justify-center">
              {/* Court Reflection & Deep Crimson Bounce Directly Beneath Racket Grip */}
              <div
                className="absolute bottom-[4%] left-[44%] -translate-x-1/2 w-[56%] h-[54px] rounded-full blur-xl"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(220,38,38,0.42) 0%, rgba(185,28,28,0.14) 48%, rgba(0,0,0,0) 76%)",
                }}
              />
              <div
                className="absolute bottom-[7%] left-[42%] -translate-x-1/2 w-[26%] h-[18px] rounded-full blur-md"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0) 75%)",
                }}
              />

              {/* Inverted Glossy Court Reflection Silhouette Under Grip */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/hero/arena-racket.png")}
                alt=""
                className="hidden sm:block absolute bottom-[-6%] left-[26%] w-[34%] h-[24%] object-contain object-bottom opacity-20 blur-[3px]"
                style={{
                  transform: "scaleY(-1) skewX(-24deg)",
                  maskImage:
                    "linear-gradient(to top, rgba(0,0,0,0.65), transparent 85%)",
                  WebkitMaskImage:
                    "linear-gradient(to top, rgba(0,0,0,0.65), transparent 85%)",
                }}
              />

              {/* Layered Animated SVG Crimson Kinetic Light Trails Behind & Around Frame */}
              <svg
                viewBox="0 0 600 620"
                className={`absolute inset-0 w-full h-full overflow-visible ${
                  reducedMotion ? "opacity-80" : "hero-trail-anim"
                }`}
                fill="none"
              >
                <defs>
                  <filter
                    id="feathers-crimson-glow"
                    x="-30%"
                    y="-30%"
                    width="160%"
                    height="160%"
                  >
                    <feGaussianBlur stdDeviation="7" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <linearGradient
                    id="feathers-trail-grad-1"
                    x1="0%"
                    y1="100%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#B91C1C" stopOpacity="0" />
                    <stop offset="38%" stopColor="#EF4444" stopOpacity="0.88" />
                    <stop offset="72%" stopColor="#FCA5A5" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient
                    id="feathers-trail-grad-2"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#DC2626" stopOpacity="0" />
                    <stop offset="48%" stopColor="#DC2626" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#991B1B" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <path
                  d="M 275 110 C 120 185, 92 415, 250 515"
                  stroke="url(#feathers-trail-grad-1)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  filter="url(#feathers-crimson-glow)"
                />
                <path
                  d="M 235 160 C 122 248, 128 430, 290 505"
                  stroke="url(#feathers-trail-grad-2)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M 380 86 C 460 112, 488 188, 452 268"
                  stroke="url(#feathers-trail-grad-2)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  filter="url(#feathers-crimson-glow)"
                />
              </svg>

              {/* OVERSIZED PRO CARBON & CRIMSON BADMINTON RACKET */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/hero/arena-racket.png")}
                alt="Feathers pro matte-black and crimson carbon badminton racket"
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="relative z-10 h-[92%] sm:h-[95%] w-auto max-w-[88%] object-contain -translate-x-4 sm:-translate-x-6 translate-y-1"
                style={{
                  filter:
                    "contrast(1.08) brightness(1.04) drop-shadow(0 0 18px rgba(220,38,38,0.22)) drop-shadow(-8px 20px 26px rgba(0,0,0,0.9))",
                }}
              />

              {/* FLOATING FEATHER SHUTTLECOCK */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/images/find-your-gear-shuttlecock.png")}
                alt="Tournament feather shuttlecock"
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className={`absolute z-20 right-[3%] sm:right-[4%] lg:right-[2%] top-[33%] sm:top-[35%] w-[86px] sm:w-[116px] lg:w-[144px] h-auto object-contain ${
                  reducedMotion ? "-rotate-[18deg]" : "hero-shuttle-anim"
                }`}
                style={{
                  filter:
                    "brightness(0.94) contrast(1.1) drop-shadow(-10px 16px 22px rgba(0,0,0,0.88))",
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ─── BOTTOM-LEFT MINIMAL SCROLL CUE ─── */}
      <div className="absolute inset-x-0 bottom-5 sm:bottom-7 z-30 site-container flex items-end justify-between pointer-events-none">
        <a
          href="#find-your-gear"
          className="pointer-events-auto inline-flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/65 hover:text-white transition-colors"
        >
          <span
            aria-hidden="true"
            className="w-4 h-6 rounded-full border border-white/40 flex items-start justify-center pt-1.5"
          >
            <span
              className={`w-0.5 h-1.5 rounded-full bg-white/80 ${
                reducedMotion ? "" : "animate-bounce"
              }`}
            />
          </span>
          <span>Scroll to Explore</span>
        </a>
      </div>
    </section>
  );
}
