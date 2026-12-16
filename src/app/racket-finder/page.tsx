import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLdScript";
import { RacketFinderClient } from "@/components/RacketFinderClient";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Badminton Racket Buying Guide & Smart Racket Finder | FEATHERS",
  description:
    "How to choose a badminton racket in India: compare 3U vs 4U weights, head heavy vs head light balance, shaft flexibility, and budget in 5 guided steps.",
  keywords: [
    "how to choose a badminton racket",
    "badminton racket buying guide",
    "smart racket finder India",
    "best badminton racket for intermediate players",
    "best badminton racket for advanced players",
  ],
  alternates: { canonical: "/racket-finder" },
};

export default function RacketFinderPage() {
  return (
    <div
      data-theme="dark"
      className="min-h-screen bg-[#080808] text-white pt-[120px] pb-24"
    >
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Smart Racket Finder", path: "/racket-finder" },
        ])}
      />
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
