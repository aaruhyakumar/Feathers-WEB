"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-[75vh] bg-white text-[#111C28] pt-[148px] sm:pt-[144px] pb-20 px-3.5 sm:px-6 lg:px-10"
    >
      <div className="max-w-[720px] mx-auto rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 sm:p-10 space-y-6">
        <div className="space-y-2.5">
          <p className="text-[12px] font-semibold text-[#475569]">
            Temporary storefront interruption
          </p>
          <h1
            className="text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.12] text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Something went wrong loading this page.
          </h1>
          <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-relaxed">
            Your shopping bag and wishlist remain saved. Try refreshing this
            view, or return to the storefront to continue browsing equipment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-[44px] px-6 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw size={14} />
            <span>Try again</span>
          </button>

          <TransitionLink
            href="/"
            className="min-h-[44px] px-5 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[13.5px] font-semibold text-[#111C28] inline-flex items-center transition-colors"
          >
            Return to homepage
          </TransitionLink>

          <TransitionLink
            href="/collections/racquets"
            className="min-h-[44px] px-5 rounded-xl border border-[#111C28]/15 bg-white hover:border-[#111C28] text-[13.5px] font-medium text-[#111C28] inline-flex items-center transition-colors"
          >
            Browse equipment
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}
