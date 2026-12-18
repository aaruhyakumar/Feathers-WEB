"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Heart,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  BagItemInput,
  getBagItemSignature,
  useMotionContext,
} from "@/providers/MotionProvider";
import { formatINR, PRODUCTS } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { CartItemEditor } from "@/components/CartItemEditor";
import {
  readStoredCoupon,
  type StoredAppliedCoupon,
  validateCouponWithServer,
  writeStoredCoupon,
} from "@/lib/checkoutCoupon";
import type {
  RevalidatedCartItem,
  RevalidatedCartSummary,
} from "@/lib/server/cart";

const STATIC_BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));

function buildBagPdpHref(slug: string, colour?: string, size?: string): string {
  const qs = new URLSearchParams();
  if (colour && colour !== "Standard") qs.set("colour", colour);
  if (size && size !== "Standard") qs.set("size", size);
  const str = qs.toString();
  return str ? `/products/${slug}?${str}` : `/products/${slug}`;
}

function getPageThumbClass(category?: string): string {
  if (category === "shoes" || category === "bags") {
    return "w-28 sm:w-32 h-24 sm:h-28";
  }
  if (category === "racquets") {
    return "w-24 sm:w-28 h-32 sm:h-36";
  }
  return "w-24 sm:w-28 h-28 sm:h-32";
}

interface CheckoutOptions {
  serviceable?: boolean;
  codEnabled: boolean;
  codMaxOrderPaise: number;
  codEligibleForPincode: boolean;
  freeShippingThresholdPaise: number;
  defaultShippingPaise: number;
  estimatedDays: string | null;
}

export default function CartPage() {
  const router = useRouter();
  const {
    bagItems,
    bagHydrated,
    bagSyncError,
    clearBagSyncError,
    updateBagQuantity,
    replaceBagItem,
    removeFromBag,
    restoreBagItem,
    wishlistSlugs,
    restoreWishlistSlug,
  } = useMotionContext();

  const [revalidated, setRevalidated] =
    useState<RevalidatedCartSummary | null>(null);
  const [validating, setValidating] = useState(false);
  const [validateError, setValidateError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const [editingSig, setEditingSig] = useState<string | null>(null);
  const [expandedStringing, setExpandedStringing] = useState<
    Record<string, boolean>
  >({});
  const [removedBanner, setRemovedBanner] = useState<{
    item: BagItemInput;
    index: number;
    label: string;
  } | null>(null);
  const [movedNotice, setMovedNotice] = useState<string | null>(null);
  const [checkoutBlockingError, setCheckoutBlockingError] = useState<
    string | null
  >(null);

  const summaryCtaRef = useRef<HTMLButtonElement>(null);
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);

  const [options, setOptions] = useState<CheckoutOptions>({
    codEnabled: true,
    codMaxOrderPaise: 1500000,
    codEligibleForPincode: true,
    freeShippingThresholdPaise: 499900,
    defaultShippingPaise: 14900,
    estimatedDays: "3–5",
  });

  // Coupon state (synced via sessionStorage so /checkout inherits active coupon)
  const [couponInput, setCouponInput] = useState("");
  const [couponApplying, setCouponApplying] = useState(false);
  const [appliedCoupon, setAppliedCoupon] =
    useState<StoredAppliedCoupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const couponRestoredRef = useRef(false);

  // Restore saved coupon once hydrated
  useEffect(() => {
    if (!bagHydrated || couponRestoredRef.current) return;
    couponRestoredRef.current = true;
    const stored = readStoredCoupon();
    if (!stored) return;
    const raf = window.requestAnimationFrame(() => {
      setAppliedCoupon(stored);
      setCouponInput(stored.code);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [bagHydrated]);

  // Redirect legacy ?checkout=1 deep links straight to /checkout
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "1") {
      router.replace("/checkout");
    }
  }, [router]);

  // Revalidate every cart item live with server pricing, stock & stringing rules
  useEffect(() => {
    if (!bagHydrated) return;
    if (bagItems.length === 0) {
      const raf = window.requestAnimationFrame(() => {
        setRevalidated(null);
        setValidateError(false);
        setValidating(false);
        setAppliedCoupon(null);
        setCouponMsg(null);
        writeStoredCoupon(null);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const controller = new AbortController();
    const raf = window.requestAnimationFrame(() => {
      setValidating(true);
      setValidateError(false);
    });

    fetch("/api/cart/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        items: bagItems.map((it) => ({
          slug: it.slug,
          variantId: it.variantId,
          sku: it.sku,
          colour: it.colour,
          size: it.size,
          quantity: it.quantity,
          clientPriceInr: it.price,
          stringing: it.stringing ?? null,
        })),
      }),
    })
      .then(async (res) => {
        if (controller.signal.aborted) return;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as RevalidatedCartSummary;
        if (!controller.signal.aborted) {
          setRevalidated(json);
          setValidateError(false);
          setCheckoutBlockingError(null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setValidateError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setValidating(false);
      });

    return () => {
      window.cancelAnimationFrame(raf);
      controller.abort();
    };
  }, [bagHydrated, bagItems, retryTick]);

  // Mobile sticky checkout bar visibility tracking
  useEffect(() => {
    const updateSticky = () => {
      const btn = summaryCtaRef.current;
      if (!btn) {
        setShowMobileStickyBar(false);
        return;
      }
      const rect = btn.getBoundingClientRect();
      setShowMobileStickyBar(
        bagItems.length > 0 &&
          (rect.bottom < 72 || rect.top > window.innerHeight - 20)
      );
    };
    const raf = window.requestAnimationFrame(updateSticky);
    window.addEventListener("scroll", updateSticky, { passive: true });
    window.addEventListener("resize", updateSticky, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", updateSticky);
      window.removeEventListener("resize", updateSticky);
    };
  }, [bagItems.length]);

  useEffect(() => {
    fetch("/api/checkout/options")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setOptions(json);
      })
      .catch(() => {});
  }, []);

  // Keep applied coupon synchronized with live bag changes
  const activeCouponCode = appliedCoupon?.code ?? null;
  useEffect(() => {
    if (!bagHydrated || bagItems.length === 0 || !activeCouponCode) return;
    const controller = new AbortController();
    validateCouponWithServer(activeCouponCode, bagItems, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.valid) {
          setAppliedCoupon(res.coupon);
          writeStoredCoupon(res.coupon);
          setCouponMsg({
            type: "ok",
            text: `Applied ${res.coupon.code}: saved ${formatINR(
              Math.round(res.coupon.discountPaise / 100)
            )}`,
          });
        } else {
          setAppliedCoupon(null);
          writeStoredCoupon(null);
          setCouponMsg({ type: "error", text: res.error });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [bagHydrated, bagItems, activeCouponCode]);

  const revalidatedByIndex = useMemo(() => {
    const map = new Map<number, RevalidatedCartItem>();
    if (revalidated?.items) {
      for (const item of revalidated.items) {
        map.set(item.index, item);
      }
    }
    return map;
  }, [revalidated]);

  // Authoritative totals (merchandiseSubtotalPaise + stringingTotalPaise === itemsSubtotalPaise; never double-counted)
  const merchandiseSubtotalPaise = revalidated
    ? revalidated.merchandiseSubtotalPaise
    : bagItems.reduce(
        (sum, item) => sum + (item.racketPrice ?? item.price) * 100 * item.quantity,
        0
      );

  const stringingTotalPaise = revalidated
    ? revalidated.stringingTotalPaise
    : bagItems.reduce(
        (sum, item) =>
          sum +
          ((item.stringing?.mode === "custom"
            ? (item.stringing.stringPrice ?? 0) +
              (item.stringing.serviceCharge ?? 0)
            : 0) *
            100 *
            item.quantity),
        0
      );

  const itemsTotalPaise = revalidated
    ? revalidated.itemsSubtotalPaise
    : bagItems.reduce((sum, item) => sum + item.price * 100 * item.quantity, 0);

  const totalSavingsPaise = revalidated?.totalSavingsPaise ?? 0;
  const estimatedGstPaise =
    revalidated?.estimatedGstPaise ??
    Math.round((itemsTotalPaise * 1200) / (10000 + 1200));

  const discountPaise = appliedCoupon?.discountPaise ?? 0;
  const discountedTotalPaise = Math.max(0, itemsTotalPaise - discountPaise);

  const freeShippingThresholdPaise =
    revalidated?.freeShippingThresholdPaise ?? options.freeShippingThresholdPaise;
  const defaultShippingPaise =
    revalidated?.defaultShippingPaise ?? options.defaultShippingPaise;

  const shippingPaise =
    bagItems.length === 0
      ? 0
      : discountedTotalPaise >= freeShippingThresholdPaise
      ? 0
      : defaultShippingPaise;
  const grandTotalPaise = discountedTotalPaise + shippingPaise;
  const remainingForFreeShip = Math.max(
    0,
    freeShippingThresholdPaise - discountedTotalPaise
  );

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim();
    if (!clean || bagItems.length === 0) return;
    setCouponApplying(true);
    setCouponMsg(null);
    try {
      const res = await validateCouponWithServer(clean, bagItems);
      if (!res.valid) {
        setAppliedCoupon(null);
        writeStoredCoupon(null);
        setCouponMsg({
          type: "error",
          text: res.error,
        });
        return;
      }
      setAppliedCoupon(res.coupon);
      writeStoredCoupon(res.coupon);
      setCouponMsg({
        type: "ok",
        text: `Applied ${res.coupon.code}: saved ${formatINR(
          Math.round(res.coupon.discountPaise / 100)
        )}`,
      });
    } catch {
      setCouponMsg({
        type: "error",
        text: "Unable to validate coupon right now. Please try again.",
      });
    } finally {
      setCouponApplying(false);
    }
  };

  const handleRemoveItem = (idx: number, item: BagItemInput, label: string) => {
    setRemovedBanner({ item, index: idx, label });
    setMovedNotice(null);
    removeFromBag(idx);
  };

  const handleUndoRemove = () => {
    if (!removedBanner) return;
    restoreBagItem(removedBanner.item, removedBanner.index);
    setRemovedBanner(null);
  };

  const handleMoveToWishlist = async (
    idx: number,
    item: BagItemInput,
    displayName: string
  ) => {
    const alreadySaved = wishlistSlugs.includes(item.slug);
    if (!alreadySaved) {
      await restoreWishlistSlug(item.slug);
    }
    removeFromBag(idx);
    setRemovedBanner(null);
    setMovedNotice(`${displayName} moved to your wishlist.`);
    window.setTimeout(() => setMovedNotice(null), 3200);
  };

  const handleProceedToCheckout = async () => {
    if (bagItems.length === 0) return;
    setCheckoutBlockingError(null);

    // Revalidate live server inventory and custom stringing before navigating to /checkout
    setValidating(true);
    try {
      const res = await fetch("/api/cart/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: bagItems.map((it) => ({
            slug: it.slug,
            variantId: it.variantId,
            sku: it.sku,
            colour: it.colour,
            size: it.size,
            quantity: it.quantity,
            clientPriceInr: it.price,
            stringing: it.stringing ?? null,
          })),
        }),
      });
      const json = res.ok
        ? ((await res.json()) as RevalidatedCartSummary)
        : null;
      if (!json) {
        setCheckoutBlockingError(
          "Could not verify your shopping bag right now. Please retry."
        );
        return;
      }
      setRevalidated(json);
      if (json.hasBlockingIssues) {
        setCheckoutBlockingError(
          "Resolve unavailable, out-of-stock, or unconfigured items highlighted in your bag before checkout."
        );
        return;
      }
      router.push("/checkout");
    } catch {
      setCheckoutBlockingError(
        "Network error while validating your bag. Please try again."
      );
    } finally {
      setValidating(false);
    }
  };

  const isLoadingBag = !bagHydrated || (validating && !revalidated && bagItems.length > 0);
  const hasCustomStringingLine = bagItems.some(
    (it) => it.stringing?.mode === "custom"
  );

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[138px] pb-24 sm:pb-20"
    >
      <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-6 sm:space-y-8">
        {/* Minimal Breadcrumb & Top Bar */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#111C28]/10">
          <div className="space-y-1.5">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[12px] text-[#475569]"
            >
              <TransitionLink
                href="/"
                className="hover:text-[#111C28] transition-colors"
              >
                Home
              </TransitionLink>
              <ChevronRight size={12} aria-hidden="true" />
              <span className="text-[#111C28] font-medium">Shopping bag</span>
            </nav>

            <h1
              className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] leading-[1.1] text-[#111C28]"
              style={{
                fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
              }}
            >
              Shopping bag
            </h1>
          </div>

          <TransitionLink
            href="/search"
            className="text-[13px] font-semibold text-[#162332] hover:underline underline-offset-4 inline-flex items-center gap-1"
          >
            <span>Continue shopping</span>
            <ArrowRight size={14} />
          </TransitionLink>
        </div>

        {/* Account Bag Sync / Revalidation Feedback */}
        {bagSyncError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-amber-950"
          >
            <span>{bagSyncError}</span>
            <button
              type="button"
              onClick={clearBagSyncError}
              aria-label="Dismiss bag error"
              className="p-1 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {validateError && bagItems.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-amber-950"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>
                Unable to verify live catalogue prices and stock right now.
              </span>
            </span>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="h-8 px-3.5 rounded-full bg-white border border-amber-300 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {movedNotice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-emerald-900"
          >
            <span>{movedNotice}</span>
            <TransitionLink
              href="/wishlist"
              className="font-semibold underline underline-offset-2 shrink-0"
            >
              View wishlist →
            </TransitionLink>
          </div>
        )}

        {removedBanner && (
          <div
            role="status"
            className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#111C28]"
          >
            <span>
              Removed <strong>{removedBanner.label}</strong> from your bag.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleUndoRemove}
                className="font-semibold text-[#162332] underline underline-offset-4 cursor-pointer"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => setRemovedBanner(null)}
                aria-label="Dismiss removed notice"
                className="p-0.5 text-[#475569] hover:text-[#111C28] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Main Bag Grid or Loading / Empty States */}
        {isLoadingBag ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-36 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse"
                />
              ))}
            </div>
            <div className="lg:col-span-5 h-72 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
          </div>
        ) : bagItems.length === 0 ? (
          <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] py-16 px-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-white border border-[#111C28]/10 mx-auto flex items-center justify-center text-[#162332]">
              <ShoppingBag size={20} />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-[22px] font-bold text-[#111C28]">
                Your bag is empty
              </h2>
              <p className="text-[14px] text-[#475569]">
                Find the right gear for your next game.
              </p>
            </div>
            <TransitionLink
              href="/search"
              className="h-11 px-6 rounded-xl bg-[#162332] hover:bg-[#0B131C] text-white text-[13.5px] font-semibold inline-flex items-center justify-center transition-colors"
            >
              Explore products
            </TransitionLink>
          </div>
        ) : (
          <div className="space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT SECTION — Bag Items */}
              <div className="lg:col-span-7 space-y-4">
                {/* Free Shipping Threshold Status */}
                <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] px-4 py-3 flex items-center gap-3 text-[13px] text-[#111C28]">
                  <Truck size={16} className="text-[#162332] shrink-0" />
                  {remainingForFreeShip === 0 ? (
                    <span className="font-medium text-emerald-800">
                      Free shipping unlocked on this order.
                    </span>
                  ) : (
                    <span>
                      Add{" "}
                      <strong>
                        {formatINR(Math.round(remainingForFreeShip / 100))}
                      </strong>{" "}
                      more for free shipping (orders{" "}
                      {formatINR(
                        Math.round(freeShippingThresholdPaise / 100)
                      )}
                      +).
                    </span>
                  )}
                </div>

                {/* Items List */}
                <div className="space-y-3.5">
                  {bagItems.map((item, idx) => {
                    const sig = getBagItemSignature(item);
                    const live = revalidatedByIndex.get(idx);
                    const staticFallback = STATIC_BY_SLUG.get(item.slug);
                    const displayBrand = live?.brand ?? item.brand;
                    const displaySeries = live?.series ?? staticFallback?.series;
                    const displayName = live?.name ?? item.name;
                    const displayColour = live?.colour ?? item.colour;
                    const displaySize = live?.size ?? item.size;
                    const displayImage = live?.image ?? item.image ?? "";

                    const baseUnitInr = live
                      ? Math.round(live.unitBasePricePaise / 100)
                      : item.racketPrice ?? item.price;
                    const configuredUnitInr = live
                      ? Math.round(live.configuredUnitPricePaise / 100)
                      : item.price;
                    const compareUnitInr = live?.compareAtPricePaise
                      ? Math.round(live.compareAtPricePaise / 100)
                      : null;
                    const itemSavingsInr = compareUnitInr
                      ? (compareUnitInr - baseUnitInr) * item.quantity
                      : 0;

                    const isRacketItem =
                      live?.isRacket ??
                      (item.category === "racquets" ||
                        item.stringing?.mode === "custom" ||
                        /\b[2-6]U\b/i.test(item.size));

                    const maxAllowedQty = live ? live.maxAllowedQuantity : 20;
                    const canIncrement =
                      live && live.maxAllowedQuantity > 0
                        ? item.quantity < maxAllowedQty
                        : item.quantity < 20;

                    const isEditingThis = editingSig === sig;
                    const isStringExpanded = expandedStringing[sig] ?? true;

                    const stockBadge =
                      live?.status === "unavailable"
                        ? {
                            label: "Unavailable",
                            cls: "bg-red-50 text-red-700 border-red-200",
                          }
                        : live?.status === "out_of_stock"
                        ? {
                            label: "Out of stock",
                            cls: "bg-red-50 text-red-700 border-red-200",
                          }
                        : live?.status === "low_stock"
                        ? {
                            label: `Low stock · ${live.maxAllowedQuantity} left`,
                            cls: "bg-amber-50 text-amber-800 border-amber-200",
                          }
                        : {
                            label: "In stock",
                            cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                          };

                    return (
                      <article
                        key={sig}
                        className="rounded-2xl border border-[#111C28]/10 bg-white p-4 sm:p-5 space-y-3.5"
                      >
                        {(() => {
                          const itemCategory =
                            live?.category ??
                            item.category ??
                            staticFallback?.category;
                          const pdpHref = buildBagPdpHref(
                            item.slug,
                            displayColour,
                            displaySize
                          );
                          const thumbClass = getPageThumbClass(itemCategory);
                          return (
                            <div className="flex flex-col sm:flex-row gap-4">
                              {/* Product Thumbnail */}
                              <TransitionLink
                                href={pdpHref}
                                className={`relative ${thumbClass} rounded-xl bg-[#F2F4F7] border border-[#111C28]/[0.07] p-2 flex items-center justify-center shrink-0 overflow-hidden`}
                              >
                                {displayImage ? (
                                  <Image
                                    src={displayImage}
                                    alt={displayName}
                                    fill
                                    sizes="(max-width: 640px) 112px, 128px"
                                    className="object-contain object-center p-1.5"
                                  />
                                ) : staticFallback ? (
                                  <AccessoryArtwork
                                    product={staticFallback}
                                    className="max-h-full max-w-full"
                                  />
                                ) : (
                                  <ShoppingBag
                                    size={22}
                                    className="text-[#475569]"
                                  />
                                )}
                              </TransitionLink>

                              {/* Details, Price & Actions */}
                              <div className="flex-1 min-w-0 space-y-2">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-0.5">
                                    <span className="text-[12px] font-medium text-[#475569] block">
                                      {displayBrand}
                                      {displaySeries
                                        ? ` · ${displaySeries}`
                                        : ""}
                                    </span>
                                    <h2 className="text-[16px] sm:text-[17px] font-bold text-[#111C28]">
                                      <TransitionLink
                                        href={pdpHref}
                                        className="hover:underline underline-offset-2"
                                      >
                                        {displayName}
                                      </TransitionLink>
                                    </h2>
                                    <p className="text-[12.5px] text-[#475569]">
                                      {[displayColour, displaySize]
                                        .filter((v) => v && v !== "Standard")
                                        .join(" · ") || "Standard"}
                                    </p>
                                  </div>

                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${stockBadge.cls}`}
                              >
                                {stockBadge.label}
                              </span>
                            </div>

                            {/* Pricing & Savings */}
                            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-0.5">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="text-[15px] font-bold text-[#111C28] tabular-nums">
                                  {formatINR(configuredUnitInr)}
                                </span>
                                {compareUnitInr &&
                                  !item.stringing?.mode && (
                                    <span className="text-[12.5px] text-[#64748B] line-through tabular-nums">
                                      {formatINR(compareUnitInr)}
                                    </span>
                                  )}
                                {itemSavingsInr > 0 && (
                                  <span className="text-[11.5px] font-semibold text-emerald-700">
                                    Save {formatINR(itemSavingsInr)}
                                  </span>
                                )}
                              </div>

                              <span className="text-[16px] font-bold text-[#111C28] tabular-nums">
                                {formatINR(configuredUnitInr * item.quantity)}
                              </span>
                            </div>

                            {/* Server Price Changed Notice */}
                            {live?.priceChanged &&
                              live.previousUnitPriceInr !== null && (
                                <p className="text-[11.5px] font-medium text-[#162332] bg-[#F2F4F7] rounded-lg px-2.5 py-1.5">
                                  Price updated from{" "}
                                  {formatINR(live.previousUnitPriceInr)} to{" "}
                                  {formatINR(configuredUnitInr)} based on live
                                  catalogue pricing.
                                </p>
                              )}

                            {/* Stock / Variant / Configuration Alert */}
                            {live?.issueMessage && (
                              <p
                                role="alert"
                                className="text-[12px] font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                              >
                                {live.issueMessage}
                              </p>
                            )}

                            {/* Expandable Custom Stringing Details */}
                            {item.stringing && item.stringing.mode === "custom" && (
                              <div className="rounded-xl bg-[#F7F8FA] border border-[#111C28]/10 px-3.5 py-2.5 text-[12px]">
                                <button
                                  type="button"
                                  aria-expanded={isStringExpanded}
                                  onClick={() =>
                                    setExpandedStringing((prev) => ({
                                      ...prev,
                                      [sig]: !isStringExpanded,
                                    }))
                                  }
                                  className="w-full flex items-center justify-between gap-2 text-left font-semibold text-[#111C28] cursor-pointer"
                                >
                                  <span>Custom stringing</span>
                                  {isStringExpanded ? (
                                    <ChevronUp
                                      size={14}
                                      className="text-[#475569]"
                                    />
                                  ) : (
                                    <ChevronDown
                                      size={14}
                                      className="text-[#475569]"
                                    />
                                  )}
                                </button>

                                {isStringExpanded && (
                                  <div className="mt-2 pt-2 border-t border-[#111C28]/8 space-y-1 text-[#475569]">
                                    <p className="font-semibold text-[#111C28]">
                                      {live?.stringing?.stringName ??
                                        item.stringing.stringName}{" "}
                                      ·{" "}
                                      {live?.stringing?.tensionLbs ??
                                        item.stringing.tensionLbs}{" "}
                                      lbs
                                    </p>
                                    <div className="flex flex-wrap justify-between gap-2 tabular-nums">
                                      <span>
                                        String:{" "}
                                        {formatINR(
                                          live
                                            ? Math.round(
                                                live.stringPricePaise / 100
                                              )
                                            : item.stringing.stringPrice ?? 0
                                        )}
                                      </span>
                                      <span>
                                        Service:{" "}
                                        {(live
                                          ? Math.round(
                                              live.serviceChargePaise / 100
                                            )
                                          : item.stringing.serviceCharge ?? 0) ===
                                        0
                                          ? "Free"
                                          : formatINR(
                                              live
                                                ? Math.round(
                                                    live.serviceChargePaise /
                                                      100
                                                  )
                                                : item.stringing
                                                    .serviceCharge ?? 0
                                            )}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap justify-between gap-2 pt-1 border-t border-[#111C28]/8 text-[11.5px] tabular-nums">
                                      <span>
                                        Racket: {formatINR(baseUnitInr)}
                                      </span>
                                      <span className="font-semibold text-[#111C28]">
                                        Configured unit price:{" "}
                                        {formatINR(configuredUnitInr)}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Controls Row: Quantity, Edit Options, Move to Wishlist, Remove */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="flex items-center gap-3">
                                <div className="h-10 sm:h-9 inline-flex items-center border border-[#111C28]/18 rounded-xl bg-white px-1 gap-1">
                                  <button
                                    type="button"
                                    aria-label={`Decrease quantity for ${displayName}`}
                                    disabled={item.quantity <= 1}
                                    onClick={() =>
                                      updateBagQuantity(idx, item.quantity - 1)
                                    }
                                    className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[#111C28]/75 hover:bg-[#F2F4F7] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    <Minus size={13} />
                                  </button>
                                  <span className="text-[13px] font-semibold tabular-nums w-5 text-center text-[#111C28]">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Increase quantity for ${displayName}`}
                                    disabled={!canIncrement}
                                    onClick={() =>
                                      updateBagQuantity(idx, item.quantity + 1)
                                    }
                                    className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[#111C28]/75 hover:bg-[#F2F4F7] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    <Plus size={13} />
                                  </button>
                                </div>

                                {((live?.availableVariants.length ?? 0) > 1 ||
                                  isRacketItem) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingSig(
                                        isEditingThis ? null : sig
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#162332] hover:underline underline-offset-4 cursor-pointer"
                                  >
                                    <SlidersHorizontal
                                      size={12}
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {isEditingThis
                                        ? "Close editor"
                                        : "Edit options"}
                                    </span>
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-3 text-[12px]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleMoveToWishlist(
                                      idx,
                                      item,
                                      displayName
                                    )
                                  }
                                  className="inline-flex items-center gap-1 font-medium text-[#475569] hover:text-[#111C28] cursor-pointer transition-colors"
                                >
                                  <Heart size={13} />
                                  <span>Move to wishlist</span>
                                </button>

                                <span
                                  className="text-[#111C28]/15"
                                  aria-hidden="true"
                                >
                                  |
                                </span>

                                <button
                                  type="button"
                                  aria-label={`Remove ${displayName}`}
                                  onClick={() =>
                                    handleRemoveItem(idx, item, displayName)
                                  }
                                  className="inline-flex items-center gap-1 font-medium text-[#475569] hover:text-red-700 cursor-pointer transition-colors"
                                >
                                  <Trash2 size={13} />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                          );
                        })()}

                        {/* Inline Variant & Custom Stringing Editor */}
                        {isEditingThis && (
                          <CartItemEditor
                            item={item}
                            availableVariants={live?.availableVariants ?? []}
                            isRacket={isRacketItem}
                            onSave={(updated) => {
                              replaceBagItem(idx, updated);
                              setEditingSig(null);
                            }}
                            onCancel={() => setEditingSig(null)}
                          />
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT SECTION — Sticky Order Summary */}
              <aside className="lg:col-span-5 lg:sticky lg:top-[96px]">
                <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#111C28]/10">
                    <h2
                      className="text-[19px] font-bold tracking-[-0.02em] text-[#111C28]"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      Order summary
                    </h2>
                    {validating && (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#475569]">
                        <Loader2 size={12} className="animate-spin" />
                        <span>Updating...</span>
                      </span>
                    )}
                  </div>

                  {/* Coupon Box */}
                  <div className="space-y-2">
                    <label
                      htmlFor="bag-coupon-input"
                      className="text-[12px] font-semibold text-[#111C28] flex items-center gap-1.5"
                    >
                      <Tag size={13} className="text-[#162332]" />
                      <span>Apply coupon</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="bag-coupon-input"
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Enter coupon code"
                        className="flex-1 h-10 rounded-xl border border-[#111C28]/18 bg-white px-3 text-[13px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                      />
                      <button
                        type="button"
                        disabled={couponApplying || !couponInput.trim()}
                        onClick={handleApplyCoupon}
                        className="h-10 px-4 rounded-xl bg-[#162332] hover:bg-[#0B131C] text-white text-[12.5px] font-semibold disabled:opacity-45 cursor-pointer shrink-0 transition-colors"
                      >
                        {couponApplying ? "Checking..." : "Apply coupon"}
                      </button>
                    </div>

                    {couponMsg && (
                      <div
                        className={`flex items-center justify-between gap-2 text-[12px] ${
                          couponMsg.type === "error"
                            ? "text-red-700"
                            : "text-emerald-700 font-medium"
                        }`}
                      >
                        <span>{couponMsg.text}</span>
                        {appliedCoupon && (
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setCouponMsg(null);
                              writeStoredCoupon(null);
                            }}
                            className="text-[11.5px] underline underline-offset-2 text-[#475569] hover:text-[#111C28] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Itemized Breakdown */}
                  <div className="space-y-2.5 pt-2 border-t border-[#111C28]/10 text-[13px]">
                    {totalSavingsPaise > 0 ? (
                      <>
                        <div className="flex justify-between gap-3">
                          <span className="text-[#475569]">
                            Original merchandise value
                          </span>
                          <span className="font-medium text-[#64748B] line-through tabular-nums">
                            {formatINR(
                              Math.round(
                                (merchandiseSubtotalPaise + totalSavingsPaise) /
                                  100
                              )
                            )}
                          </span>
                        </div>

                        <div className="flex justify-between gap-3 text-emerald-700">
                          <span>Product savings</span>
                          <span className="font-semibold tabular-nums">
                            -{formatINR(Math.round(totalSavingsPaise / 100))}
                          </span>
                        </div>

                        <div className="flex justify-between gap-3">
                          <span className="text-[#111C28] font-medium">
                            Discounted merchandise subtotal
                          </span>
                          <span className="font-semibold text-[#111C28] tabular-nums">
                            {formatINR(
                              Math.round(merchandiseSubtotalPaise / 100)
                            )}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between gap-3">
                        <span className="text-[#475569]">
                          Merchandise subtotal
                        </span>
                        <span className="font-semibold text-[#111C28] tabular-nums">
                          {formatINR(
                            Math.round(merchandiseSubtotalPaise / 100)
                          )}
                        </span>
                      </div>
                    )}

                    {(stringingTotalPaise > 0 || hasCustomStringingLine) && (
                      <div className="flex justify-between gap-3">
                        <span className="text-[#475569]">
                          Custom stringing (strings &amp; service)
                        </span>
                        <span className="font-semibold text-[#111C28] tabular-nums">
                          {formatINR(Math.round(stringingTotalPaise / 100))}
                        </span>
                      </div>
                    )}

                    {discountPaise > 0 && (
                      <div className="flex justify-between gap-3 text-emerald-700">
                        <span>Coupon discount ({appliedCoupon?.code})</span>
                        <span className="font-semibold tabular-nums">
                          -{formatINR(Math.round(discountPaise / 100))}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-3">
                      <span className="text-[#475569]">
                        Shipping
                        {options.estimatedDays
                          ? ` (${options.estimatedDays} business days)`
                          : ""}
                      </span>
                      <span className="font-semibold text-[#111C28] tabular-nums">
                        {shippingPaise === 0
                          ? "Free"
                          : formatINR(Math.round(shippingPaise / 100))}
                      </span>
                    </div>

                    <div className="pt-3 border-t border-[#111C28]/12 space-y-1">
                      <div className="flex justify-between gap-3 text-[16px] font-bold text-[#111C28]">
                        <span>Estimated total</span>
                        <span className="tabular-nums">
                          {formatINR(Math.round(grandTotalPaise / 100))}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#64748B] tabular-nums">
                        Includes{" "}
                        {formatINR(Math.round(estimatedGstPaise / 100))} in GST
                        (no extra tax added)
                      </p>
                    </div>
                  </div>

                  {checkoutBlockingError && (
                    <p
                      role="alert"
                      className="text-[12.5px] font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
                    >
                      {checkoutBlockingError}
                    </p>
                  )}

                  <div className="pt-1">
                    <button
                      ref={summaryCtaRef}
                      type="button"
                      disabled={validating || Boolean(revalidated?.hasBlockingIssues)}
                      onClick={handleProceedToCheckout}
                      className="w-full h-12 px-5 rounded-xl bg-[#162332] hover:bg-[#0B131C] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <span>Proceed to checkout</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>

                  <p className="text-[11.5px] text-[#64748B] leading-relaxed">
                    Final shipping and Cash on Delivery availability are
                    confirmed on server-verified checkout by PIN code.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>

      {/* Compact Sticky Mobile Checkout Bar */}
      {bagItems.length > 0 && showMobileStickyBar && (
        <div
          aria-label="Mobile bag checkout bar"
          className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur border-t border-[#111C28]/12 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-[0_-4px_16px_rgba(17,28,40,0.06)]"
        >
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium text-[#475569]">
              Estimated total
            </p>
            <p className="text-[16px] font-bold text-[#111C28] tabular-nums">
              {formatINR(Math.round(grandTotalPaise / 100))}
            </p>
          </div>
          <button
            type="button"
            disabled={validating || Boolean(revalidated?.hasBlockingIssues)}
            onClick={handleProceedToCheckout}
            className="h-11 px-5 rounded-xl bg-[#162332] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
          >
            <span>Proceed to checkout</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
