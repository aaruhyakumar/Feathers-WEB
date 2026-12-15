import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLdScript";
import {
  TournamentsClient,
  type TournamentItem,
} from "@/components/TournamentsClient";
import { SITE } from "@/config/site";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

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

export const metadata: Metadata = {
  title: `Badminton Tournaments & Draws — Bengaluru, Pune & Chennai | ${SITE.fullName}`,
  description:
    "View upcoming Feathers Badminton tournaments, entry fees, venues, and register online for singles, doubles, junior, and masters draws.",
  alternates: { canonical: "/tournaments" },
};

export default function TournamentsPage() {
  return (
    <div
      data-theme="dark"
      className="min-h-screen bg-black text-white pt-[120px] pb-24"
    >
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Tournaments", path: "/tournaments" },
        ])}
      />
      <Suspense
        fallback={
          <div className="site-container type-label text-white/60">
            LOADING TOURNAMENT CIRCUIT...
          </div>
        }
      >
        <TournamentsClient initialTournaments={DEFAULT_TOURNAMENTS} />
      </Suspense>
    </div>
  );
}
