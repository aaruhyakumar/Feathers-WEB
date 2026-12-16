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

interface SubcategoryLink {
  label: string;
  href: string;
}

interface LifestyleCard {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  image: string;
  imageAlt: string;
  subcategories: SubcategoryLink[];
}

const LIFESTYLE_CARDS: LifestyleCard[] = [
  {
    id: "kit-bags",
    title: "Carry Your Game",
    description:
      "Protect your rackets from heat and keep shoes, shuttles, and court essentials neatly separated.",
    ctaLabel: "Shop Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 badminton kit bag",
    subcategories: [
      { label: "9-Racket Bags", href: "/collections/bags?series=Pro%209pcs" },
      { label: "Tournament Bags", href: "/collections/bags?series=Tournament" },
      { label: "Team Duffels", href: "/collections/bags?series=Duffel" },
    ],
  },
  {
    id: "apparel",
    title: "Play in Comfort.",
    description:
      "Stay cool, dry, and quick on your feet from warm-up rallies to deciding match points.",
    ctaLabel: "Shop Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee badminton apparel",
    subcategories: [
      { label: "Match Tees", href: "/collections/apparel?series=Tournament%20Wear" },
      { label: "Court Socks", href: "/collections/apparel?series=Court%20Basics" },
    ],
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
        { y: 28 },
        {
          y: 0,
          duration: MOTION.durations.reveal,
          stagger: 0.1,
          ease: MOTION.gsap.easeOut,
          scrollTrigger: {
            trigger: section,
            start: "top 78%",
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
      className="w-full bg-white text-black py-12 sm:py-14 lg:py-16 border-t border-black/10"
    >
      <div className="site-container">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 mb-7 lg:mb-8 pb-5 border-b border-black/10">
          <SplitBlurText
            text="BEYOND THE RACKET."
            as="h2"
            className="type-heading text-[#111C28] uppercase"
          />
          <p className="type-body text-black/65 max-w-md">
            Everything you need, on and off the court.
          </p>
        </div>

        {/* Two Equal-Height Neutral Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-stretch">
          {LIFESTYLE_CARDS.map((card) => (
            <article
              key={card.id}
              data-s5-card
              className="group flex flex-col justify-between h-full rounded-[24px] border border-black/10 bg-[#F7F8FA] text-[#111C28] p-5 sm:p-6 transition-colors duration-300 hover:border-black/25 hover:bg-[#F2F4F7]"
            >
              {/* Prominent Product Stage */}
              <TransitionLink
                href={card.href}
                className="relative h-[210px] sm:h-[240px] lg:h-[250px] w-full rounded-2xl bg-[#EEF0F3] flex items-center justify-center p-3 overflow-hidden"
              >
                <Image
                  src={assetUrl(card.image)}
                  alt={card.imageAlt}
                  width={480}
                  height={480}
                  sizes="(max-width: 1024px) 84vw, 440px"
                  quality={84}
                  loading="lazy"
                  className="max-h-[96%] max-w-[94%] w-auto h-auto object-contain product-shadow-light scale-[1.16] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.22]"
                />
              </TransitionLink>

              {/* Card Info, Subcategory Links & Action */}
              <div className="pt-4 mt-4 border-t border-black/10 flex flex-col flex-1 justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111C28]">
                    <TransitionLink
                      href={card.href}
                      className="hover:opacity-80 transition-opacity"
                    >
                      {card.title}
                    </TransitionLink>
                  </h3>
                  <p className="text-sm leading-relaxed text-black/65">
                    {card.description}
                  </p>
                </div>

                {/* Clickable Subcategory Links + Primary Action */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {card.subcategories.map((sub) => (
                      <TransitionLink
                        key={sub.href}
                        href={sub.href}
                        className="px-3 py-1.5 rounded-full border border-black/15 bg-white text-xs font-medium text-[#111C28] hover:border-black/45 hover:bg-[#E9ECEF] transition-colors whitespace-nowrap"
                      >
                        {sub.label}
                      </TransitionLink>
                    ))}
                  </div>

                  <TransitionLink
                    href={card.href}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#162332] text-white px-5 text-xs font-semibold uppercase tracking-[0.08em] transition-colors duration-300 hover:bg-[#1E2E42] self-start sm:self-auto whitespace-nowrap"
                  >
                    <span>{card.ctaLabel}</span>
                    <ArrowRight
                      size={14}
                      strokeWidth={1.75}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </TransitionLink>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
