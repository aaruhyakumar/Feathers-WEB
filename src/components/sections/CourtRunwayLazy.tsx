"use client";

import dynamic from "next/dynamic";
import type { CourtRunwaySectionProps } from "@/components/sections/CourtRunwaySection";

const DynamicCourtRunway = dynamic(
  () =>
    import("@/components/sections/CourtRunwaySection").then(
      (m) => m.CourtRunwaySection
    ),
  {
    ssr: true,
    loading: () => (
      <section
        id="court-runway"
        data-theme="dark"
        aria-label="Engineered for the Court product showcase"
        className="relative w-full overflow-hidden scroll-mt-24 section-band bg-[var(--brand-dark-bg)] text-white"
      >
        <div className="site-container">
          <div className="flex flex-col gap-5 pb-6 border-b border-white/10">
            <div className="max-w-2xl">
              <h2 className="section-title text-white">Engineered for the Court.</h2>
              <p className="section-subtitle mt-3 max-w-xl !text-[var(--brand-dark-text-muted)]">
                Explore badminton equipment built for every aspect of your game.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-6 pt-6 lg:pt-8 items-stretch">
            <div className="w-full h-[480px] sm:h-[530px] lg:h-[580px] rounded-[24px] sm:rounded-[32px] border border-white/10 bg-[#21262D]" />
            <div className="w-full min-h-[420px] lg:h-[580px] rounded-[24px] sm:rounded-[32px] border border-white/10 bg-[#232830]" />
          </div>
        </div>
      </section>
    ),
  }
);

export function CourtRunwayLazy(props: CourtRunwaySectionProps) {
  return <DynamicCourtRunway {...props} />;
}
