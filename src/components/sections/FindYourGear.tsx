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
  index: string;
  label: string;
  title: string;
  href: string;
  image: string;
  imageAlt: string;
}

const CATEGORY_CARDS: CategoryCardItem[] = [
  {
    id: "racquets",
    index: "01",
    label: "Performance Rackets · 3U / 4U / 5U",
    title: "Badminton Rackets",
    href: "/collections/racquets",
    image: "/images/find-your-gear-racquet.png",
    imageAlt: "Performance Yonex badminton racket with slim shaft and isometric head",
  },
  {
    id: "shoes",
    index: "02",
    label: "Non-Marking Court Footwear",
    title: "Court Shoes",
    href: "/collections/shoes",
    image: "/products/power-cushion-aerus-z-ice/front.png",
    imageAlt: "Yonex Power Cushion Aerus Z2 lightweight badminton court shoes",
  },
  {
    id: "bags",
    index: "03",
    label: "4, 6 & 9-Racquet Kit Carry",
    title: "Kit Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 thermo-lined badminton kit bag",
  },
  {
    id: "apparel",
    index: "04",
    label: "VeryCool Match Sportswear",
    title: "Match Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee moisture-wicking badminton jersey",
  },
  {
    id: "shuttlecocks",
    index: "05",
    label: "BWF Approved Feather Tubes",
    title: "Shuttlecocks",
    href: "/collections/accessories?series=Shuttles",
    image: "/images/find-your-gear-shuttlecock.png",
    imageAlt: "Tournament grade natural feather badminton shuttlecock",
  },
  {
    id: "accessories",
    index: "06",
    label: "Overgrips, Strings & Bottles",
    title: "Accessories",
    href: "/collections/accessories",
    image: "/products/super-grap-ac102ex-red/front.png",
    imageAlt: "Yonex Super Grap AC102EX tacky badminton overgrip pack",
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
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION.durations.reveal,
          stagger: MOTION.staggers.bentoCard,
          ease: MOTION.gsap.easeOut,
          scrollTrigger: {
            trigger: grid,
            start: "top 82%",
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
      className="relative w-full bg-white text-black studio-grid-light pt-9 sm:pt-11 lg:pt-12 pb-16 sm:pb-20 lg:pb-24"
    >
      <div className="site-container">
        {/* Clean Editorial Header */}
        <div className="grid grid-cols-12 gap-5 sm:gap-6 items-start lg:items-end mb-8 sm:mb-9 lg:mb-10">
          <div className="col-span-12 lg:col-span-7">
            <span className="type-label text-black/50 block mb-2.5">
              SHOP BY CATEGORY · SIX DISCIPLINES
            </span>
            <SplitBlurText
              text="FIND YOUR GEAR"
              as="h2"
              className="type-heading text-black"
            />
          </div>
          <div className="col-span-12 lg:col-span-5">
            <p className="type-body text-black/65 lg:max-w-[46ch] lg:ml-auto">
              Buy badminton equipment online by discipline: calibrated rackets,
              indoor court shoes, thermo kit bags, quick-dry apparel, and
              tournament shuttlecocks.
            </p>
          </div>
        </div>

        {/* Balanced 6-Card Grid with Consistent Proportions & Product Focus */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7"
        >
          {CATEGORY_CARDS.map((card) => (
            <div key={card.id} data-bento-card className="h-full">
              <TransitionLink
                href={card.href}
                className="group h-full rounded-[24px] border border-black/14 bg-white/95 hover:border-black hover:bg-black hover:text-white transition-all duration-300 p-6 sm:p-7 flex flex-col justify-between min-h-[340px] sm:min-h-[365px] lg:min-h-[395px]"
              >
                    <div className="flex items-center justify-between">
                      <span className="type-label opacity-45">{card.index}</span>
                      <span className="type-label opacity-55">{card.label}</span>
                    </div>

                    {/* Uniform Studio Product Frame */}
                    <div className="h-[190px] sm:h-[215px] my-5 flex items-center justify-center overflow-hidden">
                      <Image
                        src={assetUrl(card.image)}
                        alt={card.imageAlt}
                        width={360}
                        height={360}
                        sizes="(max-width: 640px) 72vw, (max-width: 1024px) 38vw, 260px"
                        quality={80}
                        className="max-h-full max-w-[84%] w-auto h-auto object-contain product-shadow-light transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                        loading="lazy"
                      />
                    </div>

                    <div className="pt-4 border-t border-current/12 flex items-center justify-between gap-4">
                      <h3 className="font-semibold text-2xl sm:text-[26px] tracking-[-0.02em]">
                        {card.title}
                      </h3>
                      <span
                        aria-hidden="true"
                        className="w-10 h-10 rounded-full border border-black/20 bg-white text-black flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:border-white group-hover:translate-x-0.5 group-hover:-rotate-45"
                      >
                        <ArrowRight size={16} strokeWidth={1.75} />
                      </span>
                    </div>
              </TransitionLink>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
