"use client";

import React from "react";
import { AlertTriangle, MoreHorizontal, Package } from "lucide-react";
import type { Order } from "@/lib/api/types";
import { formatAdminDate, formatInr } from "@/lib/format";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "./EmptyState";
import { KanbanCard } from "./KanbanCard";
import type { PastelSurface } from "./KpiCard";
import { StatusBadge } from "./StatusBadge";

interface OrdersBoardViewProps {
  orders: Order[];
  isLoading: boolean;
  onSelectOrder: (order: Order) => void;
  onOpenFullOrder: (order: Order) => void;
  onConfirmOrder?: (order: Order) => void;
  onMarkDelivered?: (order: Order) => void;
  canManageOrders?: boolean;
}

interface BoardColumnDef {
  key: string;
  title: string;
  subtitle: string;
  tone: PastelSurface;
  dotColor: string;
  match: (o: Order) => boolean;
}

const BOARD_COLUMNS: ReadonlyArray<BoardColumnDef> = [
  {
    key: "new",
    title: "New Orders",
    subtitle: "Placed / awaiting payment or confirmation",
    tone: "periwinkle",
    dotColor: "#1E3B7A",
    match: (o) =>
      (o.status === "placed" || o.status === "pending_payment") &&
      o.paymentStatus !== "failed",
  },
  {
    key: "processing",
    title: "Confirmed & Processing",
    subtitle: "Ready for picking & packing",
    tone: "apricot",
    dotColor: "#75420E",
    match: (o) =>
      o.status === "paid" ||
      o.status === "confirmed" ||
      o.status === "processing" ||
      o.status === "invoiced",
  },
  {
    key: "packed",
    title: "Packed & Ready",
    subtitle: "Packed & awaiting courier dispatch",
    tone: "citrus",
    dotColor: "#161B19",
    match: (o) =>
      o.status === "packed" || o.status === "ready_for_dispatch",
  },
  {
    key: "shipped",
    title: "In Transit",
    subtitle: "Shipped & out for delivery",
    tone: "periwinkle",
    dotColor: "#1E3B7A",
    match: (o) =>
      o.status === "shipped" || o.status === "out_for_delivery",
  },
  {
    key: "delivered",
    title: "Delivered",
    subtitle: "Completed orders",
    tone: "seafoam",
    dotColor: "#125641",
    match: (o) => o.status === "delivered",
  },
  {
    key: "exceptions",
    title: "Exceptions & Returns",
    subtitle: "Failed, cancelled & returns",
    tone: "coral",
    dotColor: "#822222",
    match: (o) =>
      o.status === "cancelled" ||
      o.status === "return_requested" ||
      o.status === "returned" ||
      o.status === "payment_failed" ||
      o.paymentStatus === "failed",
  },
];

export function OrdersBoardView({
  orders,
  isLoading,
  onSelectOrder,
  onOpenFullOrder,
  onConfirmOrder,
  onMarkDelivered,
  canManageOrders = false,
}: OrdersBoardViewProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {BOARD_COLUMNS.map((col) => (
          <div key={col.key} className="admin-card p-3.5 h-80 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3.5 py-2 text-[11px] text-[var(--admin-secondary)] flex items-center justify-between gap-3 flex-wrap">
        <span>
          Showing {orders.length} loaded order(s) grouped by operational status.
        </span>
        <span className="text-[var(--admin-muted)]">
          Drag-and-drop transitions are locked because packing requires SKU scan verification and dispatch requires courier AWB tracking.
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid grid-flow-col auto-cols-[minmax(265px,290px)] gap-4 min-w-max">
          {BOARD_COLUMNS.map((col) => {
            const colOrders = orders.filter(col.match);

            return (
              <section
                key={col.key}
                aria-label={`${col.title} column`}
                className="rounded-[14px] border border-[var(--admin-border)] bg-[var(--admin-card)] flex flex-col max-h-[680px]"
              >
                <div className="px-3.5 py-3 border-b border-[var(--admin-border)] flex items-start justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: col.dotColor }}
                        aria-hidden="true"
                      />
                      <h3 className="text-[13px] font-semibold text-[var(--admin-text)] truncate">
                        {col.title}
                      </h3>
                    </div>
                    <p className="text-[11px] text-[var(--admin-muted)] mt-0.5 truncate">
                      {col.subtitle}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-[var(--admin-card-subtle)] text-[11px] font-semibold tabular-nums text-[var(--admin-text)]">
                    {colOrders.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {colOrders.length === 0 ? (
                    <EmptyState
                      title="No orders"
                      description="No loaded orders match this stage."
                      className="py-6 px-3"
                    />
                  ) : (
                    colOrders.map((order) => {
                      const hasStringingNote = Boolean(
                        order.notes?.toLowerCase().includes("string") ||
                          order.notes?.toLowerCase().includes("lbs")
                      );
                      const firstItem = order.items[0];
                      const cardTone: PastelSurface =
                        order.paymentStatus === "failed" ||
                        order.status === "payment_failed" ||
                        order.status === "cancelled"
                          ? "coral"
                          : order.status === "return_requested" ||
                            order.status === "returned"
                          ? "lavender"
                          : col.tone;

                      return (
                        <KanbanCard
                          key={order.id}
                          tone={cardTone}
                          onClick={() => onSelectOrder(order)}
                          title={order.orderNumber}
                          subtitle={`${order.customerName} · ${order.city}`}
                          badge={
                            <DropdownMenu
                              ariaLabel={`Actions for ${order.orderNumber}`}
                              trigger={
                                <button
                                  type="button"
                                  aria-label={`Order ${order.orderNumber} actions`}
                                  className="p-1 rounded-md hover:bg-black/10 text-[var(--admin-text)] transition-colors"
                                >
                                  <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
                                </button>
                              }
                              items={[
                                {
                                  id: "inspect",
                                  label: "Quick Inspect",
                                  onSelect: () => onSelectOrder(order),
                                },
                                {
                                  id: "full",
                                  label: "Open Full Page",
                                  onSelect: () => onOpenFullOrder(order),
                                },
                                ...(canManageOrders &&
                                (order.status === "placed" ||
                                  order.status === "paid" ||
                                  (order.status === "pending_payment" &&
                                    order.paymentMethod === "cod")) &&
                                onConfirmOrder
                                  ? [
                                      {
                                        id: "confirm",
                                        label: "Confirm Order",
                                        onSelect: () => onConfirmOrder(order),
                                      },
                                    ]
                                  : []),
                                ...(canManageOrders &&
                                (order.status === "shipped" ||
                                  order.status === "out_for_delivery") &&
                                onMarkDelivered
                                  ? [
                                      {
                                        id: "deliver",
                                        label: "Mark Delivered",
                                        onSelect: () => onMarkDelivered(order),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          }
                          meta={
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <StatusBadge status={order.paymentStatus} />
                              {hasStringingNote && (
                                <span className="px-1.5 py-0.5 rounded bg-[#DCD1F5] text-[#442B7C] text-[10px] font-semibold">
                                  Stringing Note
                                </span>
                              )}
                              {order.paymentStatus === "failed" && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--admin-red)]">
                                  <AlertTriangle className="w-3 h-3" />
                                  Exception
                                </span>
                              )}
                            </div>
                          }
                          footerLeft={
                            <span className="font-bold tabular-nums text-[13px]">
                              {formatInr(order.totalPaise)}
                            </span>
                          }
                          footerRight={
                            <span className="text-[11px] text-[var(--admin-secondary)] tabular-nums">
                              {formatAdminDate(order.createdAt)}
                            </span>
                          }
                        >
                          <div className="flex items-center gap-2.5 pt-0.5">
                            <div className="w-8 h-8 rounded-lg bg-[var(--admin-card)] border border-[var(--admin-border)] shrink-0 flex items-center justify-center overflow-hidden">
                              {firstItem?.thumbnailUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={firstItem.thumbnailUrl}
                                  alt={firstItem.productName}
                                  className="w-full h-full object-contain p-0.5"
                                />
                              ) : (
                                <Package
                                  className="w-3.5 h-3.5 text-[var(--admin-muted)]"
                                  strokeWidth={1.75}
                                />
                              )}
                            </div>
                            <div className="min-w-0 text-[12px]">
                              <div className="font-medium truncate">
                                {firstItem?.productName ?? "Badminton gear"}
                              </div>
                              <div className="text-[11px] text-[var(--admin-secondary)] tabular-nums">
                                {order.itemsCount} item(s) · {order.paymentMethod.toUpperCase()}
                              </div>
                            </div>
                          </div>
                        </KanbanCard>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
