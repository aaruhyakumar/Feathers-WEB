import type { Metadata } from "next";
import { Suspense } from "react";
import { CourtKitBuilderClient } from "@/components/CourtKitBuilderClient";

export const metadata: Metadata = {
  title: "Badminton Court Kit Builder — Complete Kit Configurator | FEATHERS",
  description:
    "Build a custom badminton court kit online with verified stock across 3U/4U rackets, non-marking court shoes, kit bags, strings, overgrips, and feather shuttlecocks.",
  keywords: [
    "badminton kit builder",
    "complete badminton kit India",
    "badminton tournament kit",
    "badminton gear bundle",
  ],
  alternates: { canonical: "/court-kit-builder" },
};

export default function CourtKitBuilderPage() {
  return (
    <div
      data-theme="dark"
      className="min-h-screen bg-[#080808] text-white pt-[120px] pb-24"
    >
      <Suspense
        fallback={
          <div className="site-container py-12 type-label text-white/60">
            LOADING COURT KIT BUILDER...
          </div>
        }
      >
        <CourtKitBuilderClient />
      </Suspense>
    </div>
  );
}
