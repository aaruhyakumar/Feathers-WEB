import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLdScript";
import {
  TournamentsClient,
  type TournamentItem,
} from "@/components/TournamentsClient";
import {
  buildBreadcrumbJsonLd,
  getTournamentsMetadata,
} from "@/lib/seo";

const DEFAULT_TOURNAMENTS: TournamentItem[] = [
  {
    id: "feathers-bengaluru-open-2027",
    slug: "feathers-bengaluru-open-2027",
    title: "Feathers Bengaluru Open",
    city: "Bengaluru",
    venue: "Padukone–Dravid Centre for Sports Excellence",
    startDate: "2027-01-18",
    category: "Senior & U-19 Singles / Doubles",
    entryFeePaise: 120000,
    maxSlots: 128,
    registeredCount: 42,
    isOpen: true,
  },
  {
    id: "western-india-carbon-classic",
    slug: "western-india-carbon-classic",
    title: "Western India Carbon Classic",
    city: "Pune",
    venue: "Balewadi Badminton Arena",
    startDate: "2027-02-09",
    category: "Open Men's & Women's Doubles",
    entryFeePaise: 150000,
    maxSlots: 96,
    registeredCount: 28,
    isOpen: true,
  },
  {
    id: "chennai-feather-masters",
    slug: "chennai-feather-masters",
    title: "Chennai Feather Masters",
    city: "Chennai",
    venue: "Nehru Indoor Badminton Courts",
    startDate: "2027-03-04",
    category: "Masters 35+ & Corporate Cup",
    entryFeePaise: 100000,
    maxSlots: 64,
    registeredCount: 19,
    isOpen: true,
  },
];

export const metadata: Metadata = getTournamentsMetadata();

function TournamentsSkeleton() {
  return (
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-6 animate-pulse">
      <div className="h-4 w-36 rounded bg-[#F2F4F7]" />
      <div className="h-10 w-80 rounded bg-[#F2F4F7]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="h-56 rounded-2xl bg-[#F7F8FA]" />
        <div className="h-56 rounded-2xl bg-[#F7F8FA]" />
        <div className="h-56 rounded-2xl bg-[#F7F8FA]" />
      </div>
    </div>
  );
}

export default function TournamentsPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-20"
    >
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Tournaments", path: "/tournaments" },
        ])}
      />
      <Suspense fallback={<TournamentsSkeleton />}>
        <TournamentsClient initialTournaments={DEFAULT_TOURNAMENTS} />
      </Suspense>
    </div>
  );
}
