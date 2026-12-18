import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  addOrderNoteAction,
  cancelOrderByAdminAction,
  confirmOrderAction,
  getAdminOrderById,
  listOrderNotifications,
  markCodCollectedAction,
  markOrderShippedAction,
  OrderServiceError,
  packOrderAction,
  resendOrderInvoiceAction,
  resendOrderNotificationAction,
  transitionSimpleFulfilmentAction,
  updateOrderTrackingAction,
} from "@/lib/server/order-service";
import {
  authorizeAndExecuteRefund,
  PaymentServiceError,
} from "@/lib/server/payment-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageOrders");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const { id } = await context.params;

  if (request.nextUrl.searchParams.get("notifications") === "1") {
    const order = await getAdminOrderById(id);
    if (!order) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    const logs = await listOrderNotifications(id);
    return NextResponse.json(logs, { headers: NO_STORE_HEADERS });
  }

  const order = await getAdminOrderById(id);
  if (!order) {
    return NextResponse.json(
      { error: "Order not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }
  return NextResponse.json(order, { headers: NO_STORE_HEADERS });
}

const OrderActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm") }),
  z.object({ action: z.literal("beginProcessing") }),
  z.object({ action: z.literal("markInvoiced") }),
  z.object({ action: z.literal("pack"), scannedSkus: z.array(z.string()).min(1) }),
  z.object({
    action: z.literal("createLabel"),
    courier: z.string().trim().min(1).max(120),
    labelUrl: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("markReadyForDispatch"),
    courier: z.string().trim().min(1).max(120).optional(),
  }),
  z.object({
    action: z.literal("markShipped"),
    courier: z.string().trim().min(1).max(120),
    trackingNumber: z.string().trim().min(2).max(120),
    trackingUrl: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("updateTracking"),
    courier: z.string().trim().min(1).max(120).optional(),
    trackingNumber: z.string().trim().min(2).max(120).optional(),
    trackingUrl: z.string().trim().max(500).optional(),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({ action: z.literal("markOutForDelivery") }),
  z.object({ action: z.literal("markDelivered") }),
  z.object({
    action: z.literal("markCodCollected"),
    reference: z.string().trim().max(120).optional(),
  }),
  z.object({ action: z.literal("cancel"), reason: z.string().trim().min(2).max(500) }),
  z.object({
    action: z.literal("refund"),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(2).max(500),
    sandboxApprove: z.boolean().optional(),
    idempotencyKey: z.string().trim().min(4).max(128).optional(),
  }),
  z.object({
    action: z.literal("requestReturn"),
    reason: z.string().trim().min(2).max(500),
  }),
  z.object({ action: z.literal("addNote"), note: z.string().trim().min(1).max(1000) }),
  z.object({ action: z.literal("resendInvoice") }),
  z.object({
    action: z.literal("resendNotification"),
    channel: z.enum(["email", "sms", "whatsapp"]),
  }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = OrderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid order action." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const requiredPerm =
    parsed.data.action === "refund"
      ? "canRefund"
      : parsed.data.action === "pack" ||
        parsed.data.action === "createLabel" ||
        parsed.data.action === "markReadyForDispatch" ||
        parsed.data.action === "beginProcessing"
      ? "canPackOrders"
      : "canManageOrders";

  if (!ROLE_PERMISSIONS[auth.user.role][requiredPerm]) {
    return NextResponse.json(
      { error: `Forbidden: insufficient permissions (${requiredPerm}).` },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const { id } = await context.params;

  try {
    const a = parsed.data;
    switch (a.action) {
      case "confirm": {
        const order = await confirmOrderAction(auth.user, id);
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "beginProcessing": {
        const order = await transitionSimpleFulfilmentAction(
          auth.user,
          id,
          "processing"
        );
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "markInvoiced": {
        const order = await transitionSimpleFulfilmentAction(
          auth.user,
          id,
          "invoiced"
        );
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "pack": {
        const order = await packOrderAction(auth.user, id, a.scannedSkus);
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "createLabel": {
        const order = await transitionSimpleFulfilmentAction(
          auth.user,
          id,
          "ready_for_dispatch",
          {
            courier: a.courier,
            labelUrl: a.labelUrl,
            note: `Courier label created (${a.courier}) — ready for dispatch`,
          }
        );
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "markReadyForDispatch": {
        const order = await transitionSimpleFulfilmentAction(
          auth.user,
          id,
          "ready_for_dispatch",
          { courier: a.courier }
        );
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "markShipped": {
        const order = await markOrderShippedAction(auth.user, id, {
          courier: a.courier,
          trackingNumber: a.trackingNumber,
          trackingUrl: a.trackingUrl,
        });
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "updateTracking": {
        const order = await updateOrderTrackingAction(auth.user, id, {
          courier: a.courier,
          trackingNumber: a.trackingNumber,
          trackingUrl: a.trackingUrl,
          note: a.note,
        });
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "markOutForDelivery": {
        const order = await transitionSimpleFulfilmentAction(
          auth.user,
          id,
          "out_for_delivery"
        );
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "markDelivered": {
        const order = await transitionSimpleFulfilmentAction(
          auth.user,
          id,
          "delivered"
        );
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "markCodCollected": {
        const order = await markCodCollectedAction(auth.user, id, a.reference);
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "cancel": {
        const order = await cancelOrderByAdminAction(auth.user, id, a.reason);
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "addNote": {
        const order = await addOrderNoteAction(auth.user, id, a.note);
        return NextResponse.json(order, { headers: NO_STORE_HEADERS });
      }
      case "resendInvoice": {
        const result = await resendOrderInvoiceAction(auth.user, id);
        return NextResponse.json(result, { headers: NO_STORE_HEADERS });
      }
      case "resendNotification": {
        const entry = await resendOrderNotificationAction(auth.user, id, a.channel);
        return NextResponse.json(entry, { headers: NO_STORE_HEADERS });
      }
      case "refund": {
        const outcome = await authorizeAndExecuteRefund({
          actor: auth.user,
          orderId: id,
          amountPaise: a.amountPaise,
          reason: a.reason,
          idempotencyKey: a.idempotencyKey,
          sandboxApprove: a.sandboxApprove,
        });
        const updatedOrder = await getAdminOrderById(id);
        return NextResponse.json(
          updatedOrder ?? outcome.order,
          { status: outcome.failed ? 422 : 200, headers: NO_STORE_HEADERS }
        );
      }
      case "requestReturn": {
        return NextResponse.json(
          {
            error:
              "Return inspection and processing workflows are managed via the Returns module (Phase 09) or customer return submission (/api/orders/return).",
            code: "RETURN_WORKFLOW_SEPARATE",
          },
          { status: 501, headers: NO_STORE_HEADERS }
        );
      }
    }
  } catch (err) {
    if (err instanceof OrderServiceError || err instanceof PaymentServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
