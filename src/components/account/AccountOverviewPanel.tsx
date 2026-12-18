"use client";

import React from "react";
import Image from "next/image";
import {
  ArrowRight,
  Heart,
  MapPin,
  Package,
  ShoppingBag,
} from "lucide-react";
import { PRODUCTS, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import type { FilterableProduct } from "@/lib/collectionFilter";
import type { CustomerOrderDetail } from "@/components/account/OrderTrackingView";

interface AccountOverviewPanelProps {
  customerName: string;
  customerEmail: string;
  memberSince?: string;
  orders: CustomerOrderDetail[];
  ordersLoaded: boolean;
  addressesCount: number;
  addressesLoaded: boolean;
  wishlistCount: number;
  liveProducts: FilterableProduct[];
  onNavigateTab: (
    tab: "orders" | "addresses" | "profile" | "security" | "support"
  ) => void;
  onViewOrder: (order: CustomerOrderDetail) => void;
}

export function getOrderStatusStyle(status: string): {
  label: string;
  cls: string;
} {
  switch (status) {
    case "paid":
    case "delivered":
      return {
        label: status === "paid" ? "Paid" : "Delivered",
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "pending_payment":
      return {
        label: "Pending payment",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "payment_failed":
      return {
        label: "Payment failed",
        cls: "bg-red-50 text-red-700 border-red-200",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        cls: "bg-[#F7F8FA] text-[#475569] border-[#111C28]/15",
      };
    default:
      return {
        label: status.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase()),
        cls: "bg-[#F7F8FA] text-[#111C28] border-[#111C28]/15",
      };
  }
}

export function resolveOrderItemVisual(
  sku: string,
  productName: string,
  liveProducts: FilterableProduct[]
) {
  const matchedLive = liveProducts.find(
    (p) =>
      p.variants.some((v) => v.sku === sku) ||
      p.name.toLowerCase() === productName.toLowerCase()
  );
  const matchedStatic = PRODUCTS.find(
    (p) =>
      p.slug === matchedLive?.slug ||
      p.name.toLowerCase() === productName.toLowerCase()
  );
  const image = matchedLive?.images?.[0] || matchedStatic?.front || "";
  return { image, staticProduct: matchedStatic };
}

function formatWelcomeName(raw: string): string {
  const first = raw.trim().split(/\s+/)[0] || raw.trim();
  if (!first) return "Customer";
  return first
    .toLowerCase()
    .replace(/(^|[-'])(\p{L})/gu, (_m, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

export function AccountOverviewPanel({
  customerName,
  customerEmail,
  memberSince,
  orders,
  ordersLoaded,
  addressesCount,
  addressesLoaded,
  wishlistCount,
  liveProducts,
  onNavigateTab,
  onViewOrder,
}: AccountOverviewPanelProps) {
  const firstName = formatWelcomeName(customerName);
  const recentOrders = orders.slice(0, 3);
  const formattedSince = memberSince
    ? new Date(memberSince).toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Compact Welcome Panel */}
      <section
        aria-label="Welcome"
        className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <h2
            className="text-[20px] sm:text-[22px] font-bold tracking-[-0.015em] text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Welcome back, {firstName}
          </h2>
          <p className="text-[13.5px] text-[#475569]">
            {customerEmail}
            {formattedSince ? ` · Member since ${formattedSince}` : ""}
          </p>
        </div>

        <TransitionLink
          href="/collections/racquets"
          className="min-h-[42px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13px] font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <span>Continue shopping</span>
          <ArrowRight size={14} />
        </TransitionLink>
      </section>

      {/* Account Shortcuts */}
      <section
        aria-label="Account shortcuts"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <button
          type="button"
          onClick={() => onNavigateTab("orders")}
          className="rounded-2xl border border-[#111C28]/12 bg-white hover:border-[#162332]/40 p-5 text-left transition-colors cursor-pointer space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-9 h-9 rounded-xl bg-[#F7F8FA] border border-[#111C28]/10 inline-flex items-center justify-center text-[#162332]">
              <Package size={17} />
            </span>
            <ArrowRight size={15} className="text-[#64748B]" />
          </div>
          <div>
            <p className="text-[14.5px] font-semibold text-[#111C28]">
              My orders
            </p>
            <p className="text-[12.5px] text-[#475569] mt-0.5 tabular-nums">
              {ordersLoaded
                ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}`
                : "Loading orders..."}
            </p>
          </div>
        </button>

        <TransitionLink
          href="/wishlist"
          className="rounded-2xl border border-[#111C28]/12 bg-white hover:border-[#162332]/40 p-5 text-left transition-colors space-y-3 block"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-9 h-9 rounded-xl bg-[#F7F8FA] border border-[#111C28]/10 inline-flex items-center justify-center text-[#162332]">
              <Heart size={17} />
            </span>
            <ArrowRight size={15} className="text-[#64748B]" />
          </div>
          <div>
            <p className="text-[14.5px] font-semibold text-[#111C28]">
              Wishlist
            </p>
            <p className="text-[12.5px] text-[#475569] mt-0.5 tabular-nums">
              {wishlistCount} saved {wishlistCount === 1 ? "item" : "items"}
            </p>
          </div>
        </TransitionLink>

        <button
          type="button"
          onClick={() => onNavigateTab("addresses")}
          className="rounded-2xl border border-[#111C28]/12 bg-white hover:border-[#162332]/40 p-5 text-left transition-colors cursor-pointer space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-9 h-9 rounded-xl bg-[#F7F8FA] border border-[#111C28]/10 inline-flex items-center justify-center text-[#162332]">
              <MapPin size={17} />
            </span>
            <ArrowRight size={15} className="text-[#64748B]" />
          </div>
          <div>
            <p className="text-[14.5px] font-semibold text-[#111C28]">
              Saved addresses
            </p>
            <p className="text-[12.5px] text-[#475569] mt-0.5 tabular-nums">
              {addressesLoaded
                ? `${addressesCount} ${
                    addressesCount === 1 ? "address" : "addresses"
                  }`
                : "Loading addresses..."}
            </p>
          </div>
        </button>
      </section>

      {/* Recent Orders Section */}
      <section aria-label="Recent orders" className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <h3
            className="text-[17px] font-bold text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Recent orders
          </h3>
          {orders.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab("orders")}
              className="text-[13px] font-semibold text-[#162332] hover:underline underline-offset-4 cursor-pointer"
            >
              View all orders →
            </button>
          )}
        </div>

        {!ordersLoaded ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse"
              />
            ))}
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-white border border-[#111C28]/10 flex items-center justify-center text-[#162332] shrink-0">
                <ShoppingBag size={18} />
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[#111C28]">
                  No orders yet
                </p>
                <p className="text-[13px] text-[#475569] mt-0.5">
                  Start shopping to see your orders here.
                </p>
              </div>
            </div>
            <TransitionLink
              href="/collections/racquets"
              className="min-h-[42px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13px] font-semibold inline-flex items-center transition-colors"
            >
              Explore badminton equipment
            </TransitionLink>
          </div>
        ) : (
          <div className="space-y-3">
            {recentOrders.map((ord) => {
              const firstItem = ord.items[0];
              const visual = firstItem
                ? resolveOrderItemVisual(
                    firstItem.sku,
                    firstItem.productName,
                    liveProducts
                  )
                : { image: "", staticProduct: undefined };
              const statusStyle = getOrderStatusStyle(ord.status);
              const formattedDate = ord.createdAt
                ? new Date(ord.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "";
              const totalUnits = ord.items.reduce(
                (acc, it) => acc + it.quantity,
                0
              );

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-[#111C28]/12 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-16 h-16 rounded-xl bg-[#F7F8FA] border border-[#111C28]/10 p-1.5 flex items-center justify-center shrink-0">
                      {visual.image && !visual.image.includes("placeholder") ? (
                        <Image
                          src={visual.image}
                          alt={firstItem?.productName || ord.orderNumber}
                          width={64}
                          height={64}
                          className="w-full h-full object-contain"
                          sizes="64px"
                        />
                      ) : visual.staticProduct ? (
                        <AccessoryArtwork
                          product={visual.staticProduct}
                          className="max-h-full max-w-full"
                        />
                      ) : (
                        <Package size={20} className="text-[#475569]" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-bold text-[#111C28] tabular-nums">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusStyle.cls}`}
                        >
                          {statusStyle.label}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#475569] truncate">
                        {firstItem
                          ? `${firstItem.productName}${
                              ord.items.length > 1
                                ? ` + ${ord.items.length - 1} more`
                                : ""
                            }`
                          : `${totalUnits} items`}
                        {formattedDate ? ` · ${formattedDate}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#111C28]/10 shrink-0">
                    <span className="text-[15px] font-bold text-[#111C28] tabular-nums">
                      {formatINR(Math.round(ord.totalPaise / 100))}
                    </span>
                    <button
                      type="button"
                      onClick={() => onViewOrder(ord)}
                      className="min-h-[38px] px-4 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[13px] font-semibold text-[#111C28] cursor-pointer transition-colors"
                    >
                      View order
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
