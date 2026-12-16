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

interface EditorialCard {
  id: string;
  plate: string;
  watermark: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  image: string;
  imageAlt: string;
  specsLine: string;
}

const EDITORIAL_CARDS: EditorialCard[] = [
  {
    id: "kit-bags",
    plate: "PLATE 01",
    watermark: "THERMO",
    eyebrow: "S5 · TOURNAMENT CARRY",
    title: "Badminton Kit Bags",
    description:
      "Thermo-lined 6- and 9-racquet badminton kit bags with molded shells and isolated shoe tunnels.",
    ctaLabel: "Shop Kit Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 9-racquet badminton kit bag",
    specsLine: "9-RACQUET · THERMO GUARD · MOLDED SHELL",
  },
  {
    id: "apparel",
    plate: "PLATE 02",
    watermark: "VERYCOOL",
    eyebrow: "S5 · COURT APPAREL",
    title: "Badminton Apparel",
    description:
      "Moisture-wicking quick-dry badminton jerseys and 3D-ergo court socks built for long rallies.",
    ctaLabel: "Shop Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee quick-dry badminton t-shirt",
    specsLine: "VERYCOOL DRY · 135 GSM · 4-WAY STRETCH",
  },
];

export function BagsAndApparel() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useMotionContext();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reducedMotion) return;

    const ctx = gsap.context(() => {
      const cards = section.querySelectorAll<HTMLElement>("[data-s5-card]");
      gsap.fromTo(
        cards,
        { y: 36 },
        {
          y: 0,
          duration: MOTION.durations.reveal,
          stagger: 0.1,
          ease: MOTION.gsap.easeOut,
          scrollTrigger: {
            trigger: section,
            start: "top 75%",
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
      id="bags-and-apparel"
      ref={sectionRef}
      data-theme="light"
      className="w-full bg-white text-black studio-grid-light section-y border-t border-black/12"
    >
      <div className="site-container">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 lg:mb-16 pb-8 border-b border-black/10">
          <div>
            <span className="type-label text-black/50 block mb-3">
              S5 · TOURNAMENT CARRY &amp; MATCH APPAREL
            </span>
            <SplitBlurText
              text="BAGS & APPAREL"
              as="h2"
              className="type-display text-black"
            />
          </div>
          <p className="type-body text-black/65 max-w-md">
            Built for tournament travel and high-humidity match play.
          </p>
        </div>

        {/* Two balanced showcase plates */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {EDITORIAL_CARDS.map((card) => (
            <div key={card.id} data-s5-card>
              <TransitionLink
                href={card.href}
                className="group flex flex-col justify-between h-full rounded-[24px] border border-black/14 bg-white/95 text-black p-6 sm:p-8 lg:p-10 transition-all duration-300 hover:border-black/40 hover:bg-[#FAFAFA]"
              >
                {/* Top Meta Row */}
                <div className="flex items-center justify-between gap-4">
                  <span className="type-label text-black/50">{card.eyebrow}</span>
                  <span className="type-label text-black/40">{card.plate}</span>
                </div>

                {/* Studio Product Stage */}
                <div className="relative h-[250px] sm:h-[320px] flex items-center justify-center my-6 sm:my-8">
                  <Image
                    src={assetUrl(card.image)}
                    alt={card.imageAlt}
                    width={440}
                    height={440}
                    sizes="(max-width: 1024px) 78vw, 420px"
                    quality={80}
                    loading="lazy"
                    className="max-h-full max-w-[82%] w-auto h-auto object-contain product-shadow-light transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                  />
                </div>

                {/* Product Details & Clear Action */}
                <div className="pt-6 border-t border-black/10 flex flex-col gap-5">
                  <div className="space-y-2">
                    <span className="type-label text-black/45 block">
                      {card.specsLine}
                    </span>
                    <h3 className="type-heading text-black">{card.title}</h3>
                    <p className="type-body text-black/65 line-clamp-2">
                      {card.description}
                    </p>
                  </div>

                  <div>
                    <span className="inline-flex h-11 items-center gap-3 rounded-full bg-black text-white px-6 type-label transition-transform duration-300 group-hover:bg-black/90">
                      <span>{card.ctaLabel}</span>
                      <ArrowRight
                        size={15}
                        strokeWidth={1.75}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </span>
                  </div>
                </div>
              </TransitionLink>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
