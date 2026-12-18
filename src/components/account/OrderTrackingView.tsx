"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Check, Download, Package, RotateCcw, ShoppingCart, Truck } from "lucide-react";
import { formatINR } from "@/data/products";
import type { OrderItemCustomizationSnapshot } from "@/db/schema";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { resolveOrderItemVisual } from "@/components/account/AccountOverviewPanel";
import { validateOrderItemForBuyAgain } from "@/lib/buyAgain";
import { useMotionContext } from "@/providers/MotionProvider";
import type { FilterableProduct } from "@/lib/collectionFilter";
import { ReturnRequestForm } from "./ReturnRequestForm";
import { ReturnStatusTimeline } from "./ReturnStatusTimeline";
import { ReturnHistoryList } from "./ReturnHistoryList";
import { RefundInformationCard } from "./RefundInformationCard";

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
  courierName: string | null;
  trackingNumber: string | null;
  createdAt?: string;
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
    customization?: OrderItemCustomizationSnapshot | null;
  }>;
  returns: Array<{
    id: string;
    reason: string;
    status: string;
    refundAmountPaise: number;
    createdAt: string;
    updatedAt?: string;
    adminNote?: string | null;
  }>;
}

const TRACKING_STAGES = [
  {
    key: "confirmed",
    label: "Order confirmed",
    detail: "Your order has been placed and verified",
  },
  {
    key: "processing",
    label: "Preparing",
    detail: "Packed and ready to ship",
  },
  {
    key: "shipped",
    label: "Shipped",
    detail: "On the way to you",
  },
  {
    key: "delivered",
    label: "Delivered",
    detail: "Order complete",
  },
] as const;

function getCompletedStageIndex(status: string): number {
  switch (status) {
    case "pending_payment":
      return -1;
    case "paid":
      return 0;
    case "invoiced":
    case "packed":
      return 1;
    case "shipped":
      return 2;
    case "delivered":
    case "return_requested":
      return 3;
    default:
      return -1;
  }
}

export function OrderTrackingView({
  order,
  allowInvoiceDownload = false,
  liveProducts = [],
  onOrderUpdated,
}: {
  order: CustomerOrderDetail;
  allowInvoiceDownload?: boolean;
  liveProducts?: FilterableProduct[];
  onOrderUpdated?: () => void;
}) {
  const { addToBag } = useMotionContext();
  const [buyAgainStates, setBuyAgainStates] = useState<
    Record<string, { loading: boolean; success: boolean; error: string | null }>
  >({});

  const handleBuyAgain = async (item: CustomerOrderDetail["items"][0]) => {
    setBuyAgainStates((prev) => ({
      ...prev,
      [item.id]: { loading: true, success: false, error: null },
    }));

    const validation = validateOrderItemForBuyAgain(item, liveProducts);

    if (!validation.isValid || !validation.variant) {
      setBuyAgainStates((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          success: false,
          error: validation.reason || "Product unavailable",
        },
      }));
      return;
    }

    const matchedProduct = liveProducts.find(
      (p) =>
        p.variants.some((v) => v.sku === item.sku) ||
        p.name.toLowerCase() === item.productName.toLowerCase()
    );
    const matchedLiveVariant = matchedProduct?.variants.find(
      (v) => v.sku === validation.variant!.sku
    );
    const visual = resolveOrderItemVisual(item.sku, item.productName, liveProducts);

    const racketPriceInr = Math.round(validation.variant.pricePaise / 100);
    let unitPriceInr = racketPriceInr;
    let customStringingPayload:
      | {
          mode: "custom";
          stringSlug: string;
          stringVariantId?: string;
          stringSku?: string;
          stringName: string;
          stringGauge?: string;
          stringPrice: number;
          tensionLbs: number | null;
          serviceCharge: number | null;
        }
      | undefined;

    if (item.customization?.mode === "custom") {
      const stringProd = liveProducts.find(
        (p) => p.id === item.customization?.stringProductId
      );
      const stringVar = stringProd?.variants.find(
        (v) => v.id === item.customization?.stringVariantId
      );
      if (stringProd && (!stringProd.inStock || (stringVar && !stringVar.inStock))) {
        setBuyAgainStates((prev) => ({
          ...prev,
          [item.id]: {
            loading: false,
            success: false,
            error: `Selected string (${item.customization?.stringName}) is out of stock.`,
          },
        }));
        return;
      }
      const stringPriceInr = Math.round(
        (stringVar?.pricePaise ?? stringProd?.pricePaise ?? 0) / 100
      );
      unitPriceInr = racketPriceInr + stringPriceInr;
      customStringingPayload = {
        mode: "custom",
        stringSlug: stringProd?.slug ?? "",
        stringVariantId: item.customization.stringVariantId,
        stringSku: stringVar?.sku,
        stringName: item.customization.stringName,
        stringGauge: stringProd?.specs.weight,
        stringPrice: stringPriceInr,
        tensionLbs: item.customization.tensionLbs,
        serviceCharge: null,
      };
    }

    const parts = item.variantLabel.split("·").map((s) => s.trim());
    const resolvedColour =
      matchedLiveVariant?.colourName || parts[0] || "Standard";
    const resolvedSize =
      matchedLiveVariant?.sizeLabel || parts[1] || "Standard";

    addToBag({
      slug: matchedProduct?.slug ?? visual.staticProduct?.slug ?? item.sku,
      variantId: validation.variant.id,
      sku: validation.variant.sku,
      category: matchedProduct?.category ?? visual.staticProduct?.category,
      name: matchedProduct?.name ?? item.productName,
      brand: matchedProduct?.brand ?? visual.staticProduct?.brand ?? "Yonex",
      price: unitPriceInr,
      racketPrice: racketPriceInr,
      image:
        (visual.image && !visual.image.includes("placeholder")
          ? visual.image
          : "") ||
        matchedProduct?.images[0] ||
        "",
      size: resolvedSize,
      colour: resolvedColour,
      quantity: Math.max(1, item.quantity),
      ...(customStringingPayload ? { stringing: customStringingPayload } : {}),
    });

    setBuyAgainStates((prev) => ({
      ...prev,
      [item.id]: { loading: false, success: true, error: null },
    }));
    window.setTimeout(() => {
      setBuyAgainStates((prev) => ({
        ...prev,
        [item.id]: { loading: false, success: false, error: null },
      }));
    }, 2800);
  };
  const stageIdx = getCompletedStageIndex(order.status);
  const isException =
    order.status === "cancelled" ||
    order.status === "payment_failed" ||
    order.status === "return_requested";

  // Helper function to get customer-friendly payment status
  const getPaymentStatusLabel = (): string => {
    if (order.paymentMethod === "cod") {
      return "Payable on delivery";
    }
    return order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1);
  };

  // Helper function to format order status for display
  const getOrderStatusLabel = (): string => {
    const status = order.status.replaceAll("_", " ");
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div className="border border-black/12 rounded-2xl p-6 sm:p-8 space-y-6 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/10 pb-6">
        {/* Left: Order reference and status */}
        <div className="space-y-3">
          <div className="space-y-1">
            <div className="text-sm font-mono text-black/50">
              Order {order.orderNumber}
              {order.createdAt
                ? ` · ${new Date(order.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}`
                : ""}
            </div>
            <h2
              className="text-lg font-semibold text-black"
              style={{
                fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
              }}
            >
              {getOrderStatusLabel()}
            </h2>
          </div>

          {order.courierName && (
            <p className="text-sm text-black/60 inline-flex items-center gap-1.5">
              <Truck size={14} />
              <span>
                {order.courierName} · {order.trackingNumber ? `Tracking ${order.trackingNumber}` : "Tracking assigned at dispatch"}
              </span>
            </p>
          )}
        </div>

        {/* Right: Total, payment status, invoice */}
        <div className="text-left sm:text-right space-y-2.5">
          <div>
            <div className="text-sm text-black/50 font-mono">Order total</div>
            <div className="text-xl font-bold text-black">
              {formatINR(Math.round(order.totalPaise / 100))}
            </div>
          </div>
          <div className="space-y-1 text-sm">
            <div className="font-mono text-black/60">
              {order.paymentMethod.toUpperCase()}
            </div>
            <div className="text-black/70">
              {getPaymentStatusLabel()}
            </div>
            {order.billingInvoiceNumber && (
              <div className="text-black/50 font-mono text-xs">
                Invoice: {order.billingInvoiceNumber}
              </div>
            )}
          </div>
          {allowInvoiceDownload && (
            <div className="pt-1">
              <a
                href={`/api/customer/orders/${encodeURIComponent(order.id)}/invoice`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-black/20 text-black hover:bg-black/5 transition-colors text-xs font-semibold"
              >
                <Download size={12} />
                <span>Download invoice</span>
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Delivery Progress */}
      {!isException ? (
        <div className="space-y-4">
          <h3
            className="text-sm font-semibold text-black"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Delivery progress
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {TRACKING_STAGES.map((stage, idx) => {
              const reached = stageIdx >= idx;
              const isCurrent = stageIdx === idx;

              return (
                <div
                  key={stage.key}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    isCurrent
                      ? "border-black/20 bg-blue-50"
                      : reached
                      ? "border-black/15 bg-black/[0.02]"
                      : "border-black/10 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-[11px] font-mono text-black/40">
                      Step {idx + 1} of 4
                    </span>
                    <span
                      className={`${
                        reached ? "text-emerald-600" : isCurrent ? "text-black/40" : "text-black/20"
                      }`}
                    >
                      {reached ? <Check size={14} /> : <Package size={14} />}
                    </span>
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      isCurrent || reached ? "text-black" : "text-black/40"
                    }`}
                  >
                    {stage.label}
                  </div>
                  <div
                    className={`text-xs leading-relaxed ${
                      isCurrent || reached ? "text-black/60" : "text-black/30"
                    }`}
                  >
                    {stage.detail}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-black/15 bg-black/[0.02] p-4 flex items-start gap-3 text-sm font-mono text-black/60">
          <RotateCcw size={16} className="shrink-0 mt-0.5" />
          <span>
            Order status: <strong className="text-black">{getOrderStatusLabel()}</strong>
          </span>
        </div>
      )}

      {/* Items & Shipping Address */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3
            className="text-sm font-semibold text-black"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Items ordered
          </h3>
          <div className="divide-y divide-black/8 border border-black/12 rounded-xl overflow-hidden">
            {order.items.map((item) => {
              const buyAgainState = buyAgainStates[item.id] || {
                loading: false,
                success: false,
                error: null,
              };

              return (
                <div
                  key={item.id}
                  className="px-4 py-4 flex flex-col sm:flex-row gap-4 bg-white hover:bg-black/[0.01] transition-colors"
                >
                  {/* Product thumbnail */}
                  <div className="w-16 h-16 rounded-lg bg-black/5 border border-black/10 p-1.5 flex items-center justify-center shrink-0 self-start">
                    {(() => {
                      const visual = resolveOrderItemVisual(item.sku, item.productName, liveProducts);
                      if (visual.image && !visual.image.includes("placeholder")) {
                        return (
                          <Image
                            src={visual.image}
                            alt={item.productName}
                            width={64}
                            height={64}
                            className="w-full h-full object-contain"
                            sizes="64px"
                          />
                        );
                      } else if (visual.staticProduct) {
                        return (
                          <AccessoryArtwork
                            product={visual.staticProduct}
                            className="max-h-full max-w-full"
                          />
                        );
                      } else {
                        return <Package size={20} className="text-black/40" />;
                      }
                    })()}
                  </div>

                  {/* Product info */}
                  <div className="flex-1 space-y-2">
                    <div>
                      <div className="font-semibold text-black text-sm">
                        {item.productName}
                      </div>
                      <div className="text-xs text-black/60 mt-0.5">
                        {item.variantLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-black bg-black/5 px-2 py-1 rounded">
                        Qty: {item.quantity}
                      </span>
                      <span className="text-xs text-black/50">·</span>
                      <span className="text-xs text-black/50 font-mono">
                        {formatINR(Math.round(item.totalPaise / 100))}
                      </span>
                    </div>
                    {item.customization && (
                      <div className="text-xs text-black/60 bg-blue-50 border border-blue-100 px-2 py-1.5 rounded">
                        <strong>Custom stringing:</strong> {item.customization.stringName} at{" "}
                        {item.customization.tensionLbs} lbs
                      </div>
                    )}
                  </div>

                  {/* Buy again button */}
                  <div className="flex-shrink-0 flex flex-col items-end justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBuyAgain(item)}
                      disabled={buyAgainState.loading}
                      className={`text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                        buyAgainState.success
                          ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                          : buyAgainState.error
                          ? "bg-red-100 text-red-700 border border-red-200"
                          : "bg-black text-white border border-black hover:bg-black/85"
                      } ${buyAgainState.loading ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      {buyAgainState.success ? (
                        <>
                          <Check size={13} />
                          <span>Added to bag</span>
                        </>
                      ) : buyAgainState.loading ? (
                        <>
                          <span className="inline-block animate-spin text-sm">⟳</span>
                          <span>Adding…</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart size={13} />
                          <span>Buy again</span>
                        </>
                      )}
                    </button>
                    {buyAgainState.error && (
                      <p role="alert" className="text-[11.5px] text-red-700 text-right max-w-[200px]">
                        {buyAgainState.error}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h3
            className="text-sm font-semibold text-black"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Shipping address
          </h3>
          <div className="border border-black/12 rounded-xl p-4 text-sm space-y-2 bg-black/[0.01]">
            {order.customerName && (
              <div className="font-semibold text-black">{order.customerName}</div>
            )}
            <div className="text-black/70 leading-relaxed">
              <div>{order.shippingAddress.line1}</div>
              <div>
                {order.shippingAddress.city}, {order.shippingAddress.state}
              </div>
              <div className="font-mono">{order.shippingAddress.pincode}</div>
            </div>
            {order.shippingAddress.gstin && (
              <div className="text-xs font-mono text-black/50 pt-2 border-t border-black/10">
                GSTIN: {order.shippingAddress.gstin}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Financial Breakdown */}
      <div className="border-t border-black/10 pt-5 space-y-3">
        <h3
          className="text-sm font-semibold text-black"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          Cost breakdown
        </h3>
        <div className="border border-black/12 rounded-xl p-4 text-sm space-y-2.5 bg-black/[0.01]">
          <div className="flex justify-between">
            <span className="text-black/60">Subtotal (before GST)</span>
            <span className="font-semibold text-black">
              {formatINR(Math.round(order.subtotalPaise / 100))}
            </span>
          </div>
          {order.discountPaise > 0 && (
            <div className="flex justify-between">
              <span className="text-black/60">Discount</span>
              <span className="font-semibold text-black">
                −{formatINR(Math.round(order.discountPaise / 100))}
              </span>
            </div>
          )}
          {order.shippingPaise > 0 && (
            <div className="flex justify-between">
              <span className="text-black/60">Shipping</span>
              <span className="font-semibold text-black">
                {formatINR(Math.round(order.shippingPaise / 100))}
              </span>
            </div>
          )}
          {order.shippingPaise === 0 && (
            <div className="flex justify-between">
              <span className="text-black/60">Shipping</span>
              <span className="font-semibold text-emerald-600">FREE</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-black/8">
            <span className="text-black/60">GST (included)</span>
            <span className="font-semibold text-black">
              {formatINR(Math.round(order.gstPaise / 100))}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-black/8">
            <span className="font-semibold text-black">Total</span>
            <span className="font-bold text-lg text-black">
              {formatINR(Math.round(order.totalPaise / 100))}
            </span>
          </div>
        </div>
      </div>

      {/* Existing Return Requests */}
      {order.returns.length > 0 && (
        <>
          <ReturnHistoryList
            returns={order.returns.map((ret) => ({
              id: ret.id,
              reason: ret.reason,
              status: ret.status as "requested" | "approved" | "rejected" | "refunded_restocked",
              refundAmountPaise: ret.refundAmountPaise,
              createdAt: ret.createdAt,
              updatedAt: ret.updatedAt,
              adminNote: ret.adminNote,
            }))}
            expandable={true}
          />

          {/* Show first return's status and refund info */}
          {order.returns[0] && (
            <>
              <ReturnStatusTimeline
                status={order.returns[0].status as "requested" | "approved" | "rejected" | "refunded_restocked"}
                createdAt={order.returns[0].createdAt}
                updatedAt={order.returns[0].updatedAt}
                adminNote={order.returns[0].adminNote}
                refundAmountPaise={
                  order.returns.find((r) => r.status === "refunded_restocked")
                    ?.refundAmountPaise || order.returns[0].refundAmountPaise || 0
                }
              />

              <RefundInformationCard
                returnRequest={{
                  id: order.returns[0].id,
                  status: order.returns[0].status as "requested" | "approved" | "rejected" | "refunded_restocked",
                  refundAmountPaise: order.returns[0].refundAmountPaise || order.totalPaise,
                  createdAt: order.returns[0].createdAt,
                  updatedAt: order.returns[0].updatedAt,
                }}
                orderTotalPaise={order.totalPaise}
                orderDiscountPaise={order.discountPaise}
              />
            </>
          )}
        </>
      )}

      {/* Return Submission (when eligible) */}
      {["delivered", "shipped", "invoiced"].includes(order.status) &&
        order.returns.length === 0 && (
          <>
            {/* Return Eligibility Info */}
            <div className="border-t border-black/15 pt-4">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2">
                <div className="text-[13px] font-semibold text-blue-900">
                  Return eligible
                </div>
                <p className="text-[12px] text-blue-800">
                  This order is eligible for a return. You have 7 days from delivery to
                  request a return. Items must be unused and in original condition.
                </p>
              </div>
            </div>

            <ReturnRequestForm
              order={order}
              onSubmitSuccess={() => {
                onOrderUpdated?.();
              }}
              onSubmitError={() => {}}
            />
          </>
        )}
    </div>
  );
}
