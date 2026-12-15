import { HeroSlot } from "@/components/HeroSlot";
import { TopBrandsStrip } from "@/components/sections/TopBrandsStrip";
import { FindYourGear } from "@/components/sections/FindYourGear";
import { HomeProductShowcases } from "@/components/sections/HomeProductShowcases";
import { RacketFinderEntry } from "@/components/sections/RacketFinderEntry";
import { CourtRunwaySection } from "@/components/sections/CourtRunwaySection";
import { CourtKitEntry } from "@/components/sections/CourtKitEntry";
import { TrustBenefitsBar } from "@/components/sections/TrustBenefitsBar";

export default function HomePage() {
  return (
    <>
      {/* Arena Opening Hero (100svh, dark) */}
      <HeroSlot />

      {/* Top Brands & Series Strip (white) */}
      <TopBrandsStrip />

      {/* Shop by Category — Compact 6-Column Grid (white) */}
      <FindYourGear />

      {/* Best Sellers + Promo Banner + Discipline Showcase (white / light grey) */}
      <HomeProductShowcases />

      {/* Smart Racket Finder Entry Strip (dark) */}
      <RacketFinderEntry />

      {/* 3D Exhibition Runway Showcase (black, preserved) */}
      <CourtRunwaySection />

      {/* Smart Court Kit Builder Entry Strip (dark) */}
      <CourtKitEntry />

      {/* Verified Trust & Policy Benefits Strip (light grey) */}
      <TrustBenefitsBar />
    </>
  );
}
