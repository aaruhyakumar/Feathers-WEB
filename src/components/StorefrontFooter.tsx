"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import { TransitionLink } from "@/components/TransitionLink";

function FooterInner() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer
      data-theme="dark"
      className="bg-[#060709] text-white border-t border-white/12 py-16 lg:py-20"
    >
      <div className="site-container grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-3">
          <span className="type-label block text-white/50">
            FEATHERS BADMINTON
          </span>
          <p className="type-heading text-[26px] sm:text-[28px] text-white">
            Badminton rackets, court shoes, kit bags &amp; match accessories online.
          </p>
          <p className="text-xs text-white/50">
            GSTIN 29AAACF1234K1Z9 · Indiranagar, Bengaluru 560038
          </p>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-sm">
          <span className="type-label block text-white/45 mb-3">Shop Gear</span>
          <div>
            <TransitionLink
              href="/collections/racquets"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Badminton Rackets
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/collections/shoes"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Badminton Court Shoes
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/collections/bags"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Badminton Kit Bags
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/collections/apparel"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Badminton Apparel
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/collections/accessories"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Shuttles, Strings &amp; Grips
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/guides"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Equipment Buying Guides
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/racket-finder"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Smart Racket Finder
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/court-kit-builder"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Court Kit Builder
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/tournaments"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Badminton Tournaments
            </TransitionLink>
          </div>
          <div>
            <TransitionLink
              href="/search"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Search Store
            </TransitionLink>
          </div>
        </div>

        <div className="md:col-span-4 space-y-3 text-sm">
          <span className="type-label block text-white/45 mb-3">
            Orders &amp; Policies
          </span>
          <div className="grid grid-cols-2 gap-y-3 gap-x-4">
            <TransitionLink
              href="/account"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Track Order / Returns
            </TransitionLink>
            <TransitionLink
              href="/policies/shipping"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Shipping Policy
            </TransitionLink>
            <TransitionLink
              href="/policies/returns"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Returns &amp; Refunds
            </TransitionLink>
            <TransitionLink
              href="/policies/privacy"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Privacy Policy
            </TransitionLink>
            <TransitionLink
              href="/policies/terms"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Terms of Service
            </TransitionLink>
            <TransitionLink
              href="/policies/contact"
              className="link-underline text-white/80 hover:text-white transition-colors"
            >
              Contact Pro Shop
            </TransitionLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function StorefrontFooter() {
  return (
    <Suspense fallback={null}>
      <FooterInner />
    </Suspense>
  );
}
