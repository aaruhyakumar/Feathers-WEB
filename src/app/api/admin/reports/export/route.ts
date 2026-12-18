import { desc } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { csvCell } from "@/lib/security/sanitize";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { listAdminCustomers } from "@/lib/server/customer-admin-service";
import { listAdminPurchaseOrders } from "@/lib/server/purchasing-service";
import { getAuthoritativeReportsSummary } from "@/lib/server/reports-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewReports");
  if ("errorResponse" in auth) return auth.errorResponse;

  const type = (request.nextUrl.searchParams.get("type") || "sales").trim().toLowerCase();
  const from = request.nextUrl.searchParams.get("from") || undefined;
  const to = request.nextUrl.searchParams.get("to") || undefined;
  const perms = ROLE_PERMISSIONS[auth.user.role];

  if (type === "customers" && !perms.canManageCustomers) {
    return NextResponse.json(
      { error: "Forbidden: customer export requires customer management access." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }
  if (type === "purchases" && !perms.canManagePurchasing) {
    return NextResponse.json(
      { error: "Forbidden: purchase export requires purchasing permission." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const db = getDb();

  let filename = `feathers-${type}-export.csv`;
  const rows: string[] = [];

  if (type === "customers") {
    const res = await listAdminCustomers({ page: 1, pageSize: 150 });
    rows.push(
      ["id", "name", "email", "phone", "city", "state", "segment", "orders_count", "net_spent_inr"]
        .map(csvCell)
        .join(",")
    );
    for (const c of res.items) {
      rows.push(
        [
          c.id,
          c.name,
          c.email,
          c.phone,
          c.city,
          c.state,
          c.segment ?? "new",
          c.ordersCount,
          (c.totalSpentPaise / 100).toFixed(2),
        ]
          .map(csvCell)
          .join(",")
      );
    }
  } else if (type === "inventory") {
    const [variants, products] = await Promise.all([
      db.select().from(schema.productVariants),
      db.select().from(schema.products),
    ]);
    const pMap = new Map(products.map((p) => [p.id, p]));
    const headers = [
      "sku",
      "product_name",
      "brand",
      "category",
      "physical_stock",
      "online_allocation",
      "reserved_stock",
      "price_inr",
      ...(perms.canViewCostAndProfit ? ["cost_inr", "valuation_cost_inr"] : []),
      "archived",
    ];
    rows.push(headers.map(csvCell).join(","));
    for (const v of variants) {
      const p = pMap.get(v.productId);
      const cols: unknown[] = [
        v.sku,
        p?.name ?? v.title,
        p?.brand ?? "",
        p?.category ?? "",
        v.physicalStock,
        v.onlineAllocation,
        v.reservedStock,
        (v.pricePaise / 100).toFixed(2),
        ...(perms.canViewCostAndProfit
          ? [
              (v.costPricePaise / 100).toFixed(2),
              ((v.physicalStock * v.costPricePaise) / 100).toFixed(2),
            ]
          : []),
        v.isArchived ? "yes" : "no",
      ];
      rows.push(cols.map(csvCell).join(","));
    }
  } else if (type === "purchases") {
    const pos = await listAdminPurchaseOrders({ page: 1, pageSize: 150 });
    rows.push(
      ["po_number", "supplier", "status", "items_count", "total_inr", "invoice_no", "created_at"]
        .map(csvCell)
        .join(",")
    );
    for (const po of pos.items) {
      rows.push(
        [
          po.poNumber,
          po.supplierName,
          po.status,
          po.itemsCount,
          (po.totalPaise / 100).toFixed(2),
          po.supplierInvoiceNo ?? "",
          po.createdAt.slice(0, 10),
        ]
          .map(csvCell)
          .join(",")
      );
    }
  } else if (type === "payments") {
    const txs = await db
      .select()
      .from(schema.paymentTransactions)
      .orderBy(desc(schema.paymentTransactions.createdAt))
      .limit(500);
    rows.push(
      ["provider_ref", "type", "method", "status", "amount_inr", "refund_inr", "created_at"]
        .map(csvCell)
        .join(",")
    );
    for (const t of txs) {
      rows.push(
        [
          t.providerTransactionRef ?? t.id,
          t.transactionType,
          t.paymentMethod,
          t.status,
          (t.amountPaise / 100).toFixed(2),
          (t.refundAmountPaise / 100).toFixed(2),
          t.createdAt.toISOString(),
        ]
          .map(csvCell)
          .join(",")
      );
    }
  } else if (type === "refunds") {
    const refs = await db
      .select()
      .from(schema.refundRequests)
      .orderBy(desc(schema.refundRequests.createdAt))
      .limit(500);
    rows.push(
      ["refund_id", "source_type", "status", "amount_inr", "reason", "created_at"]
        .map(csvCell)
        .join(",")
    );
    for (const r of refs) {
      rows.push(
        [
          r.id,
          r.sourceType,
          r.status,
          (r.amountPaise / 100).toFixed(2),
          r.reason,
          r.createdAt.toISOString(),
        ]
          .map(csvCell)
          .join(",")
      );
    }
  } else {
    filename = "feathers-sales-financial-report.csv";
    const summary = await getAuthoritativeReportsSummary({
      fromDate: from,
      toDate: to,
      canViewCostAndProfit: perms.canViewCostAndProfit,
      canManageCustomers: perms.canManageCustomers,
      canManagePurchasing: perms.canManagePurchasing,
    });
    rows.push(
      ["product", "units_sold", "revenue_inr", ...(perms.canViewCostAndProfit ? ["cost_inr", "profit_inr"] : [])]
        .map(csvCell)
        .join(",")
    );
    for (const p of summary.profitabilityByItem) {
      rows.push(
        [
          p.name,
          p.unitsSold,
          (p.revenuePaise / 100).toFixed(2),
          ...(perms.canViewCostAndProfit
            ? [
                p.costPaise !== null ? (p.costPaise / 100).toFixed(2) : "INCOMPLETE",
                p.profitPaise !== null ? (p.profitPaise / 100).toFixed(2) : "INCOMPLETE",
              ]
            : []),
        ]
          .map(csvCell)
          .join(",")
      );
    }
  }

  return new NextResponse(rows.join("\n"), {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
