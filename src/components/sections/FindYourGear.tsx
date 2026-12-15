"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { assetUrl } from "@/config/site";
import { TransitionLink } from "@/components/TransitionLink";

interface CategoryCardItem {
  id: string;
  label: string;
  href: string;
  image: string;
  imageAlt: string;
}

const CATEGORY_CARDS: CategoryCardItem[] = [
  {
    id: "racquets",
    label: "Badminton Rackets",
    href: "/collections/racquets",
    image: "/images/find-your-gear-racquet.png",
    imageAlt: "Yonex performance badminton racket",
  },
  {
    id: "shoes",
    label: "Court Shoes",
    href: "/collections/shoes",
    image: "/products/power-cushion-aerus-z-ice/front.png",
    imageAlt: "Yonex Power Cushion Aerus Z2 badminton shoes",
  },
  {
    id: "bags",
    label: "Badminton Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 badminton kit bag",
  },
  {
    id: "apparel",
    label: "Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee",
  },
  {
    id: "accessories",
    label: "Accessories",
    href: "/collections/accessories",
    image: "/products/super-grap-ac102ex-red/front.png",
    imageAlt: "Yonex Super Grap AC102EX overgrip",
  },
  {
    id: "essentials",
    label: "Tournament Essentials",
    href: "/collections/accessories?series=Shuttles",
    image: "/images/find-your-gear-shuttlecock.png",
    imageAlt: "Tournament grade feather badminton shuttlecock",
  },
];

export function FindYourGear() {
  return (
    <section
      id="find-your-gear"
      data-theme="light"
      className="w-full bg-white text-black py-8 sm:py-10 border-b border-black/10"
    >
      <div className="site-container">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-[18px] sm:text-[22px] font-bold tracking-[-0.02em] text-black">
              Shop by Category
            </h2>
            <p className="text-[12px] sm:text-[13px] text-black/55 mt-0.5">
              Compact discipline shortcuts across our tournament catalogue.
            </p>
          </div>
          <TransitionLink
            href="/collections/racquets"
            className="text-[12px] font-semibold text-black hover:opacity-70 inline-flex items-center gap-1 transition-opacity shrink-0"
          >
            <span>Browse Store</span>
            <ArrowRight size={13} />
          </TransitionLink>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-3.5">
          {CATEGORY_CARDS.map((card) => (
            <TransitionLink
              key={card.id}
              href={card.href}
              className="group rounded-xl border border-black/10 bg-[#F6F7F9] hover:bg-white hover:border-black/30 hover:shadow-[0_6px_18px_rgba(0,0,0,0.05)] transition-all duration-200 p-3 sm:p-3.5 flex flex-col justify-between"
            >
              <div className="h-[96px] sm:h-[112px] flex items-center justify-center mb-2.5 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(card.image)}
                  alt={card.imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="max-h-full max-w-[82%] object-contain transition-transform duration-300 group-hover:scale-[1.07]"
                />
              </div>

              <div className="pt-2 border-t border-black/8 flex items-center justify-between gap-1.5">
                <span className="text-[12px] sm:text-[13px] font-semibold text-black leading-snug">
                  {card.label}
                </span>
                <ArrowRight
                  size={12}
                  className="text-black/45 group-hover:text-black group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </div>
            </TransitionLink>
          ))}
        </div>
      </div>
    </section>
  );
}
