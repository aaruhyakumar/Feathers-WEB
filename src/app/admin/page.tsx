"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ChevronRight,
  Eye,
  IndianRupee,
  Minus,
  Package,
  PackageCheck,
  ShoppingBag,
  Trophy,
  Truck,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type {
  DashboardChartRange,
  DashboardStatMetric,
  Order,
} from "@/lib/api/types";
import { formatAdminDate, formatInr } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { CountUpNumber } from "@/components/admin/CountUpNumber";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { OrderDetailDrawer } from "@/components/admin/OrderDetailDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

const DashboardSalesChart = dynamic(
  () => import("@/components/admin/DashboardSalesChart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[260px] w-full rounded-xl" />,
  }
);

const RANGE_OPTIONS: ReadonlyArray<{ value: DashboardChartRange; label: string }> =
  [
    { value: "day", label: "Day" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
  ];

function getIstGreeting(): string {
  const istHour = new Date(Date.now() + 330 * 60_000).getUTCHours();
  if (istHour < 12) return "Good morning";
  if (istHour < 17) return "Good afternoon";
  return "Good evening";
}

function TrendPill({
  metric,
  invertPolarity = false,
}: {
  metric: DashboardStatMetric;
  invertPolarity?: boolean;
}) {
  if (metric.deltaPercent === null) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium tabular-nums text-[var(--admin-secondary)] bg-[var(--admin-grey-bg)]">
        <Minus className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{metric.comparisonLabel ?? "Current live count"}</span>
      </span>
    );
  }

  const isPositiveGood = invertPolarity
    ? metric.deltaPercent < 0
    : metric.deltaPercent > 0;
  const isNegativeBad = invertPolarity
    ? metric.deltaPercent > 0
    : metric.deltaPercent < 0;

  const toneClass =
    metric.deltaPercent === 0
      ? "text-[var(--admin-secondary)] bg-[var(--admin-grey-bg)]"
      : isPositiveGood
      ? "text-[var(--admin-green)] bg-[var(--admin-green-bg)]"
      : isNegativeBad
      ? "text-[var(--admin-red)] bg-[var(--admin-red-bg)]"
      : "text-[var(--admin-secondary)] bg-[var(--admin-grey-bg)]";

  const sign = metric.deltaPercent > 0 ? "+" : "";
  const Icon =
    metric.trend === "up"
      ? ArrowUpRight
      : metric.trend === "down"
      ? ArrowDownRight
      : Minus;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums ${toneClass}`}
    >
      <Icon className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>
        {sign}
        {metric.deltaPercent}% {metric.comparisonLabel ?? "vs yesterday"}
      </span>
    </span>
  );
}

export default function AdminDashboardPage() {
  const { user, permissions } = useAdminAuth();
  const router = useRouter();
  const api = useMemo(() => getAdminApiClient(), []);
  const [range, setRange] = useState<DashboardChartRange>("week");
  const [chartType, setChartType] = useState<"area" | "bar">("area");
  const [drawerOrder, setDrawerOrder] = useState<Order | null>(null);

  const canView = Boolean(permissions?.canViewDashboard);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-dashboard", range],
    queryFn: () => api.dashboard.getSummary(range),
    enabled: Boolean(user && canView),
  });

  if (user && !canView) {
    return (
      <AdminShell
        title="Dashboard"
        subtitle="Your account role is scoped to operational reports."
      >
        <Card>
          <CardContent className="py-10 text-center space-y-4">
            <p className="text-sm text-[var(--admin-secondary)] max-w-md mx-auto">
              Viewer accounts can inspect GST, sales, stock valuation, and
              settlement reconciliation reports without modifying orders or
              inventory.
            </p>
            <Button
              type="button"
              variant="accent"
              onClick={() => router.push("/admin/reports")}
            >
              Open Reports
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </Button>
          </CardContent>
        </Card>
      </AdminShell>
    );
  }

  const attentionCount =
    data?.attentionItems.reduce((sum, item) => sum + item.count, 0) ?? 0;

  const rangeRevenueTotal =
    data?.chartSeries.reduce((sum, pt) => sum + pt.revenuePaise, 0) ?? 0;
  const rangeOrdersTotal =
    data?.chartSeries.reduce((sum, pt) => sum + pt.orders, 0) ?? 0;
  const periodAovPaise =
    rangeOrdersTotal > 0 ? Math.round(rangeRevenueTotal / rangeOrdersTotal) : null;

  const attentionById = new Map(
    (data?.attentionItems ?? []).map((item) => [item.id, item])
  );

  const firstName = user?.name?.split(" ")[0] ?? "Team";

  return (
    <AdminShell title="Dashboard">
      {error ? (
        <ErrorState
          title="Failed to load dashboard metrics"
          message={(error as Error).message}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-6">
          {/* Compact Executive Header */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[var(--admin-secondary)] flex items-center gap-2">
                <span>
                  {data?.anchorDate ? formatAdminDate(data.anchorDate) : "Today"}
                </span>
                <span aria-hidden="true">·</span>
                <span>IST Store Operations</span>
              </div>
              <h2 className="admin-h1 text-[var(--admin-text)]">
                {getIstGreeting()}, {firstName}
              </h2>
              <p className="text-[13px] text-[var(--admin-secondary)]">
                {isLoading || !data
                  ? "Synchronizing live store overview..."
                  : `${data.todayOrders.value} new order(s) today · ${data.ordersToShip.value} awaiting shipment · ${attentionCount} alert(s) active`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                ariaLabel="Dashboard date window"
                value={range}
                onChange={setRange}
                options={RANGE_OPTIONS}
              />
              {permissions?.canManageOrders && (
                <Link href="/admin/orders">
                  <Button type="button" variant="outline" size="sm">
                    View Orders
                  </Button>
                </Link>
              )}
              {permissions?.canManageProducts && (
                <Link href="/admin/products">
                  <Button type="button" variant="accent" size="sm">
                    Catalogue
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Primary Bento Row: Hero Revenue Card + 2x2 Pastel KPI Sub-Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Hero Revenue Surface */}
            <Card className="xl:col-span-7 flex flex-col justify-between overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--admin-border)] flex flex-wrap items-start justify-between gap-3 bg-[var(--admin-surface-periwinkle-bg)]">
                <div className="space-y-1">
                  <div className="text-xs font-medium text-[var(--admin-secondary)] flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>
                      Paid revenue ({range === "day" ? "Today IST" : range === "week" ? "Last 7 days" : "Last 30 days"})
                    </span>
                  </div>
                  {isLoading || !data ? (
                    <Skeleton className="h-10 w-44" />
                  ) : (
                    <div className="flex flex-wrap items-baseline gap-3">
                      <div className="admin-stat-number text-[var(--admin-text)]">
                        <CountUpNumber
                          value={rangeRevenueTotal}
                          formatter={(n) => formatInr(n)}
                        />
                      </div>
                      <span className="text-xs font-medium text-[var(--admin-secondary)] tabular-nums">
                        across {rangeOrdersTotal} order(s)
                      </span>
                    </div>
                  )}
                  {!isLoading && data && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <span className="text-[var(--admin-secondary)] tabular-nums">
                        Today: <strong className="text-[var(--admin-text)]">{formatInr(data.todayRevenue.value)}</strong>
                      </span>
                      <TrendPill metric={data.todayRevenue} />
                    </div>
                  )}
                </div>

                <SegmentedControl
                  ariaLabel="Chart visualization style"
                  size="sm"
                  value={chartType}
                  onChange={setChartType}
                  options={[
                    { value: "area", label: "Trend" },
                    { value: "bar", label: "Bars" },
                  ]}
                />
              </div>

              <CardContent className="pt-4">
                {isLoading || !data ? (
                  <Skeleton className="h-[260px] w-full rounded-xl" />
                ) : rangeOrdersTotal === 0 && rangeRevenueTotal === 0 ? (
                  <EmptyState
                    title="No order activity in this reporting window"
                    description="Switch to Week or Month to review earlier orders, or await new customer checkouts."
                    className="h-[260px]"
                  />
                ) : (
                  <DashboardSalesChart
                    data={data.chartSeries}
                    variant={chartType}
                  />
                )}
              </CardContent>
            </Card>

            {/* 2x2 Asymmetric Supporting Pastel KPI Grid */}
            <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <KpiCard
                surface="citrus"
                label="New orders today"
                icon={<ShoppingBag className="w-4 h-4" strokeWidth={1.75} />}
                loading={isLoading || !data}
                value={data ? <CountUpNumber value={data.todayOrders.value} /> : 0}
                badge={data && <TrendPill metric={data.todayOrders} />}
              />

              <KpiCard
                surface="apricot"
                label="Orders awaiting shipment"
                icon={<PackageCheck className="w-4 h-4" strokeWidth={1.75} />}
                loading={isLoading || !data}
                value={data ? <CountUpNumber value={data.ordersToShip.value} /> : 0}
                badge={data && <TrendPill metric={data.ordersToShip} invertPolarity />}
              />

              <KpiCard
                surface={data && data.lowStockItems.value > 0 ? "coral" : "seafoam"}
                label="Low-stock products"
                icon={<Boxes className="w-4 h-4" strokeWidth={1.75} />}
                loading={isLoading || !data}
                value={data ? <CountUpNumber value={data.lowStockItems.value} /> : 0}
                badge={data && <TrendPill metric={data.lowStockItems} invertPolarity />}
              />

              <KpiCard
                surface="lavender"
                label={`Avg order value (${range})`}
                icon={<IndianRupee className="w-4 h-4" strokeWidth={1.75} />}
                loading={isLoading || !data}
                value={periodAovPaise !== null ? formatInr(periodAovPaise) : "—"}
                meta={
                  rangeOrdersTotal > 0
                    ? `Derived from ${rangeOrdersTotal} order(s)`
                    : "No orders in period"
                }
              />
            </div>
          </div>

          {/* Visual Operational Fulfilment Pipeline Strip */}
          <Card>
            <CardContent className="py-4 px-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="admin-h3 text-[var(--admin-text)]">
                    Fulfilment &amp; Queue Overview
                  </h3>
                  <p className="text-[11px] text-[var(--admin-muted)]">
                    Live operational checkpoints from database records
                  </p>
                </div>
                <Link
                  href="/admin/orders"
                  className="text-xs font-medium text-[var(--admin-secondary)] hover:text-[var(--admin-text)] inline-flex items-center gap-1"
                >
                  Open Orders Workspace <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  {
                    label: "Unpaid > 30m",
                    count: attentionById.get("att-unpaid-30m")?.count ?? 0,
                    href: "/admin/orders?paymentStatus=pending",
                    tone: "border-[var(--admin-surface-apricot-border)] bg-[var(--admin-surface-apricot-bg)]",
                  },
                  {
                    label: "Awaiting Dispatch",
                    count: data?.ordersToShip.value ?? 0,
                    href: "/admin/orders?view=to_pack",
                    tone: "border-[var(--admin-surface-citrus-border)] bg-[var(--admin-surface-citrus-bg)]",
                  },
                  {
                    label: "Not Packed > 24h",
                    count: attentionById.get("att-unpacked-24h")?.count ?? 0,
                    href: "/admin/orders?status=paid",
                    tone: "border-[var(--admin-surface-apricot-border)] bg-[var(--admin-surface-apricot-bg)]",
                  },
                  {
                    label: "Dispatched Today",
                    count: data?.todaysShipments.length ?? 0,
                    href: "/admin/orders?status=shipped",
                    tone: "border-[var(--admin-surface-seafoam-border)] bg-[var(--admin-surface-seafoam-bg)]",
                  },
                  {
                    label: "Failed Payments",
                    count: attentionById.get("att-failed-pay")?.count ?? 0,
                    href: "/admin/orders?paymentStatus=failed",
                    tone: "border-[var(--admin-surface-coral-border)] bg-[var(--admin-surface-coral-bg)]",
                  },
                ].map((stage) => (
                  <Link
                    key={stage.label}
                    href={stage.href}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 hover:border-[var(--admin-text)]/40 transition-colors ${stage.tone}`}
                  >
                    <span className="text-xs font-medium text-[var(--admin-text)] truncate">
                      {stage.label}
                    </span>
                    <span className="text-base font-bold tabular-nums text-[var(--admin-text)]">
                      {isLoading ? "–" : stage.count}
                    </span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Lower Asymmetric Bento: Recent Orders + Top Sellers/Tournament vs Right Operations Centre */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Main Left 8 Columns */}
            <div className="xl:col-span-8 space-y-5">
              {/* Recent Orders Compact Table */}
              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Recent orders</CardTitle>
                    <p className="text-xs text-[var(--admin-secondary)] mt-0.5">
                      Latest orders in database — click a row to quick-inspect
                    </p>
                  </div>
                  <Link href="/admin/orders">
                    <Button type="button" variant="outline" size="sm">
                      All orders
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </Button>
                  </Link>
                </CardHeader>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse admin-table">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)]">
                          Order #
                        </th>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)]">
                          Customer
                        </th>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)]">
                          Product
                        </th>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)] text-right">
                          Amount
                        </th>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)]">
                          Payment
                        </th>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)]">
                          Fulfilment
                        </th>
                        <th className="py-2.5 px-4 text-xs font-semibold text-[var(--admin-secondary)] text-right">
                          Inspect
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)]">
                      {isLoading || !data ? (
                        Array.from({ length: 5 }).map((_, idx) => (
                          <tr key={idx}>
                            <td className="py-3 px-4" colSpan={7}>
                              <Skeleton className="h-5 w-full" />
                            </td>
                          </tr>
                        ))
                      ) : data.recentOrders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-10 px-4 text-center text-xs text-[var(--admin-secondary)]"
                          >
                            No orders recorded in the store database yet.
                          </td>
                        </tr>
                      ) : (
                        data.recentOrders.map((order) => (
                          <tr
                            key={order.id}
                            tabIndex={0}
                            onClick={() => setDrawerOrder(order)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setDrawerOrder(order);
                              }
                            }}
                            className="cursor-pointer hover:bg-[var(--admin-hover)] focus-visible:outline-none focus-visible:bg-[var(--admin-hover)] transition-colors"
                          >
                            <td className="py-3 px-4 font-semibold text-[var(--admin-text)] tabular-nums whitespace-nowrap">
                              <div>{order.orderNumber}</div>
                              <div className="text-[11px] font-normal text-[var(--admin-muted)]">
                                {formatAdminDate(order.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-[var(--admin-text)] whitespace-nowrap">
                                {order.customerName}
                              </div>
                              <div className="text-[11px] text-[var(--admin-muted)] whitespace-nowrap">
                                {order.city} · {order.paymentMethod.toUpperCase()}
                              </div>
                            </td>
                            <td className="py-3 px-4 max-w-[210px]">
                              <div className="truncate font-medium text-[var(--admin-text)]">
                                {order.items[0]?.productName ?? "Badminton gear"}
                              </div>
                              <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
                                {order.itemsCount} item(s)
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[var(--admin-text)] tabular-nums whitespace-nowrap">
                              {formatInr(order.totalPaise)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <StatusBadge status={order.paymentStatus} />
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <StatusBadge status={order.status} />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Inspect order ${order.orderNumber}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDrawerOrder(order);
                                }}
                              >
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Top Sellers & Upcoming Tournament */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Card>
                  <CardHeader className="flex items-center justify-between gap-2">
                    <CardTitle>Top sellers this week</CardTitle>
                    <Link
                      href="/admin/products"
                      className="text-xs font-medium text-[var(--admin-secondary)] hover:text-[var(--admin-text)]"
                    >
                      Catalogue
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {isLoading || !data ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))
                    ) : data.topSellersWeek.length === 0 ? (
                      <EmptyState
                        title="No paid orders this week"
                        description="Paid orders in the last 7 IST days will appear here."
                        icon={<Package className="w-4 h-4" strokeWidth={1.75} />}
                        className="py-6"
                      />
                    ) : (
                      data.topSellersWeek.map((seller, idx) => (
                        <div
                          key={seller.productId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-[#D4ED91] text-[#161B19] flex items-center justify-center text-xs font-bold shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-[var(--admin-text)] truncate">
                                {seller.name}
                              </div>
                              <div className="text-[11px] text-[var(--admin-muted)]">
                                {seller.brand} · {seller.unitsSold} sold
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[13px] font-semibold tabular-nums text-[var(--admin-text)]">
                              {formatInr(seller.revenuePaise)}
                            </div>
                            <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
                              {seller.stockTotal} in stock
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2">
                      <Trophy
                        className="w-4 h-4 text-[var(--admin-amber)]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      Upcoming tournament
                    </CardTitle>
                    <Link
                      href="/admin/tournaments"
                      className="text-xs font-medium text-[var(--admin-secondary)] hover:text-[var(--admin-text)]"
                    >
                      Manage
                    </Link>
                  </CardHeader>
                  <CardContent>
                    {isLoading || !data ? (
                      <Skeleton className="h-40 w-full" />
                    ) : !data.upcomingTournament ? (
                      <EmptyState
                        title="No upcoming tournaments"
                        description="Scheduled events will appear here."
                        className="py-6"
                      />
                    ) : (
                      <div className="space-y-3.5">
                        <div>
                          <div className="text-sm font-semibold text-[var(--admin-text)]">
                            {data.upcomingTournament.title}
                          </div>
                          <div className="text-xs text-[var(--admin-secondary)] mt-1 flex items-center gap-1.5">
                            <CalendarDays className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                            <span>
                              {formatAdminDate(data.upcomingTournament.startDate)} ·{" "}
                              {data.upcomingTournament.venue}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[var(--admin-secondary)]">
                              Player Registrations
                            </span>
                            <span className="font-bold tabular-nums text-[var(--admin-text)]">
                              {data.upcomingTournament.registrationsCount} /{" "}
                              {data.upcomingTournament.capacity}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--admin-border)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#D4ED91]"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (data.upcomingTournament.registrationsCount /
                                      data.upcomingTournament.capacity) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[var(--admin-muted)]">
                            <span>Entry Fee</span>
                            <span className="tabular-nums font-medium text-[var(--admin-text)]">
                              {formatInr(data.upcomingTournament.entryFeePaise)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {data.upcomingTournament.categories.map((cat) => (
                            <span
                              key={cat}
                              className="px-2 py-0.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] text-[11px] font-medium text-[var(--admin-secondary)]"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Right 4 Columns: Operations Centre */}
            <div className="xl:col-span-4 space-y-5">
              <Card>
                <CardHeader className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle
                      className="w-4 h-4 text-[var(--admin-amber)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Operations centre
                  </CardTitle>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] tabular-nums">
                    {attentionCount}
                  </span>
                </CardHeader>

                <CardContent className="space-y-2.5">
                  {isLoading || !data ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-14 w-full" />
                    ))
                  ) : (
                    data.attentionItems.map((item) => {
                      const pillColor =
                        item.count === 0
                          ? "bg-[var(--admin-green-bg)] text-[var(--admin-green)]"
                          : item.severity === "red"
                          ? "bg-[var(--admin-red-bg)] text-[var(--admin-red)]"
                          : item.severity === "amber"
                          ? "bg-[var(--admin-amber-bg)] text-[var(--admin-amber)]"
                          : "bg-[var(--admin-blue-bg)] text-[var(--admin-blue)]";

                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3.5 py-2.5 hover:bg-[var(--admin-hover)] transition-colors group"
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-[var(--admin-text)] truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[var(--admin-muted)] truncate">
                              {item.detail}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-xs font-bold tabular-nums ${pillColor}`}
                            >
                              {item.count}
                            </span>
                            <ChevronRight
                              className="w-4 h-4 text-[var(--admin-muted)] group-hover:text-[var(--admin-text)]"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </div>
                        </Link>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Truck
                      className="w-4 h-4 text-[var(--admin-blue)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Today&apos;s shipments
                  </CardTitle>
                  <Link
                    href="/admin/orders?status=shipped"
                    className="text-xs font-medium text-[var(--admin-secondary)] hover:text-[var(--admin-text)]"
                  >
                    Track
                  </Link>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {isLoading || !data ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))
                  ) : data.todaysShipments.length === 0 ? (
                    <EmptyState
                      title="No dispatches today"
                      description="Packed or shipped orders updated today in IST will appear here."
                      icon={<Truck className="w-4 h-4" strokeWidth={1.75} />}
                      className="py-6"
                    />
                  ) : (
                    data.todaysShipments.map((s) => (
                      <Link
                        key={s.id}
                        href={`/admin/orders/${s.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3 py-2.5 hover:bg-[var(--admin-hover)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--admin-text)] tabular-nums truncate">
                            {s.orderNumber} · {s.customerName}
                          </div>
                          <div className="text-[11px] text-[var(--admin-muted)] truncate">
                            {s.courier} · {s.trackingNumber ?? "Pending AWB"} · {s.city}
                          </div>
                        </div>
                        <StatusBadge status={s.status} />
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      <OrderDetailDrawer
        order={drawerOrder}
        onClose={() => setDrawerOrder(null)}
        canOpenFullPage={Boolean(permissions?.canManageOrders)}
      />
    </AdminShell>
  );
}
