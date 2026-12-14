import type { Metadata } from "next";
import { Suspense } from "react";
import { RacketFinderClient } from "@/components/RacketFinderClient";

export const metadata: Metadata = {
  title: "Smart Racket Finder | FEATHERS",
  description:
    "Find your ideal badminton racquet in 5 steps based on playing level, style, balance, shaft flexibility, and budget.",
};

export default function RacketFinderPage() {
  return (
    <div
      data-theme="dark"
      className="min-h-screen bg-[#080808] text-white pt-[120px] pb-24"
    >
      <Suspense
        fallback={
          <div className="site-container py-12 type-label text-white/60">
            LOADING RACKET FINDER...
          </div>
        }
      >
        <RacketFinderClient />
      </Suspense>
    </div>
  );
}
