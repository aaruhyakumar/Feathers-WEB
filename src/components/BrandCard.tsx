"use client";

import Image from "next/image";
import { TransitionLink } from "@/components/TransitionLink";

export interface BrandCardProps {
  slug: string;
  name: string;
  productCount: number;
  description: string;
  logoUrl?: string;
}

export function BrandCard({
  slug,
  name,
  productCount,
  description,
  logoUrl,
}: BrandCardProps) {
  return (
    <TransitionLink
      href={`/brands/${slug}`}
      className="group relative flex flex-col justify-center items-center p-8 sm:p-10 lg:p-12 rounded-2xl border border-black/10 bg-white hover:border-black/25 hover:bg-[#F8F9FA] transition-all duration-300 cursor-pointer min-h-[280px] sm:min-h-[320px]"
    >
      {/* Premium brand logo container */}
      {logoUrl ? (
        <div className="w-24 h-24 sm:w-28 sm:h-28 mb-6 flex items-center justify-center bg-white rounded-lg border border-black/8 group-hover:border-black/15 transition-colors">
          <Image
            src={logoUrl}
            alt={name}
            width={112}
            height={112}
            className="max-w-full max-h-full w-auto h-auto object-contain"
          />
        </div>
      ) : (
        <div className="w-24 h-24 sm:w-28 sm:h-28 mb-6 flex items-center justify-center bg-gradient-to-br from-[#162332] to-[#0B131C] rounded-lg border border-black/8 group-hover:border-black/15 transition-colors">
          <span
            className="text-white text-2xl sm:text-3xl font-bold"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            {name[0]}
          </span>
        </div>
      )}

      {/* Brand name */}
      <h2
        className="text-xl sm:text-2xl font-bold text-[#162332] text-center tracking-[-0.02em] leading-tight mb-2"
        style={{
          fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
        }}
      >
        {name}
      </h2>

      {/* Description */}
      <p className="text-[13px] sm:text-[14px] text-[#475569] text-center leading-relaxed mb-4 line-clamp-2">
        {description}
      </p>

      {/* Product count badge */}
      <div className="mt-auto pt-4 border-t border-black/8 w-full text-center">
        <span className="text-[12px] font-semibold text-[#162332] uppercase tracking-[0.05em]">
          {productCount} {productCount === 1 ? "product" : "products"}
        </span>
      </div>

      {/* Hover indicator */}
      <div className="absolute inset-0 rounded-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 ring-2 ring-[#162332] ring-opacity-0 group-hover:ring-opacity-20" />
    </TransitionLink>
  );
}
