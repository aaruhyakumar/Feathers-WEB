import React from "react";
import { ArrowRight, Search } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";

export default function NotFoundPage() {
  return (
    <div
      data-theme="light"
      className="min-h-[75vh] bg-white text-[#111C28] pt-[148px] sm:pt-[144px] pb-20 px-3.5 sm:px-6 lg:px-10"
    >
      <div className="max-w-[760px] mx-auto rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 sm:p-10 space-y-6">
        <div className="space-y-2.5">
          <p className="text-[12px] font-semibold text-[#475569]">
            Error 404 · Page unavailable
          </p>
          <h1
            className="text-[28px] sm:text-[38px] font-bold tracking-[-0.025em] leading-[1.12] text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            We couldn&apos;t find that page.
          </h1>
          <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-relaxed max-w-xl">
            The page may have moved, been removed, or the link may be typed
            incorrectly. Continue browsing our badminton equipment catalogue or
            search the store below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <TransitionLink
            href="/"
            className="min-h-[44px] px-6 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <span>Return to homepage</span>
            <ArrowRight size={14} />
          </TransitionLink>

          <TransitionLink
            href="/collections/racquets"
            className="min-h-[44px] px-5 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[13.5px] font-semibold text-[#111C28] inline-flex items-center transition-colors"
          >
            Browse equipment
          </TransitionLink>

          <TransitionLink
            href="/search"
            className="min-h-[44px] px-5 rounded-xl border border-[#111C28]/15 bg-white hover:border-[#111C28] text-[13.5px] font-medium text-[#111C28] inline-flex items-center gap-1.5 transition-colors"
          >
            <Search size={14} />
            <span>Search store</span>
          </TransitionLink>
        </div>

        <div className="pt-5 border-t border-[#111C28]/10 flex flex-wrap gap-x-6 gap-y-2 text-[13px] font-medium text-[#162332]">
          <TransitionLink
            href="/guides"
            className="hover:underline underline-offset-4"
          >
            Buying Guides
          </TransitionLink>
          <TransitionLink
            href="/racket-finder"
            className="hover:underline underline-offset-4"
          >
            Smart Racket Finder
          </TransitionLink>
          <TransitionLink
            href="/policies/contact"
            className="hover:underline underline-offset-4"
          >
            Contact &amp; Support
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}
