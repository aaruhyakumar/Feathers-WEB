"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";
import {
  type BagItemInput,
  getBagItemSignature,
} from "@/providers/MotionProvider";
import { formatINR, PRODUCTS } from "@/data/products";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import type {
  RevalidatedCartItem,
  RevalidatedCartSummary,
} from "@/lib/server/cart";
import type { StoredAppliedCoupon } from "@/lib/checkoutCoupon";

const STATIC_BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));

function getSummaryThumbClass(category?: string): string {
  if (category === "shoes" || category === "bags") {
    return "w-16 h-14";
  }
  if (category === "racquets") {
    return "w-14 h-[72px]";
  }
  return "w-14 h-16";
}

function buildPdpHref(slug: string, colour?: string, size?: string): string {
  const qs = new URLSearchParams();
  if (colour && colour !== "Standard") qs.set("colour", colour);
  if (size && size !== "Standard") qs.set("size", size);
  const str = qs.toString();
  return str ? `/products/${slug}?${str}` : `/products/${slug}`;
}

export interface CheckoutShippingOptions {
  serviceable?: boolean;
  codEnabled: boolean;
  codMaxOrderPaise: number;
  codEligibleForPincode: boolean;
  freeShippingThresholdPaise: number;
  defaultShippingPaise: number;
  estimatedDays: string | null;
}

interface CheckoutOrderSummaryProps {
  bagItems: BagItemInput[];
  revalidated: RevalidatedCartSummary | null;
  validating: boolean;
  options: CheckoutShippingOptions;
  pincodeChecked: boolean;
  appliedCoupon: StoredAppliedCoupon | null;
  couponInput: string;
  onCouponInputChange: (value: string) => void;
  couponApplying: boolean;
  couponMsg: { type: "ok" | "error"; text: string } | null;
  onApplyCoupon: () => void;
  onRemoveCoupon: () => void;
  originalMerchandisePaise: number;
  totalSavingsPaise: number;
  merchandiseSubtotalPaise: number;
  stringingTotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  grandTotalPaise: number;
  estimatedGstPaise: number;
  mobileExpanded: boolean;
  onToggleMobileExpanded: () => void;
}

export function CheckoutOrderSummary({
  bagItems,
  revalidated,
  validating,
  options,
  pincodeChecked,
  appliedCoupon,
  couponInput,
  onCouponInputChange,
  couponApplying,
  couponMsg,
  onApplyCoupon,
  onRemoveCoupon,
  originalMerchandisePaise,
  totalSavingsPaise,
  merchandiseSubtotalPaise,
  stringingTotalPaise,
  discountPaise,
  shippingPaise,
  grandTotalPaise,
  estimatedGstPaise,
  mobileExpanded,
  onToggleMobileExpanded,
}: CheckoutOrderSummaryProps) {
  const revalidatedByIndex = React.useMemo(() => {
    const map = new Map<number, RevalidatedCartItem>();
    if (revalidated?.items) {
      for (const item of revalidated.items) {
        map.set(item.index, item);
      }
    }
    return map;
  }, [revalidated]);

  const totalUnits = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  const summaryBody = (
    <div className="space-y-5">
      {/* Items List — natural document flow without nested scrolling */}
      <div className="space-y-3.5">
        {bagItems.map((item, idx) => {
          const rev = revalidatedByIndex.get(idx);
          const staticProd = STATIC_BY_SLUG.get(item.slug);
          const category = rev?.category ?? item.category ?? staticProd?.category;
          const displayName = rev?.name ?? item.name;
          const displayBrand = rev?.brand ?? item.brand ?? staticProd?.brand;
          const displayImage = rev?.image || item.image || staticProd?.front || "";
          const displaySize = rev?.size ?? item.size;
          const displayColour = rev?.colour ?? item.colour;
          const lineTotalInr = rev
            ? Math.round(rev.lineTotalPaise / 100)
            : item.price * item.quantity;
          const stringingInfo = rev?.stringing ?? item.stringing;
          const hasCustomStringing = stringingInfo?.mode === "custom";
          const pdpHref = buildPdpHref(item.slug, displayColour, displaySize);
          const variantBits = [
            displayColour && displayColour !== "Standard" ? displayColour : null,
            displaySize && displaySize !== "Standard" ? displaySize : null,
          ].filter(Boolean);

          return (
            <div
              key={`${getBagItemSignature(item)}::${idx}`}
              className="flex items-start gap-3 pb-3.5 border-b border-[#111C28]/10 last:border-b-0 last:pb-0"
            >
              <Link
                href={pdpHref}
                className={`relative shrink-0 rounded-xl bg-white border border-[#111C28]/10 flex items-center justify-center p-1.5 ${getSummaryThumbClass(
                  category
                )}`}
              >
                {displayImage && !displayImage.includes("placeholder") ? (
                  <Image
                    src={displayImage}
                    alt={displayName}
                    width={96}
                    height={96}
                    className="w-full h-full object-contain"
                    sizes="72px"
                  />
                ) : staticProd ? (
                  <AccessoryArtwork
                    product={staticProd}
                    className="max-h-full max-w-full"
                  />
                ) : (
                  <ShoppingBag
                    size={18}
                    className="text-[#475569]"
                    aria-hidden="true"
                  />
                )}
              </Link>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {displayBrand && (
                      <p className="text-[11px] font-medium text-[#475569] truncate">
                        {displayBrand}
                      </p>
                    )}
                    <Link
                      href={pdpHref}
                      className="text-[13px] font-semibold text-[#111C28] hover:underline underline-offset-2 line-clamp-2 leading-snug"
                    >
                      {displayName}
                    </Link>
                  </div>
                  <span className="text-[13.5px] font-semibold text-[#111C28] tabular-nums shrink-0">
                    {formatINR(lineTotalInr)}
                  </span>
                </div>

                <p className="text-[12px] text-[#475569]">
                  {variantBits.length > 0
                    ? `${variantBits.join(" · ")} · Qty ${item.quantity}`
                    : `Qty ${item.quantity}`}
                </p>

                {hasCustomStringing && stringingInfo && (
                  <div className="rounded-lg bg-white border border-[#111C28]/10 px-2.5 py-1.5 text-[11.5px] text-[#475569] space-y-0.5">
                    <p className="font-medium text-[#111C28]">
                      Custom stringing:{" "}
                      {stringingInfo.stringName ||
                        stringingInfo.stringSlug ||
                        "Configured"}
                      {stringingInfo.tensionLbs
                        ? ` · ${stringingInfo.tensionLbs} lbs`
                        : ""}
                    </p>
                    {rev?.stringing ? (
                      <p className="tabular-nums text-[11px]">
                        String{" "}
                        {formatINR(
                          Math.round(rev.stringing.stringPricePaise / 100)
                        )}
                        {" + "}
                        Service{" "}
                        {rev.stringing.serviceChargePaise === 0
                          ? "Free"
                          : formatINR(
                              Math.round(rev.stringing.serviceChargePaise / 100)
                            )}
                      </p>
                    ) : (
                      item.stringing &&
                      typeof item.stringing.stringPrice === "number" && (
                        <p className="tabular-nums text-[11px]">
                          String {formatINR(item.stringing.stringPrice)}
                          {" + "}
                          Service{" "}
                          {!item.stringing.serviceCharge
                            ? "Free"
                            : formatINR(item.stringing.serviceCharge)}
                        </p>
                      )
                    )}
                  </div>
                )}

                {rev?.issueMessage && (
                  <p className="text-[11.5px] font-medium text-red-700">
                    {rev.issueMessage}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Coupon Input / Active Badge */}
      <div className="pt-1 border-t border-[#111C28]/10 space-y-2">
        {appliedCoupon ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-900">
            <span className="inline-flex items-center gap-1.5 font-semibold min-w-0 truncate">
              <Tag size={13} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {appliedCoupon.code} (-
                {formatINR(Math.round(appliedCoupon.discountPaise / 100))})
              </span>
            </span>
            <button
              type="button"
              onClick={onRemoveCoupon}
              className="text-[11.5px] font-semibold text-emerald-900 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X size={12} />
              <span>Remove</span>
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <label htmlFor="checkout-coupon-input" className="sr-only">
              Coupon code
            </label>
            <input
              id="checkout-coupon-input"
              type="text"
              autoCapitalize="characters"
              spellCheck={false}
              value={couponInput}
              onChange={(e) => onCouponInputChange(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="flex-1 h-10 rounded-xl border border-[#111C28]/18 bg-white px-3 text-[12.5px] text-[#111C28] placeholder:text-[#64748B] focus:outline-none focus:border-[#162332]"
            />
            <button
              type="button"
              disabled={couponApplying || !couponInput.trim()}
              onClick={onApplyCoupon}
              className="h-10 px-4 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[12.5px] font-semibold text-[#111C28] disabled:opacity-45 cursor-pointer transition-colors"
            >
              {couponApplying ? "Applying..." : "Apply"}
            </button>
          </div>
        )}
        {couponMsg && (
          <p
            role="status"
            className={`text-[11.5px] font-medium ${
              couponMsg.type === "ok" ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {couponMsg.text}
          </p>
        )}
      </div>

      {/* Authoritative Pricing Breakdown */}
      <div className="pt-3 border-t border-[#111C28]/10 space-y-2 text-[13px]">
        {totalSavingsPaise > 0 ? (
          <>
            <div className="flex justify-between gap-3">
              <span className="text-[#475569]">Original merchandise value</span>
              <span className="font-medium text-[#64748B] line-through tabular-nums">
                {formatINR(Math.round(originalMerchandisePaise / 100))}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-emerald-700">
              <span>Product savings</span>
              <span className="font-semibold tabular-nums">
                -{formatINR(Math.round(totalSavingsPaise / 100))}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#475569]">Discounted merchandise subtotal</span>
              <span className="font-semibold text-[#111C28] tabular-nums">
                {formatINR(Math.round(merchandiseSubtotalPaise / 100))}
              </span>
            </div>
          </>
        ) : (
          <div className="flex justify-between gap-3">
            <span className="text-[#475569]">Merchandise subtotal</span>
            <span className="font-semibold text-[#111C28] tabular-nums">
              {formatINR(Math.round(merchandiseSubtotalPaise / 100))}
            </span>
          </div>
        )}

        {stringingTotalPaise > 0 && (
          <div className="flex justify-between gap-3">
            <span className="text-[#475569]">Stringing charges</span>
            <span className="font-semibold text-[#111C28] tabular-nums">
              {formatINR(Math.round(stringingTotalPaise / 100))}
            </span>
          </div>
        )}

        {discountPaise > 0 && (
          <div className="flex justify-between gap-3 text-emerald-700">
            <span>
              Coupon discount
              {appliedCoupon?.code ? ` (${appliedCoupon.code})` : ""}
            </span>
            <span className="font-semibold tabular-nums">
              -{formatINR(Math.round(discountPaise / 100))}
            </span>
          </div>
        )}

        <div className="flex justify-between gap-3">
          <span className="text-[#475569]">
            Shipping
            {pincodeChecked &&
            options.serviceable !== false &&
            options.estimatedDays
              ? ` (${options.estimatedDays} business days)`
              : ""}
          </span>
          <span className="font-semibold text-[#111C28] tabular-nums">
            {pincodeChecked && options.serviceable === false
              ? "PIN unserviceable"
              : shippingPaise === 0
              ? "Free"
              : formatINR(Math.round(shippingPaise / 100))}
          </span>
        </div>

        <div className="pt-3 border-t border-[#111C28]/12 space-y-1">
          <div className="flex justify-between gap-3 text-[16.5px] font-bold text-[#111C28]">
            <span>Final payable amount</span>
            <span className="tabular-nums flex items-center gap-1.5">
              {validating && (
                <Loader2
                  size={14}
                  className="animate-spin text-[#475569]"
                  aria-label="Updating pricing"
                />
              )}
              <span>{formatINR(Math.round(grandTotalPaise / 100))}</span>
            </span>
          </div>
          <p className="text-[11.5px] text-[#64748B] tabular-nums">
            Includes {formatINR(Math.round(estimatedGstPaise / 100))} in GST (no extra tax added)
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Expandable Summary (< lg) */}
      <div className="lg:hidden rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] overflow-hidden">
        <button
          type="button"
          onClick={onToggleMobileExpanded}
          aria-expanded={mobileExpanded}
          className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShoppingBag size={17} className="text-[#162332] shrink-0" />
            <span className="text-[13.5px] font-semibold text-[#111C28] truncate">
              {mobileExpanded ? "Hide order summary" : "Show order summary"} ({totalUnits}{" "}
              {totalUnits === 1 ? "item" : "items"})
            </span>
            {mobileExpanded ? (
              <ChevronUp size={16} className="text-[#475569] shrink-0" />
            ) : (
              <ChevronDown size={16} className="text-[#475569] shrink-0" />
            )}
          </div>
          <span className="text-[15.5px] font-bold text-[#111C28] tabular-nums shrink-0">
            {formatINR(Math.round(grandTotalPaise / 100))}
          </span>
        </button>

        {mobileExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[#111C28]/10">
            {summaryBody}
          </div>
        )}
      </div>

      {/* Desktop Sticky Order Summary (>= lg) */}
      <aside
        aria-label="Order summary"
        className="hidden lg:block lg:sticky lg:top-[88px] lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#111C28]/10">
          <h2 className="text-[16px] font-bold text-[#111C28]">
            Order summary
          </h2>
          <span className="text-[12.5px] font-medium text-[#475569]">
            {totalUnits} {totalUnits === 1 ? "item" : "items"}
          </span>
        </div>

        {summaryBody}
      </aside>
    </>
  );
}
