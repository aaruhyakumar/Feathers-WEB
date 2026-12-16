"use client";

import React, { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

export interface TournamentItem {
  id: string;
  slug: string;
  title: string;
  city: string;
  venue: string;
  startDate: string;
  category: string;
  entryFeePaise: number;
  maxSlots: number;
  registeredCount: number;
  isOpen: boolean;
}

export function TournamentsClient({
  initialTournaments = [],
}: {
  initialTournaments?: TournamentItem[];
}) {
  const [tournaments, setTournaments] =
    useState<TournamentItem[]>(initialTournaments);
  const [loading, setLoading] = useState(initialTournaments.length === 0);
  const [selected, setSelected] = useState<TournamentItem | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [division, setDivision] = useState("Men's Singles Open");
  const [clubName, setClubName] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTournaments = useCallback(async () => {
    const res = await fetch("/api/tournaments");
    if (res.ok) {
      const json = await res.json();
      setTournaments(json.tournaments ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/tournaments")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) {
          setTournaments(json.tournaments ?? []);
        }
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setFeedback(null);

    const res = await fetch("/api/tournaments/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tournamentId: selected.id,
        playerName,
        email,
        phone,
        division,
        clubName,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Registration failed.");
      return;
    }
    setFeedback(`Confirmed entry for ${playerName} in ${selected.title}.`);
    setSelected(null);
    setPlayerName("");
    setEmail("");
    setPhone("");
    await loadTournaments();
  };

  return (
    <div className="site-container space-y-10">
      <div className="border-b border-white pb-6">
        <span className="type-label block mb-3 text-white/70">
          COURT CIRCUIT · OFFICIAL DRAWS &amp; REGISTRATIONS
        </span>
        <h1 className="type-display uppercase">Badminton Tournaments India</h1>
        <p className="text-sm text-white/70 mt-3 max-w-2xl leading-relaxed">
          Register online for sanctioned Feathers Badminton singles, doubles,
          U-19 junior, and masters draws across Bengaluru, Pune, and Chennai—and
          prepare your matchday kit with BWF-spec shuttlecocks, non-marking
          indoor court shoes, and thermo-lined kit bags.
        </p>
      </div>

      {feedback && (
        <div className="border border-white bg-white text-black px-5 py-3 font-mono text-xs">
          {feedback}
        </div>
      )}

      {loading && tournaments.length === 0 ? (
        <div className="type-label text-white/60">
          LOADING TOURNAMENT CIRCUIT...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tournaments.map((t) => (
            <article
              key={t.id}
              className="border border-white/30 rounded-[28px] p-7 flex flex-col justify-between gap-6 bg-black"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between font-mono text-xs text-white/70">
                  <span>{t.startDate}</span>
                  <span>
                    {t.registeredCount}/{t.maxSlots} SLOTS
                  </span>
                </div>
                <h2 className="type-heading text-[28px]">{t.title}</h2>
                <p className="text-sm text-white/75">
                  {t.venue}, {t.city}
                </p>
                <p className="type-label text-white/60">{t.category}</p>
              </div>

              <div className="pt-4 border-t border-white/20 flex items-center justify-between gap-4">
                <span className="font-mono text-base font-semibold">
                  {t.entryFeePaise === 0
                    ? "FREE ENTRY"
                    : formatINR(Math.round(t.entryFeePaise / 100))}
                </span>
                <button
                  type="button"
                  disabled={!t.isOpen || t.registeredCount >= t.maxSlots}
                  onClick={() => {
                    setError(null);
                    setSelected(t);
                  }}
                  className="btn-solid-white px-6 py-2.5 type-label disabled:opacity-40"
                >
                  {t.registeredCount >= t.maxSlots ? "Full" : "Register Entry"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Tournament Divisions, Rules & Approved Match Equipment Links */}
      <section
        aria-label="Tournament divisions and approved court equipment"
        className="pt-10 border-t border-white/15 space-y-6"
      >
        <div className="space-y-2 max-w-3xl">
          <span className="type-label text-white/55 block">
            MATCHDAY PREPARATION &amp; EQUIPMENT STANDARDS
          </span>
          <h2 className="type-heading text-[24px] sm:text-[28px] text-white">
            Tournament Divisions &amp; Court-Approved Gear
          </h2>
          <p className="text-sm text-white/65 leading-relaxed">
            Every indoor draw requires non-marking court footwear and approved
            feather shuttlecock speed grades matched to venue hall conditions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-white/15 bg-white/[0.03] p-5 space-y-2">
            <h3 className="text-base font-semibold text-white">
              Singles, Open Doubles &amp; Masters Draws
            </h3>
            <p className="text-xs text-white/65 leading-relaxed">
              Senior Open, U-19 singles/doubles, and 35+ Masters divisions use
              verified venue draw caps and transparent ₹ INR entry fees.
            </p>
            <TransitionLink
              href="/collections/racquets"
              className="inline-block text-xs font-semibold text-white underline underline-offset-4 pt-1 hover:opacity-80"
            >
              Browse Tournament Badminton Rackets →
            </TransitionLink>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.03] p-5 space-y-2">
            <h3 className="text-base font-semibold text-white">
              Approved Feather Shuttlecocks &amp; Indoor Shoes
            </h3>
            <p className="text-xs text-white/65 leading-relaxed">
              Match rallies pair BWF-approved feather shuttlecock tubes with
              non-marking indoor court shoes offering ankle and lateral lock.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
              <TransitionLink
                href="/products/aerosensa-50-shuttle-tube"
                className="text-white underline underline-offset-4 hover:opacity-80"
              >
                Aerosensa 50 Shuttles
              </TransitionLink>
              <TransitionLink
                href="/collections/shoes"
                className="text-white underline underline-offset-4 hover:opacity-80"
              >
                Non-Marking Court Shoes
              </TransitionLink>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.03] p-5 space-y-2">
            <h3 className="text-base font-semibold text-white">
              Multi-Racquet Bags &amp; Matchday Kit Prep
            </h3>
            <p className="text-xs text-white/65 leading-relaxed">
              Pack spare strung rackets in thermo-lined bays, fresh overgrips,
              and court hydration inside an organized tournament carry bag.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
              <TransitionLink
                href="/collections/bags"
                className="text-white underline underline-offset-4 hover:opacity-80"
              >
                Shop Badminton Kit Bags
              </TransitionLink>
              <TransitionLink
                href="/guides/how-to-choose-a-badminton-kit-bag"
                className="text-white underline underline-offset-4 hover:opacity-80"
              >
                Kit Bag Buying Guide
              </TransitionLink>
            </div>
          </div>
        </div>
      </section>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Register for ${selected.title}`}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-black text-white border border-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/20 pb-3">
              <div>
                <span className="type-label text-white/60 block">
                  Player Registration
                </span>
                <h3 className="font-semibold text-lg">{selected.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close registration modal"
                className="p-1.5 border border-white/30 rounded-full"
              >
                <X size={14} />
              </button>
            </div>

            {error && (
              <div className="border border-white bg-white text-black px-3 py-2 font-mono text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-3 text-sm">
              <input
                required
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Player Full Name *"
                className="w-full bg-black border border-white/40 px-3.5 py-2.5"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email *"
                className="w-full bg-black border border-white/40 px-3.5 py-2.5"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (+91) *"
                className="w-full bg-black border border-white/40 px-3.5 py-2.5 font-mono"
              />
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="w-full bg-black border border-white/40 px-3.5 py-2.5"
              >
                <option>Men&apos;s Singles Open</option>
                <option>Women&apos;s Singles Open</option>
                <option>Open Doubles</option>
                <option>U-19 Junior Singles</option>
                <option>Masters 35+ Doubles</option>
              </select>
              <input
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                placeholder="Academy / Club (Optional)"
                className="w-full bg-black border border-white/40 px-3.5 py-2.5"
              />
              <button
                type="submit"
                className="w-full btn-solid-white py-3 type-label mt-2"
              >
                Confirm Registration
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

