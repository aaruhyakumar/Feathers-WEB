"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  PackageCheck,
  RefreshCw,
  XCircle,
} from "lucide-react";
import type { OrderItemCustomizationSnapshot } from "@/db/schema";
import { formatINR } from "@/data/products";

export interface PlacedOrderItem {
  id: string;
  sku: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPricePaise: number;
  totalPaise: number;
  customizationJson?: OrderItemCustomizationSnapshot | null;
}

export interface PlacedOrderAddressSnapshot {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  gstin?: string;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: "upi" | "netbanking" | "card" | "cod";
  paymentStatus: string;
  subtotalPaise?: number;
  totalPaise: number;
  gstPaise: number;
  shippingPaise: number;
  discountPaise: number;
  billingInvoiceNumber?: string | null;
  billingInvoiceUrl?: string | null;
  reservedUntil?: string | null;
  shippingAddress?: PlacedOrderAddressSnapshot;
  items?: PlacedOrderItem[];
}

interface CheckoutConfirmationProps {
  order: PlacedOrder;
  customerEmail: string;
  billingNotices: string[];
  refreshingStatus: boolean;
  statusError: string | null;
  onRefreshStatus: () => void;
  onReturnToCheckout: () => void;
}

export type ConfirmationVisualState =
  | "payment_successful"
  | "order_placed"
  | "payment_pending"
  | "payment_failed"
  | "payment_cancelled";

export function resolveConfirmationVisualState(
  order: PlacedOrder
): ConfirmationVisualState {
  if (order.status === "cancelled") {
    return "payment_cancelled";
  }
  if (order.status === "payment_failed" || order.paymentStatus === "failed") {
    return "payment_failed";
  }
  if (order.paymentStatus === "paid") {
    return "payment_successful";
  }
  if (order.paymentMethod === "cod") {
    return "order_placed";
  }
  return "payment_pending";
}

function formatStatusLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function CheckoutConfirmation({
  order,
  customerEmail,
  billingNotices,
  refreshingStatus,
  statusError,
  onRefreshStatus,
  onReturnToCheckout,
}: CheckoutConfirmationProps) {
  const visualState = resolveConfirmationVisualState(order);
  const trackHref = `/account?order=${encodeURIComponent(
    order.orderNumber
  )}&contact=${encodeURIComponent(customerEmail)}`;

  const hasInvoice = Boolean(
    order.billingInvoiceNumber || order.billingInvoiceUrl
  );

  // Evaluate reservedUntil strictly on the client after mount so expired reservations are never displayed as active.
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setNowMs(Date.now());
    });
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(timer);
    };
  }, []);

  const reservationInfo = React.useMemo(() => {
    if (!order.reservedUntil || nowMs === null) return null;
    const expiryMs = Date.parse(order.reservedUntil);
    if (!Number.isFinite(expiryMs)) return null;
    if (expiryMs <= nowMs) {
      return { active: false as const };
    }
    const formattedTime = new Date(expiryMs).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });
    return { active: true as const, formattedTime };
  }, [order.reservedUntil, nowMs]);

  const stateConfig = {
    payment_successful: {
      icon: CheckCircle2,
      iconWrapClass: "bg-emerald-50 border-emerald-200",
      iconClass: "text-emerald-700",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      badgeText: "Confirmed",
      title: "Payment successful",
      subtitle:
        "Your payment is confirmed and your order is being prepared.",
    },
    order_placed: {
      icon: PackageCheck,
      iconWrapClass: "bg-emerald-50 border-emerald-200",
      iconClass: "text-emerald-700",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      badgeText: "Confirmed (COD)",
      title: "Order successfully placed",
      subtitle:
        "Your Cash on Delivery order has been placed. Pay by cash or UPI when your order arrives.",
    },
    payment_pending: {
      icon: Clock,
      iconWrapClass: "bg-amber-50 border-amber-200",
      iconClass: "text-amber-700",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      badgeText: "Payment pending",
      title: "Payment pending",
      subtitle:
        "Your order has been recorded and is awaiting payment confirmation.",
    },
    payment_failed: {
      icon: AlertCircle,
      iconWrapClass: "bg-red-50 border-red-200",
      iconClass: "text-red-700",
      badgeClass: "bg-red-50 text-red-800 border-red-200",
      badgeText: "Payment failed",
      title: "Payment failed",
      subtitle:
        "Your payment did not complete. Any temporary stock hold has been released.",
    },
    payment_cancelled: {
      icon: XCircle,
      iconWrapClass: "bg-[#F7F8FA] border-[#111C28]/15",
      iconClass: "text-[#475569]",
      badgeClass: "bg-[#F7F8FA] text-[#475569] border-[#111C28]/15",
      badgeText: "Cancelled",
      title: "Payment cancelled",
      subtitle: "This order has been cancelled and no payment was collected.",
    },
  }[visualState];

  const Icon = stateConfig.icon;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="rounded-2xl border border-[#111C28]/12 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${stateConfig.iconWrapClass}`}
            >
              <Icon className={`w-5 h-5 ${stateConfig.iconClass}`} />
            </div>
            <div className="space-y-1">
              <p className="text-[12.5px] font-medium text-[#475569]">
                Order reference:{" "}
                <span className="font-semibold text-[#111C28] tabular-nums">
                  {order.orderNumber}
                </span>
              </p>
              <h1
                className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] leading-tight text-[#111C28]"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                {stateConfig.title}
              </h1>
              <p className="text-[13.5px] text-[#475569] max-w-xl">
                {stateConfig.subtitle}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center px-3 py-1 rounded-full border text-[12px] font-semibold shrink-0 ${stateConfig.badgeClass}`}
          >
            {stateConfig.badgeText}
          </span>
        </div>

        {/* Pending Payment Info */}
        {visualState === "payment_pending" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-[13px] text-amber-950">
            <div className="flex items-start gap-2.5">
              <Info
                size={16}
                className="text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold text-[#111C28]">
                  Awaiting payment confirmation
                </p>
                <p className="text-[#475569]">
                  No payment has been charged for this{" "}
                  <span className="font-medium text-[#111C28]">
                    {order.paymentMethod.toUpperCase()}
                  </span>{" "}
                  order.
                  {reservationInfo?.active && (
                    <>
                      {" "}
                      Items are held until{" "}
                      <span className="font-medium text-[#111C28] tabular-nums">
                        {reservationInfo.formattedTime}
                      </span>
                      .
                    </>
                  )}
                  {reservationInfo && !reservationInfo.active && (
                    <> The temporary stock reservation window has expired.</>
                  )}
                </p>
              </div>
            </div>

            <div>
              <button
                type="button"
                disabled={refreshingStatus}
                onClick={onRefreshStatus}
                className="min-h-[40px] px-4 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[12.5px] font-semibold text-[#111C28] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  size={13}
                  className={refreshingStatus ? "animate-spin" : ""}
                />
                <span>
                  {refreshingStatus ? "Checking status..." : "Refresh status"}
                </span>
              </button>
            </div>
          </div>
        )}

        {statusError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] font-medium text-red-700"
          >
            {statusError}
          </div>
        )}

        {billingNotices.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-1 text-[12.5px] text-amber-950">
            {billingNotices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
          </div>
        )}

        {/* Order Metadata & Shipping Snapshot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#111C28]/10 text-[13px]">
          <div className="rounded-xl border border-[#111C28]/10 bg-[#F7F8FA] p-4 space-y-1.5">
            <h2 className="text-[12.5px] font-semibold text-[#111C28]">
              Payment details
            </h2>
            <div className="flex justify-between gap-2">
              <span className="text-[#475569]">Method</span>
              <span className="font-semibold text-[#111C28]">
                {order.paymentMethod === "cod"
                  ? "Cash on Delivery"
                  : order.paymentMethod.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#475569]">Payment status</span>
              <span className="font-semibold text-[#111C28]">
                {order.paymentMethod === "cod" &&
                order.paymentStatus === "pending"
                  ? "Pay on delivery"
                  : formatStatusLabel(order.paymentStatus)}
              </span>
            </div>
            {order.paymentMethod === "cod" &&
              reservationInfo?.active && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#475569]">Stock reserved</span>
                  <span className="font-medium text-[#111C28] tabular-nums">
                    Confirmed
                  </span>
                </div>
              )}
          </div>

          {order.shippingAddress && (
            <div className="rounded-xl border border-[#111C28]/10 bg-[#F7F8FA] p-4 space-y-1">
              <h2 className="text-[12.5px] font-semibold text-[#111C28]">
                Delivery address
              </h2>
              <p className="font-medium text-[#111C28]">
                {order.shippingAddress.fullName}
              </p>
              <p className="text-[#475569]">
                {order.shippingAddress.line1}
                {order.shippingAddress.line2
                  ? `, ${order.shippingAddress.line2}`
                  : ""}
              </p>
              <p className="text-[#475569]">
                {order.shippingAddress.city}, {order.shippingAddress.state} –{" "}
                {order.shippingAddress.pincode}
              </p>
              <p className="text-[#475569] tabular-nums">
                Phone: {order.shippingAddress.phone}
              </p>
              {order.shippingAddress.gstin && (
                <p className="text-[12px] text-[#475569] tabular-nums">
                  GSTIN: {order.shippingAddress.gstin}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Itemized Breakdown */}
        {order.items && order.items.length > 0 && (
          <div className="rounded-xl border border-[#111C28]/10 bg-[#F7F8FA] p-4 space-y-3">
            <h2 className="text-[13px] font-semibold text-[#111C28]">
              Order summary
            </h2>
            <div className="space-y-2.5 text-[13px]">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="pb-2.5 border-b border-[#111C28]/8 last:border-b-0 last:pb-0 space-y-0.5"
                >
                  <div className="flex justify-between gap-3">
                    <span className="text-[#111C28] font-medium">
                      {item.productName} ({item.variantLabel}) × {item.quantity}
                    </span>
                    <span className="font-semibold text-[#111C28] tabular-nums shrink-0">
                      {formatINR(Math.round(item.totalPaise / 100))}
                    </span>
                  </div>
                  {item.customizationJson && (
                    <p className="text-[12px] text-[#475569]">
                      Custom stringing: {item.customizationJson.stringName} ·{" "}
                      {item.customizationJson.tensionLbs} lbs · Service{" "}
                      {item.customizationJson.stringingChargePaise === 0
                        ? "Free"
                        : formatINR(
                            Math.round(
                              item.customizationJson.stringingChargePaise / 100
                            )
                          )}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2.5 border-t border-[#111C28]/10 space-y-1.5 text-[13px]">
              {order.discountPaise > 0 && (
                <div className="flex justify-between gap-2 text-emerald-700">
                  <span>Coupon discount</span>
                  <span className="font-semibold tabular-nums">
                    -{formatINR(Math.round(order.discountPaise / 100))}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#475569]">Shipping</span>
                <span className="font-semibold text-[#111C28] tabular-nums">
                  {order.shippingPaise === 0
                    ? "Free"
                    : formatINR(Math.round(order.shippingPaise / 100))}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-[15.5px] font-bold text-[#111C28] pt-1.5 border-t border-[#111C28]/10">
                <span>Total amount</span>
                <span className="tabular-nums">
                  {formatINR(Math.round(order.totalPaise / 100))}
                </span>
              </div>
              <p className="text-[11.5px] text-[#64748B] tabular-nums">
                Includes {formatINR(Math.round(order.gstPaise / 100))} in GST
              </p>
            </div>
          </div>
        )}

        {/* Primary Confirmation Actions */}
        <div className="flex flex-wrap gap-3 pt-1">
          {(visualState === "payment_failed" ||
            visualState === "payment_cancelled") && (
            <button
              type="button"
              onClick={onReturnToCheckout}
              className="min-h-[44px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold cursor-pointer transition-colors"
            >
              Try checkout again
            </button>
          )}
          <Link
            href={trackHref}
            className={`min-h-[44px] px-5 rounded-xl text-[13.5px] font-semibold inline-flex items-center transition-colors ${
              visualState === "payment_failed" ||
              visualState === "payment_cancelled"
                ? "border border-[#111C28]/20 bg-white text-[#111C28] hover:border-[#111C28]"
                : "bg-[#162332] hover:bg-[#111C28] text-white"
            }`}
          >
            {hasInvoice ? "Track order & invoice" : "Track order"}
          </Link>
          <Link
            href="/search"
            className="min-h-[44px] px-5 rounded-xl border border-[#111C28]/20 bg-white text-[#111C28] hover:border-[#111C28] text-[13.5px] font-semibold inline-flex items-center transition-colors"
          >
            Continue shopping
          </Link>
        </div>
      </section>
    </div>
  );
}
