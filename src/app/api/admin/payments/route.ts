import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { parsePaginationQuery, requireAdminApi } from "@/lib/server/admin-gateway";
import {
  authorizeAndExecuteRefund,
  getAdminOrderPaymentDetail,
  listAdminPaymentTransactions,
  PaymentServiceError,
} from "@/lib/server/payment-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const orderId = request.nextUrl.searchParams.get("orderId")?.trim();
  if (orderId) {
    const detail = await getAdminOrderPaymentDetail(orderId);
    if (!detail) {
      return NextResponse.json(
        { error: "Order payment records not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(detail, { headers: NO_STORE_HEADERS });
  }

  const query = parsePaginationQuery(request);
  const data = await listAdminPaymentTransactions(query);
  return NextResponse.json(data, { headers: NO_STORE_HEADERS });
}

const RefundBodySchema = z.object({
  action: z.literal("refund"),
  orderId: z.string().uuid(),
  refundRequestId: z.string().uuid().optional(),
  amountPaise: z.number().int().positive(),
  reason: z.string().trim().min(2).max(500),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
  sandboxApprove: z.boolean().optional(),
  simulateFailure: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  if (!ROLE_PERMISSIONS[auth.user.role].canRefund) {
    return NextResponse.json(
      { error: "Forbidden: your role does not have refund permission." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = RefundBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid refund payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const outcome = await authorizeAndExecuteRefund({
      actor: auth.user,
      orderId: parsed.data.orderId,
      refundRequestId: parsed.data.refundRequestId,
      amountPaise: parsed.data.amountPaise,
      reason: parsed.data.reason,
      idempotencyKey: parsed.data.idempotencyKey,
      sandboxApprove: parsed.data.sandboxApprove,
      simulateFailure: parsed.data.simulateFailure,
    });
    return NextResponse.json(outcome, {
      status: outcome.failed ? 422 : 200,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    if (err instanceof PaymentServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
