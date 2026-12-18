"use client";

import React from "react";
import { Check, Download, Package, RotateCcw, Truck } from "lucide-react";
import { formatINR } from "@/data/products";

export interface CustomerOrderDetail {
  id: string;
  orderNumber: string;
  customerName?: string;
  customerEmail?: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalPaise: number;
  gstPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
  billingInvoiceNumber: string | null;
  invoiceAvailable?: boolean;
  canCancel?: boolean;
  cancelMode?: "immediate" | "request" | null;
  canReturn?: boolean;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl?: string | null;
  shipmentStatus?: string | null;
  createdAt?: string;
  cancellation?: {
    status: string;
    reason: string;
    refundRequired: boolean;
    refundStatus: string;
    refundAmountPaise: number;
  } | null;
  timeline?: Array<{
    id: string;
    eventType: string;
    status: string | null;
    actorName: string;
    note: string;
    createdAt: string;
  }>;
  shippingAddress: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
    gstin?: string;
  };
  items: Array<{
    id: string;
    sku: string;
    productName: string;
    variantLabel: string;
    hsnCode: string;
    gstRateBps: number;
    quantity: number;
    totalPaise: number;
  }>;
  returns: Array<{
    id: string;
    returnNumber?: string | null;
    reason: string;
    status: string;
    refundStatus?: string;
    refundAmountPaise?: number;
    refundedPaise?: number;
    createdAt: string;
  }>;
  creditNotes?: Array<{
    id: string;
    creditNoteNumber: string;
    amountPaise: number;
    gstPaise: number;
    reason: string;
    issuedAt: string;
  }>;
}

const TRACKING_STAGES = [
  {
    key: "confirmed",
    label: "Order Confirmed",
    detail: "Order placed & payment/stock verified",
  },
  {
    key: "processing",
    label: "Processing & Packed",
    detail: "Invoiced, packed & prepared for dispatch",
  },
  {
    key: "shipped",
    label: "Shipped & In Transit",
    detail: "Handed to courier partner for transit",
  },
  {
    key: "delivered",
    label: "Delivered",
    detail: "Delivered to destination PIN code",
  },
] as const;

function getCompletedStageIndex(status: string): number {
  switch (status) {
    case "placed":
    case "paid":
    case "confirmed":
      return 0;
    case "processing":
    case "invoiced":
    case "packed":
    case "ready_for_dispatch":
      return 1;
    case "shipped":
    case "out_for_delivery":
      return 2;
    case "delivered":
    case "return_requested":
    case "returned":
      return 3;
    default:
      return -1;
  }
}

export function OrderTrackingView({
  order,
  allowInvoiceDownload = false,
  onSubmitReturn,
  returnReason,
  onChangeReturnReason,
  returnFeedback,
  onSubmitCancel,
  cancelReason,
  onChangeCancelReason,
  cancelFeedback,
}: {
  order: CustomerOrderDetail;
  allowInvoiceDownload?: boolean;
  onSubmitReturn?: (e: React.FormEvent, orderNumber: string) => void;
  returnReason?: string;
  onChangeReturnReason?: (val: string) => void;
  returnFeedback?: string | null;
  onSubmitCancel?: (e: React.FormEvent, order: CustomerOrderDetail) => void;
  cancelReason?: string;
  onChangeCancelReason?: (val: string) => void;
  cancelFeedback?: string | null;
}) {
  const stageIdx = getCompletedStageIndex(order.status);
  const isException =
    order.status === "pending_payment" ||
    order.status === "cancelled" ||
    order.status === "payment_failed" ||
    order.status === "return_requested" ||
    order.status === "returned";

  return (
    <div className="border border-black rounded-[24px] p-6 sm:p-8 space-y-6 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/15 pb-5">
        <div>
          <span className="type-label text-black/55 block mb-1">
            ORDER {order.orderNumber}
            {order.createdAt
              ? ` · ${new Date(order.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}`
              : ""}
          </span>
          <h3 className="font-semibold text-xl uppercase text-black">
            {order.status.replaceAll("_", " ")}
          </h3>
          {order.courierName && (
            <p className="text-xs font-mono text-black/75 mt-1 inline-flex flex-wrap items-center gap-1.5">
              <Truck size={13} />
              <span>
                {order.courierName} · Tracking{" "}
                {order.trackingNumber || "Assigned at dispatch"}
              </span>
              {order.trackingUrl && (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-black"
                >
                  Open Carrier Tracking ↗
                </a>
              )}
            </p>
          )}
        </div>

        <div className="text-left sm:text-right font-mono text-xs space-y-1">
          <div className="font-semibold text-base text-black">
            {formatINR(Math.round(order.totalPaise / 100))}
          </div>
          <div className="text-black/60 uppercase">
            {order.paymentMethod} · Payment {order.paymentStatus}
          </div>
          {order.billingInvoiceNumber && (
            <div className="text-black/60">
              GST Invoice: {order.billingInvoiceNumber}
            </div>
          )}
          {allowInvoiceDownload && (order.invoiceAvailable ?? true) && (
            <div className="pt-1.5">
              <a
                href={`/api/customer/orders/${encodeURIComponent(order.id)}/invoice`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-black text-black hover:bg-black hover:text-white transition-colors type-label"
              >
                <Download size={12} />
                <span>Download Tax Invoice</span>
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Supported Backend Tracking Timeline */}
      {isException ? (
        <div className="rounded-2xl border border-black/20 bg-black/[0.03] p-4 flex items-center gap-3 text-xs font-mono text-black">
          <RotateCcw size={15} className="shrink-0" />
          <span>
            Current backend order state:{" "}
            <strong className="uppercase">
              {order.status.replaceAll("_", " ")}
            </strong>
            .
          </span>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="type-label text-black/55">Delivery Progress</p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {TRACKING_STAGES.map((stage, idx) => {
              const reached = stageIdx >= idx;
              return (
                <div
                  key={stage.key}
                  className={`rounded-2xl border p-4 space-y-1.5 ${
                    reached
                      ? "border-black bg-black text-white"
                      : "border-black/15 bg-black/[0.02] text-black/55"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase">
                      Step 0{idx + 1}
                    </span>
                    {reached ? <Check size={13} /> : <Package size={13} />}
                  </div>
                  <div className="text-xs font-semibold">{stage.label}</div>
                  <div
                    className={`text-[11px] leading-snug ${
                      reached ? "text-white/75" : "text-black/45"
                    }`}
                  >
                    {stage.detail}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] font-mono text-black/50">
            Status reflects real store order stages (Confirmed, Processing/Packed,
            Shipped, Delivered). Dedicated courier out-for-delivery scans display
            via your tracking number once shipped.
          </p>
        </div>
      )}

      {/* Items & Shipping Address */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <div className="space-y-2">
          <span className="type-label text-black/60 block">Items</span>
          <div className="divide-y divide-black/10 border border-black/15 rounded-2xl overflow-hidden text-xs font-mono">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="px-4 py-3 flex items-center justify-between gap-3 bg-white"
              >
                <div>
                  <div className="font-semibold text-black">
                    {item.productName} × {item.quantity}
                  </div>
                  <div className="text-black/55">
                    {item.variantLabel} · HSN {item.hsnCode}
                  </div>
                </div>
                <span className="font-semibold text-black shrink-0">
                  {formatINR(Math.round(item.totalPaise / 100))}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="type-label text-black/60 block">
            Shipping Address
          </span>
          <div className="border border-black/15 rounded-2xl p-4 text-xs font-mono text-black/75 space-y-1">
            {order.customerName && (
              <div className="font-semibold text-black">{order.customerName}</div>
            )}
            <div>{order.shippingAddress.line1}</div>
            <div>
              {order.shippingAddress.city}, {order.shippingAddress.state} —{" "}
              {order.shippingAddress.pincode}
            </div>
            {order.shippingAddress.gstin && (
              <div className="pt-1">GSTIN: {order.shippingAddress.gstin}</div>
            )}
          </div>
        </div>
      </div>

      {/* Real Order Timeline Events */}
      {order.timeline && order.timeline.length > 0 && (
        <div className="border-t border-black/15 pt-4 space-y-2 text-xs font-mono">
          <span className="type-label text-black/60 block">Order Timeline</span>
          <div className="space-y-2">
            {order.timeline.map((ev) => (
              <div
                key={ev.id}
                className="border border-black/10 rounded-xl px-3.5 py-2.5 flex flex-wrap justify-between gap-2 bg-black/[0.015]"
              >
                <span>{ev.note}</span>
                <span className="text-black/55">
                  {new Date(ev.createdAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cancellation Status */}
      {order.cancellation && (
        <div className="border-t border-black/15 pt-4 space-y-1 text-xs font-mono">
          <span className="type-label text-black/60 block">Cancellation &amp; Refund</span>
          <div className="border border-black/15 rounded-xl p-3 space-y-1">
            <div>
              Status: <strong className="uppercase">{order.cancellation.status}</strong> ·{" "}
              {order.cancellation.reason}
            </div>
            {order.cancellation.refundRequired && (
              <div className="text-black/75">
                Refund status: <strong className="uppercase">{order.cancellation.refundStatus.replaceAll("_", " ")}</strong> (
                {formatINR(Math.round(order.cancellation.refundAmountPaise / 100))})
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Cancellation / Request (when eligible) */}
      {onSubmitCancel &&
        onChangeCancelReason &&
        (order.canCancel ??
          ["pending_payment", "placed", "paid", "confirmed", "processing", "invoiced", "packed", "ready_for_dispatch"].includes(order.status)) &&
        !order.cancellation && (
          <form
            onSubmit={(e) => onSubmitCancel(e, order)}
            className="border-t border-black/15 pt-4 space-y-2.5"
          >
            <label className="type-label block text-black/70">
              {order.cancelMode === "request"
                ? "Request Order Cancellation (Team Approval)"
                : "Cancel Order Before Dispatch"}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                value={cancelReason ?? ""}
                onChange={(e) => onChangeCancelReason(e.target.value)}
                placeholder="Reason for cancellation (e.g. Ordered wrong grip size)"
                className="flex-1 min-w-[220px] border border-black/30 rounded-full px-4 py-2 text-xs font-mono focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
              >
                {order.cancelMode === "request" ? "Request Cancellation" : "Cancel Order"}
              </button>
            </div>
            {cancelFeedback && (
              <p className="text-xs font-mono text-black/75">{cancelFeedback}</p>
            )}
          </form>
        )}

      {/* Existing Return Requests & Credit Notes */}
      {order.returns.length > 0 && (
        <div className="border-t border-black/15 pt-4 space-y-2 text-xs font-mono">
          <span className="type-label text-black/60 block">Return &amp; Refund History</span>
          {order.returns.map((ret) => (
            <div
              key={ret.id}
              className="border border-black/15 rounded-xl p-3 flex flex-wrap justify-between gap-2"
            >
              <span>
                {ret.returnNumber ? `${ret.returnNumber} · ` : ""}
                {ret.reason}
              </span>
              <span className="uppercase font-semibold">
                {ret.status.replaceAll("_", " ")}
                {ret.refundStatus && ret.refundStatus !== "not_applicable"
                  ? ` · Refund: ${ret.refundStatus.replaceAll("_", " ")}`
                  : ""}
              </span>
            </div>
          ))}
        </div>
      )}

      {order.creditNotes && order.creditNotes.length > 0 && (
        <div className="border-t border-black/15 pt-4 space-y-2 text-xs font-mono">
          <span className="type-label text-black/60 block">GST Credit Notes</span>
          {order.creditNotes.map((cn) => (
            <div
              key={cn.id}
              className="border border-black/15 rounded-xl p-3 flex flex-wrap justify-between gap-2"
            >
              <span>
                {cn.creditNoteNumber} · {cn.reason}
              </span>
              <span className="font-semibold">
                {formatINR(Math.round(cn.amountPaise / 100))}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Return Submission (when eligible) */}
      {onSubmitReturn &&
        onChangeReturnReason &&
        ["delivered", "shipped", "invoiced"].includes(order.status) &&
        order.returns.length === 0 && (
          <form
            onSubmit={(e) => onSubmitReturn(e, order.orderNumber)}
            className="border-t border-black/15 pt-4 space-y-2.5"
          >
            <label className="type-label block text-black/70">
              Request 7-Day Return / Replacement
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                value={returnReason ?? ""}
                onChange={(e) => onChangeReturnReason(e.target.value)}
                placeholder="Reason (e.g. Size exchange needed, unused)"
                className="flex-1 min-w-[220px] border border-black/30 rounded-full px-4 py-2 text-xs font-mono focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
              >
                Submit Return
              </button>
            </div>
            {returnFeedback && (
              <p className="text-xs font-mono text-black/75">{returnFeedback}</p>
            )}
          </form>
        )}
    </div>
  );
}
