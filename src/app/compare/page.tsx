import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getNoIndexMetadata } from "@/lib/seo";
import { ComparePageClient } from "@/components/ComparePageClient";

export const metadata: Metadata = getNoIndexMetadata(
  "Compare Products",
  "Compare badminton rackets, court shoes, kit bags, shuttlecocks and accessories side by side on Feathers Badminton."
);

function CompareLoadingShell() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[96px] pb-12"
    >
      <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-[56px] sm:pt-[52px] md:pt-[44px] lg:pt-[48px] space-y-6">
        <div className="border-b border-[#111C28]/10 pb-6 space-y-2">
          <div className="h-3.5 w-24 rounded bg-[#F2F4F7] animate-pulse" />
          <div className="h-9 w-56 rounded bg-[#F2F4F7] animate-pulse" />
          <div className="h-4 w-40 rounded bg-[#F2F4F7] animate-pulse" />
        </div>
        <div className="h-[420px] rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<CompareLoadingShell />}>
      <ComparePageClient />
    </Suspense>
  );
}
