"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { ArrowLeft, Download, Package, Search, X } from "lucide-react";
import { formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import type { FilterableProduct } from "@/lib/collectionFilter";
import {
  OrderTrackingView,
  type CustomerOrderDetail,
} from "@/components/account/OrderTrackingView";
import {
  getOrderStatusStyle,
  resolveOrderItemVisual,
} from "@/components/account/AccountOverviewPanel";

interface AccountOrdersPanelProps {
  orders: CustomerOrderDetail[];
  ordersLoaded: boolean;
  liveProducts: FilterableProduct[];
  selectedOrder: CustomerOrderDetail | null;
  onSelectOrder: (order: CustomerOrderDetail | null) => void;
  onOpenSupport: (order: CustomerOrderDetail) => void;
}

type OrderStatus = 'all' | 'pending_payment' | 'paid' | 'invoiced' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'return_requested' | 'payment_failed';
type DateFilter = 'all' | 'week' | 'month' | '3months' | '6months' | 'year';

const STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending_payment', label: 'Pending payment' },
  { value: 'paid', label: 'Paid' },
  { value: 'invoiced', label: 'Invoiced' },
  { value: 'packed', label: 'Packed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'return_requested', label: 'Return requested' },
  { value: 'payment_failed', label: 'Payment failed' },
];

const DATE_OPTIONS: Array<{ value: DateFilter; label: string }> = [
  { value: 'all', label: 'All time' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
  { value: '3months', label: 'Last 3 months' },
  { value: '6months', label: 'Last 6 months' },
  { value: 'year', label: 'Last year' },
];

function getDateRangeStart(filter: DateFilter): Date | null {
  const now = new Date();
  switch (filter) {
    case 'week':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case 'month':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case '3months':
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case '6months':
      return new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
    case 'year':
      return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}

export function AccountOrdersPanel({
  orders,
  ordersLoaded,
  liveProducts,
  selectedOrder,
  onSelectOrder,
  onOpenSupport,
}: AccountOrdersPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [showFilters, setShowFilters] = useState(false);

  // Filter and search orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Status filter
      if (statusFilter !== "all" && order.status !== statusFilter) {
        return false;
      }

      // Date filter
      if (dateFilter !== "all") {
        const rangeStart = getDateRangeStart(dateFilter);
        if (rangeStart) {
          const orderDate = order.createdAt ? new Date(order.createdAt) : null;
          if (!orderDate || orderDate < rangeStart) {
            return false;
          }
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const orderNumberMatch = order.orderNumber.toLowerCase().includes(query);
        const productNameMatch = order.items.some((item) =>
          item.productName.toLowerCase().includes(query)
        );
        return orderNumberMatch || productNameMatch;
      }

      return true;
    });
  }, [orders, searchQuery, statusFilter, dateFilter]);

  const hasActiveFilters = searchQuery.trim() || statusFilter !== "all" || dateFilter !== "all";
  const orderCount = orders.length;
  const filteredCount = filteredOrders.length;

  if (selectedOrder) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onSelectOrder(null)}
          className="min-h-[38px] inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#162332] hover:underline underline-offset-4 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back to all orders</span>
        </button>

        <OrderTrackingView
          order={selectedOrder}
          allowInvoiceDownload={Boolean(selectedOrder.billingInvoiceNumber)}
          liveProducts={liveProducts}
        />
      </div>
    );
  }

  return (
    <section aria-label="My orders" className="space-y-5">
      <div>
        <h2
          className="text-[20px] font-bold text-[#111C28]"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          My orders
        </h2>
        <p className="text-[13.5px] text-[#475569] mt-0.5">
          Manage and track your purchases.
        </p>
      </div>

      {!ordersLoaded ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-white border border-[#111C28]/10 mx-auto flex items-center justify-center text-[#162332]">
            <Package size={20} />
          </div>
          <div className="space-y-1">
            <p className="text-[17px] font-bold text-[#111C28]">No orders yet</p>
            <p className="text-[13.5px] text-[#475569] max-w-md mx-auto">
              Orders you place will appear here.
            </p>
          </div>
          <TransitionLink
            href="/collections/racquets"
            className="min-h-[44px] px-6 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center transition-colors"
          >
            Shop equipment
          </TransitionLink>
        </div>
      ) : (
        <>
          {/* Search & Filter Bar */}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 items-stretch">
              <div className="flex-1 min-w-[200px] relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569] pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search by order number or product name…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-[42px] pl-10 pr-10 rounded-lg border border-[#111C28]/18 bg-white text-[13px] focus:outline-none focus:border-[#111C28] focus:ring-1 focus:ring-[#111C28]/30"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#111C28] p-1 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={`min-h-[42px] px-4 rounded-lg border text-[13px] font-semibold transition-colors cursor-pointer ${
                  showFilters || hasActiveFilters
                    ? "bg-[#162332] text-white border-[#162332]"
                    : "border-[#111C28]/18 bg-white text-[#111C28] hover:border-[#111C28]"
                }`}
              >
                Filters
                {hasActiveFilters && statusFilter !== "all" && (
                  <span className="ml-2 text-[11px] font-mono">({STATUS_OPTIONS.find(s => s.value === statusFilter)?.label})</span>
                )}
              </button>
            </div>

            {/* Filter Dropdowns */}
            {showFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-[#111C28]/10">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-semibold text-[#475569] block">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as OrderStatus)}
                    className="w-full h-[38px] px-3 rounded-lg border border-[#111C28]/18 bg-white text-[13px] focus:outline-none focus:border-[#111C28]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12px] font-semibold text-[#475569] block">Date range</label>
                  <select
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                    className="w-full h-[38px] px-3 rounded-lg border border-[#111C28]/18 bg-white text-[13px] focus:outline-none focus:border-[#111C28]"
                  >
                    {DATE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {hasActiveFilters && (
                  <div className="sm:col-span-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("all");
                        setDateFilter("all");
                        setShowFilters(false);
                      }}
                      className="text-[12px] font-semibold text-[#162332] hover:underline underline-offset-2 cursor-pointer"
                    >
                      Clear all filters
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Results Info */}
          {hasActiveFilters && (
            <div className="text-[13px] text-[#475569]">
              Showing {filteredCount} of {orderCount} {orderCount === 1 ? "order" : "orders"}
            </div>
          )}

          {/* Orders List or No Results */}
          {filteredCount === 0 ? (
            <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-8 text-center space-y-3">
              <Package size={24} className="text-[#475569] mx-auto" />
              <div className="space-y-1">
                <p className="text-[15px] font-semibold text-[#111C28]">No products found</p>
                <p className="text-[13px] text-[#475569]">Try adjusting your filters to find the right equipment.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setDateFilter("all");
                }}
                className="text-[13px] font-semibold text-[#162332] hover:underline underline-offset-2 cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((ord) => {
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

                return (
                  <article
                    key={ord.id}
                    className="rounded-2xl border border-[#111C28]/12 bg-white p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-3.5 border-b border-[#111C28]/10">
                      <div className="flex items-start gap-3.5 min-w-0">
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

                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14.5px] font-bold text-[#111C28] tabular-nums">
                              {ord.orderNumber}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusStyle.cls}`}
                            >
                              {statusStyle.label}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-[#475569]">
                            {formattedDate ? `Placed ${formattedDate} · ` : ""}
                            Payment:{" "}
                            {ord.paymentMethod === "cod"
                              ? "Payable on delivery"
                              : ord.paymentStatus === "paid"
                              ? "Paid"
                              : ord.paymentStatus.charAt(0).toUpperCase() + ord.paymentStatus.slice(1).replaceAll("_", " ")}
                          </p>
                        </div>
                      </div>

                      <div className="text-left sm:text-right space-y-2 shrink-0">
                        <p className="text-[16px] font-bold text-[#111C28] tabular-nums">
                          {formatINR(Math.round(ord.totalPaise / 100))}
                        </p>
                        <div className="flex flex-wrap sm:justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectOrder(ord)}
                            className="min-h-[36px] px-3.5 rounded-lg bg-[#162332] hover:bg-[#111C28] text-white text-[12.5px] font-semibold cursor-pointer transition-colors"
                          >
                            View order
                          </button>
                          {ord.billingInvoiceNumber && (
                            <a
                              href={`/api/customer/orders/${encodeURIComponent(
                                ord.id
                              )}/invoice`}
                              className="min-h-[36px] px-3 rounded-lg border border-[#111C28]/18 bg-white hover:border-[#111C28] text-[12.5px] font-semibold text-[#111C28] inline-flex items-center gap-1.5"
                            >
                              <Download size={13} />
                              <span>Invoice</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenSupport(ord)}
                            className="min-h-[36px] px-3 rounded-lg border border-[#111C28]/18 bg-white hover:border-[#111C28] text-[12.5px] font-semibold text-[#111C28] cursor-pointer"
                          >
                            Need help
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[13px] text-[#475569]">
                      {ord.items.map((it) => (
                        <div key={it.id} className="space-y-0.5">
                          <div className="flex justify-between gap-2">
                            <span className="text-[#111C28]">
                              {it.productName} ({it.variantLabel}) × {it.quantity}
                            </span>
                            <span className="font-semibold text-[#111C28] tabular-nums shrink-0">
                              {formatINR(Math.round(it.totalPaise / 100))}
                            </span>
                          </div>
                          {it.customization && (
                            <p className="text-[12px] text-[#475569]">
                              Custom stringing: {it.customization.stringName} ·{" "}
                              {it.customization.tensionLbs} lbs
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
