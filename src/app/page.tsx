import type { Metadata } from "next";
import { HeroSlot } from "@/components/HeroSlot";
import { TrustStrip } from "@/components/sections/TrustStrip";
import { FindYourGear } from "@/components/sections/FindYourGear";
import { RacketFinderEntry } from "@/components/sections/RacketFinderEntry";
import { CourtRunwaySection } from "@/components/sections/CourtRunwaySection";
import { BagsAndApparel } from "@/components/sections/BagsAndApparel";
import { CourtKitEntry } from "@/components/sections/CourtKitEntry";
import { getHomeMetadata } from "@/lib/seo";

export const metadata: Metadata = getHomeMetadata();

export default function HomePage() {
  return (
    <>
      {/* Replaceable Hero Slot */}
      <HeroSlot />

      {/* Minimal Premium Service Highlights Strip */}
      <TrustStrip />

      {/* S1 — Find Your Gear (white) */}
      <FindYourGear />

      {/* Smart Racket Finder Entry Strip (dark) */}
      <RacketFinderEntry />

      {/* S2 — Engineered for the Court (Unified 3D Product Studio: Rackets, Footwear & Essentials) */}
      <CourtRunwaySection />

      {/* S5 — Kit Bags and Apparel (white) */}
      <BagsAndApparel />

      {/* Smart Court Kit Builder Entry Strip (dark) */}
      <CourtKitEntry />
    </>
  );
}
