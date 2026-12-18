import { asc, desc, eq } from "drizzle-orm";
import type { OrderStatus, PaymentStatus } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import type { ShellStatusResponse } from "@/lib/api/client";
import type {
  DashboardAttentionItem,
  DashboardChartRange,
  DashboardShipmentSummary,
  DashboardSummary,
  DashboardTopSeller,
  NotificationAlert,
  Order,
  OrderItem,
  Tournament,
} from "@/lib/api/types";
import {
  buildFlowMetric,
  buildIstSalesChartSeries,
  buildSnapshotMetric,
  DAY_MS,
  formatIstDateString,
  getStartOfIstDayMs,
} from "@/lib/domain/dashboard-metrics";
import { computeAvailableOnline } from "@/lib/server/inventory-math";

const BILLING_MODE_LABELS: Record<
  (typeof schema.billingModeEnum.enumValues)[number],
  string
> = {
  case_a_api: "Case A · Live Billing API",
  case_a_file: "Case A · Batch File Sync",
  case_b_allocated: "Case B1 · Allocated Stock",
  case_c_builtin: "Case C · Built-in Ledger",
};

type DbOrderStatus = (typeof schema.orderStatusEnum.enumValues)[number];
type DbPaymentStatus = (typeof schema.paymentStatusEnum.enumValues)[number];

const EXCLUDED_ORDER_STATUSES = new Set<DbOrderStatus>([
  "cancelled",
  "payment_failed",
]);

const NON_REVENUE_ORDER_STATUSES = new Set<DbOrderStatus>([
  "pending_payment",
  "cancelled",
  "payment_failed",
  "return_requested",
  "returned",
]);

const TO_SHIP_DB_STATUSES = new Set<DbOrderStatus>([
  "placed",
  "paid",
  "confirmed",
  "processing",
  "invoiced",
  "packed",
  "ready_for_dispatch",
]);

const SHIPMENT_DB_STATUSES = new Set<DbOrderStatus>([
  "packed",
  "ready_for_dispatch",
  "shipped",
  "out_for_delivery",
  "delivered",
]);

export function mapDbOrderStatusToAdmin(status: DbOrderStatus): OrderStatus {
  return status;
}

export function isRecognizedOrder(
  status: DbOrderStatus,
  paymentStatus: DbPaymentStatus
): boolean {
  return !EXCLUDED_ORDER_STATUSES.has(status) && paymentStatus !== "failed";
}

export function isRecognizedRevenueOrder(
  status: DbOrderStatus,
  paymentStatus: DbPaymentStatus
): boolean {
  return (
    (paymentStatus === "paid" || paymentStatus === "partially_refunded") &&
    !NON_REVENUE_ORDER_STATUSES.has(status)
  );
}

function mapDbTournament(
  row: typeof schema.tournaments.$inferSelect,
  todayIstDate: string
): Tournament {
  const categories = row.category
    .split(/[,/]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    id: row.id,
    title: row.title,
    city: row.city,
    venue: row.venue,
    startDate: row.startDate,
    categories: categories.length > 0 ? categories : [row.category],
    entryFeePaise: row.entryFeePaise,
    capacity: row.maxSlots,
    registrationsCount: row.registeredCount,
    status: row.isOpen
      ? "open"
      : row.startDate < todayIstDate
      ? "completed"
      : "closed",
  };
}

async function queryUpcomingTournament(todayIstDate: string): Promise<Tournament | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.tournaments)
    .orderBy(asc(schema.tournaments.startDate));

  if (rows.length === 0) return null;

  const upcomingOpen =
    rows.find((t) => t.isOpen && t.startDate >= todayIstDate) ??
    rows.find((t) => t.isOpen) ??
    rows.find((t) => t.startDate >= todayIstDate) ??
    rows[0];

  return mapDbTournament(upcomingOpen, todayIstDate);
}

export async function getDatabaseShellStatus(): Promise<ShellStatusResponse> {
  await ensureDbReady();
  const db = getDb();

  const nowMs = Date.now();
  const startOfTodayMs = getStartOfIstDayMs(nowMs);
  const todayIstDate = formatIstDateString(startOfTodayMs);

  const [settingsRows, syncJobs, orderRows, variantRows, upcomingTournament] =
    await Promise.all([
      db
        .select()
        .from(schema.storeSettings)
        .where(eq(schema.storeSettings.id, 1))
        .limit(1),
      db
        .select()
        .from(schema.billingSyncJobs)
        .orderBy(desc(schema.billingSyncJobs.createdAt))
        .limit(20),
      db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)),
      db.select().from(schema.productVariants),
      queryUpcomingTournament(todayIstDate),
    ]);

  const settings = settingsRows[0];
  const failedJobsCount = syncJobs.filter((j) => j.status === "failed").length;
  const pendingBillingOrders = orderRows.filter(
    (o) => o.billingSyncStatus === "pending" || o.billingSyncStatus === "failed"
  ).length;

  const latestSuccessJob = syncJobs.find((j) => j.status === "success");
  const lastSuccessfulSyncAt =
    settings?.billingSyncLastSuccessAt?.toISOString() ??
    latestSuccessJob?.createdAt.toISOString() ??
    settings?.updatedAt?.toISOString() ??
    new Date(nowMs).toISOString();

  const hasSyncError =
    Boolean(settings?.billingSyncLastError) || failedJobsCount > 0;

  const alerts: NotificationAlert[] = [];

  if (hasSyncError) {
    alerts.push({
      id: "alert-sync-error",
      severity: "red",
      title: "Billing sync needs attention",
      detail:
        settings?.billingSyncLastError ??
        `${failedJobsCount} failed billing sync job(s) recorded.`,
      href: "/admin/sync",
      createdAt: new Date(nowMs).toISOString(),
    });
  }

  const failedPayments = orderRows.filter(
    (o) => o.paymentStatus === "failed" || o.status === "payment_failed"
  );
  if (failedPayments.length > 0) {
    alerts.push({
      id: "alert-failed-payments",
      severity: "red",
      title: `${failedPayments.length} failed payment(s)`,
      detail: `Latest: ${failedPayments[0].orderNumber} (${failedPayments[0].customerName})`,
      href: "/admin/orders?paymentStatus=failed",
      createdAt: failedPayments[0].createdAt.toISOString(),
    });
  }

  const unpackedOver24h = orderRows.filter(
    (o) =>
      (o.status === "paid" || o.status === "invoiced") &&
      nowMs - o.createdAt.getTime() > DAY_MS
  );
  if (unpackedOver24h.length > 0) {
    alerts.push({
      id: "alert-unpacked-24h",
      severity: "amber",
      title: `${unpackedOver24h.length} order(s) awaiting packing > 24h`,
      detail: `Oldest pending: ${unpackedOver24h[unpackedOver24h.length - 1].orderNumber}`,
      href: "/admin/orders?status=paid",
      createdAt: unpackedOver24h[unpackedOver24h.length - 1].createdAt.toISOString(),
    });
  }

  const outOfStockVariants = variantRows.filter(
    (v) =>
      !v.isArchived &&
      (computeAvailableOnline(v) <= 0 || v.physicalStock <= 0)
  );
  if (outOfStockVariants.length > 0) {
    alerts.push({
      id: "alert-oos-variants",
      severity: "amber",
      title: `${outOfStockVariants.length} SKU variant(s) out of stock`,
      detail: "Review low and zero-stock inventory levels.",
      href: "/admin/inventory?stockHealth=out_of_stock",
      createdAt: new Date(nowMs).toISOString(),
    });
  }

  return {
    syncHealth: {
      status: hasSyncError ? "sync_error" : "healthy",
      billingMode: settings
        ? BILLING_MODE_LABELS[settings.billingMode]
        : "Case B1 · Allocated Stock",
      lastSuccessfulSyncAt,
      queueSize: pendingBillingOrders,
      failedJobsCount,
    },
    nextTournament: upcomingTournament,
    alerts,
  };
}

export async function getDatabaseDashboardSummary(
  range: DashboardChartRange
): Promise<DashboardSummary> {
  await ensureDbReady();
  const db = getDb();

  const nowMs = Date.now();
  const startOfTodayMs = getStartOfIstDayMs(nowMs);
  const endOfTodayMs = startOfTodayMs + DAY_MS;
  const startOfYesterdayMs = startOfTodayMs - DAY_MS;
  const todayIstDate = formatIstDateString(startOfTodayMs);

  const [
    orderRows,
    orderItemRows,
    productRows,
    variantRows,
    syncJobRows,
    upcomingTournament,
  ] = await Promise.all([
    db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)),
    db.select().from(schema.orderItems),
    db.select().from(schema.products),
    db.select().from(schema.productVariants),
    db
      .select()
      .from(schema.billingSyncJobs)
      .orderBy(desc(schema.billingSyncJobs.createdAt))
      .limit(50),
    queryUpcomingTournament(todayIstDate),
  ]);

  const productById = new Map(productRows.map((p) => [p.id, p]));
  const variantById = new Map(variantRows.map((v) => [v.id, v]));
  const variantsByProductId = new Map<
    string,
    Array<typeof schema.productVariants.$inferSelect>
  >();
  for (const v of variantRows) {
    const list = variantsByProductId.get(v.productId) ?? [];
    list.push(v);
    variantsByProductId.set(v.productId, list);
  }

  const itemsByOrderId = new Map<
    string,
    Array<typeof schema.orderItems.$inferSelect>
  >();
  for (const item of orderItemRows) {
    const list = itemsByOrderId.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrderId.set(item.orderId, list);
  }

  // 1. Today vs Yesterday Orders & Revenue (IST half-open intervals)
  let todayOrdersCount = 0;
  let yesterdayOrdersCount = 0;
  let todayRevenuePaise = 0;
  let yesterdayRevenuePaise = 0;

  for (const o of orderRows) {
    const t = o.createdAt.getTime();
    const recognizedOrder = isRecognizedOrder(o.status, o.paymentStatus);
    const recognizedRevenue = isRecognizedRevenueOrder(o.status, o.paymentStatus);
    const netOrderPaise = Math.max(0, o.totalPaise - (o.refundedPaise ?? 0));

    if (t >= startOfTodayMs && t < endOfTodayMs) {
      if (recognizedOrder) todayOrdersCount += 1;
      if (recognizedRevenue) todayRevenuePaise += netOrderPaise;
    } else if (t >= startOfYesterdayMs && t < startOfTodayMs) {
      if (recognizedOrder) yesterdayOrdersCount += 1;
      if (recognizedRevenue) yesterdayRevenuePaise += netOrderPaise;
    }
  }

  // 2. Live operational queue: Orders awaiting shipment
  const ordersToShipCount = orderRows.filter((o) =>
    TO_SHIP_DB_STATUSES.has(o.status)
  ).length;

  // 3. Live inventory health: Published products with any variant <= lowStockThreshold or 0 stock
  const productTotalPhysical = new Map<string, number>();
  const productTotalSellable = new Map<string, number>();
  let lowStockProductsCount = 0;

  for (const p of productRows) {
    const pVariants = variantsByProductId.get(p.id) ?? [];
    let physicalSum = 0;
    let sellableSum = 0;
    let hasLowOrEmptyVariant = pVariants.length === 0;

    for (const v of pVariants) {
      if (v.isArchived) continue;
      const sellable = computeAvailableOnline(v);
      physicalSum += v.physicalStock;
      sellableSum += sellable;
      if (v.physicalStock <= v.lowStockThreshold || sellable <= v.lowStockThreshold) {
        hasLowOrEmptyVariant = true;
      }
    }

    productTotalPhysical.set(p.id, physicalSum);
    productTotalSellable.set(p.id, sellableSum);

    if (p.status === "published" && hasLowOrEmptyVariant) {
      lowStockProductsCount += 1;
    }
  }

  // 4. Sales Overview chart series in IST
  const chartSeries = buildIstSalesChartSeries(
    orderRows.map((o) => ({
      createdAtMs: o.createdAt.getTime(),
      totalPaise: Math.max(0, o.totalPaise - (o.refundedPaise ?? 0)),
      isRecognizedOrder: isRecognizedOrder(o.status, o.paymentStatus),
      isRecognizedRevenue: isRecognizedRevenueOrder(o.status, o.paymentStatus),
    })),
    range,
    startOfTodayMs
  );

  // 5. Recent orders (latest 10 orders regardless of status so operators see full visibility)
  const recentRows = orderRows.slice(0, 10);
  const recentOrders: Order[] = recentRows.map((o) => {
    const rawItems = itemsByOrderId.get(o.id) ?? [];
    const mappedItems: OrderItem[] = rawItems.map((item) => {
      const variant = item.variantId ? variantById.get(item.variantId) : undefined;
      const product = variant ? productById.get(variant.productId) : undefined;
      return {
        id: item.id,
        productId: variant?.productId ?? product?.id ?? item.sku,
        variantId: item.variantId ?? item.sku,
        sku: item.sku,
        productName: item.productName,
        variantLabel: item.variantLabel,
        thumbnailUrl: product?.images?.[0] ?? "",
        hsnCode: item.hsnCode,
        gstRateBps: item.gstRateBps,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        gstPaise: item.gstPaise,
        totalPaise: item.totalPaise,
      };
    });

    const mappedStatus = mapDbOrderStatusToAdmin(o.status);
    const itemsCount = mappedItems.reduce((sum, it) => sum + it.quantity, 0);

    return {
      id: o.id,
      orderNumber: o.orderNumber,
      customerId: o.customerId ?? o.customerEmail,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      customerPhone: o.customerPhone,
      city: o.shippingAddress?.city ?? "—",
      state: o.shippingAddress?.state ?? "—",
      pincode: o.shippingAddress?.pincode ?? "—",
      addressLine: o.shippingAddress?.line1 ?? "—",
      gstin: o.shippingAddress?.gstin ?? o.billingAddress?.gstin ?? null,
      channel: o.sessionScope === "pos" ? "pos" : "online",
      status: mappedStatus,
      paymentStatus: o.paymentStatus as PaymentStatus,
      paymentMethod: o.paymentMethod,
      payment: {
        id: `pay-${o.id}`,
        method: o.paymentMethod,
        status: o.paymentStatus as PaymentStatus,
        gatewayRef: o.paymentGatewayRef ?? null,
        amountPaise: o.totalPaise,
        paidAt: o.paymentStatus === "paid" ? o.updatedAt.toISOString() : null,
      },
      shipment: {
        id: `ship-${o.id}`,
        courier: o.courierName ?? null,
        trackingNumber: o.trackingNumber ?? null,
        labelUrl: o.billingInvoiceUrl ?? null,
        shippedAt:
          o.status === "shipped" || o.status === "delivered"
            ? o.updatedAt.toISOString()
            : null,
        deliveredAt: o.status === "delivered" ? o.updatedAt.toISOString() : null,
      },
      invoiceId: o.billingInvoiceNumber ? `inv-${o.id}` : null,
      invoiceNumber: o.billingInvoiceNumber ?? null,
      itemsCount,
      items: mappedItems,
      subtotalPaise: o.subtotalPaise,
      gstPaise: o.gstPaise,
      shippingPaise: o.shippingPaise,
      discountPaise: o.discountPaise,
      totalPaise: o.totalPaise,
      notes: o.notes ?? null,
      timeline: [
        {
          id: `tl-${o.id}`,
          status: mappedStatus,
          actorName: "System",
          note: `Order status: ${mappedStatus}`,
          createdAt: o.updatedAt.toISOString(),
        },
      ],
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    };
  });

  // 6. Needs attention panel (exact DB queries and statuses)
  const failedPaymentsCount = orderRows.filter(
    (o) => o.paymentStatus === "failed" || o.status === "payment_failed"
  ).length;

  const unpaidOver30MinCount = orderRows.filter(
    (o) =>
      o.paymentStatus === "pending" &&
      o.status === "pending_payment" &&
      nowMs - o.createdAt.getTime() > 30 * 60_000
  ).length;

  const unpackedOver24HrsCount = orderRows.filter(
    (o) =>
      (o.status === "paid" || o.status === "invoiced") &&
      nowMs - o.createdAt.getTime() > DAY_MS
  ).length;

  const oosOrderedProductIds = new Set<string>();
  const recognizedOrderIds = new Set(
    orderRows
      .filter((o) => isRecognizedOrder(o.status, o.paymentStatus))
      .map((o) => o.id)
  );
  for (const item of orderItemRows) {
    if (!recognizedOrderIds.has(item.orderId) || !item.variantId) continue;
    const variant = variantById.get(item.variantId);
    if (!variant) continue;
    const totalPhysical = productTotalPhysical.get(variant.productId) ?? 0;
    const totalSellable = productTotalSellable.get(variant.productId) ?? 0;
    if (totalPhysical <= 0 || totalSellable <= 0) {
      oosOrderedProductIds.add(variant.productId);
    }
  }

  const failedSyncJobsCount = syncJobRows.filter(
    (j) => j.status === "failed"
  ).length;
  const queuedBillingCount = orderRows.filter(
    (o) =>
      o.billingSyncStatus === "pending" || o.billingSyncStatus === "failed"
  ).length;
  const syncAttentionCount =
    failedSyncJobsCount > 0 ? failedSyncJobsCount : queuedBillingCount;

  const attentionItems: DashboardAttentionItem[] = [
    {
      id: "att-failed-pay",
      severity: "red",
      title: "Failed payments",
      count: failedPaymentsCount,
      detail: "Gateway declined or expired UPI attempts",
      href: "/admin/orders?paymentStatus=failed",
    },
    {
      id: "att-unpaid-30m",
      severity: "amber",
      title: "Unpaid > 30 mins",
      count: unpaidOver30MinCount,
      detail: "Pending checkout or COD orders awaiting payment",
      href: "/admin/orders?paymentStatus=pending",
    },
    {
      id: "att-unpacked-24h",
      severity: "amber",
      title: "Not packed > 24 hrs",
      count: unpackedOver24HrsCount,
      detail: "Paid / invoiced orders awaiting dispatch",
      href: "/admin/orders?status=paid",
    },
    {
      id: "att-oos-bestsellers",
      severity: "red",
      title: "Out-of-stock bestsellers",
      count: oosOrderedProductIds.size,
      detail: "Previously ordered products with 0 sellable stock",
      href: "/admin/inventory?stockHealth=out_of_stock",
    },
    {
      id: "att-sync-errors",
      severity: failedSyncJobsCount > 0 ? "red" : "blue",
      title: "Billing & courier sync queue",
      count: syncAttentionCount,
      detail:
        failedSyncJobsCount > 0
          ? `${failedSyncJobsCount} failed job(s) need retry`
          : queuedBillingCount > 0
          ? `${queuedBillingCount} order(s) pending billing sync`
          : "0 queued · Sync healthy",
      href: "/admin/sync",
    },
  ];

  // 7. Top sellers this week (last 7 IST days, strictly paid non-returned orders)
  const weekStartMs = startOfTodayMs - 6 * DAY_MS;
  const paidWeekOrderIds = new Set(
    orderRows
      .filter(
        (o) =>
          o.createdAt.getTime() >= weekStartMs &&
          o.createdAt.getTime() < endOfTodayMs &&
          isRecognizedRevenueOrder(o.status, o.paymentStatus)
      )
      .map((o) => o.id)
  );

  const sellerAgg = new Map<
    string,
    { units: number; revenuePaise: number; fallbackName: string }
  >();
  for (const item of orderItemRows) {
    if (!paidWeekOrderIds.has(item.orderId)) continue;
    const variant = item.variantId ? variantById.get(item.variantId) : undefined;
    const key = variant?.productId ?? item.sku;
    const prev = sellerAgg.get(key) ?? {
      units: 0,
      revenuePaise: 0,
      fallbackName: item.productName,
    };
    prev.units += item.quantity;
    prev.revenuePaise += item.totalPaise;
    sellerAgg.set(key, prev);
  }

  const topSellersWeek: DashboardTopSeller[] = Array.from(sellerAgg.entries())
    .map(([productId, agg]) => {
      const prod = productById.get(productId);
      return {
        productId,
        name: prod?.name ?? agg.fallbackName,
        brand: prod?.brand ?? "Yonex",
        category: prod?.category ?? "racquets",
        unitsSold: agg.units,
        revenuePaise: agg.revenuePaise,
        stockTotal: productTotalPhysical.get(productId) ?? 0,
      };
    })
    .sort((a, b) => b.revenuePaise - a.revenuePaise || b.unitsSold - a.unitsSold)
    .slice(0, 5);

  // 8. Today's shipments: strictly packed/shipped/delivered updated or created today in IST
  const todaysShipments: DashboardShipmentSummary[] = orderRows
    .filter((o) => {
      if (!SHIPMENT_DB_STATUSES.has(o.status)) return false;
      const activityMs = Math.max(o.updatedAt.getTime(), o.createdAt.getTime());
      return activityMs >= startOfTodayMs && activityMs < endOfTodayMs;
    })
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      city: o.shippingAddress?.city ?? "—",
      courier: o.courierName ?? "Awaiting Pickup",
      trackingNumber: o.trackingNumber ?? null,
      status: mapDbOrderStatusToAdmin(o.status),
      createdAt: o.updatedAt.toISOString(),
    }));

  return {
    anchorDate: todayIstDate,
    todayOrders: buildFlowMetric(todayOrdersCount, yesterdayOrdersCount),
    todayRevenue: buildFlowMetric(todayRevenuePaise, yesterdayRevenuePaise),
    ordersToShip: buildSnapshotMetric(ordersToShipCount, "Live fulfilment queue"),
    lowStockItems: buildSnapshotMetric(
      lowStockProductsCount,
      "SKUs at or below threshold"
    ),
    range,
    chartSeries,
    recentOrders,
    attentionItems,
    topSellersWeek,
    todaysShipments,
    upcomingTournament,
  };
}
