"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin, Package, Truck } from "lucide-react";
import type { Order } from "@/lib/api/types";
import {
  formatAdminDateTime,
  formatIndianPhone,
  formatInr,
} from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SideDrawer } from "./SideDrawer";
import { StatusBadge } from "./StatusBadge";

interface OrderDetailDrawerProps {
  order: Order | null;
  onClose: () => void;
  canOpenFullPage?: boolean;
  detailHref?: string;
}

export function OrderDetailDrawer({
  order,
  onClose,
  canOpenFullPage = true,
  detailHref,
}: OrderDetailDrawerProps) {
  const targetHref = order ? detailHref ?? `/admin/orders/${order.id}` : "#";

  return (
    <SideDrawer
      open={Boolean(order)}
      onClose={onClose}
      title={order ? `Order ${order.orderNumber}` : "Order"}
      subtitle={
        order
          ? `${formatAdminDateTime(order.createdAt)} · ${order.channel.toUpperCase()}`
          : undefined
      }
      widthClass="max-w-lg"
      footer={
        order ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            {canOpenFullPage && (
              <Link href={targetHref} onClick={onClose}>
                <Button type="button" variant="accent" size="sm">
                  Open Full Order Workspace
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Button>
              </Link>
            )}
          </>
        ) : undefined
      }
    >
      {order && (
        <div className="space-y-5">
          {/* Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={order.status} />
              <StatusBadge status={order.paymentStatus} />
            </div>
            <span className="text-base font-bold tabular-nums text-[var(--admin-text)]">
              {formatInr(order.totalPaise)}
            </span>
          </div>

          {/* Customer & Shipping */}
          <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--admin-text)]">
              <MapPin
                className="w-3.5 h-3.5 text-[var(--admin-secondary)]"
                strokeWidth={1.75}
              />
              Customer &amp; Delivery Address
            </div>
            <div className="text-sm font-semibold text-[var(--admin-text)]">
              {order.customerName}
            </div>
            <div className="text-[var(--admin-secondary)]">
              {formatIndianPhone(order.customerPhone)} · {order.customerEmail}
            </div>
            <div className="text-[var(--admin-secondary)] pt-1">
              {order.addressLine}, {order.city}, {order.state} — {order.pincode}
            </div>
            {order.gstin && (
              <div className="text-[11px] font-mono text-[var(--admin-muted)]">
                GSTIN: {order.gstin}
              </div>
            )}
          </div>

          {/* Ordered Items */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--admin-text)]">
              Items ({order.itemsCount})
            </div>
            <div className="space-y-2">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] overflow-hidden shrink-0 flex items-center justify-center">
                      {item.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.thumbnailUrl}
                          alt={item.productName}
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <Package
                          className="w-4 h-4 text-[var(--admin-muted)]"
                          strokeWidth={1.75}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--admin-text)] truncate">
                        {item.productName}
                      </div>
                      <div className="text-[11px] text-[var(--admin-secondary)] truncate tabular-nums">
                        {item.sku} · {item.variantLabel} · Qty {item.quantity}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-xs font-semibold tabular-nums">
                    {formatInr(item.totalPaise)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing Breakdown */}
          <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-[var(--admin-secondary)]">
              <span>Payment Method</span>
              <span className="uppercase font-semibold text-[var(--admin-text)]">
                {order.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between text-[var(--admin-secondary)]">
              <span>Taxable Subtotal</span>
              <span className="tabular-nums">{formatInr(order.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-[var(--admin-secondary)]">
              <span>GST Included</span>
              <span className="tabular-nums">{formatInr(order.gstPaise)}</span>
            </div>
            {order.shippingPaise > 0 && (
              <div className="flex justify-between text-[var(--admin-secondary)]">
                <span>Shipping</span>
                <span className="tabular-nums">{formatInr(order.shippingPaise)}</span>
              </div>
            )}
            {order.discountPaise > 0 && (
              <div className="flex justify-between text-[var(--admin-green)]">
                <span>Discount</span>
                <span className="tabular-nums">-{formatInr(order.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm pt-2 mt-1 border-t border-[var(--admin-border)] text-[var(--admin-text)]">
              <span>Total</span>
              <span className="tabular-nums">{formatInr(order.totalPaise)}</span>
            </div>
          </div>

          {/* Shipment & Notes */}
          <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--admin-text)]">
              <Truck
                className="w-3.5 h-3.5 text-[var(--admin-secondary)]"
                strokeWidth={1.75}
              />
              Shipment &amp; Notes
            </div>
            <div className="flex justify-between text-[var(--admin-secondary)]">
              <span>Courier</span>
              <span className="font-medium text-[var(--admin-text)]">
                {order.shipment.courier ?? "Unassigned"}
              </span>
            </div>
            <div className="flex justify-between text-[var(--admin-secondary)]">
              <span>Tracking #</span>
              <span className="font-mono text-[var(--admin-text)]">
                {order.shipment.trackingNumber ?? "—"}
              </span>
            </div>
            {order.shipment.trackingUrl && (
              <div className="flex justify-between text-[var(--admin-secondary)]">
                <span>Tracking Link</span>
                <a
                  href={order.shipment.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[var(--admin-text)] underline"
                >
                  Open Courier Page
                </a>
              </div>
            )}
            {order.cancellation && (
              <div className="pt-2 border-t border-[var(--admin-border)] text-[11px] text-[var(--admin-amber)]">
                Cancellation ({order.cancellation.status}): {order.cancellation.reason}
                {order.cancellation.refundRequired &&
                  ` · ${order.cancellation.refundStatus} (${formatInr(order.cancellation.refundAmountPaise)})`}
              </div>
            )}
            {order.notes && (
              <div className="pt-2 border-t border-[var(--admin-border)] text-[11px] text-[var(--admin-secondary)] whitespace-pre-wrap">
                {order.notes}
              </div>
            )}
          </div>
        </div>
      )}
    </SideDrawer>
  );
}
