import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { listAdminOrders } from "@/lib/server/order-service";
import { listAdminCustomers } from "@/lib/server/customer-admin-service";
import { adminDb } from "@/lib/server/admin-db";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewDashboard");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  const perms = ROLE_PERMISSIONS[auth.user.role];

  const [ordersRes, productsRes, customersRes] = await Promise.all([
    perms.canManageOrders
      ? listAdminOrders({ page: 1, pageSize: 5, search: q })
      : Promise.resolve({ items: [], total: 0, nextCursor: null }),
    perms.canManageProducts
      ? adminDb.products.list(
          { page: 1, pageSize: 5, search: q },
          { canViewCost: perms.canViewCostAndProfit }
        )
      : Promise.resolve({ items: [], total: 0, nextCursor: null }),
    perms.canManageCustomers
      ? listAdminCustomers({ page: 1, pageSize: 5, search: q })
      : Promise.resolve({ items: [], total: 0, nextCursor: null }),
  ]);

  return NextResponse.json(
    {
      orders: ordersRes.items.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        totalPaise: o.totalPaise,
        status: o.status,
      })),
      products: productsRes.items.map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.variants[0]?.sku ?? p.slug,
        brand: p.brand,
        pricePaise: p.pricePaise,
        totalStock: p.totalStock,
      })),
      customers: customersRes.items.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        city: c.city,
        ordersCount: c.ordersCount,
      })),
    },
    { headers: NO_STORE_HEADERS }
  );
}
