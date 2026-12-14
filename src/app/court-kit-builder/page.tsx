import type { Metadata } from "next";
import { Suspense } from "react";
import { CourtKitBuilderClient } from "@/components/CourtKitBuilderClient";

export const metadata: Metadata = {
  title: "Smart Court Kit Builder | FEATHERS",
  description:
    "Assemble your complete badminton court kit from live store inventory across racquets, shoes, bags, strings, grips, and shuttlecocks.",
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
