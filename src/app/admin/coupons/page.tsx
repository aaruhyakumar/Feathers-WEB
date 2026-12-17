"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CalendarClock,
  CheckCircle2,
  LayoutGrid,
  List,
  PauseCircle,
  Plus,
  Sparkles,
  Tag,
  TicketPercent,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Coupon } from "@/lib/api/types";
import { formatAdminDate, formatInrWhole } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

type DerivedCouponState = "active" | "scheduled" | "expired" | "paused";

function deriveCouponState(coupon: Coupon, nowMs: number): DerivedCouponState {
  const startMs = new Date(coupon.startsAt).getTime();
  const endMs = coupon.endsAt ? new Date(coupon.endsAt).getTime() : null;
  if (endMs !== null && Number.isFinite(endMs) && endMs < nowMs) {
    return "expired";
  }
  if (!coupon.isActive) {
    return "paused";
  }
  if (Number.isFinite(startMs) && startMs > nowMs) {
    return "scheduled";
  }
  return "active";
}

const STATE_CARD_TONE: Record<DerivedCouponState, string> = {
  active:
    "bg-[var(--admin-surface-seafoam-bg)] border-[var(--admin-surface-seafoam-border)]",
  scheduled:
    "bg-[var(--admin-surface-periwinkle-bg)] border-[var(--admin-surface-periwinkle-border)]",
  expired:
    "bg-[var(--admin-surface-coral-bg)] border-[var(--admin-surface-coral-border)]",
  paused: "bg-[var(--admin-card)] border-[var(--admin-border)]",
};

const STATE_LABEL: Record<DerivedCouponState, string> = {
  active: "Active",
  scheduled: "Scheduled",
  expired: "Expired",
  paused: "Paused",
};

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [nowMs] = useState(() => Date.now());
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [statusFilter, setStatusFilter] = useState<"all" | DerivedCouponState>("all");
  const [queryState, setQueryState] = useState({
    page: 1,
    pageSize: 20,
    sort: "code:asc",
    search: "",
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    discountType: "percent" as "percent" | "flat",
    discountValue: "10",
    minOrderRs: "1999",
    categoryLimit: "",
    usageLimit: "200",
    startsAt: "2026-12-01",
    endsAt: "",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-coupons", queryState],
    queryFn: () => api.coupons.list(queryState),
    enabled: Boolean(user && permissions?.canManageCoupons),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => api.coupons.toggleActive(id),
    onSuccess: (updated) => {
      pushToast({
        tone: "success",
        title: `${updated.code} ${updated.isActive ? "activated" : "paused"}`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Status update failed",
        description: err.message,
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const code = form.code.trim().toUpperCase();
      if (code.length < 3) {
        throw new Error("Coupon code must be at least 3 characters.");
      }
      const val = Number(form.discountValue);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error("Discount value must be greater than zero.");
      }
      if (form.discountType === "percent" && val > 90) {
        throw new Error("Percentage discount cannot exceed 90%.");
      }
      if (form.endsAt && new Date(form.endsAt) < new Date(form.startsAt)) {
        throw new Error("End date must be on or after the start date.");
      }
      return api.coupons.upsert({
        code,
        discountType: form.discountType,
        discountValue:
          form.discountType === "flat" ? Math.round(val * 100) : Math.round(val),
        minOrderPaise: Math.round(Number(form.minOrderRs || 0) * 100),
        categoryLimit: form.categoryLimit || null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        isActive: true,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      });
    },
    onSuccess: (saved) => {
      setModalOpen(false);
      setForm({
        code: "",
        discountType: "percent",
        discountValue: "10",
        minOrderRs: "1999",
        categoryLimit: "",
        usageLimit: "200",
        startsAt: "2026-12-01",
        endsAt: "",
      });
      pushToast({
        tone: "success",
        title: `Coupon ${saved.code} saved`,
        description: "Campaign offer added to active list.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Could not save coupon",
        description: err.message,
      });
    },
  });

  const allItems = useMemo(() => data?.items ?? [], [data?.items]);

  const enrichedItems = useMemo(
    () =>
      allItems.map((c) => ({
        coupon: c,
        derivedState: deriveCouponState(c, nowMs),
      })),
    [allItems, nowMs]
  );

  const filteredCards = useMemo(() => {
    if (statusFilter === "all") return enrichedItems;
    return enrichedItems.filter((item) => item.derivedState === statusFilter);
  }, [enrichedItems, statusFilter]);

  const kpis = useMemo(() => {
    const active = enrichedItems.filter((i) => i.derivedState === "active").length;
    const scheduled = enrichedItems.filter((i) => i.derivedState === "scheduled").length;
    const expiredOrPaused = enrichedItems.filter(
      (i) => i.derivedState === "expired" || i.derivedState === "paused"
    ).length;
    const totalRedemptions = allItems.reduce((s, c) => s + c.usageCount, 0);
    return {
      total: data?.total ?? allItems.length,
      active,
      scheduled,
      expiredOrPaused,
      totalRedemptions,
    };
  }, [enrichedItems, allItems, data?.total]);

  const columns = useMemo<ColumnDef<Coupon, unknown>[]>(
    () => [
      {
        accessorKey: "code",
        header: "Code",
        cell: ({ row }) => (
          <div>
            <div className="font-mono font-semibold text-[var(--admin-text)]">
              {row.original.code}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {row.original.categoryLimit
                ? `Category: ${row.original.categoryLimit}`
                : "All categories"}
            </div>
          </div>
        ),
      },
      {
        id: "benefit",
        header: "Discount",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {row.original.discountType === "percent"
              ? `${row.original.discountValue}% Off`
              : `${formatInrWhole(row.original.discountValue)} Off`}
          </span>
        ),
      },
      {
        id: "rules",
        header: "Minimum Order",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-[var(--admin-secondary)]">
            Min {formatInrWhole(row.original.minOrderPaise)}
          </span>
        ),
      },
      {
        id: "validity",
        header: "Validity Window",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-[var(--admin-secondary)]">
            {formatAdminDate(row.original.startsAt)} →{" "}
            {row.original.endsAt ? formatAdminDate(row.original.endsAt) : "No expiry"}
          </span>
        ),
      },
      {
        id: "usage",
        header: "Redemptions",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">
            {row.original.usageCount} / {row.original.usageLimit ?? "∞"}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => {
          const st = deriveCouponState(row.original, nowMs);
          return (
            <StatusBadge
              status={
                st === "active"
                  ? "published"
                  : st === "scheduled"
                  ? "approved"
                  : st === "expired"
                  ? "failed"
                  : "draft"
              }
              labelOverride={STATE_LABEL[st]}
            />
          );
        },
      },
      {
        id: "actions",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={toggleMutation.isPending}
            onClick={() => toggleMutation.mutate(row.original.id)}
          >
            {row.original.isActive ? "Pause" : "Activate"}
          </Button>
        ),
      },
    ],
    [nowMs, toggleMutation]
  );

  if (user && !permissions?.canManageCoupons) {
    return (
      <AdminShell title="Coupons & Offers" subtitle="Restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Manager or Owner access is required to manage promotional coupons."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Coupons & Offers"
      subtitle="Manage campaign promo codes scoped by minimum order spend, category rules, usage caps, and schedules."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="Coupons view mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                value: "cards",
                label: "Cards",
                icon: <LayoutGrid className="w-3.5 h-3.5" />,
              },
              {
                value: "table",
                label: "Table",
                icon: <List className="w-3.5 h-3.5" />,
              },
            ]}
          />
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            New Coupon
          </Button>
        </div>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="seafoam"
            label="Active Campaigns"
            value={kpis.active.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
            meta="Currently redeemable"
          />
          <KpiCard
            surface="periwinkle"
            label="Scheduled Offers"
            value={kpis.scheduled.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<CalendarClock className="w-4 h-4" strokeWidth={1.75} />}
            meta="Upcoming start date"
          />
          <KpiCard
            surface="apricot"
            label="Paused / Expired"
            value={kpis.expiredOrPaused.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<PauseCircle className="w-4 h-4" strokeWidth={1.75} />}
            meta="Inactive promo codes"
          />
          <KpiCard
            surface="citrus"
            label="Total Redemptions"
            value={kpis.totalRedemptions.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<TicketPercent className="w-4 h-4" strokeWidth={1.75} />}
            meta={`Across ${kpis.total} campaign(s)`}
          />
        </div>

        {viewMode === "cards" ? (
          <div className="space-y-4">
            <div className="admin-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchInput
                value={queryState.search}
                onChange={(v) =>
                  setQueryState((p) => ({ ...p, page: 1, search: v }))
                }
                placeholder="Search coupon code..."
                className="sm:w-80"
              />
              <div className="flex items-center gap-2">
                <Select
                  aria-label="Filter coupons by schedule status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "all" | DerivedCouponState)
                  }
                  className="w-44"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="paused">Paused</option>
                  <option value="expired">Expired</option>
                </Select>
              </div>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-52 w-full" />
                ))}
              </div>
            ) : error ? (
              <ErrorState
                message={(error as Error).message}
                onRetry={() => refetch()}
              />
            ) : filteredCards.length === 0 ? (
              <EmptyState
                title="No matching campaigns"
                description="Create a new coupon code or adjust your search and status filter."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredCards.map(({ coupon: c, derivedState }) => {
                  const pct =
                    c.usageLimit && c.usageLimit > 0
                      ? Math.min(100, Math.round((c.usageCount / c.usageLimit) * 100))
                      : null;

                  return (
                    <article
                      key={c.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${STATE_CARD_TONE[derivedState]}`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="inline-flex items-center gap-1.5 font-mono text-base font-bold tracking-tight text-[var(--admin-text)]">
                              <Tag className="w-4 h-4 shrink-0" />
                              {c.code}
                            </div>
                            <div className="text-xl font-bold mt-1 tabular-nums text-[var(--admin-text)]">
                              {c.discountType === "percent"
                                ? `${c.discountValue}% OFF`
                                : `${formatInrWhole(c.discountValue)} OFF`}
                            </div>
                          </div>
                          <StatusBadge
                            status={
                              derivedState === "active"
                                ? "published"
                                : derivedState === "scheduled"
                                ? "approved"
                                : derivedState === "expired"
                                ? "failed"
                                : "draft"
                            }
                            labelOverride={STATE_LABEL[derivedState]}
                          />
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-lg bg-[var(--admin-card)]/80 border border-[var(--admin-border)] font-medium tabular-nums">
                            Min Spend: {formatInrWhole(c.minOrderPaise)}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-[var(--admin-card)]/80 border border-[var(--admin-border)] font-medium capitalize">
                            {c.categoryLimit || "All Categories"}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3 pt-2 border-t border-[var(--admin-border)]/70 text-xs">
                        <div>
                          <div className="flex items-center justify-between mb-1 text-[11px] text-[var(--admin-secondary)] tabular-nums">
                            <span>Usage</span>
                            <span className="font-semibold text-[var(--admin-text)]">
                              {c.usageCount} / {c.usageLimit ?? "Unlimited"}
                            </span>
                          </div>
                          {pct !== null && (
                            <div className="h-1.5 w-full rounded-full bg-[var(--admin-card)]/80 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#161B19]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--admin-secondary)]">
                            {formatAdminDate(c.startsAt)} →{" "}
                            {c.endsAt ? formatAdminDate(c.endsAt) : "Ongoing"}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={toggleMutation.isPending}
                            onClick={() => toggleMutation.mutate(c.id)}
                          >
                            {c.isActive ? "Pause" : "Activate"}
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <DataTable<Coupon>
            data={allItems}
            total={data?.total ?? 0}
            columns={columns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            isLoading={isLoading}
            error={error ? (error as Error).message : null}
            onRetry={() => refetch()}
            onQueryChange={(q) =>
              setQueryState({
                page: q.page,
                pageSize: q.pageSize,
                sort: q.sort || "code:asc",
                search: q.search || "",
              })
            }
            searchPlaceholder="Search coupon code..."
            csvFilename="feathers-coupons.csv"
            csvMapper={(c) => ({
              code: c.code,
              type: c.discountType,
              value: c.discountValue,
              minOrderInr: formatInrWhole(c.minOrderPaise),
              usage: c.usageCount,
              state: STATE_LABEL[deriveCouponState(c, nowMs)],
              startsAt: formatAdminDate(c.startsAt),
            })}
          />
        )}
      </div>

      {/* Create Coupon Modal */}
      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Promotional Coupon"
        subtitle="Configure discount rule, eligibility threshold, and schedule."
        maxWidthClass="max-w-xl"
      >
        <form
          className="space-y-4 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
        >
          {/* Concise Live Offer Preview */}
          <div className="rounded-xl border p-3.5 flex items-center justify-between gap-3 bg-[var(--admin-surface-citrus-bg)] border-[var(--admin-surface-citrus-border)] text-[var(--admin-surface-citrus-fg)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="font-mono font-bold text-sm truncate">
                  {form.code.trim() || "PROMOCODE"}
                </div>
                <div className="text-[11px] opacity-85 truncate">
                  {form.discountType === "percent"
                    ? `${Number(form.discountValue || 0)}% off`
                    : `${formatInrWhole(Math.round(Number(form.discountValue || 0) * 100))} off`}{" "}
                  on orders ≥{" "}
                  {formatInrWhole(Math.round(Number(form.minOrderRs || 0) * 100))} ·{" "}
                  {form.categoryLimit || "All categories"}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-[#161B19] text-[#F8F9F5] text-[10px] font-semibold shrink-0">
              Preview
            </span>
          </div>

          <div>
            <label className="block font-semibold mb-1.5">Coupon Code</label>
            <Input
              required
              placeholder="SMASH15"
              value={form.code}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1.5">Discount Type</label>
              <Select
                value={form.discountType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    discountType: e.target.value as "percent" | "flat",
                  }))
                }
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </Select>
            </div>
            <div>
              <label className="block font-semibold mb-1.5">
                {form.discountType === "percent" ? "Percent (%)" : "Amount (₹)"}
              </label>
              <Input
                type="number"
                min={1}
                max={form.discountType === "percent" ? 90 : undefined}
                required
                value={form.discountValue}
                onChange={(e) =>
                  setForm((p) => ({ ...p, discountValue: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1.5">Minimum Order (₹)</label>
              <Input
                type="number"
                min={0}
                value={form.minOrderRs}
                onChange={(e) =>
                  setForm((p) => ({ ...p, minOrderRs: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block font-semibold mb-1.5">Usage Cap</label>
              <Input
                type="number"
                min={1}
                placeholder="Leave blank for unlimited"
                value={form.usageLimit}
                onChange={(e) =>
                  setForm((p) => ({ ...p, usageLimit: e.target.value }))
                }
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1.5">
              Category Scope (Optional)
            </label>
            <Select
              value={form.categoryLimit}
              onChange={(e) =>
                setForm((p) => ({ ...p, categoryLimit: e.target.value }))
              }
            >
              <option value="">All Categories</option>
              <option value="racquets">Racquets</option>
              <option value="shoes">Shoes</option>
              <option value="bags">Bags</option>
              <option value="apparel">Apparel</option>
              <option value="shuttles">Shuttlecocks</option>
              <option value="strings">Strings</option>
              <option value="grips">Grips</option>
              <option value="accessories">Accessories</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1.5">Starts On</label>
              <Input
                type="date"
                required
                value={form.startsAt}
                onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1.5">
                Ends On (Optional)
              </label>
              <Input
                type="date"
                value={form.endsAt}
                onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? "Saving..." : "Save Coupon"}
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
