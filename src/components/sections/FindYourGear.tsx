"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { MOTION, assetUrl } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { SplitBlurText } from "@/components/reactbits/SplitBlurText";

interface CategoryCardItem {
  id: string;
  title: string;
  href: string;
  image: string;
  imageAlt: string;
  surfaceBg: string;
  isDarkSurface?: boolean;
  compositionClass: string;
}

const CATEGORY_CARDS: CategoryCardItem[] = [
  {
    id: "racquets",
    title: "Rackets",
    href: "/collections/racquets",
    image: "/images/find-your-gear-racquet.png",
    imageAlt: "Performance Yonex badminton racket with slim shaft and isometric head",
    // Glacier grey
    surfaceBg: "#E3E8ED",
    compositionClass:
      "max-h-[96%] max-w-[90%] -rotate-[32deg] scale-[1.16] group-hover:scale-[1.24]",
  },
  {
    id: "shoes",
    title: "Shoes",
    href: "/collections/shoes",
    image: "/products/power-cushion-aerus-z-ice/front.png",
    imageAlt: "Yonex Power Cushion Aerus Z2 lightweight badminton court shoes",
    // Muted lime
    surfaceBg: "#DCE2D1",
    compositionClass:
      "max-h-[94%] max-w-[90%] scale-[1.06] group-hover:scale-[1.13]",
  },
  {
    id: "shuttlecocks",
    title: "Shuttlecocks",
    href: "/collections/accessories?group=Shuttles",
    image: "/images/find-your-gear-shuttlecock.png",
    imageAlt: "Tournament grade natural goose-feather badminton shuttlecock",
    // Graphite
    surfaceBg: "#2B3036",
    isDarkSurface: true,
    compositionClass:
      "max-h-[90%] max-w-[88%] scale-[1.04] group-hover:scale-[1.11]",
  },
  {
    id: "bags",
    title: "Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 thermo-lined badminton kit bag",
    // Warm sand
    surfaceBg: "#E9E1D5",
    compositionClass:
      "max-h-[94%] max-w-[92%] scale-[1.08] group-hover:scale-[1.15]",
  },
  {
    id: "apparel",
    title: "Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee moisture-wicking badminton jersey",
    // Soft lavender
    surfaceBg: "#E4DFEC",
    compositionClass:
      "max-h-[94%] max-w-[90%] scale-[1.06] group-hover:scale-[1.13]",
  },
  {
    id: "accessories",
    title: "Accessories",
    href: "/collections/accessories",
    image: "/products/super-grap-ac102ex-red/front.png",
    imageAlt: "Yonex Super Grap AC102EX tacky badminton overgrip pack",
    // Muted terracotta
    surfaceBg: "#DDC4B9",
    compositionClass:
      "max-h-[90%] max-w-[86%] scale-[1.04] group-hover:scale-[1.11]",
  },
];

export function FindYourGear() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionContext();

  useEffect(() => {
    const section = sectionRef.current;
    const grid = gridRef.current;
    if (!section || !grid || reducedMotion) return;

    const ctx = gsap.context(() => {
      const cards = grid.querySelectorAll<HTMLElement>("[data-bento-card]");
      gsap.fromTo(
        cards,
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION.durations.reveal,
          stagger: MOTION.staggers.bentoCard,
          ease: MOTION.gsap.easeOut,
          scrollTrigger: {
            trigger: grid,
            start: "top 88%",
            once: true,
          },
        }
      );

      ScrollTrigger.refresh();
    }, section);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      id="find-your-gear"
      ref={sectionRef}
      data-theme="light"
      className="relative w-full bg-white text-[#111C28] pt-7 sm:pt-8 lg:pt-9 pb-12 sm:pb-16 lg:pb-18"
    >
      <div className="site-container">
        {/* Minimal Editorial Section Heading */}
        <div className="mb-6 sm:mb-7 lg:mb-8">
          <span className="type-label text-[#2C4054]/65 block mb-2">
            SHOP BY CATEGORY
          </span>
          <SplitBlurText
            text="FIND YOUR GEAR"
            as="h2"
            className="type-heading text-[#111C28]"
          />
        </div>

        {/* Editorial 3-Column × 2-Row Desktop/Tablet Grid · 2-Column × 3-Row Mobile Grid */}
        <div
          ref={gridRef}
          className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5 lg:gap-6"
        >
          {CATEGORY_CARDS.map((card) => (
            <div key={card.id} data-bento-card className="h-full">
              <TransitionLink
                href={card.href}
                className="group flex flex-col h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#162332] rounded-[20px]"
              >
                {/* Landscape (~5:3) Studio Canvas with Tonal Background & Directional Key Light */}
                <div
                  className="relative aspect-[5/3] w-full rounded-[18px] sm:rounded-[22px] overflow-hidden transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-center p-2.5 sm:p-3.5 lg:p-4"
                  style={{ backgroundColor: card.surfaceBg }}
                >
                  {/* Subtle Directional Studio Lighting (Top-Left Key Light + Ground Vignette) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 transition-opacity duration-500 opacity-90 group-hover:opacity-100"
                    style={{
                      background: card.isDarkSurface
                        ? "radial-gradient(ellipse 68% 64% at 24% 18%, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0) 65%), radial-gradient(ellipse 75% 60% at 82% 92%, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0) 65%)"
                        : "radial-gradient(ellipse 68% 64% at 22% 16%, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0) 64%), radial-gradient(ellipse 75% 58% at 84% 92%, rgba(17,28,40,0.07) 0%, rgba(17,28,40,0) 62%)",
                    }}
                  />

                  {/* Natural Studio Ground Contact Shadow */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[52%] h-[18px] rounded-full blur-md transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 ${
                      card.isDarkSurface ? "opacity-55" : "opacity-35"
                    }`}
                    style={{
                      background: card.isDarkSurface
                        ? "radial-gradient(ellipse at center, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0) 75%)"
                        : "radial-gradient(ellipse at center, rgba(17,28,40,0.34) 0%, rgba(17,28,40,0) 75%)",
                    }}
                  />

                  <Image
                    src={assetUrl(card.image)}
                    alt={card.imageAlt}
                    width={520}
                    height={390}
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 28vw"
                    quality={86}
                    className={`relative z-10 w-auto h-auto object-contain transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${card.compositionClass}`}
                    style={{
                      filter: card.isDarkSurface
                        ? "drop-shadow(6px 14px 18px rgba(0, 0, 0, 0.45))"
                        : "drop-shadow(6px 14px 16px rgba(17, 28, 40, 0.16))",
                    }}
                    loading="lazy"
                  />
                </div>

                {/* Enlarged Bold Category Title & Directional Arrow */}
                <div className="pt-3 sm:pt-3.5 px-0.5 flex items-center justify-between gap-2">
                  <h3
                    className="font-bold text-[15.5px] sm:text-[17px] lg:text-[19px] xl:text-[20px] tracking-[-0.02em] leading-tight text-[#111C28] group-hover:text-[#1E2E3E] transition-colors duration-300"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    {card.title}
                  </h3>
                  <ArrowRight
                    size={18}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className="sm:w-[19px] sm:h-[19px] lg:w-5 lg:h-5 shrink-0 text-[#2C4054]/65 group-hover:text-[#111C28] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
                  />
                </div>
              </TransitionLink>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
