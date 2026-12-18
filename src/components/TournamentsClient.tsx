"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  MapPin,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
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

function formatTournamentDate(raw: string): string {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!isoMatch) {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(parsed);
  }
  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]) - 1;
  const day = Number(isoMatch[3]);
  const utcDate = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export function TournamentsClient({
  initialTournaments = [],
}: {
  initialTournaments?: TournamentItem[];
}) {
  const { acquireScrollLock } = useMotionContext();
  const [tournaments, setTournaments] =
    useState<TournamentItem[]>(initialTournaments);
  const [loading, setLoading] = useState(initialTournaments.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<TournamentItem | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [division, setDivision] = useState("Men's Singles Open");
  const [clubName, setClubName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTournaments = useCallback(async () => {
    try {
      const res = await fetch("/api/tournaments", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (Array.isArray(json.tournaments)) {
        setTournaments(json.tournaments);
      }
      setLoadError(null);
    } catch {
      setLoadError(
        "Could not refresh live tournament draw counts. Showing scheduled draws."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/tournaments", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (!active) return;
        if (Array.isArray(json?.tournaments)) {
          setTournaments(json.tournaments);
        }
        setLoadError(null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError(
          "Could not refresh live tournament draw counts. Showing scheduled draws."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const releaseLock = acquireScrollLock();

    const raf = window.requestAnimationFrame(() => {
      document.getElementById("reg-player-name")?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      releaseLock();
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      prevFocused?.focus?.();
    };
  }, [selected, acquireScrollLock]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || submitting) return;
    setError(null);
    setFeedback(null);
    setSubmitting(true);

    try {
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
      setFeedback(
        `Entry recorded for ${playerName} in ${selected.title}. Confirmation will be sent per draw schedule.`
      );
      setSelected(null);
      setPlayerName("");
      setEmail("");
      setPhone("");
      setClubName("");
      await loadTournaments();
    } catch {
      setError("Network error while submitting tournament registration.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="site-container space-y-10">
      {/* Header & Breadcrumb */}
      <header className="space-y-3 pb-7 border-b border-[#111C28]/12">
        <nav
          aria-label="Breadcrumb"
          className="text-[12px] text-[#475569] flex items-center gap-1.5"
        >
          <TransitionLink
            href="/"
            className="hover:text-[#111C28] transition-colors"
          >
            Home
          </TransitionLink>
          <span aria-hidden="true">/</span>
          <span className="text-[#111C28] font-medium" aria-current="page">
            Tournaments
          </span>
        </nav>

        <h1
          className="text-[28px] sm:text-[38px] lg:text-[44px] font-bold tracking-[-0.025em] leading-[1.1] text-[#111C28]"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          Badminton Tournaments India
        </h1>
        <p className="text-[14.5px] sm:text-[16px] text-[#475569] max-w-2xl leading-relaxed">
          Reserve your draw entry for FEATHERS singles, doubles, U-19 junior and
          masters events across Bengaluru, Pune and Chennai, and prepare your
          matchday setup with indoor court gear.
        </p>
      </header>

      {loadError && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950 flex items-center gap-2"
        >
          <AlertCircle size={15} className="shrink-0 text-amber-700" />
          <span>{loadError}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13.5px] text-emerald-950 flex items-center gap-2"
        >
          <Check size={16} className="shrink-0 text-emerald-700" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 animate-pulse">
          <div className="h-56 rounded-2xl bg-[#F7F8FA]" />
          <div className="h-56 rounded-2xl bg-[#F7F8FA]" />
          <div className="h-56 rounded-2xl bg-[#F7F8FA]" />
        </div>
      ) : tournaments.length === 0 ? (
        <section className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-8 sm:p-10 text-center space-y-4 max-w-2xl mx-auto">
          <Trophy size={26} className="mx-auto text-[#162332]" />
          <div className="space-y-1.5">
            <h2 className="text-[20px] font-bold text-[#111C28]">
              No open tournaments right now
            </h2>
            <p className="text-[14px] text-[#475569]">
              Upcoming draws and entry windows will appear here once published by
              our Bengaluru tournament team.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <TransitionLink
              href="/collections/racquets"
              className="min-h-[42px] px-5 rounded-xl bg-[#162332] text-white text-[13px] font-semibold inline-flex items-center"
            >
              Browse equipment
            </TransitionLink>
            <TransitionLink
              href="/guides"
              className="min-h-[42px] px-5 rounded-xl border border-[#111C28]/20 bg-white text-[13px] font-semibold text-[#111C28] inline-flex items-center"
            >
              Read buying guides
            </TransitionLink>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {tournaments.map((t) => {
            const remainingSlots = Math.max(0, t.maxSlots - t.registeredCount);
            const isFull = !t.isOpen || remainingSlots === 0;
            return (
              <article
                key={t.id}
                className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 flex flex-col justify-between h-full gap-5"
              >
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-medium text-[#475569]">
                    <span className="inline-flex items-center gap-1.5 text-[#111C28] font-semibold">
                      <Calendar size={13} className="text-[#162332] shrink-0" />
                      <span>{formatTournamentDate(t.startDate)}</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 tabular-nums text-[#475569]"
                      title={`${t.registeredCount} registered out of ${t.maxSlots} total slots`}
                    >
                      <Users size={13} className="text-[#162332] shrink-0" />
                      <span>
                        {remainingSlots === 0
                          ? `Full (${t.maxSlots}/${t.maxSlots} filled)`
                          : `${remainingSlots} of ${t.maxSlots} spots left`}
                      </span>
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h2
                      className="text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] leading-snug text-[#111C28]"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      {t.title}
                    </h2>

                    <p className="text-[13.5px] text-[#475569] leading-snug flex items-start gap-1.5">
                      <MapPin size={14} className="text-[#162332] shrink-0 mt-0.5" />
                      <span>
                        {t.venue}, {t.city}
                      </span>
                    </p>
                  </div>

                  <div>
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#111C28]/12 text-[12px] font-medium text-[#111C28]">
                      {t.category}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#111C28]/10 flex items-center justify-between gap-4 shrink-0">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-[#475569] leading-tight">
                      Entry fee
                    </span>
                    <span className="block text-[17px] font-bold text-[#111C28] tabular-nums leading-tight mt-0.5">
                      {t.entryFeePaise === 0
                        ? "Free entry"
                        : formatINR(Math.round(t.entryFeePaise / 100))}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => {
                      setError(null);
                      setSelected(t);
                    }}
                    className="min-h-[42px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13px] font-semibold shrink-0 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    {remainingSlots === 0
                      ? "Slots full"
                      : !t.isOpen
                      ? "Registration closed"
                      : "Register entry"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Approved Court Equipment Standards */}
      <section
        aria-label="Tournament divisions and court-approved gear"
        className="pt-8 border-t border-[#111C28]/12 space-y-5"
      >
        <div className="space-y-1.5 max-w-2xl">
          <h2
            className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Tournament divisions &amp; court equipment
          </h2>
          <p className="text-[14px] text-[#475569] leading-relaxed">
            Indoor match draws require non-marking court shoes and approved
            feather shuttlecock speed grades matched to venue conditions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-[#111C28]/12 bg-white p-5 space-y-2.5">
            <h3 className="text-[15.5px] font-bold text-[#111C28]">
              Singles, Open Doubles &amp; Masters
            </h3>
            <p className="text-[13.5px] text-[#475569] leading-relaxed">
              Senior Open, U-19 singles/doubles and 35+ Masters draws use
              fixed slot limits with transparent venue entry fees.
            </p>
            <TransitionLink
              href="/collections/racquets"
              className="inline-block text-[13px] font-semibold text-[#162332] hover:underline underline-offset-4 pt-1"
            >
              Browse badminton rackets →
            </TransitionLink>
          </div>

          <div className="rounded-2xl border border-[#111C28]/12 bg-white p-5 space-y-2.5">
            <h3 className="text-[15.5px] font-bold text-[#111C28]">
              Shuttlecocks &amp; Non-Marking Shoes
            </h3>
            <p className="text-[13.5px] text-[#475569] leading-relaxed">
              Pair BWF-approved feather shuttlecocks with indoor non-marking
              court footwear calibrated for lateral support.
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-[13px] font-semibold text-[#162332]">
              <TransitionLink
                href="/products/aerosensa-50-shuttle-tube"
                className="hover:underline underline-offset-4"
              >
                Aerosensa 50 shuttles
              </TransitionLink>
              <TransitionLink
                href="/collections/shoes"
                className="hover:underline underline-offset-4"
              >
                Court shoes
              </TransitionLink>
            </div>
          </div>

          <div className="rounded-2xl border border-[#111C28]/12 bg-white p-5 space-y-2.5">
            <h3 className="text-[15.5px] font-bold text-[#111C28]">
              Kit Bags &amp; Matchday Preparation
            </h3>
            <p className="text-[13.5px] text-[#475569] leading-relaxed">
              Organize spare strung frames inside thermo-lined compartments
              alongside fresh overgrips and court apparel.
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-[13px] font-semibold text-[#162332]">
              <TransitionLink
                href="/collections/bags"
                className="hover:underline underline-offset-4"
              >
                Shop kit bags
              </TransitionLink>
              <TransitionLink
                href="/guides/how-to-choose-a-badminton-kit-bag"
                className="hover:underline underline-offset-4"
              >
                Kit bag buying guide
              </TransitionLink>
            </div>
          </div>
        </div>
      </section>

      {/* Accessible Entry Registration Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Register for ${selected.title}`}
          className="fixed inset-0 z-[90] bg-[#111C28]/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="bg-white text-[#111C28] border border-[#111C28]/15 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#111C28]/10 pb-3">
              <div>
                <p className="text-[12px] font-medium text-[#475569]">
                  Player registration · {selected.city}
                </p>
                <h3 className="text-[18px] font-bold text-[#111C28]">
                  {selected.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close registration modal"
                className="w-8 h-8 rounded-full border border-[#111C28]/15 inline-flex items-center justify-center text-[#111C28] hover:border-[#111C28] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-900"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-3 text-[13.5px]">
              <div className="space-y-1">
                <label
                  htmlFor="reg-player-name"
                  className="text-[12px] font-semibold text-[#111C28] block"
                >
                  Player full name *
                </label>
                <input
                  id="reg-player-name"
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full h-10 rounded-xl border border-[#111C28]/20 bg-[#F7F8FA] px-3.5 text-[#111C28] focus:outline-none focus:border-[#162332]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-player-email"
                  className="text-[12px] font-semibold text-[#111C28] block"
                >
                  Email address *
                </label>
                <input
                  id="reg-player-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="player@example.com"
                  className="w-full h-10 rounded-xl border border-[#111C28]/20 bg-[#F7F8FA] px-3.5 text-[#111C28] focus:outline-none focus:border-[#162332]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-player-phone"
                  className="text-[12px] font-semibold text-[#111C28] block"
                >
                  Phone (+91) *
                </label>
                <input
                  id="reg-player-phone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full h-10 rounded-xl border border-[#111C28]/20 bg-[#F7F8FA] px-3.5 text-[#111C28] focus:outline-none focus:border-[#162332]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-division"
                  className="text-[12px] font-semibold text-[#111C28] block"
                >
                  Division
                </label>
                <select
                  id="reg-division"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#111C28]/20 bg-[#F7F8FA] px-3 text-[#111C28] focus:outline-none focus:border-[#162332]"
                >
                  <option>Men&apos;s Singles Open</option>
                  <option>Women&apos;s Singles Open</option>
                  <option>Open Doubles</option>
                  <option>U-19 Junior Singles</option>
                  <option>Masters 35+ Doubles</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-club"
                  className="text-[12px] font-semibold text-[#111C28] block"
                >
                  Academy / Club (optional)
                </label>
                <input
                  id="reg-club"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Optional club affiliation"
                  className="w-full h-10 rounded-xl border border-[#111C28]/20 bg-[#F7F8FA] px-3.5 text-[#111C28] focus:outline-none focus:border-[#162332]"
                />
              </div>

              <p className="text-[11.5px] text-[#475569] leading-relaxed">
                Reserves your draw entry slot ({formatINR(Math.round(selected.entryFeePaise / 100))}{" "}
                entry fee settled directly with event organizers; online payment
                is not charged on this form).
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold disabled:opacity-50 cursor-pointer transition-colors"
              >
                {submitting ? "Submitting entry..." : "Confirm registration"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
