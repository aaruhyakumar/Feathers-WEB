import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioClient } from "@/components/studio/StudioClient";
import { JsonLdScript } from "@/components/JsonLdScript";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "3D Product Studio — Equipment Inspection | FEATHERS",
  description:
    "Explore badminton rackets, court shoes, bags and essentials from multiple angles, inspect live specifications and find the right setup for your game.",
  keywords: [
    "badminton product studio",
    "badminton racket specifications",
    "Yonex racket gallery India",
  ],
  alternates: { canonical: "/studio" },
};

function StudioSkeleton() {
  return (
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-8 animate-pulse">
      <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-6 sm:p-10 h-[360px]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA]" />
        <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA]" />
        <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA]" />
      </div>
    </div>
  );
}

export default function StudioPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-16 lg:pb-20"
    >
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "3D Product Studio", path: "/studio" },
        ])}
      />
      <Suspense fallback={<StudioSkeleton />}>
        <StudioClient />
      </Suspense>
    </div>
  );
}
