"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  IndianRupee,
  Info,
  Kanban,
  List,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { ReturnRecord } from "@/lib/api/types";
import { formatAdminDate, formatInr, formatInrWhole } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableFilterConfig } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KanbanCard } from "@/components/admin/KanbanCard";
import { KpiCard, type PastelSurface } from "@/components/admin/KpiCard";
import { SideDrawer } from "@/components/admin/SideDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

const RETURN_FILTERS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Return Stage",
    options: [
      { value: "all", label: "All Stages" },
      { value: "requested", label: "Requested" },
      { value: "approved", label: "Approved" },
      { value: "received", label: "Received" },
      { value: "refunded", label: "Refunded" },
    ],
  },
];

interface ReturnColumnDef {
  status: "requested" | "approved" | "received" | "refunded";
  title: string;
  subtitle: string;
  tone: PastelSurface;
  dotClass: string;
}

const RETURN_COLUMNS: ReturnColumnDef[] = [
  {
    status: "requested",
    title: "Requested",
    subtitle: "Awaiting pickup approval",
    tone: "apricot",
    dotClass: "bg-[var(--admin-amber)]",
  },
  {
    status: "approved",
    title: "Approved",
    subtitle: "Courier pickup scheduled",
    tone: "periwinkle",
    dotClass: "bg-[var(--admin-blue)]",
  },
  {
    status: "received",
    title: "Received",
    subtitle: "Ready for refund settlement",
    tone: "lavender",
    dotClass: "bg-[var(--admin-lavender-fg)]",
  },
  {
    status: "refunded",
    title: "Refunded",
    subtitle: "Settled & closed",
    tone: "seafoam",
    dotClass: "bg-[var(--admin-green)]",
  },
];

const STAGE_ORDER: ReturnRecord["status"][] = [
  "requested",
  "approved",
  "received",
  "refunded",
];

export default function AdminReturnsPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: 1,
    pageSize: 20,
    sort: "createdAt:desc",
    search: "",
    filters: { status: "all" },
  });
  const [restockToggle, setRestockToggle] = useState(true);
  const [selectedReturn, setSelectedReturn] = useState<ReturnRecord | null>(null);
  const [refundConfirmTarget, setRefundConfirmTarget] = useState<ReturnRecord | null>(null);

  const canRefund = Boolean(permissions?.canRefund);

  const listQuery = useQuery({
    queryKey: ["admin-returns", queryState],
    queryFn: () => api.returns.list(queryState),
    enabled: Boolean(user && permissions?.canManageOrders && viewMode === "list"),
  });

  const boardQuery = useQuery({
    queryKey: ["admin-returns-board", queryState.search ?? ""],
    queryFn: () =>
      api.returns.list({
        page: 1,
        pageSize: 100,
        sort: "createdAt:desc",
        search: queryState.search,
      }),
    enabled: Boolean(user && permissions?.canManageOrders && viewMode === "board"),
  });

  const activeData = viewMode === "board" ? boardQuery.data : listQuery.data;
  const activeLoading = viewMode === "board" ? boardQuery.isLoading : listQuery.isLoading;
  const activeError = viewMode === "board" ? boardQuery.error : listQuery.error;
  const activeRefetch = viewMode === "board" ? boardQuery.refetch : listQuery.refetch;

  const advanceMutation = useMutation({
    mutationFn: ({
      id,
      nextStatus,
    }: {
      id: string;
      nextStatus: "approved" | "received" | "refunded";
    }) => api.returns.advanceStatus(id, nextStatus, restockToggle),
    onSuccess: (ret) => {
      setRefundConfirmTarget(null);
      setSelectedReturn((prev) => (prev?.id === ret.id ? ret : prev));
      pushToast({
        tone: "success",
        title: `Return ${ret.orderNumber} updated`,
        description: `Moved to "${ret.status}"${
          ret.status === "refunded" && ret.restock ? " · Inventory restocked" : ""
        }.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-returns"] });
      queryClient.invalidateQueries({ queryKey: ["admin-returns-board"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Return update failed",
        description: err.message,
      });
    },
  });

  const metrics = useMemo(() => {
    const items = activeData?.items ?? [];
    const total = activeData?.total ?? items.length;
    const pendingCount = items.filter(
      (r) => r.status === "requested" || r.status === "approved"
    ).length;
    const awaitingRefundCount = items.filter((r) => r.status === "received").length;
    const refundTotalPaise = items.reduce((s, r) => s + r.refundAmountPaise, 0);
    return {
      total,
      pendingCount,
      awaitingRefundCount,
      refundTotalPaise,
      isPartial: total > items.length,
    };
  }, [activeData]);

  const groupedByStage = useMemo(() => {
    const map: Record<"requested" | "approved" | "received" | "refunded", ReturnRecord[]> = {
      requested: [],
      approved: [],
      received: [],
      refunded: [],
    };
    for (const r of boardQuery.data?.items ?? []) {
      if (r.status === "pickup_scheduled") {
        map.approved.push(r);
      } else if (r.status === "inspected") {
        map.received.push(r);
      } else if (
        r.status === "refunded_restocked" ||
        r.status === "completed" ||
        r.status === "refunded" ||
        r.status === "rejected"
      ) {
        map.refunded.push(r);
      } else {
        map[r.status].push(r);
      }
    }
    return map;
  }, [boardQuery.data]);

  const renderNextAction = (r: ReturnRecord) => {
    if (r.status === "requested") {
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={advanceMutation.isPending}
          onClick={(e) => {
            e.stopPropagation();
            advanceMutation.mutate({ id: r.id, nextStatus: "approved" });
          }}
        >
          Approve Pickup
        </Button>
      );
    }
    if (r.status === "approved" || r.status === "pickup_scheduled") {
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={advanceMutation.isPending}
          onClick={(e) => {
            e.stopPropagation();
            advanceMutation.mutate({ id: r.id, nextStatus: "received" });
          }}
        >
          Mark Received
        </Button>
      );
    }
    if (r.status === "received" || r.status === "inspected") {
      return (
        <Button
          type="button"
          size="sm"
          variant="accent"
          disabled={!canRefund || advanceMutation.isPending}
          title={
            canRefund
              ? "Review and confirm refund settlement"
              : "Your role does not have refund permission"
          }
          onClick={(e) => {
            e.stopPropagation();
            setRefundConfirmTarget(r);
          }}
        >
          Issue Refund
        </Button>
      );
    }
    return (
      <span className="text-[11px] font-medium text-[var(--admin-green)]">
        Settled
      </span>
    );
  };

  const columns = useMemo<ColumnDef<ReturnRecord, unknown>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Return / Order #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold tabular-nums text-[var(--admin-text)]">
              {row.original.orderNumber}
            </div>
            <div className="text-[11px] text-[var(--admin-secondary)]">
              {formatAdminDate(row.original.createdAt)}
            </div>
          </div>
        ),
      },
      { accessorKey: "customerName", header: "Customer" },
      {
        accessorKey: "reason",
        header: "Return Reason",
        cell: ({ row }) => (
          <span className="text-[var(--admin-secondary)]">{row.original.reason}</span>
        ),
      },
      {
        accessorKey: "refundAmountPaise",
        header: "Refund Value",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatInr(row.original.refundAmountPaise)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Stage",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "action",
        header: "Workflow",
        enableSorting: false,
        cell: ({ row }) => renderNextAction(row.original),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canRefund, advanceMutation.isPending]
  );

  if (user && !permissions?.canManageOrders) {
    return (
      <AdminShell title="Returns & Refunds" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Your role cannot access return requests or refund workflows."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Returns & Refunds"
      subtitle="Track return requests from pickup approval through receipt, inventory restocking, and refund confirmation."
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 text-xs font-medium bg-[var(--admin-card)] border border-[var(--admin-border)] px-3 py-1.5 rounded-[10px] cursor-pointer text-[var(--admin-text)]">
            <input
              type="checkbox"
              checked={restockToggle}
              onChange={(e) => setRestockToggle(e.target.checked)}
              className="accent-[#161B19]"
            />
            <span>Auto-restock on refund</span>
          </label>
          <SegmentedControl
            ariaLabel="Returns view mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                value: "board",
                label: "Board",
                icon: <Kanban className="w-3.5 h-3.5" />,
              },
              {
                value: "list",
                label: "List",
                icon: <List className="w-3.5 h-3.5" />,
              },
            ]}
          />
        </div>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* Returns KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="periwinkle"
            label="Total Returns"
            value={metrics.total.toLocaleString("en-IN")}
            loading={activeLoading}
            icon={<RotateCcw className="w-4 h-4" strokeWidth={1.75} />}
            meta="Loaded returns queue"
          />
          <KpiCard
            surface="apricot"
            label="In Transit / Review"
            value={metrics.pendingCount.toLocaleString("en-IN")}
            loading={activeLoading}
            icon={<Clock className="w-4 h-4" strokeWidth={1.75} />}
            meta="Requested & Approved stages"
          />
          <KpiCard
            surface="lavender"
            label="Ready for Refund"
            value={metrics.awaitingRefundCount.toLocaleString("en-IN")}
            loading={activeLoading}
            icon={<PackageCheck className="w-4 h-4" strokeWidth={1.75} />}
            meta={canRefund ? "Received items awaiting payout" : "Refund role restricted"}
          />
          <KpiCard
            surface="seafoam"
            label="Refund Exposure"
            value={formatInrWhole(metrics.refundTotalPaise)}
            loading={activeLoading}
            icon={<IndianRupee className="w-4 h-4" strokeWidth={1.75} />}
            meta={metrics.isPartial ? "Visible page total" : "Across loaded queue"}
          />
        </div>

        {/* Honest Capability & Provider Notice */}
        <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[var(--admin-secondary)]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--admin-muted)]" />
          <span>
            Returns follow the 4 stages supported by the current backend API (Requested →
            Approved → Received → Refunded). Rejection workflows and standalone inspection
            notes are unavailable until the returns API supports those endpoints.
          </span>
        </div>

        {viewMode === "board" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SearchInput
                value={queryState.search ?? ""}
                onChange={(val) =>
                  setQueryState((p) => ({ ...p, page: 1, search: val }))
                }
                placeholder="Search order #, customer, or return reason..."
                className="w-full sm:w-80"
              />
              {boardQuery.data && boardQuery.data.total > boardQuery.data.items.length && (
                <span className="text-xs text-[var(--admin-secondary)]">
                  Showing {boardQuery.data.items.length} of {boardQuery.data.total} returns
                </span>
              )}
            </div>

            {activeLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {RETURN_COLUMNS.map((col) => (
                  <Skeleton key={col.status} className="h-80 w-full" />
                ))}
              </div>
            ) : activeError ? (
              <ErrorState
                message={(activeError as Error).message}
                onRetry={() => activeRefetch()}
              />
            ) : (
              <div className="overflow-x-auto pb-2">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 min-w-[780px] xl:min-w-0">
                  {RETURN_COLUMNS.map((col) => {
                    const colItems = groupedByStage[col.status];
                    return (
                      <section
                        key={col.status}
                        className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex flex-col max-h-[680px]"
                      >
                        <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${col.dotClass}`}
                              />
                              <h3 className="text-xs font-semibold text-[var(--admin-text)] truncate">
                                {col.title}
                              </h3>
                            </div>
                            <p className="text-[11px] text-[var(--admin-muted)] mt-0.5 truncate">
                              {col.subtitle}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-lg bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] text-[11px] font-semibold tabular-nums">
                            {colItems.length}
                          </span>
                        </div>

                        <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
                          {colItems.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-[var(--admin-border)] py-8 px-3 text-center text-xs text-[var(--admin-muted)]">
                              No returns in {col.title.toLowerCase()}
                            </div>
                          ) : (
                            colItems.map((ret) => (
                              <KanbanCard
                                key={ret.id}
                                tone={col.tone}
                                title={ret.orderNumber}
                                subtitle={ret.customerName}
                                badge={
                                  <span className="text-xs font-bold tabular-nums shrink-0">
                                    {formatInr(ret.refundAmountPaise)}
                                  </span>
                                }
                                meta={ret.reason}
                                footerLeft={
                                  <span className="text-[11px] opacity-80">
                                    {formatAdminDate(ret.createdAt)}
                                  </span>
                                }
                                footerRight={renderNextAction(ret)}
                                onClick={() => setSelectedReturn(ret)}
                              />
                            ))
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <DataTable<ReturnRecord>
            data={listQuery.data?.items ?? []}
            total={listQuery.data?.total ?? 0}
            columns={columns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={RETURN_FILTERS}
            isLoading={listQuery.isLoading}
            error={listQuery.error ? (listQuery.error as Error).message : null}
            onRetry={() => listQuery.refetch()}
            onQueryChange={setQueryState}
            onRowClick={(r) => setSelectedReturn(r)}
            searchPlaceholder="Search order #, customer, or return reason..."
            csvFilename="feathers-returns.csv"
          />
        )}
      </div>

      {/* Return Detail Side Drawer */}
      <SideDrawer
        open={Boolean(selectedReturn)}
        onClose={() => setSelectedReturn(null)}
        title={
          selectedReturn
            ? `Return · ${selectedReturn.orderNumber}`
            : "Return Details"
        }
        subtitle={
          selectedReturn
            ? `${selectedReturn.customerName} · Requested ${formatAdminDate(
                selectedReturn.createdAt
              )}`
            : undefined
        }
        widthClass="max-w-lg"
        footer={
          selectedReturn && (
            <div className="flex items-center justify-between w-full gap-2">
              <Link
                href={`/admin/orders/${selectedReturn.orderId}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-text)] hover:underline"
              >
                Open Order
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <div className="flex items-center gap-2">
                {renderNextAction(selectedReturn)}
              </div>
            </div>
          )
        }
      >
        {selectedReturn && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3.5">
                <div className="text-[11px] text-[var(--admin-muted)]">
                  Requested Refund
                </div>
                <div className="text-lg font-semibold tabular-nums mt-1">
                  {formatInr(selectedReturn.refundAmountPaise)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3.5">
                <div className="text-[11px] text-[var(--admin-muted)]">
                  Current Stage
                </div>
                <div className="mt-1.5">
                  <StatusBadge status={selectedReturn.status} />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-2">
              <div className="font-semibold text-[var(--admin-text)]">
                Return Reason
              </div>
              <p className="text-[var(--admin-secondary)] leading-relaxed">
                {selectedReturn.reason}
              </p>
              <div className="pt-2 border-t border-[var(--admin-border)] flex items-center justify-between text-[var(--admin-secondary)]">
                <span>Restock Policy on Refund</span>
                <span className="font-semibold text-[var(--admin-text)]">
                  {selectedReturn.status === "refunded"
                    ? selectedReturn.restock
                      ? "Restocked"
                      : "Not restocked"
                    : restockToggle
                    ? "Auto-restock enabled"
                    : "Do not restock"}
                </span>
              </div>
            </div>

            {/* Stage Progress Stepper */}
            <div className="space-y-2.5">
              <div className="font-semibold text-[var(--admin-text)]">
                Return Lifecycle
              </div>
              <div className="space-y-2">
                {STAGE_ORDER.map((stage, idx) => {
                  const normalizedStatus: "requested" | "approved" | "received" | "refunded" =
                    selectedReturn.status === "pickup_scheduled"
                      ? "approved"
                      : selectedReturn.status === "inspected"
                      ? "received"
                      : selectedReturn.status === "refunded_restocked" ||
                        selectedReturn.status === "completed" ||
                        selectedReturn.status === "refunded" ||
                        selectedReturn.status === "rejected"
                      ? "refunded"
                      : selectedReturn.status;
                  const activeIdx = STAGE_ORDER.indexOf(normalizedStatus);
                  const completed = idx < activeIdx;
                  const current = idx === activeIdx;
                  return (
                    <div
                      key={stage}
                      className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between ${
                        current
                          ? "border-[var(--admin-surface-citrus-border)] bg-[var(--admin-surface-citrus-bg)] text-[var(--admin-surface-citrus-fg)] font-semibold"
                          : completed
                          ? "border-[var(--admin-green-border)] bg-[var(--admin-green-bg)] text-[var(--admin-green)]"
                          : "border-[var(--admin-border)] bg-[var(--admin-card-subtle)] text-[var(--admin-muted)]"
                      }`}
                    >
                      <span className="capitalize">{stage}</span>
                      {completed || (current && stage === "refunded") ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : current ? (
                        <span className="text-[11px]">Current stage</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Refund Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(refundConfirmTarget)}
        onClose={() => setRefundConfirmTarget(null)}
        onConfirm={() => {
          if (!refundConfirmTarget) return;
          advanceMutation.mutate({
            id: refundConfirmTarget.id,
            nextStatus: "refunded",
          });
        }}
        title={
          refundConfirmTarget
            ? `Issue Refund · ${refundConfirmTarget.orderNumber}`
            : "Issue Refund"
        }
        description={
          refundConfirmTarget
            ? `Confirm refund of ${formatInr(
                refundConfirmTarget.refundAmountPaise
              )} to ${refundConfirmTarget.customerName}. ${
                restockToggle
                  ? "Returned inventory will automatically be restocked."
                  : "Inventory will NOT be restocked automatically."
              }`
            : ""
        }
        confirmLabel="Confirm & Issue Refund"
        tone="danger"
        isPending={advanceMutation.isPending}
      />
    </AdminShell>
  );
}
