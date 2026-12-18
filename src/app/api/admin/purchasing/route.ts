import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { parsePaginationQuery, requireAdminApi } from "@/lib/server/admin-gateway";
import {
  createPurchaseOrderAction,
  listAdminPurchaseOrders,
  listAdminSuppliers,
  PurchasingServiceError,
  receivePurchaseOrderGoodsAction,
  transitionPurchaseOrderAction,
  upsertAdminSupplier,
} from "@/lib/server/purchasing-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManagePurchasing");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const kind = request.nextUrl.searchParams.get("kind") || "pos";
  const query = parsePaginationQuery(request);

  if (kind === "suppliers") {
    const items = await listAdminSuppliers({
      search: query.search,
      status: query.filters?.status,
    });
    return NextResponse.json(items, { headers: NO_STORE_HEADERS });
  }

  const data = await listAdminPurchaseOrders(query);
  return NextResponse.json(data, { headers: NO_STORE_HEADERS });
}

const PurchasingPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createSupplier"),
    id: z.string().uuid().optional(),
    name: z.string().trim().min(2).max(120),
    gstin: z.string().trim().min(10).max(20),
    phone: z.string().trim().min(5).max(20),
    email: z.string().trim().email().max(120),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().max(300).optional(),
    contactPerson: z.string().trim().max(120).optional(),
    status: z.enum(["active", "inactive"]).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("createPo"),
    supplierId: z.string().uuid(),
    expectedDeliveryDate: z.string().nullable().optional(),
    notes: z.string().trim().max(500).optional(),
    status: z.enum(["draft", "approved", "ordered"]).optional(),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid(),
          quantity: z.number().int().positive(),
          unitCostPaise: z.number().int().nonnegative(),
          gstRateBps: z.number().int().min(0).max(2800).optional(),
        })
      )
      .min(1),
  }),
  z.object({
    action: z.literal("transitionPo"),
    poId: z.string().uuid(),
    nextStatus: z.enum(["approved", "ordered", "cancelled"]),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("receive"),
    poId: z.string().uuid(),
    supplierInvoiceNo: z.string().trim().min(2).max(80),
    supplierGstin: z.string().trim().min(10).max(20),
    idempotencyKey: z.string().trim().min(4).max(128).optional(),
    allocateToOnline: z.boolean().optional(),
    authorizeExcess: z.boolean().optional(),
    note: z.string().trim().max(500).optional(),
    itemReceipts: z
      .array(
        z.object({
          poItemId: z.string().uuid().optional(),
          variantId: z.string().uuid().optional(),
          acceptedQty: z.number().int().min(0),
          damagedQty: z.number().int().min(0).optional(),
        })
      )
      .optional(),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManagePurchasing");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = PurchasingPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid purchasing payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const d = parsed.data;
    if (d.action === "createSupplier") {
      const sup = await upsertAdminSupplier(auth.user, d);
      return NextResponse.json(sup, {
        status: d.id ? 200 : 201,
        headers: NO_STORE_HEADERS,
      });
    }
    if (d.action === "createPo") {
      const po = await createPurchaseOrderAction(auth.user, d);
      return NextResponse.json(po, { status: 201, headers: NO_STORE_HEADERS });
    }
    if (d.action === "transitionPo") {
      const po = await transitionPurchaseOrderAction(
        auth.user,
        d.poId,
        d.nextStatus,
        d.reason
      );
      return NextResponse.json(po, { headers: NO_STORE_HEADERS });
    }

    const received = await receivePurchaseOrderGoodsAction(auth.user, d);
    return NextResponse.json(received.purchaseOrder, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    if (err instanceof PurchasingServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
