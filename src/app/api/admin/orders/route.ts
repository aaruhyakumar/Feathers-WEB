import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import { parsePaginationQuery, requireAdminApi } from "@/lib/server/admin-gateway";
import {
  bulkOrderAction,
  listAdminOrders,
  OrderServiceError,
} from "@/lib/server/order-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();

  const query = parsePaginationQuery(request);
  const data = await listAdminOrders(query);
  return NextResponse.json(data, { headers: NO_STORE_HEADERS });
}

const BulkOrderSchema = z.object({
  action: z.enum(["bulkMarkPacked", "bulkConfirm", "bulkMarkReadyForDispatch"]),
  ids: z.array(z.string().trim().min(1)).min(1).max(100),
  courier: z.string().trim().max(120).optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = BulkOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid bulk action payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const requiredPerm =
    parsed.data.action === "bulkMarkPacked" ||
    parsed.data.action === "bulkMarkReadyForDispatch"
      ? "canPackOrders"
      : "canManageOrders";

  if (!ROLE_PERMISSIONS[auth.user.role][requiredPerm]) {
    return NextResponse.json(
      { error: `Forbidden: insufficient permissions (${requiredPerm}).` },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const result = await bulkOrderAction(auth.user, parsed.data);
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof OrderServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
