import type { Metadata } from "next";
import { HeroSlot } from "@/components/HeroSlot";
import { FindYourGear } from "@/components/sections/FindYourGear";
import { RacketFinderEntry } from "@/components/sections/RacketFinderEntry";
import { CourtRunwaySection } from "@/components/sections/CourtRunwaySection";
import { BagsAndApparel } from "@/components/sections/BagsAndApparel";
import { CourtKitEntry } from "@/components/sections/CourtKitEntry";
import { assetUrl } from "@/config/site";
import { getHomeMetadata } from "@/lib/seo";

export const metadata: Metadata = getHomeMetadata();

export default function HomePage() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        href={assetUrl("/hero/arena-stadium-bg.jpg")}
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href={assetUrl("/hero/arena-racket.png")}
        fetchPriority="high"
      />
      {/* Replaceable Hero Slot (450vh pin, #FFFFFF) */}
      <HeroSlot />

      {/* S1 — Find Your Gear (white) */}
      <FindYourGear />

      {/* Smart Racket Finder Entry Strip (dark) */}
      <RacketFinderEntry />

      {/* S2 — Engineered for the Court (3D Runway Exhibition — black) */}
      <CourtRunwaySection />

      {/* S4 — Court Footwear 3D Runway (light) */}
      <CourtRunwaySection
        id="court-footwear"
        theme="light"
        eyebrow="S4 · COURT FOOTWEAR"
        title="Court Footwear."
        description="Power Cushion court shoes engineered for explosive split-steps and lateral stability."
        defaultCategory="footwear"
        showCategoryTabs={false}
      />

      {/* S5 — Kit Bags and Apparel (white) */}
      <BagsAndApparel />

      {/* Smart Court Kit Builder Entry Strip (dark) */}
      <CourtKitEntry />

      {/* S6 — Essentials on the Line 3D Runway (light) */}
      <CourtRunwaySection
        id="essentials-on-the-line"
        theme="light"
        eyebrow="S6 · COURT ACCESSORIES LINE"
        title="Essentials on the Line."
        description="Tournament-grade shuttlecocks, wet-tack overgrips, and thermo-lined pro carry."
        defaultCategory="essentials"
        showCategoryTabs={false}
      />
    </>
  );
}
