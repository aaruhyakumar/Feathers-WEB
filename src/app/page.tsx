import { HeroSlot } from "@/components/HeroSlot";
import { FindYourGear } from "@/components/sections/FindYourGear";
import { CourtRunwaySection } from "@/components/sections/CourtRunwaySection";
import { CarbonAnatomySection } from "@/components/sections/CarbonAnatomySection";
import { BagsAndApparel } from "@/components/sections/BagsAndApparel";

export default function HomePage() {
  return (
    <>
      {/* Replaceable Hero Slot (450vh pin, #FFFFFF) */}
      <HeroSlot />

      {/* S1 — Find Your Gear (white) */}
      <FindYourGear />

      {/* S2 — Engineered for the Court (3D Runway Exhibition — black) */}
      <CourtRunwaySection />

      {/* S3 — Carbon Anatomy Interactive Breakdown */}
      <CarbonAnatomySection />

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
