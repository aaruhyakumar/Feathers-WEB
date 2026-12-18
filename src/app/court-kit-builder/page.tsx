import type { Metadata } from "next";
import { Suspense } from "react";
import { CourtKitBuilderClient } from "@/components/CourtKitBuilderClient";
import { JsonLdScript } from "@/components/JsonLdScript";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Court Kit Builder — Complete Badminton Setup | FEATHERS",
  description:
    "Choose your badminton racket, court shoes, kit bag and essentials. Assemble a complete setup matched to live FEATHERS store inventory.",
  keywords: [
    "badminton kit builder",
    "complete badminton kit India",
    "badminton tournament kit",
    "badminton gear bundle",
  ],
  alternates: { canonical: "/court-kit-builder" },
};

function CourtKitBuilderSkeleton() {
  return (
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-8 animate-pulse">
      <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-6 sm:p-10 h-[360px]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="h-32 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA]" />
        <div className="h-32 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA]" />
        <div className="h-32 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA]" />
      </div>
    </div>
  );
}

export default function CourtKitBuilderPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-28 lg:pb-20"
    >
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Court Kit Builder", path: "/court-kit-builder" },
        ])}
      />
      <Suspense fallback={<CourtKitBuilderSkeleton />}>
        <CourtKitBuilderClient />
      </Suspense>
    </div>
  );
}
