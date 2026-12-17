"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  ScrollText,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { TournamentDrawMatch, TournamentExtended } from "@/lib/api/types";
import { formatAdminDate, formatInrWhole } from "@/lib/format";
import { csvCell } from "@/lib/security/sanitize";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

function isSafePhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed);
}

function getMonthDays(year: number, monthIndex: number): Array<Date | null> {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<Date | null> = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(new Date(year, monthIndex, d));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export default function AdminTournamentsPage() {
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);
  const drawSeqRef = useRef(1);

  const [viewMode, setViewMode] = useState<"cards" | "calendar">("cards");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedId, setSelectedId] = useState<string>("trn-1");
  const [subTab, setSubTab] = useState<
    "overview" | "registrations" | "draws" | "gallery"
  >("registrations");
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: "" as string | undefined,
    title: "",
    city: "Bengaluru",
    venue: "",
    startDate: "2026-12-28",
    categories: "Men's Singles, Women's Singles, Open Doubles",
    entryFeeRs: "1200",
    capacity: "128",
    status: "open" as "open" | "closed" | "completed",
    rules: "",
  });

  const [draftDraws, setDraftDraws] = useState<TournamentDrawMatch[] | null>(null);
  const [draftGallery, setDraftGallery] = useState<string[] | null>(null);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin-tournaments"],
    queryFn: () => api.tournaments.list(),
    enabled: Boolean(user && permissions?.canManageTournaments),
  });

  const activeItem: TournamentExtended | undefined =
    list.find((t) => t.tournament.id === selectedId) ?? list[0];
  const currentId = activeItem?.tournament.id ?? selectedId;

  const {
    data: registrations = [],
    isLoading: regsLoading,
  } = useQuery({
    queryKey: ["admin-tournament-regs", currentId],
    queryFn: () => api.tournaments.listRegistrations(currentId),
    enabled: Boolean(user && permissions?.canManageTournaments && currentId),
  });

  const upsertMutation = useMutation({
    mutationFn: () =>
      api.tournaments.upsert({
        id: form.id,
        title: form.title.trim(),
        city: form.city.trim(),
        venue: form.venue.trim(),
        startDate: new Date(form.startDate).toISOString(),
        categories: form.categories
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        entryFeePaise: Math.round((Number(form.entryFeeRs) || 0) * 100),
        capacity: Number(form.capacity) || 64,
        status: form.status,
        rules: form.rules,
      }),
    onSuccess: (saved) => {
      setEditModalOpen(false);
      setSelectedId(saved.tournament.id);
      pushToast({
        tone: "success",
        title: "Tournament saved",
        description: `"${saved.tournament.title}" has been updated.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-tournaments"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Could not save tournament",
        description: err.message,
      });
    },
  });

  const togglePayMutation = useMutation({
    mutationFn: (regId: string) =>
      api.tournaments.toggleRegistrationPayment(regId),
    onSuccess: () => {
      pushToast({
        tone: "success",
        title: "Registration fee status updated",
      });
      queryClient.invalidateQueries({
        queryKey: ["admin-tournament-regs", currentId],
      });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Update failed",
        description: err.message,
      });
    },
  });

  const saveDrawsMutation = useMutation({
    mutationFn: ({
      draws,
      gallery,
    }: {
      draws: TournamentDrawMatch[];
      gallery: string[];
    }) => api.tournaments.saveDrawsAndGallery(currentId, draws, gallery),
    onSuccess: () => {
      setDraftDraws(null);
      setDraftGallery(null);
      pushToast({
        tone: "success",
        title: "Draws & gallery saved",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-tournaments"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Failed to save fixtures",
        description: err.message,
      });
    },
  });

  const exportRegistrationsCsv = () => {
    if (registrations.length === 0) return;
    const rows = [
      ["Player", "Phone", "Email", "Category", "Payment", "RegisteredAt"].join(","),
      ...registrations.map((r) =>
        [
          r.playerName,
          r.phone,
          r.email,
          r.category,
          r.paymentStatus,
          formatAdminDate(r.createdAt),
        ]
          .map((v) => csvCell(v))
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `registrations-${currentId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const kpis = useMemo(() => {
    const openCount = list.filter((i) => i.tournament.status === "open").length;
    const totalRegs = list.reduce(
      (s, i) => s + i.tournament.registrationsCount,
      0
    );
    const totalCap = list.reduce((s, i) => s + i.tournament.capacity, 0);
    return {
      eventsCount: list.length,
      openCount,
      totalRegs,
      totalCap,
    };
  }, [list]);

  const monthCells = useMemo(
    () => getMonthDays(calendarMonth.getFullYear(), calendarMonth.getMonth()),
    [calendarMonth]
  );

  if (user && !permissions?.canManageTournaments) {
    return (
      <AdminShell title="Tournaments" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Manager or Owner access is required to manage tournaments and registrations."
        />
      </AdminShell>
    );
  }

  const draws = draftDraws ?? activeItem?.draws ?? [];
  const gallery = draftGallery ?? activeItem?.galleryUrls ?? [];

  return (
    <AdminShell
      title="Tournaments & Draws"
      subtitle="Manage Feathers court events, registration capacity, knockout fixtures, and event galleries."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="Tournaments view mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                value: "cards",
                label: "Events",
                icon: <LayoutGrid className="w-3.5 h-3.5" />,
              },
              {
                value: "calendar",
                label: "Calendar",
                icon: <CalendarDays className="w-3.5 h-3.5" />,
              },
            ]}
          />
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => {
              setForm({
                id: undefined,
                title: "",
                city: "Bengaluru",
                venue: "",
                startDate: "2027-03-10",
                categories: "Men's Singles, Women's Singles, Open Doubles",
                entryFeeRs: "1200",
                capacity: "96",
                status: "open",
                rules:
                  "BWF 21-point best of 3 scoring. Non-marking shoes mandatory.",
              });
              setEditModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            New Tournament
          </Button>
        </div>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="periwinkle"
            label="Total Events"
            value={kpis.eventsCount.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Trophy className="w-4 h-4" strokeWidth={1.75} />}
            meta="Listed tournament series"
          />
          <KpiCard
            surface="seafoam"
            label="Open for Entry"
            value={kpis.openCount.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<CalendarDays className="w-4 h-4" strokeWidth={1.75} />}
            meta="Accepting registrations"
          />
          <KpiCard
            surface="citrus"
            label="Registered Players"
            value={kpis.totalRegs.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Users className="w-4 h-4" strokeWidth={1.75} />}
            meta={`Out of ${kpis.totalCap.toLocaleString("en-IN")} capacity`}
          />
          <KpiCard
            surface="white"
            label="Active Draw Fixtures"
            value={draws.length.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<ScrollText className="w-4 h-4" strokeWidth={1.75} />}
            meta={activeItem?.tournament.title ?? "Select event"}
          />
        </div>

        <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[var(--admin-secondary)]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--admin-muted)]" />
          <span>
            Tournament metadata, registrations, draws, and gallery items operate on the
            mock tournaments store until public tournament persistence endpoints are wired.
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-44 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            title="No tournaments scheduled"
            description="Create a Feathers tournament event to manage registrations and draws."
          />
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {list.map((item) => {
              const t = item.tournament;
              const active = t.id === currentId;
              const pct = Math.min(
                100,
                Math.round((t.registrationsCount / Math.max(1, t.capacity)) * 100)
              );
              return (
                <article
                  key={t.id}
                  onClick={() => {
                    setSelectedId(t.id);
                    setDraftDraws(null);
                    setDraftGallery(null);
                  }}
                  className={`rounded-2xl border p-4 cursor-pointer transition-colors space-y-3 ${
                    active
                      ? "bg-[var(--admin-surface-citrus-bg)] border-[var(--admin-surface-citrus-border)]"
                      : "bg-[var(--admin-card)] border-[var(--admin-border)] hover:bg-[var(--admin-hover)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--admin-text)] flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t.title}</span>
                      </div>
                      <div className="text-xs text-[var(--admin-secondary)] mt-1 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {formatAdminDate(t.startDate)} · {t.city}
                        </span>
                      </div>
                    </div>
                    <StatusBadge
                      status={
                        t.status === "open"
                          ? "published"
                          : t.status === "completed"
                          ? "delivered"
                          : "draft"
                      }
                      labelOverride={t.status}
                    />
                  </div>

                  {/* Registration capacity bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-[var(--admin-secondary)]">Capacity</span>
                      <span className="font-semibold text-[var(--admin-text)]">
                        {t.registrationsCount} / {t.capacity} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#161B19]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--admin-border)]/70 flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-[var(--admin-text)]">
                      Entry {formatInrWhole(t.entryFeePaise)}
                    </span>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium text-[var(--admin-text)] hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setForm({
                          id: t.id,
                          title: t.title,
                          city: t.city,
                          venue: t.venue,
                          startDate: t.startDate.slice(0, 10),
                          categories: t.categories.join(", "),
                          entryFeeRs: String(Math.round(t.entryFeePaise / 100)),
                          capacity: String(t.capacity),
                          status: t.status,
                          rules: item.rules,
                        });
                        setEditModalOpen(true);
                      }}
                    >
                      <Pencil className="w-3 h-3" />
                      Edit Event
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>
                {calendarMonth.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </CardTitle>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Previous month"
                  onClick={() =>
                    setCalendarMonth(
                      (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1)
                    )
                  }
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Next month"
                  onClick={() =>
                    setCalendarMonth(
                      (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1)
                    )
                  }
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <div className="grid grid-cols-7 gap-1.5 min-w-[680px]">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div
                      key={d}
                      className="text-[11px] font-semibold text-[var(--admin-muted)] px-2 py-1"
                    >
                      {d}
                    </div>
                  ))}
                  {monthCells.map((cellDate, idx) => {
                    if (!cellDate) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="h-24 rounded-xl bg-[var(--admin-card-subtle)]/40"
                        />
                      );
                    }
                    const yyyyMmDd = `${cellDate.getFullYear()}-${String(
                      cellDate.getMonth() + 1
                    ).padStart(2, "0")}-${String(cellDate.getDate()).padStart(2, "0")}`;
                    const dayEvents = list.filter(
                      (item) => item.tournament.startDate.slice(0, 10) === yyyyMmDd
                    );
                    return (
                      <div
                        key={yyyyMmDd}
                        className="min-h-24 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-2 space-y-1.5"
                      >
                        <div className="text-[11px] font-semibold tabular-nums text-[var(--admin-secondary)]">
                          {cellDate.getDate()}
                        </div>
                        {dayEvents.map((ev) => (
                          <button
                            key={ev.tournament.id}
                            type="button"
                            onClick={() => {
                              setSelectedId(ev.tournament.id);
                              setDraftDraws(null);
                              setDraftGallery(null);
                            }}
                            className={`w-full text-left px-2 py-1 rounded-lg text-[11px] font-semibold truncate border ${
                              ev.tournament.id === currentId
                                ? "bg-[#D4ED91] text-[#161B19] border-[#BBD86F]"
                                : "bg-[var(--admin-surface-periwinkle-bg)] text-[var(--admin-surface-periwinkle-fg)] border-[var(--admin-surface-periwinkle-border)]"
                            }`}
                          >
                            {ev.tournament.title}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Selected Event Workspace */}
        {activeItem && (
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{activeItem.tournament.title}</CardTitle>
                <p className="text-xs text-[var(--admin-secondary)] mt-0.5">
                  {activeItem.tournament.venue} · {activeItem.tournament.city} · Entry{" "}
                  {formatInrWhole(activeItem.tournament.entryFeePaise)}
                </p>
              </div>
              <SegmentedControl
                ariaLabel="Tournament detail section"
                value={subTab}
                onChange={setSubTab}
                options={[
                  { value: "overview", label: "Overview & Rules" },
                  {
                    value: "registrations",
                    label: `Registrations (${registrations.length})`,
                  },
                  { value: "draws", label: `Draws (${draws.length})` },
                  { value: "gallery", label: `Gallery (${gallery.length})` },
                ]}
              />
            </CardHeader>

            <CardContent>
              {subTab === "overview" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-4 space-y-2">
                      <div className="font-semibold text-[var(--admin-text)]">
                        Tournament Rules & Format
                      </div>
                      <p className="text-[var(--admin-secondary)] leading-relaxed whitespace-pre-line">
                        {activeItem.rules || "No rules published yet."}
                      </p>
                    </div>
                  </div>
                  <div className="lg:col-span-5 space-y-3">
                    <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-2.5">
                      <div className="font-semibold text-[var(--admin-text)]">
                        Divisions & Categories
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeItem.tournament.categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2.5 py-1 rounded-lg bg-[var(--admin-surface-periwinkle-bg)] text-[var(--admin-surface-periwinkle-fg)] border border-[var(--admin-surface-periwinkle-border)] font-medium"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {subTab === "registrations" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[var(--admin-secondary)]">
                      {registrations.filter((r) => r.paymentStatus === "paid").length} paid
                      of {registrations.length} registrations
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={registrations.length === 0}
                      onClick={exportRegistrationsCsv}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export CSV
                    </Button>
                  </div>
                  {regsLoading ? (
                    <Skeleton className="h-44 w-full" />
                  ) : registrations.length === 0 ? (
                    <EmptyState
                      title="No player registrations yet"
                      description="Registered players and entry fee statuses will appear here."
                    />
                  ) : (
                    <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                          <tr>
                            <th className="py-2.5 px-3 font-semibold">Player</th>
                            <th className="py-2.5 px-3 font-semibold">Contact</th>
                            <th className="py-2.5 px-3 font-semibold">Category</th>
                            <th className="py-2.5 px-3 font-semibold">Fee Status</th>
                            <th className="py-2.5 px-3 font-semibold">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--admin-border)]">
                          {registrations.map((reg) => (
                            <tr
                              key={reg.id}
                              className="hover:bg-[var(--admin-hover)]"
                            >
                              <td className="py-2.5 px-3 font-semibold">
                                {reg.playerName}
                              </td>
                              <td className="py-2.5 px-3 text-[var(--admin-secondary)]">
                                {reg.phone} · {reg.email}
                              </td>
                              <td className="py-2.5 px-3">{reg.category}</td>
                              <td className="py-2.5 px-3">
                                <StatusBadge status={reg.paymentStatus} />
                              </td>
                              <td className="py-2.5 px-3">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={togglePayMutation.isPending}
                                  onClick={() => togglePayMutation.mutate(reg.id)}
                                >
                                  Toggle Paid
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {subTab === "draws" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const seq = drawSeqRef.current;
                        drawSeqRef.current += 1;
                        setDraftDraws([
                          ...draws,
                          {
                            id: `drw-new-${seq}`,
                            round: "Round of 16",
                            court: "Court 3",
                            playerA: "TBD Player A",
                            playerB: "TBD Player B",
                            score: "Scheduled",
                            winner: null,
                          },
                        ]);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Fixture Match
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      disabled={saveDrawsMutation.isPending}
                      onClick={() => saveDrawsMutation.mutate({ draws, gallery })}
                    >
                      {saveDrawsMutation.isPending
                        ? "Saving..."
                        : "Save Draws & Results"}
                    </Button>
                  </div>

                  {draws.length === 0 ? (
                    <EmptyState
                      title="No fixtures created yet"
                      description="Add knockout fixtures to schedule courts and record scores."
                    />
                  ) : (
                    <div className="space-y-2.5">
                      {draws.map((match, idx) => (
                        <div
                          key={match.id}
                          className="grid grid-cols-1 md:grid-cols-6 gap-2 rounded-xl border border-[var(--admin-border)] p-3 text-xs items-center"
                        >
                          <Input
                            aria-label="Round"
                            value={match.round}
                            onChange={(e) =>
                              setDraftDraws(
                                draws.map((d, i) =>
                                  i === idx ? { ...d, round: e.target.value } : d
                                )
                              )
                            }
                          />
                          <Input
                            aria-label="Court"
                            value={match.court}
                            onChange={(e) =>
                              setDraftDraws(
                                draws.map((d, i) =>
                                  i === idx ? { ...d, court: e.target.value } : d
                                )
                              )
                            }
                          />
                          <Input
                            aria-label="Player A"
                            value={match.playerA}
                            onChange={(e) =>
                              setDraftDraws(
                                draws.map((d, i) =>
                                  i === idx ? { ...d, playerA: e.target.value } : d
                                )
                              )
                            }
                          />
                          <Input
                            aria-label="Player B"
                            value={match.playerB}
                            onChange={(e) =>
                              setDraftDraws(
                                draws.map((d, i) =>
                                  i === idx ? { ...d, playerB: e.target.value } : d
                                )
                              )
                            }
                          />
                          <Input
                            aria-label="Score"
                            value={match.score}
                            onChange={(e) =>
                              setDraftDraws(
                                draws.map((d, i) =>
                                  i === idx ? { ...d, score: e.target.value } : d
                                )
                              )
                            }
                          />
                          <div className="flex gap-1">
                            <Input
                              aria-label="Winner"
                              placeholder="Winner"
                              value={match.winner ?? ""}
                              onChange={(e) =>
                                setDraftDraws(
                                  draws.map((d, i) =>
                                    i === idx
                                      ? { ...d, winner: e.target.value || null }
                                      : d
                                  )
                                )
                              }
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-9 w-9 shrink-0"
                              aria-label={`Remove fixture ${match.round}`}
                              onClick={() =>
                                setDraftDraws(draws.filter((_, i) => i !== idx))
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[var(--admin-red)]" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {subTab === "gallery" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Input
                      placeholder="Photo URL (e.g. /hero/scene-3.jpg or https://...)"
                      value={newPhotoUrl}
                      onChange={(e) => setNewPhotoUrl(e.target.value)}
                      className="flex-1 min-w-[220px]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const clean = newPhotoUrl.trim();
                        if (!clean) return;
                        if (!isSafePhotoUrl(clean)) {
                          pushToast({
                            tone: "error",
                            title: "Invalid URL",
                            description: "Use a relative path (/...) or https:// URL.",
                          });
                          return;
                        }
                        setDraftGallery([...gallery, clean]);
                        setNewPhotoUrl("");
                      }}
                    >
                      Add Photo
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      disabled={saveDrawsMutation.isPending}
                      onClick={() => saveDrawsMutation.mutate({ draws, gallery })}
                    >
                      {saveDrawsMutation.isPending ? "Saving..." : "Save Gallery"}
                    </Button>
                  </div>

                  {gallery.length === 0 ? (
                    <EmptyState
                      title="No gallery photos attached"
                      description="Paste relative (/hero/...) or HTTPS image URLs to build the event gallery."
                    />
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {gallery.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="rounded-xl border border-[var(--admin-border)] overflow-hidden bg-[var(--admin-card-subtle)]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Tournament photo ${idx + 1}`}
                            className="h-28 w-full object-cover"
                          />
                          <div className="p-2 flex justify-between items-center text-[11px] gap-2">
                            <span className="truncate text-[var(--admin-secondary)]">
                              {url}
                            </span>
                            <button
                              type="button"
                              className="text-[var(--admin-red)] font-semibold shrink-0 hover:underline"
                              onClick={() =>
                                setDraftGallery(gallery.filter((_, i) => i !== idx))
                              }
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create / Edit Tournament Modal */}
      <AdminModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={form.id ? "Edit Tournament" : "Create Tournament"}
      >
        <form
          className="space-y-3.5 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">Tournament Title</label>
            <Input
              required
              placeholder="e.g. Feathers Open 2027"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">City</label>
              <Input
                required
                placeholder="City"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Start Date</label>
              <Input
                type="date"
                required
                value={form.startDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, startDate: e.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Venue Name</label>
            <Input
              required
              placeholder="Padukone-Dravid Centre, Bengaluru"
              value={form.venue}
              onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">
              Categories (comma-separated)
            </label>
            <Input
              required
              value={form.categories}
              onChange={(e) =>
                setForm((p) => ({ ...p, categories: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Entry Fee (₹)</label>
              <Input
                type="number"
                min={0}
                required
                value={form.entryFeeRs}
                onChange={(e) =>
                  setForm((p) => ({ ...p, entryFeeRs: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Capacity</label>
              <Input
                type="number"
                min={2}
                required
                value={form.capacity}
                onChange={(e) =>
                  setForm((p) => ({ ...p, capacity: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status: e.target.value as "open" | "closed" | "completed",
                  }))
                }
              >
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="completed">Completed</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Rules & Guidelines</label>
            <textarea
              rows={3}
              placeholder="Scoring rules and reporting times..."
              value={form.rules}
              onChange={(e) => setForm((p) => ({ ...p, rules: e.target.value }))}
              className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={upsertMutation.isPending}
              onClick={() => setEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={upsertMutation.isPending}
            >
              {upsertMutation.isPending ? "Saving..." : "Save Tournament"}
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
