import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import { parsePaginationQuery, requireAdminApi } from "@/lib/server/admin-gateway";
import {
  advanceReturnWorkflowAction,
  listAdminReturns,
  ReturnServiceError,
} from "@/lib/server/return-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const query = parsePaginationQuery(request);
  const res = await listAdminReturns(query);
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const ReturnPatchSchema = z.object({
  id: z.string().uuid(),
  nextStatus: z.enum([
    "approved",
    "pickup_scheduled",
    "received",
    "inspected",
    "completed",
    "rejected",
    "refunded",
    "refunded_restocked",
  ]),
  restock: z.boolean().optional(),
  pickupCourier: z.string().trim().max(120).optional(),
  pickupTrackingNumber: z.string().trim().max(120).optional(),
  inspectionOutcome: z
    .enum([
      "resellable",
      "damaged",
      "defective",
      "incorrect_product",
      "incomplete_return",
      "rejected_return",
    ])
    .optional(),
  inspectionNote: z.string().trim().max(500).optional(),
  itemInspections: z
    .array(
      z.object({
        returnItemId: z.string().uuid(),
        outcome: z.enum([
          "resellable",
          "damaged",
          "defective",
          "incorrect_product",
          "incomplete_return",
          "rejected_return",
        ]),
        resellableQty: z.number().int().min(0),
        damagedQty: z.number().int().min(0),
      })
    )
    .optional(),
  refundAmountPaise: z.number().int().nonnegative().optional(),
  rejectionReason: z.string().trim().max(500).optional(),
  sandboxApproveRefund: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = ReturnPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid return transition." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (
    (parsed.data.nextStatus === "refunded" ||
      parsed.data.nextStatus === "refunded_restocked" ||
      parsed.data.nextStatus === "completed") &&
    !ROLE_PERMISSIONS[auth.user.role].canRefund
  ) {
    return NextResponse.json(
      { error: "Forbidden: your role does not have refund authorization." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const res = await advanceReturnWorkflowAction({
      actor: auth.user,
      returnId: parsed.data.id,
      nextStatus: parsed.data.nextStatus,
      restock: parsed.data.restock,
      pickupCourier: parsed.data.pickupCourier,
      pickupTrackingNumber: parsed.data.pickupTrackingNumber,
      inspectionOutcome: parsed.data.inspectionOutcome,
      inspectionNote: parsed.data.inspectionNote,
      itemInspections: parsed.data.itemInspections,
      refundAmountPaise: parsed.data.refundAmountPaise,
      rejectionReason: parsed.data.rejectionReason,
      sandboxApproveRefund: parsed.data.sandboxApproveRefund,
    });
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof ReturnServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
