"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CalendarDays,
  Eye,
  FileText,
  Kanban,
  List,
  Package,
  PackageCheck,
  Printer,
  SlidersHorizontal,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Order } from "@/lib/api/types";
import { formatAdminDate, formatInr } from "@/lib/format";
import { escapeHtml } from "@/lib/security/sanitize";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  DataTable,
  type DataTableFilterConfig,
} from "@/components/admin/DataTable";
import { DateRangePicker } from "@/components/admin/DateRangePicker";
import { ErrorState } from "@/components/admin/ErrorState";
import { OrderDetailDrawer } from "@/components/admin/OrderDetailDrawer";
import { OrdersBoardView } from "@/components/admin/OrdersBoardView";
import { OrdersCalendarView } from "@/components/admin/OrdersCalendarView";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";

const SAVED_VIEWS = [
  { key: "all", label: "All Orders", filters: { view: undefined, paymentMethod: "all" } },
  { key: "to_pack", label: "To pack", filters: { view: "to_pack", paymentMethod: "all" } },
  { key: "awaiting_payment", label: "Awaiting payment", filters: { view: "awaiting_payment", paymentMethod: "all" } },
  { key: "needs_attention", label: "Needs attention", filters: { view: "needs_attention", paymentMethod: "all" } },
  { key: "cod", label: "COD", filters: { view: undefined, paymentMethod: "cod" } },
] as const;

const ORDER_FILTER_CONFIGS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Order Status",
    options: [
      { value: "all", label: "All Statuses" },
      { value: "pending_payment", label: "Pending Payment" },
      { value: "payment_failed", label: "Payment Failed" },
      { value: "placed", label: "Placed" },
      { value: "paid", label: "Paid" },
      { value: "confirmed", label: "Confirmed" },
      { value: "processing", label: "Processing" },
      { value: "invoiced", label: "Invoiced" },
      { value: "packed", label: "Packed" },
      { value: "ready_for_dispatch", label: "Ready for Dispatch" },
      { value: "shipped", label: "Shipped" },
      { value: "out_for_delivery", label: "Out for Delivery" },
      { value: "delivered", label: "Delivered" },
      { value: "cancelled", label: "Cancelled" },
      { value: "return_requested", label: "Return Requested" },
      { value: "returned", label: "Returned" },
    ],
  },
  {
    key: "paymentStatus",
    label: "Payment Status",
    options: [
      { value: "all", label: "All Payment Status" },
      { value: "paid", label: "Paid" },
      { value: "pending", label: "Pending" },
      { value: "failed", label: "Failed" },
      { value: "refunded", label: "Refunded" },
      { value: "partially_refunded", label: "Partially Refunded" },
    ],
  },
  {
    key: "paymentMethod",
    label: "Method",
    options: [
      { value: "all", label: "All Methods" },
      { value: "upi", label: "UPI" },
      { value: "netbanking", label: "Net Banking" },
      { value: "card", label: "Card" },
      { value: "cod", label: "COD" },
      { value: "cash", label: "Cash" },
    ],
  },
];

type OrdersViewMode = "board" | "list" | "calendar";

export default function AdminOrdersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [viewMode, setViewMode] = useState<OrdersViewMode>("list");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [drawerOrder, setDrawerOrder] = useState<Order | null>(null);

  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: Number(searchParams.get("page") || 1),
    pageSize: Number(searchParams.get("pageSize") || 20),
    sort: searchParams.get("sort") || "createdAt:desc",
    search: searchParams.get("search") || "",
    filters: {
      status: searchParams.get("status") || "all",
      paymentStatus: searchParams.get("paymentStatus") || "all",
      paymentMethod: searchParams.get("paymentMethod") || "all",
      view: searchParams.get("view") || undefined,
      cityOrPin: searchParams.get("cityOrPin") || "",
      dateFrom: searchParams.get("dateFrom") || "",
      dateTo: searchParams.get("dateTo") || "",
      minAmountRs: searchParams.get("minAmountRs") || "",
    },
  });

  const effectiveQuery = useMemo(
    () =>
      viewMode === "list"
        ? queryState
        : {
            ...queryState,
            page: 1,
            pageSize: Math.max(queryState.pageSize, 50),
          },
    [queryState, viewMode]
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-orders", effectiveQuery],
    queryFn: () => api.orders.list(effectiveQuery),
    enabled: Boolean(user && permissions?.canManageOrders),
  });

  const bulkPackMutation = useMutation({
    mutationFn: (ids: string[]) => api.orders.bulkMarkPacked(ids),
    onSuccess: (res) => {
      pushToast({
        tone: "success",
        title: "Orders marked Packed",
        description: `Updated ${res.updatedCount} eligible order(s).`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Bulk pack failed",
        description: err.message,
      });
    },
  });

  const quickConfirmMutation = useMutation({
    mutationFn: (id: string) => api.orders.confirm(id),
    onSuccess: (updated) => {
      pushToast({
        tone: "success",
        title: `Confirmed ${updated.orderNumber}`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Unable to confirm order",
        description: err.message,
      });
    },
  });

  const quickDeliverMutation = useMutation({
    mutationFn: (id: string) => api.orders.markDelivered(id),
    onSuccess: (updated) => {
      pushToast({
        tone: "success",
        title: `Delivered ${updated.orderNumber}`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Unable to mark delivered",
        description: err.message,
      });
    },
  });

  const activeViewKey = useMemo(() => {
    if (queryState.filters?.view) return queryState.filters.view;
    if (queryState.filters?.paymentMethod === "cod") return "cod";
    return "all";
  }, [queryState.filters]);

  const columns = useMemo<ColumnDef<Order, unknown>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Order #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-[var(--admin-text)] tabular-nums">
              {row.original.orderNumber}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)] uppercase">
              {row.original.channel} · {formatAdminDate(row.original.createdAt)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-[var(--admin-text)]">
              {row.original.customerName}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {row.original.customerPhone} · {row.original.city} {row.original.pincode}
            </div>
          </div>
        ),
      },
      {
        id: "items",
        header: "Items",
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original.items[0];
          return (
            <div className="flex items-center gap-2.5 max-w-[240px]">
              <div className="w-8 h-8 rounded-lg bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] shrink-0 flex items-center justify-center overflow-hidden">
                {item?.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.thumbnailUrl}
                    alt={item.productName}
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <Package className="w-3.5 h-3.5 text-[var(--admin-muted)]" strokeWidth={1.75} />
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[var(--admin-text)] font-medium">
                  {item?.productName ?? "Badminton gear"}
                </div>
                <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
                  {row.original.itemsCount} item(s) · {row.original.paymentMethod.toUpperCase()}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "totalPaise",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold text-[var(--admin-text)] tabular-nums whitespace-nowrap">
            {formatInr(row.original.totalPaise)}
          </span>
        ),
      },
      {
        id: "paymentStatus",
        header: "Payment",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
      },
      {
        accessorKey: "status",
        header: "Fulfilment",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Inspect order ${row.original.orderNumber}`}
            onClick={(e) => {
              e.stopPropagation();
              setDrawerOrder(row.original);
            }}
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        ),
      },
    ],
    []
  );

  const openPrintBatch = (rows: Order[], kind: "labels" | "invoices") => {
    const win = window.open("", "_blank", "width=820,height=700");
    if (!win) {
      pushToast({
        tone: "warning",
        title: "Pop-up blocked",
        description: `Allow pop-ups to print ${rows.length} ${kind}.`,
      });
      return;
    }
    win.opener = null;
    const html = rows
      .map(
        (o) => `
      <div style="border:1px solid #161B19;padding:16px;margin-bottom:14px;border-radius:10px;font-family:sans-serif;">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:15px;">
          <span>${kind === "labels" ? "SHIPPING LABEL" : "GST TAX INVOICE"} · ${escapeHtml(o.orderNumber)}</span>
          <span>${escapeHtml(o.invoiceNumber ?? "Pending Invoice")}</span>
        </div>
        <p style="margin:8px 0 4px;"><strong>${escapeHtml(o.customerName)}</strong> (${escapeHtml(o.customerPhone)})</p>
        <p style="margin:0 0 8px;color:#606B63;">${escapeHtml(o.addressLine)}, ${escapeHtml(o.city)}, ${escapeHtml(o.state)} ${escapeHtml(o.pincode)}</p>
        <p style="margin:0;font-size:13px;">Items: ${o.items.map((i) => `${escapeHtml(i.productName)} x${escapeHtml(i.quantity)}`).join(", ")} · <strong>${escapeHtml(formatInr(o.totalPaise))}</strong> (${escapeHtml(o.paymentMethod.toUpperCase())})</p>
      </div>`
      )
      .join("");
    win.document.write(`<html><body style="padding:20px;">${html}<script>window.print();</script></body></html>`);
    win.document.close();
  };

  if (user && !permissions?.canManageOrders) {
    return (
      <AdminShell title="Orders" subtitle="Order access is not enabled for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-secondary)]">
          Permission required: Orders management is restricted for Viewer accounts.
        </div>
      </AdminShell>
    );
  }

  const ordersList = data?.items ?? [];

  return (
    <AdminShell
      title="Orders"
      subtitle={`${data?.total ?? 0} total order(s) matching filters · Multi-view fulfilment workspace`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<OrdersViewMode>
            ariaLabel="Orders workspace view"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                value: "board",
                label: "Board",
                icon: <Kanban className="w-3.5 h-3.5" strokeWidth={1.75} />,
              },
              {
                value: "list",
                label: "List",
                icon: <List className="w-3.5 h-3.5" strokeWidth={1.75} />,
              },
              {
                value: "calendar",
                label: "Calendar",
                icon: <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.75} />,
              },
            ]}
          />
          <Button
            type="button"
            variant={showAdvanced ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
            Filters
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Saved View Tabs + Quick Date Range */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SAVED_VIEWS.map((sv) => {
              const active = activeViewKey === sv.key;
              return (
                <button
                  key={sv.key}
                  type="button"
                  onClick={() =>
                    setQueryState((prev) => ({
                      ...prev,
                      page: 1,
                      filters: {
                        ...prev.filters,
                        view: sv.filters.view,
                        paymentMethod: sv.filters.paymentMethod,
                      },
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#D4ED91] text-[#161B19] border-[#BBD86F]"
                      : "bg-[var(--admin-card)] text-[var(--admin-secondary)] border-[var(--admin-border)] hover:text-[var(--admin-text)]"
                  }`}
                >
                  {sv.label}
                </button>
              );
            })}
          </div>

          <DateRangePicker
            value={{
              from: queryState.filters?.dateFrom || "2026-11-01",
              to: queryState.filters?.dateTo || "2026-12-31",
            }}
            onChange={(range) =>
              setQueryState((prev) => ({
                ...prev,
                page: 1,
                filters: {
                  ...prev.filters,
                  dateFrom: range.from,
                  dateTo: range.to,
                },
              }))
            }
          />
        </div>

        {/* Collapsible Advanced Filters */}
        {showAdvanced && (
          <div className="admin-card p-3.5 flex flex-wrap items-center gap-3">
            <Input
              aria-label="Filter by city or PIN"
              placeholder="City or PIN..."
              value={queryState.filters?.cityOrPin ?? ""}
              onChange={(e) =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: { ...prev.filters, cityOrPin: e.target.value || undefined },
                }))
              }
              className="w-40"
            />
            <Input
              type="number"
              aria-label="Minimum amount ₹"
              placeholder="Min ₹..."
              value={queryState.filters?.minAmountRs ?? ""}
              onChange={(e) =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: { ...prev.filters, minAmountRs: e.target.value || undefined },
                }))
              }
              className="w-32"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: {
                    status: "all",
                    paymentStatus: "all",
                    paymentMethod: "all",
                  },
                }))
              }
            >
              Reset all filters
            </Button>
          </div>
        )}

        {error ? (
          <ErrorState
            title="Unable to load orders"
            message={(error as Error).message}
            onRetry={() => refetch()}
          />
        ) : viewMode === "board" ? (
          <OrdersBoardView
            orders={ordersList}
            isLoading={isLoading}
            onSelectOrder={setDrawerOrder}
            onOpenFullOrder={(o) => router.push(`/admin/orders/${o.id}`)}
            onConfirmOrder={(o) => quickConfirmMutation.mutate(o.id)}
            onMarkDelivered={(o) => quickDeliverMutation.mutate(o.id)}
            canManageOrders={Boolean(permissions?.canManageOrders)}
          />
        ) : viewMode === "calendar" ? (
          <OrdersCalendarView
            orders={ordersList}
            onSelectOrder={setDrawerOrder}
          />
        ) : (
          <DataTable<Order>
            data={ordersList}
            total={data?.total ?? 0}
            columns={columns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={ORDER_FILTER_CONFIGS}
            isLoading={isLoading}
            error={null}
            onRetry={() => refetch()}
            onQueryChange={setQueryState}
            onRowClick={(row) => setDrawerOrder(row)}
            searchPlaceholder="Search order #, name, phone, email, city..."
            csvFilename="feathers-orders-filtered.csv"
            csvMapper={(o) => ({
              orderNumber: o.orderNumber,
              date: formatAdminDate(o.createdAt),
              customer: o.customerName,
              phone: o.customerPhone,
              city: o.city,
              pincode: o.pincode,
              paymentMethod: o.paymentMethod,
              paymentStatus: o.paymentStatus,
              status: o.status,
              total: formatInr(o.totalPaise),
            })}
            bulkActions={(rows, clear) => (
              <div className="flex flex-wrap items-center gap-2">
                {permissions?.canPackOrders && (
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    disabled={bulkPackMutation.isPending}
                    onClick={() => {
                      bulkPackMutation.mutate(
                        rows.map((r) => r.id),
                        { onSuccess: () => clear() }
                      );
                    }}
                  >
                    <PackageCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Mark Packed ({rows.length})
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openPrintBatch(rows, "labels")}
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Print Labels
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openPrintBatch(rows, "invoices")}
                >
                  <FileText className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Print Invoices
                </Button>
              </div>
            )}
          />
        )}
      </div>

      <OrderDetailDrawer
        order={drawerOrder}
        onClose={() => setDrawerOrder(null)}
        canOpenFullPage
      />
    </AdminShell>
  );
}
