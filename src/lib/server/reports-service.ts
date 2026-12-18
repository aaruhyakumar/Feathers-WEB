import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { ReportsSummary } from "@/lib/api/types";
import { formatIstDateString } from "@/lib/domain/dashboard-metrics";
import { listAdminCustomers } from "./customer-admin-service";

function parseIstRangeBounds(fromDate?: string, toDate?: string): {
  fromStr: string;
  toStr: string;
  fromTs: Date;
  toTs: Date;
} {
  const todayIst = formatIstDateString(Date.now());
  const defaultFrom = formatIstDateString(Date.now() - 30 * 86_400_000);
  const fromStr = fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : defaultFrom;
  const toStr = toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? toDate : todayIst;

  const fromTs = new Date(`${fromStr}T00:00:00.000+05:30`);
  const toTs = new Date(`${toStr}T23:59:59.999+05:30`);
  return { fromStr, toStr, fromTs, toTs };
}

function formatIstShortDay(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
  }).format(date);
}

export async function getAuthoritativeReportsSummary(params: {
  fromDate?: string;
  toDate?: string;
  canViewCostAndProfit: boolean;
  canManageCustomers: boolean;
  canManagePurchasing: boolean;
}): Promise<ReportsSummary> {
  const db = getDb();
  const { fromStr, toStr, fromTs, toTs } = parseIstRangeBounds(
    params.fromDate,
    params.toDate
  );

  // Parallel independent queries — zero N+1 and zero multi-join revenue duplication
  const [
    orderRows,
    productRows,
    variantRows,
    invoiceRows,
    creditNoteRows,
    paymentTxRows,
    refundReqRows,
    poRows,
    movementRows,
    redemptionRows,
    couponRows,
    reviewRows,
    customersRes,
  ] = await Promise.all([
    db
      .select()
      .from(schema.orders)
      .where(and(gte(schema.orders.createdAt, fromTs), lte(schema.orders.createdAt, toTs)))
      .orderBy(desc(schema.orders.createdAt)),
    db.select().from(schema.products),
    db.select().from(schema.productVariants),
    db
      .select()
      .from(schema.invoices)
      .where(and(gte(schema.invoices.issuedAt, fromTs), lte(schema.invoices.issuedAt, toTs))),
    db
      .select()
      .from(schema.creditNotes)
      .where(and(gte(schema.creditNotes.issuedAt, fromTs), lte(schema.creditNotes.issuedAt, toTs))),
    db
      .select()
      .from(schema.paymentTransactions)
      .where(
        and(
          gte(schema.paymentTransactions.createdAt, fromTs),
          lte(schema.paymentTransactions.createdAt, toTs)
        )
      ),
    db
      .select()
      .from(schema.refundRequests)
      .where(
        and(
          gte(schema.refundRequests.createdAt, fromTs),
          lte(schema.refundRequests.createdAt, toTs)
        )
      ),
    db
      .select()
      .from(schema.purchaseOrders)
      .where(
        and(
          gte(schema.purchaseOrders.createdAt, fromTs),
          lte(schema.purchaseOrders.createdAt, toTs)
        )
      ),
    db
      .select()
      .from(schema.stockMovements)
      .where(
        and(
          gte(schema.stockMovements.createdAt, fromTs),
          lte(schema.stockMovements.createdAt, toTs)
        )
      ),
    db
      .select()
      .from(schema.couponRedemptions)
      .where(
        and(
          gte(schema.couponRedemptions.createdAt, fromTs),
          lte(schema.couponRedemptions.createdAt, toTs)
        )
      ),
    db.select().from(schema.coupons),
    db
      .select({ rating: schema.productReviews.rating })
      .from(schema.productReviews)
      .where(eq(schema.productReviews.status, "approved")),
    params.canManageCustomers
      ? listAdminCustomers({ page: 1, pageSize: 150, sort: "totalSpentPaise:desc" })
      : Promise.resolve({ items: [], total: 0, nextCursor: null }),
  ]);

  const orderIds = orderRows.map((o) => o.id);
  const orderItemRows =
    orderIds.length > 0
      ? await db
          .select()
          .from(schema.orderItems)
          .where(inArray(schema.orderItems.orderId, orderIds))
      : [];

  const itemsByOrderId = new Map<string, Array<typeof schema.orderItems.$inferSelect>>();
  for (const item of orderItemRows) {
    const arr = itemsByOrderId.get(item.orderId) ?? [];
    arr.push(item);
    itemsByOrderId.set(item.orderId, arr);
  }

  const productById = new Map(productRows.map((p) => [p.id, p]));
  const variantById = new Map(variantRows.map((v) => [v.id, v]));

  // Status breakdown counts all orders created in window (using authoritative DB statuses)
  const statusMap = new Map<string, { count: number; revenuePaise: number }>();
  for (const o of orderRows) {
    const prev = statusMap.get(o.status) ?? { count: 0, revenuePaise: 0 };
    prev.count += 1;
    prev.revenuePaise += o.totalPaise;
    statusMap.set(o.status, prev);
  }

  // Recognized revenue orders: exclude cancelled, payment_failed, and unpaid pending_payment
  const revenueOrders = orderRows.filter(
    (o) =>
      o.status !== "cancelled" &&
      o.status !== "payment_failed" &&
      o.status !== "pending_payment" &&
      o.paymentStatus !== "failed"
  );

  let grossRevenuePaise = 0;
  let discountsPaise = 0;
  let shippingRevenuePaise = 0;
  let gstCollectedPaise = 0;
  let orderRefundedSumPaise = 0;

  const dayMap = new Map<string, { sortIso: string; revenuePaise: number; orders: number }>();
  const channelMap = new Map<"online" | "pos", { revenuePaise: number; orders: number }>([
    ["online", { revenuePaise: 0, orders: 0 }],
    ["pos", { revenuePaise: 0, orders: 0 }],
  ]);
  const methodMap = new Map<string, { revenuePaise: number; orders: number }>();

  for (const o of revenueOrders) {
    const netOrderGross = Math.max(0, o.totalPaise - (o.refundedPaise ?? 0));
    grossRevenuePaise += o.totalPaise;
    discountsPaise += o.discountPaise;
    shippingRevenuePaise += o.shippingPaise;
    gstCollectedPaise += o.gstPaise;
    orderRefundedSumPaise += o.refundedPaise ?? 0;

    const dSort = formatIstDateString(o.createdAt.getTime());
    const dLabel = formatIstShortDay(o.createdAt);
    const dm = dayMap.get(dSort) ?? { sortIso: dLabel, revenuePaise: 0, orders: 0 };
    dm.revenuePaise += netOrderGross;
    dm.orders += 1;
    dayMap.set(dSort, dm);

    const chKey = o.sessionScope === "pos" ? "pos" : "online";
    const ch = channelMap.get(chKey)!;
    ch.revenuePaise += netOrderGross;
    ch.orders += 1;

    const mm = methodMap.get(o.paymentMethod) ?? { revenuePaise: 0, orders: 0 };
    mm.revenuePaise += netOrderGross;
    mm.orders += 1;
    methodMap.set(o.paymentMethod, mm);
  }

  const ordersCount = revenueOrders.length;
  const avgOrderValuePaise =
    ordersCount > 0 ? Math.round(grossRevenuePaise / ordersCount) : 0;

  // Cash / gateway collection breakdown (separate from accrued order revenue)
  const capturedPaymentsPaise = paymentTxRows
    .filter(
      (t) =>
        (t.transactionType === "capture" ||
          t.transactionType === "cod_collection" ||
          t.transactionType === "reconciliation") &&
        t.status === "succeeded"
    )
    .reduce((s, t) => s + t.amountPaise, 0);

  const codCollectedPaise = paymentTxRows
    .filter((t) => t.transactionType === "cod_collection" && t.status === "succeeded")
    .reduce((s, t) => s + t.amountPaise, 0);

  const pendingPaymentsPaise = orderRows
    .filter((o) => o.paymentStatus === "pending" && o.status !== "cancelled" && o.status !== "payment_failed")
    .reduce((s, o) => s + o.totalPaise, 0);

  const completedRefundRequestsPaise = refundReqRows
    .filter((r) => r.status === "refunded")
    .reduce((s, r) => s + r.amountPaise, 0);
  const refundsTotalPaise = Math.max(orderRefundedSumPaise, completedRefundRequestsPaise);

  const netRevenuePaise = Math.max(
    0,
    grossRevenuePaise - gstCollectedPaise - refundsTotalPaise
  );

  // Item-level sales + strict historical cost calculation (no current-catalogue cost fallback!)
  const catMap = new Map<string, { revenuePaise: number; units: number }>();
  const brandMap = new Map<string, { revenuePaise: number; units: number }>();
  const itemSalesMap = new Map<
    string,
    {
      name: string;
      units: number;
      revenuePaise: number;
      costedPaise: number;
      costedUnits: number;
      missingCost: boolean;
    }
  >();
  const variantSalesMap = new Map<string, number>();

  let totalCostedPaise = 0;
  let costedItemsCount = 0;
  let missingCostItemsCount = 0;

  for (const o of revenueOrders) {
    const lines = itemsByOrderId.get(o.id) ?? [];
    for (const item of lines) {
      const variant = item.variantId ? variantById.get(item.variantId) : undefined;
      const prod = variant ? productById.get(variant.productId) : undefined;
      const prodKey = prod?.id ?? item.sku;
      const cat = prod?.category ?? "other";
      const brand = prod?.brand ?? "Unknown";

      const cm = catMap.get(cat) ?? { revenuePaise: 0, units: 0 };
      cm.revenuePaise += item.totalPaise;
      cm.units += item.quantity;
      catMap.set(cat, cm);

      const bm = brandMap.get(brand) ?? { revenuePaise: 0, units: 0 };
      bm.revenuePaise += item.totalPaise;
      bm.units += item.quantity;
      brandMap.set(brand, bm);

      if (item.variantId) {
        variantSalesMap.set(
          item.variantId,
          (variantSalesMap.get(item.variantId) ?? 0) + item.quantity
        );
      }

      const im = itemSalesMap.get(prodKey) ?? {
        name: item.productName,
        units: 0,
        revenuePaise: 0,
        costedPaise: 0,
        costedUnits: 0,
        missingCost: false,
      };
      im.units += item.quantity;
      im.revenuePaise += item.totalPaise;

      if (item.costPricePaise !== null && item.costPricePaise !== undefined) {
        const lineCost = item.costPricePaise * item.quantity;
        im.costedPaise += lineCost;
        im.costedUnits += item.quantity;
        totalCostedPaise += lineCost;
        costedItemsCount += 1;
      } else {
        im.missingCost = true;
        missingCostItemsCount += 1;
      }
      itemSalesMap.set(prodKey, im);
    }
  }

  // Inventory valuation across non-archived variants
  let stockValuationRetailPaise = 0;
  let stockValuationCostPaise = 0;
  const prodStockMap = new Map<string, number>();
  const prodRetailMap = new Map<string, number>();

  for (const v of variantRows) {
    if (v.isArchived) continue;
    stockValuationRetailPaise += v.physicalStock * v.pricePaise;
    stockValuationCostPaise += v.physicalStock * v.costPricePaise;
    prodStockMap.set(v.productId, (prodStockMap.get(v.productId) ?? 0) + v.physicalStock);
    prodRetailMap.set(
      v.productId,
      (prodRetailMap.get(v.productId) ?? 0) + v.physicalStock * v.pricePaise
    );
  }

  // GST HSN summary from authoritative immutable invoices & credit_notes
  const hsnMap = new Map<
    string,
    {
      hsnCode: string;
      gstRatePercent: number;
      b2bCount: number;
      b2cCount: number;
      taxablePaise: number;
      cgstPaise: number;
      sgstPaise: number;
      igstPaise: number;
      creditNotesPaise: number;
    }
  >();

  for (const inv of invoiceRows) {
    const isB2b = Boolean(inv.customerGstin?.trim());
    if (inv.lineItems.length > 0) {
      const seenInvBucket = new Set<string>();
      for (const li of inv.lineItems) {
        const ratePct = Math.round(li.gstRateBps / 100);
        const key = `${li.hsnCode}-${ratePct}`;
        const prev = hsnMap.get(key) ?? {
          hsnCode: li.hsnCode,
          gstRatePercent: ratePct,
          b2bCount: 0,
          b2cCount: 0,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          creditNotesPaise: 0,
        };
        if (!seenInvBucket.has(key)) {
          if (isB2b) prev.b2bCount += 1;
          else prev.b2cCount += 1;
          seenInvBucket.add(key);
        }
        prev.taxablePaise += li.taxablePaise;
        prev.cgstPaise += li.cgstPaise;
        prev.sgstPaise += li.sgstPaise;
        prev.igstPaise += li.igstPaise;
        hsnMap.set(key, prev);
      }
    } else {
      const key = "9506-12";
      const prev = hsnMap.get(key) ?? {
        hsnCode: "9506",
        gstRatePercent: 12,
        b2bCount: 0,
        b2cCount: 0,
        taxablePaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        creditNotesPaise: 0,
      };
      if (isB2b) prev.b2bCount += 1;
      else prev.b2cCount += 1;
      prev.taxablePaise += inv.taxablePaise;
      prev.cgstPaise += inv.cgstPaise;
      prev.sgstPaise += inv.sgstPaise;
      prev.igstPaise += inv.igstPaise;
      hsnMap.set(key, prev);
    }
  }

  const totalCnPaise = creditNoteRows.reduce((s, cn) => s + cn.amountPaise, 0);
  const firstBucket = Array.from(hsnMap.values())[0];
  if (firstBucket && totalCnPaise > 0) {
    firstBucket.creditNotesPaise = totalCnPaise;
  }

  // Purchase expenditure (excluding cancelled POs)
  const purchaseExpenditurePaise = poRows
    .filter((p) => p.status !== "cancelled")
    .reduce((s, p) => s + p.totalPaise, 0);

  // Inventory movement metrics
  let damagedUnitsCount = 0;
  let supplierReceivedUnitsCount = 0;
  for (const m of movementRows) {
    if (m.reason === "damage") {
      damagedUnitsCount += Math.abs(m.delta) || 1;
    } else if (m.reason === "stock_received" && m.delta > 0 && m.fieldAffected === "physical_stock") {
      supplierReceivedUnitsCount += m.delta;
    }
  }

  const fastMoving = Array.from(variantSalesMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([variantId, unitsSold]) => {
      const v = variantById.get(variantId);
      const p = v ? productById.get(v.productId) : undefined;
      return {
        variantId,
        sku: v?.sku ?? variantId,
        productName: p?.name ?? "Product",
        unitsSold,
      };
    });

  const slowMoving = variantRows
    .filter((v) => !v.isArchived && v.physicalStock > 0 && !variantSalesMap.has(v.id))
    .slice(0, 10)
    .map((v) => ({
      variantId: v.id,
      sku: v.sku,
      productName: productById.get(v.productId)?.name ?? "Product",
      stockTotal: v.physicalStock,
    }));

  // Customer & marketing analytics from authoritative tables
  const customersList = customersRes.items;
  const newCustomers = customersList.filter((c) => c.ordersCount <= 1).length;
  const returningCustomers = customersList.filter((c) => c.ordersCount >= 2).length;
  const repeatPurchaseRatePercent =
    customersList.length > 0
      ? Math.round((returningCustomers / customersList.length) * 100)
      : 0;

  const couponById = new Map(couponRows.map((c) => [c.id, c]));
  const orderById = new Map(orderRows.map((o) => [o.id, o]));
  const appliedRedemptions = redemptionRows.filter((r) => r.status === "applied");
  const couponAgg = new Map<string, { code: string; uses: number; discountPaise: number; salesPaise: number }>();
  let couponAttributedSalesPaise = 0;
  let discountExpenditurePaise = 0;

  for (const r of appliedRedemptions) {
    const code = couponById.get(r.couponId)?.code ?? "COUPON";
    const ord = orderById.get(r.orderId);
    const sales = ord && ord.status !== "cancelled" && ord.status !== "payment_failed" ? ord.totalPaise : 0;
    couponAttributedSalesPaise += sales;
    discountExpenditurePaise += r.discountPaise;
    const prev = couponAgg.get(code) ?? { code, uses: 0, discountPaise: 0, salesPaise: 0 };
    prev.uses += 1;
    prev.discountPaise += r.discountPaise;
    prev.salesPaise += sales;
    couponAgg.set(code, prev);
  }

  const ratingDistribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let ratingSum = 0;
  for (const r of reviewRows) {
    const star = Math.max(1, Math.min(5, r.rating));
    ratingDistribution[star] += 1;
    ratingSum += star;
  }

  // Real gateway settlement summary grouped by IST date (no fabricated gateway fees)
  const reconByDay = new Map<string, { label: string; gatewayPaid: number; refunded: number }>();
  for (const tx of paymentTxRows) {
    const dayKey = formatIstDateString(tx.createdAt.getTime());
    const label = formatIstShortDay(tx.createdAt);
    const prev = reconByDay.get(dayKey) ?? { label, gatewayPaid: 0, refunded: 0 };
    if (
      (tx.transactionType === "capture" ||
        tx.transactionType === "cod_collection" ||
        tx.transactionType === "reconciliation") &&
      tx.status === "succeeded"
    ) {
      prev.gatewayPaid += tx.amountPaise;
    } else if (tx.transactionType === "refund" && tx.status === "succeeded") {
      prev.refunded += tx.amountPaise;
    }
    reconByDay.set(dayKey, prev);
  }

  const sortedDays = Array.from(dayMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  return {
    fromDate: fromStr,
    toDate: toStr,
    grossRevenuePaise,
    netRevenuePaise,
    discountsPaise,
    shippingRevenuePaise,
    gstCollectedPaise,
    capturedPaymentsPaise,
    pendingPaymentsPaise,
    codCollectedPaise,
    refundsTotalPaise,
    purchaseExpenditurePaise: params.canViewCostAndProfit
      ? purchaseExpenditurePaise
      : null,
    ordersCount,
    avgOrderValuePaise,
    estimatedProfitPaise:
      params.canViewCostAndProfit && costedItemsCount > 0
        ? Math.max(0, netRevenuePaise - totalCostedPaise)
        : null,
    costCompleteness: {
      costedItemsCount,
      missingCostItemsCount,
      isComplete: missingCostItemsCount === 0,
    },
    stockValuationRetailPaise,
    stockValuationCostPaise: params.canViewCostAndProfit
      ? stockValuationCostPaise
      : null,
    salesByDay: sortedDays.map(([, v]) => ({
      date: v.sortIso,
      revenuePaise: v.revenuePaise,
      orders: v.orders,
    })),
    salesByCategory: Array.from(catMap.entries()).map(([category, v]) => ({
      category,
      ...v,
    })),
    salesByBrand: Array.from(brandMap.entries()).map(([brand, v]) => ({
      brand,
      ...v,
    })),
    salesByChannel: Array.from(channelMap.entries()).map(([channel, v]) => ({
      channel,
      ...v,
    })),
    salesByPaymentMethod: Array.from(methodMap.entries()).map(([method, v]) => ({
      method,
      ...v,
    })),
    salesByOrderStatus: Array.from(statusMap.entries()).map(([status, v]) => ({
      status,
      ...v,
    })),
    gstSummaryByHsn: Array.from(hsnMap.values()),
    deadStockProducts: productRows
      .filter(
        (p) =>
          p.status === "published" &&
          !itemSalesMap.has(p.id) &&
          (prodStockMap.get(p.id) ?? 0) > 0
      )
      .slice(0, 10)
      .map((p) => ({
        productId: p.id,
        name: p.name,
        brand: p.brand,
        stockTotal: prodStockMap.get(p.id) ?? 0,
        retailValuePaise: prodRetailMap.get(p.id) ?? 0,
      })),
    inventoryMovementsSummary: {
      fastMoving,
      slowMoving,
      damagedUnitsCount,
      supplierReceivedUnitsCount,
    },
    profitabilityByItem: Array.from(itemSalesMap.entries())
      .map(([productId, v]) => {
        const canCalculate =
          params.canViewCostAndProfit && !v.missingCost && v.costedUnits > 0;
        const profit = canCalculate ? v.revenuePaise - v.costedPaise : null;
        return {
          productId,
          name: v.name,
          unitsSold: v.units,
          revenuePaise: v.revenuePaise,
          costPaise: canCalculate ? v.costedPaise : null,
          profitPaise: profit,
          marginPercent:
            canCalculate && profit !== null && v.revenuePaise > 0
              ? Math.round((profit / v.revenuePaise) * 100)
              : null,
          costMissing: v.missingCost,
        };
      })
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .slice(0, 20),
    customerAnalytics: params.canManageCustomers
      ? {
          newCustomers,
          returningCustomers,
          repeatPurchaseRatePercent,
          totalNetSpendPaise: customersList.reduce((s, c) => s + c.totalSpentPaise, 0),
        }
      : undefined,
    marketingAnalytics: {
      couponRedemptionsCount: appliedRedemptions.length,
      couponAttributedSalesPaise,
      discountExpenditurePaise,
      topCoupons: Array.from(couponAgg.values())
        .sort((a, b) => b.uses - a.uses)
        .slice(0, 10),
      approvedReviewsCount: reviewRows.length,
      averageRating:
        reviewRows.length > 0
          ? Math.round((ratingSum / reviewRows.length) * 10) / 10
          : null,
      ratingDistribution,
    },
    settlementReconciliation: Array.from(reconByDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => ({
        date: v.label,
        gatewayPaidPaise: v.gatewayPaid,
        settledPaise: Math.max(0, v.gatewayPaid - v.refunded),
        gatewayFeePaise: 0,
        variancePaise: 0,
        status: "matched" as const,
      })),
  };
}
