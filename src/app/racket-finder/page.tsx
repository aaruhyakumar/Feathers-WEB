import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLdScript";
import { RacketFinderClient } from "@/components/RacketFinderClient";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Badminton Racket Buying Guide & Smart Racket Finder | FEATHERS",
  description:
    "Find the right badminton racket for your game: match playing experience, singles or doubles format, playing style, weight, balance, flex and budget.",
  keywords: [
    "how to choose a badminton racket",
    "badminton racket buying guide",
    "smart racket finder India",
    "best badminton racket for intermediate players",
    "best badminton racket for advanced players",
  ],
  alternates: { canonical: "/racket-finder" },
};

function RacketFinderSkeleton() {
  return (
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-6">
      <div className="h-64 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
        <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
        <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
      </div>
    </div>
  );
}

export default function RacketFinderPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-16 lg:pb-20"
    >
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Smart Racket Finder", path: "/racket-finder" },
        ])}
      />
      <Suspense fallback={<RacketFinderSkeleton />}>
        <RacketFinderClient />
      </Suspense>
    </div>
  );
}
