"use client";

import React, { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Barcode,
  Boxes,
  ClipboardList,
  History,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { InventoryAdjustmentInput, VariantWithProduct } from "@/lib/api/types";
import { formatAdminDateTime } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  DataTable,
  type DataTableFilterConfig,
} from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { SideDrawer } from "@/components/admin/SideDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

type InventoryTableRow = VariantWithProduct & { id: string };

const INV_FILTERS: DataTableFilterConfig[] = [
  {
    key: "stockHealth",
    label: "Stock Status",
    options: [
      { value: "all", label: "All Stock" },
      { value: "in_stock", label: "In Stock" },
      { value: "low_stock", label: "Low Stock" },
      { value: "out_of_stock", label: "Out of Stock" },
    ],
  },
  {
    key: "category",
    label: "Category",
    options: [
      { value: "all", label: "All Categories" },
      { value: "racquets", label: "Racquets" },
      { value: "shoes", label: "Shoes" },
      { value: "bags", label: "Bags" },
      { value: "apparel", label: "Apparel" },
      { value: "grips", label: "Grips" },
      { value: "accessories", label: "Accessories" },
    ],
  },
];

export default function AdminInventoryPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<"levels" | "stocktake">("levels");
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: Number(searchParams.get("page") || 1),
    pageSize: Number(searchParams.get("pageSize") || 20),
    sort: searchParams.get("sort") || "stockQty:asc",
    search: searchParams.get("search") || "",
    filters: {
      stockHealth: searchParams.get("stockHealth") || "all",
      category: searchParams.get("category") || "all",
    },
  });

  const [adjustTarget, setAdjustTarget] = useState<InventoryTableRow | null>(null);
  const [adjustMode, setAdjustMode] =
    useState<InventoryAdjustmentInput["mode"]>("add");
  const [adjustQty, setAdjustQty] = useState("5");
  const [adjustReason, setAdjustReason] =
    useState<InventoryAdjustmentInput["reason"]>("count_correction");
  const [adjustNote, setAdjustNote] = useState("");
  const [ledgerTarget, setLedgerTarget] = useState<InventoryTableRow | null>(null);

  const [scanCode, setScanCode] = useState("");
  const [countedMap, setCountedMap] = useState<
    Record<string, { item: VariantWithProduct; countedQty: number }>
  >({});
  const [stockTakeNote, setStockTakeNote] = useState("End-of-day rack count");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-inventory", queryState],
    queryFn: () => api.inventory.listVariants(queryState),
    enabled: Boolean(user && permissions?.canAdjustStock),
  });

  const { data: movements = [], isLoading: movementsLoading } = useQuery({
    queryKey: ["admin-inventory-movements", ledgerTarget?.id],
    queryFn: () => api.inventory.listMovements(ledgerTarget?.id),
    enabled: Boolean(ledgerTarget),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
    queryClient.invalidateQueries({ queryKey: ["admin-inventory-movements"] });
    queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };

  const adjustMutation = useMutation({
    mutationFn: (input: InventoryAdjustmentInput) => api.inventory.adjustStock(input),
    onSuccess: (updated) => {
      setAdjustTarget(null);
      setAdjustNote("");
      pushToast({
        tone: "success",
        title: "Stock updated",
        description: `${updated.variant.sku} on-hand is now ${updated.variant.stockQty}.`,
      });
      refreshAll();
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Stock adjustment failed",
        description: err.message,
      });
    },
  });

  const stockTakeMutation = useMutation({
    mutationFn: () =>
      api.inventory.applyStockTake(
        Object.values(countedMap).map((v) => ({
          variantId: v.item.variant.id,
          countedQty: v.countedQty,
        })),
        stockTakeNote
      ),
    onSuccess: (res) => {
      setCountedMap({});
      pushToast({
        tone: "success",
        title: "Stock take posted",
        description: `Adjusted ${res.adjustedCount} SKU(s).`,
      });
      refreshAll();
      setTab("levels");
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Stock take failed",
        description: err.message,
      });
    },
  });

  const rows: InventoryTableRow[] = useMemo(
    () => (data?.items ?? []).map((item) => ({ ...item, id: item.variant.id })),
    [data]
  );

  const columns = useMemo<ColumnDef<InventoryTableRow, unknown>[]>(
    () => [
      {
        accessorKey: "sku",
        header: "SKU / Barcode",
        cell: ({ row }) => (
          <div>
            <div className="font-mono font-semibold text-xs text-[var(--admin-text)]">
              {row.original.variant.sku}
            </div>
            <div className="text-[11px] font-mono text-[var(--admin-muted)]">
              {row.original.variant.barcode}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "productName",
        header: "Product & Variant",
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-[var(--admin-text)]">
              {row.original.productName}
            </div>
            <div className="text-[11px] text-[var(--admin-secondary)]">
              {row.original.brand} · {row.original.variant.optionSummary}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "stockQty",
        header: "Physical / Online",
        cell: ({ row }) => {
          const online = row.original.variant.onlineAllocation ?? row.original.variant.stockQty;
          const physical = row.original.variant.physicalStock ?? online;
          const threshold = Math.max(1, row.original.variant.lowStockThreshold);
          const pct = Math.min(100, Math.round((row.original.availableQty / (threshold * 3)) * 100));
          const barColor =
            row.original.availableQty === 0
              ? "#B91C1C"
              : row.original.availableQty <= threshold
              ? "#D97706"
              : "#125641";
          return (
            <div className="w-36 space-y-1">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-bold text-[var(--admin-text)]">
                  {physical} phys · {online} onl
                </span>
                <span className="text-[10px] text-[var(--admin-muted)]">
                  min {row.original.variant.lowStockThreshold}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--admin-card-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          );
        },
      },
      {
        id: "available",
        header: "Sellable / Reserved",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="tabular-nums text-xs">
            <span className="font-semibold text-[var(--admin-text)]">
              {row.original.availableQty} sellable
            </span>
            <span className="text-[var(--admin-muted)] block text-[11px]">
              {row.original.variant.reservedQty} reserved · {row.original.variant.safetyBuffer ?? 1} buffer
            </span>
          </div>
        ),
      },
      {
        id: "health",
        header: "SKU Status",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.stockHealth} />,
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setAdjustTarget(row.original);
                setAdjustMode("add");
                setAdjustQty("5");
                setAdjustNote("");
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
              Adjust
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setLedgerTarget(row.original)}
            >
              <History className="w-3.5 h-3.5" strokeWidth={1.75} />
              Ledger
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const handleStockTakeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanCode.trim();
    if (!q) return;
    try {
      const res = await api.inventory.listVariants({
        page: 1,
        pageSize: 5,
        search: q,
      });
      const exact =
        res.items.find(
          (i) =>
            i.variant.sku.toLowerCase() === q.toLowerCase() ||
            i.variant.barcode.toLowerCase() === q.toLowerCase()
        ) ?? res.items[0];
      if (!exact) {
        pushToast({
          tone: "warning",
          title: "SKU not found",
          description: `No variant matched "${q}".`,
        });
        return;
      }
      setCountedMap((prev) => {
        const existing = prev[exact.variant.id];
        return {
          ...prev,
          [exact.variant.id]: {
            item: exact,
            countedQty: (existing?.countedQty ?? 0) + 1,
          },
        };
      });
      setScanCode("");
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Lookup failed",
        description: (err as Error).message,
      });
    }
  };

  if (user && !permissions?.canAdjustStock) {
    return (
      <AdminShell
        title="Inventory"
        subtitle="Stock adjustments require Staff, Manager, or Owner access."
      >
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-secondary)]">
          Permission denied for {permissions?.label} role.
        </div>
      </AdminShell>
    );
  }

  const summary = data?.summary;
  const pageOnHand = summary?.totalPhysical ?? rows.reduce((s, r) => s + (r.variant.physicalStock ?? r.variant.stockQty), 0);
  const pageReserved = summary?.totalReserved ?? rows.reduce((s, r) => s + r.variant.reservedQty, 0);
  const pageAvailable = summary?.totalAvailable ?? rows.reduce((s, r) => s + r.availableQty, 0);
  const pageLow = summary?.lowStockCount ?? rows.filter((r) => r.stockHealth === "low_stock").length;
  const pageOos = summary?.outOfStockCount ?? rows.filter((r) => r.stockHealth === "out_of_stock").length;

  return (
    <AdminShell
      title="Inventory & Stock Control"
      subtitle="SKU-level stock balances, safety thresholds, adjustments, and physical barcode stock take."
      actions={
        <SegmentedControl<"levels" | "stocktake">
          ariaLabel="Inventory mode"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "levels",
              label: "Stock Levels",
              icon: <Boxes className="w-3.5 h-3.5" strokeWidth={1.75} />,
            },
            {
              value: "stocktake",
              label: "Stock Take",
              icon: <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.75} />,
            },
          ]}
        />
      }
    >
      <div className="space-y-5">
        {/* SKU Metrics Overview */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          <KpiCard
            surface="white"
            label="Active SKUs"
            loading={isLoading}
            value={summary?.totalSkus ?? data?.total ?? 0}
            meta={`${data?.total ?? 0} matching current filters`}
          />
          <KpiCard
            surface="periwinkle"
            label="Physical Stock"
            loading={isLoading}
            value={pageOnHand}
            meta={`${pageAvailable} sellable online`}
          />
          <KpiCard
            surface="lavender"
            label="Reserved Stock"
            loading={isLoading}
            value={pageReserved}
            meta="Active checkout holds"
          />
          <KpiCard
            surface="apricot"
            label="Low-stock SKUs"
            loading={isLoading}
            value={pageLow}
            meta="At/below SKU threshold"
          />
          <KpiCard
            surface={pageOos > 0 ? "coral" : "seafoam"}
            label="Out-of-stock SKUs"
            loading={isLoading}
            value={pageOos}
            meta="Zero sellable units"
          />
        </div>

        {error ? (
          <ErrorState
            title="Unable to load SKU inventory"
            message={(error as Error).message}
            onRetry={() => refetch()}
          />
        ) : tab === "levels" ? (
          <DataTable<InventoryTableRow>
            data={rows}
            total={data?.total ?? 0}
            columns={columns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={INV_FILTERS}
            isLoading={isLoading}
            error={null}
            onRetry={() => refetch()}
            onQueryChange={setQueryState}
            searchPlaceholder="Scan barcode, SKU, product name, or brand..."
            csvFilename="feathers-inventory-variants.csv"
            csvMapper={(r) => ({
              sku: r.variant.sku,
              barcode: r.variant.barcode,
              product: r.productName,
              option: r.variant.optionSummary,
              onHand: r.variant.stockQty,
              available: r.availableQty,
              status: r.stockHealth,
            })}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Physical Barcode Stock Take</CardTitle>
              <Button
                type="button"
                variant="accent"
                disabled={
                  Object.keys(countedMap).length === 0 || stockTakeMutation.isPending
                }
                onClick={() => stockTakeMutation.mutate()}
              >
                {stockTakeMutation.isPending
                  ? "Posting..."
                  : `Approve & Post Count (${Object.keys(countedMap).length} SKUs)`}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <form
                  onSubmit={handleStockTakeScan}
                  className="flex flex-1 min-w-[260px] gap-2"
                >
                  <div className="relative flex-1">
                    <Barcode className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--admin-muted)]" />
                    <Input
                      autoFocus
                      aria-label="Barcode or SKU stock take input"
                      placeholder="Scan barcode or exact SKU & press Enter..."
                      value={scanCode}
                      onChange={(e) => setScanCode(e.target.value)}
                      className="pl-9 min-h-[44px]"
                    />
                  </div>
                  <Button type="submit" variant="accent" className="min-h-[44px]">
                    Add +1
                  </Button>
                </form>

                <Input
                  aria-label="Stock take note"
                  placeholder="Count reference note..."
                  value={stockTakeNote}
                  onChange={(e) => setStockTakeNote(e.target.value)}
                  className="w-64 min-h-[44px]"
                />
              </div>

              <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                    <tr>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3 text-right">System</th>
                      <th className="py-2.5 px-3 text-right">Counted</th>
                      <th className="py-2.5 px-3 text-right">Variance</th>
                      <th className="py-2.5 px-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--admin-border)]">
                    {Object.keys(countedMap).length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-[var(--admin-secondary)]"
                        >
                          Scan or enter a variant SKU above to start counting physical stock.
                        </td>
                      </tr>
                    ) : (
                      Object.values(countedMap).map(({ item, countedQty }) => {
                        const sysQty = item.variant.physicalStock ?? item.variant.stockQty;
                        const variance = countedQty - sysQty;
                        return (
                          <tr key={item.variant.id}>
                            <td className="py-2.5 px-3 font-mono font-semibold">
                              {item.variant.sku}
                            </td>
                            <td className="py-2.5 px-3">
                              {item.productName} · {item.variant.optionSummary}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {sysQty}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <Input
                                type="number"
                                min={0}
                                value={countedQty}
                                onChange={(e) =>
                                  setCountedMap((prev) => ({
                                    ...prev,
                                    [item.variant.id]: {
                                      item,
                                      countedQty: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    },
                                  }))
                                }
                                className="w-20 ml-auto text-right tabular-nums"
                              />
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-bold tabular-nums ${
                                variance === 0
                                  ? "text-[var(--admin-green)]"
                                  : variance < 0
                                  ? "text-[var(--admin-red)]"
                                  : "text-[var(--admin-blue)]"
                              }`}
                            >
                              {variance > 0 ? `+${variance}` : variance}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                aria-label={`Remove ${item.variant.sku}`}
                                onClick={() =>
                                  setCountedMap((prev) => {
                                    const copy = { ...prev };
                                    delete copy[item.variant.id];
                                    return copy;
                                  })
                                }
                                className="p-1 rounded text-[var(--admin-red)] hover:bg-[var(--admin-red-bg)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Adjust Stock Modal */}
      <AdminModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={adjustTarget ? `Adjust Stock · ${adjustTarget.variant.sku}` : "Adjust Stock"}
        subtitle="Every adjustment requires a reason and appends to the stock ledger."
      >
        {adjustTarget && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              adjustMutation.mutate({
                variantId: adjustTarget.variant.id,
                mode: adjustMode,
                quantity: Number(adjustQty),
                reason: adjustReason,
                note: adjustNote,
              });
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Operation</label>
                <select
                  value={adjustMode}
                  onChange={(e) =>
                    setAdjustMode(e.target.value as InventoryAdjustmentInput["mode"])
                  }
                  className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
                >
                  <option value="add">Add (+)</option>
                  <option value="remove">Remove (-)</option>
                  <option value="set">Set Exact Qty</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Quantity</label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Reason Category
              </label>
              <select
                value={adjustReason}
                onChange={(e) =>
                  setAdjustReason(
                    e.target.value as InventoryAdjustmentInput["reason"]
                  )
                }
                className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
              >
                <option value="count_correction">Count correction</option>
                <option value="stock_received">Stock received</option>
                <option value="allocation_change">Online allocation change</option>
                <option value="damage">Damage</option>
                <option value="loss">Loss / Shrinkage</option>
                <option value="supplier_return">Supplier return</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Required Note</label>
              <Input
                required
                placeholder="Shelf recount or damaged grommet..."
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdjustTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="accent"
                disabled={adjustMutation.isPending}
              >
                {adjustMutation.isPending ? "Saving..." : "Save Adjustment"}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* Variant Stock Ledger SideDrawer */}
      <SideDrawer
        open={Boolean(ledgerTarget)}
        onClose={() => setLedgerTarget(null)}
        title={ledgerTarget ? `Stock Ledger · ${ledgerTarget.variant.sku}` : "Stock Ledger"}
        subtitle={ledgerTarget ? `${ledgerTarget.productName} (${ledgerTarget.variant.optionSummary})` : undefined}
        widthClass="max-w-xl"
      >
        <div className="space-y-2.5">
          {movementsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))
          ) : movements.length === 0 ? (
            <EmptyState
              title="No stock movements yet"
              description="Adjustments, goods receipts, and orders for this SKU will log here."
              className="py-8"
            />
          ) : (
            movements.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--admin-text)] capitalize">
                    {m.reason.replace(/_/g, " ")} · {m.reference}
                  </div>
                  <div className="text-[11px] text-[var(--admin-muted)]">
                    By {m.actorName} · {formatAdminDateTime(m.createdAt)}
                    {m.previousQty !== undefined && m.newQty !== undefined
                      ? ` · ${m.previousQty} → ${m.newQty}`
                      : ""}
                    {m.note ? ` · ${m.note}` : ""}
                  </div>
                </div>
                <span
                  className={`font-bold tabular-nums ${
                    m.delta > 0
                      ? "text-[var(--admin-green)]"
                      : "text-[var(--admin-red)]"
                  }`}
                >
                  {m.delta > 0 ? `+${m.delta}` : m.delta}
                </span>
              </div>
            ))
          )}
        </div>
      </SideDrawer>
    </AdminShell>
  );
}
