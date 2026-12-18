import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { OrderStatus } from "@/config/admin";
import { getDb, schema } from "@/db";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import type { CustomerPublicUser } from "@/lib/customerAuth";
import type { PaginatedQuery, PaginatedResult, ReturnRecord } from "@/lib/api/types";
import { queueNotification } from "@/lib/notifications";
import { restockCommittedItems, type DbExecutor } from "./inventory-service";
import {
  getIndianFinancialYear,
  issueCreditNoteTx,
  nextDocumentSequenceTx,
} from "./invoice-service";
import { recordOrderEventTx } from "./order-events";
import { authorizeAndExecuteRefund, PaymentServiceError } from "./payment-service";
import { getStorageProvider, validateReturnEvidenceUpload } from "./storage";

export class ReturnServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ReturnServiceError";
    this.status = status;
    this.code = code;
  }
}

export const DEFAULT_RETURN_WINDOW_DAYS = 14;

export type DbReturnStatus = (typeof schema.returnStatusEnum.enumValues)[number];
export type InspectionOutcome =
  | "resellable"
  | "damaged"
  | "defective"
  | "incorrect_product"
  | "incomplete_return"
  | "rejected_return";

const RETURN_TRANSITIONS: Record<DbReturnStatus, readonly DbReturnStatus[]> = {
  requested: ["approved", "rejected"],
  approved: ["pickup_scheduled", "received", "rejected"],
  pickup_scheduled: ["received", "rejected"],
  received: ["inspected", "refunded_restocked", "rejected"],
  inspected: ["completed", "refunded_restocked", "rejected"],
  completed: [],
  refunded_restocked: [],
  rejected: [],
};

export function assertValidReturnTransition(
  from: DbReturnStatus,
  to: DbReturnStatus
) {
  const allowed = RETURN_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new ReturnServiceError(
      409,
      "INVALID_RETURN_TRANSITION",
      `Invalid return transition from "${from}" to "${to}".`
    );
  }
}

function toReturnRecordDto(
  row: typeof schema.returnRequests.$inferSelect,
  customerName: string,
  items: Array<typeof schema.returnItems.$inferSelect>
): ReturnRecord {
  const uiStatus: ReturnRecord["status"] =
    row.status === "refunded_restocked" ? "refunded_restocked" : row.status;

  return {
    id: row.id,
    returnNumber: row.returnNumber,
    orderId: row.orderId,
    orderNumber: row.orderNumber,
    customerName,
    customerEmail: row.customerEmail,
    reason: row.reason,
    status: uiStatus,
    pickupCourier: row.pickupCourier,
    pickupTrackingNumber: row.pickupTrackingNumber,
    inspectionOutcome: row.inspectionOutcome,
    inspectionNote: row.inspectionNote,
    refundStatus: row.refundStatus,
    refundAmountPaise: row.refundAmountPaise,
    refundedPaise: row.refundedPaise,
    restock: row.restocked,
    evidenceKeys: row.evidenceKeys ?? [],
    adminNote: row.adminNote,
    items: items.map((i) => ({
      id: i.id,
      orderItemId: i.orderItemId,
      variantId: i.variantId,
      sku: i.sku,
      productName: i.productName,
      variantLabel: i.variantLabel,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      gstPaise: i.gstPaise,
      totalPaise: i.totalPaise,
      inspectionOutcome: i.inspectionOutcome,
      resellableQty: i.resellableQty,
      damagedQty: i.damagedQty,
      restockedQty: i.restockedQty,
    })),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createCustomerReturnRequest(params: {
  orderNumber: string;
  contact?: string;
  sessionCustomer?: CustomerPublicUser | null;
  reason: string;
  items?: Array<{ orderItemId?: string; sku?: string; quantity: number }>;
}) {
  const db = getDb();
  const orderNum = params.orderNumber.trim().toUpperCase();
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 5) {
    throw new ReturnServiceError(
      400,
      "INVALID_REASON",
      "Please enter a clear return reason (at least 5 characters)."
    );
  }

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNum))
    .limit(1);

  if (!order) {
    throw new ReturnServiceError(
      404,
      "NOT_FOUND",
      "No matching order found for those details."
    );
  }

  const ownsAsCustomer =
    params.sessionCustomer &&
    (order.customerId === params.sessionCustomer.id ||
      order.customerEmail.toLowerCase() === params.sessionCustomer.email.toLowerCase());

  const cleanContact = params.contact?.trim().toLowerCase() ?? "";
  const emailMatches = cleanContact && order.customerEmail.toLowerCase() === cleanContact;
  const cleanPhone = order.customerPhone.replace(/\D/g, "").slice(-10);
  const cleanContactPhone = cleanContact.replace(/\D/g, "").slice(-10);
  const phoneMatches =
    cleanContactPhone.length >= 10 &&
    cleanPhone.length >= 10 &&
    cleanPhone === cleanContactPhone;

  if (!ownsAsCustomer && !emailMatches && !phoneMatches) {
    throw new ReturnServiceError(
      404,
      "NOT_FOUND",
      "No matching order found for those details."
    );
  }

  if (
    order.status !== "shipped" &&
    order.status !== "out_for_delivery" &&
    order.status !== "delivered" &&
    order.status !== "return_requested"
  ) {
    throw new ReturnServiceError(
      400,
      "RETURN_INELIGIBLE",
      "Returns can only be requested once an order has shipped or been delivered."
    );
  }

  // Enforce configurable return window from store_settings
  const [storeCfg] = await db
    .select({ returnWindowDays: schema.storeSettings.returnWindowDays })
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);
  const windowDays = Math.max(1, storeCfg?.returnWindowDays ?? DEFAULT_RETURN_WINDOW_DAYS);

  const [shipment] = await db
    .select()
    .from(schema.orderShipments)
    .where(eq(schema.orderShipments.orderId, order.id))
    .limit(1);
  const referenceDate = shipment?.deliveredAt ?? shipment?.dispatchedAt ?? order.updatedAt;
  const ageDays = (Date.now() - referenceDate.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays > windowDays) {
    throw new ReturnServiceError(
      400,
      "RETURN_WINDOW_EXPIRED",
      `Return window (${windowDays} days) has expired for this order.`
    );
  }

  const orderItems = await db
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));

  if (orderItems.length === 0) {
    throw new ReturnServiceError(400, "NO_ITEMS", "Order has no returnable items.");
  }

  const existingReturns = await db
    .select()
    .from(schema.returnRequests)
    .where(eq(schema.returnRequests.orderId, order.id));
  const nonRejectedReturns = existingReturns.filter((r) => r.status !== "rejected");

  const existingReturnItems =
    nonRejectedReturns.length > 0
      ? await db
          .select()
          .from(schema.returnItems)
          .where(
            inArray(
              schema.returnItems.returnRequestId,
              nonRejectedReturns.map((r) => r.id)
            )
          )
      : [];

  // Map already-requested quantity per order_item_id
  const returnedQtyByOrderItem = new Map<string, number>();
  for (const ri of existingReturnItems) {
    returnedQtyByOrderItem.set(
      ri.orderItemId,
      (returnedQtyByOrderItem.get(ri.orderItemId) ?? 0) + ri.quantity
    );
  }

  // Legacy whole-order returns without granular return_items rows block duplicate requests
  const hasLegacyWholeReturn = nonRejectedReturns.some(
    (r) => !existingReturnItems.some((ri) => ri.returnRequestId === r.id)
  );
  if (hasLegacyWholeReturn) {
    throw new ReturnServiceError(
      409,
      "RETURN_ALREADY_IN_PROGRESS",
      "A return request for this order is already in progress."
    );
  }

  // Resolve requested items vs default full remaining quantities
  const requestedLines: Array<{
    orderItem: typeof orderItems[number];
    quantity: number;
  }> = [];

  if (!params.items || params.items.length === 0) {
    for (const oi of orderItems) {
      const already = returnedQtyByOrderItem.get(oi.id) ?? 0;
      const remaining = oi.quantity - already;
      if (remaining > 0) {
        requestedLines.push({ orderItem: oi, quantity: remaining });
      }
    }
    if (requestedLines.length === 0) {
      throw new ReturnServiceError(
        409,
        "RETURN_ALREADY_IN_PROGRESS",
        "A return request for this order is already in progress."
      );
    }
  } else {
    const requestedPerOrderItem = new Map<string, number>();
    for (const reqItem of params.items) {
      if (!Number.isInteger(reqItem.quantity) || reqItem.quantity <= 0) {
        throw new ReturnServiceError(
          400,
          "INVALID_QUANTITY",
          "Return item quantity must be a positive integer."
        );
      }
      const matched = orderItems.find(
        (oi) =>
          (reqItem.orderItemId && oi.id === reqItem.orderItemId) ||
          (reqItem.sku && oi.sku.toUpperCase() === reqItem.sku.trim().toUpperCase())
      );
      if (!matched) {
        throw new ReturnServiceError(
          400,
          "ITEM_NOT_IN_ORDER",
          `Item ${reqItem.sku ?? reqItem.orderItemId ?? ""} was not found in order ${order.orderNumber}.`
        );
      }
      requestedPerOrderItem.set(
        matched.id,
        (requestedPerOrderItem.get(matched.id) ?? 0) + reqItem.quantity
      );
    }

    for (const [oiId, qty] of requestedPerOrderItem.entries()) {
      const oi = orderItems.find((x) => x.id === oiId)!;
      const already = returnedQtyByOrderItem.get(oiId) ?? 0;
      if (already + qty > oi.quantity) {
        throw new ReturnServiceError(
          409,
          "RETURN_QTY_EXCEEDS_PURCHASED",
          `Return quantity for ${oi.sku} (${qty}) exceeds remaining returnable quantity (${oi.quantity - already}).`
        );
      }
      requestedLines.push({ orderItem: oi, quantity: qty });
    }
  }

  // Calculate refundable snapshot in integer paise proportional to original net paid item value (after discounts)
  const totalGrossItemsPaise = orderItems.reduce((s, i) => s + i.totalPaise, 0);
  const netItemsPayablePaise = Math.max(0, order.totalPaise - order.shippingPaise);
  const returnedLineGross = requestedLines.reduce(
    (s, line) =>
      s + Math.round((line.orderItem.totalPaise * line.quantity) / line.orderItem.quantity),
    0
  );
  const alreadyAllocatedRefunds = nonRejectedReturns.reduce(
    (s, r) => s + r.refundAmountPaise,
    0
  );
  const maxRemainingOrderRefund = Math.max(
    0,
    order.totalPaise - order.refundedPaise - alreadyAllocatedRefunds
  );
  const computedRefundAmount =
    totalGrossItemsPaise > 0
      ? Math.min(
          maxRemainingOrderRefund,
          Math.round((netItemsPayablePaise * returnedLineGross) / totalGrossItemsPaise)
        )
      : maxRemainingOrderRefund;

  const created = await db.transaction(async (tx) => {
    const fy = getIndianFinancialYear();
    const seq = await nextDocumentSequenceTx(tx, `RET:${fy}`, 0);
    const returnNumber = `RET/${fy}/${String(seq).padStart(4, "0")}`;

    const [inserted] = await tx
      .insert(schema.returnRequests)
      .values({
        orderId: order.id,
        userId: params.sessionCustomer?.id ?? order.customerId ?? null,
        returnNumber,
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
        reason: cleanReason,
        status: "requested",
        refundAmountPaise: order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded" ? computedRefundAmount : 0,
        refundStatus: order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded" ? "pending_refund" : "not_applicable",
      })
      .returning();

    const insertedItems = [];
    for (const line of requestedLines) {
      const lineTotal = Math.round(
        (line.orderItem.totalPaise * line.quantity) / line.orderItem.quantity
      );
      const lineGst = Math.round(
        (line.orderItem.gstPaise * line.quantity) / line.orderItem.quantity
      );
      const [ri] = await tx
        .insert(schema.returnItems)
        .values({
          returnRequestId: inserted.id,
          orderItemId: line.orderItem.id,
          variantId: line.orderItem.variantId,
          sku: line.orderItem.sku,
          productName: line.orderItem.productName,
          variantLabel: line.orderItem.variantLabel,
          quantity: line.quantity,
          unitPricePaise: line.orderItem.unitPricePaise,
          gstPaise: lineGst,
          totalPaise: lineTotal,
        })
        .returning();
      insertedItems.push(ri);
    }

    if (order.status !== "return_requested") {
      await tx
        .update(schema.orders)
        .set({ status: "return_requested", updatedAt: new Date() })
        .where(eq(schema.orders.id, order.id));
    }

    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "return.requested",
      previousStatus: order.status,
      newStatus: "return_requested",
      customerVisible: true,
      actorUserId: params.sessionCustomer?.id ?? null,
      actorName: order.customerName,
      note: `Return ${returnNumber} requested (${requestedLines.reduce((s, l) => s + l.quantity, 0)} unit(s)): ${cleanReason}`,
      referenceId: returnNumber,
    });

    return { inserted, insertedItems };
  });

  await queueNotification({
    orderId: order.id,
    channel: "email",
    recipient: order.customerEmail,
    eventType: "return_requested",
    subject: `Return request ${created.inserted.returnNumber} received for ${order.orderNumber}`,
    body: `We received your return request ${created.inserted.returnNumber} for ${order.orderNumber}. Our team will review and schedule pickup shortly.`,
    dedupeKey: `order:${order.id}:return_requested:email:${created.inserted.id}`,
  });

  return toReturnRecordDto(
    created.inserted,
    order.customerName,
    created.insertedItems
  );
}

export async function listAdminReturns(
  query: PaginatedQuery
): Promise<PaginatedResult<ReturnRecord>> {
  const db = getDb();
  const [rows, orders, allItems] = await Promise.all([
    db
      .select()
      .from(schema.returnRequests)
      .orderBy(desc(schema.returnRequests.createdAt)),
    db.select().from(schema.orders),
    db.select().from(schema.returnItems),
  ]);

  const orderMap = new Map(orders.map((o) => [o.id, o]));
  const itemsByReturn = new Map<string, Array<typeof schema.returnItems.$inferSelect>>();
  for (const item of allItems) {
    const arr = itemsByReturn.get(item.returnRequestId) ?? [];
    arr.push(item);
    itemsByReturn.set(item.returnRequestId, arr);
  }

  const dtos = rows.map((r) =>
    toReturnRecordDto(
      r,
      orderMap.get(r.orderId)?.customerName ?? r.customerEmail,
      itemsByReturn.get(r.id) ?? []
    )
  );

  const q = query.search?.trim().toLowerCase() ?? "";
  const statusFilter = query.filters?.status;
  const filtered = dtos.filter((item) => {
    if (statusFilter && statusFilter !== "all") {
      if (statusFilter === "refunded") {
        if (item.status !== "refunded_restocked" && item.status !== "completed" && item.status !== "refunded") {
          return false;
        }
      } else if (item.status !== statusFilter) {
        return false;
      }
    }
    if (!q) return true;
    return (
      item.orderNumber.toLowerCase().includes(q) ||
      (item.returnNumber?.toLowerCase().includes(q) ?? false) ||
      item.customerName.toLowerCase().includes(q) ||
      item.reason.toLowerCase().includes(q)
    );
  });

  const page = Math.max(1, query.page || 1);
  const pageSize = Math.min(150, Math.max(1, query.pageSize || 20));
  const offset = (page - 1) * pageSize;
  const items = filtered.slice(offset, offset + pageSize);

  return {
    items,
    total: filtered.length,
    nextCursor: offset + items.length < filtered.length ? page + 1 : null,
  };
}

export async function listCustomerReturns(user: CustomerPublicUser) {
  const db = getDb();
  const userOrders = await db
    .select({ id: schema.orders.id, customerName: schema.orders.customerName })
    .from(schema.orders)
    .where(
      sql`(${schema.orders.customerId} = ${user.id} OR lower(${schema.orders.customerEmail}) = ${user.email.toLowerCase()})`
    );

  if (userOrders.length === 0) return [];
  const orderIds = userOrders.map((o) => o.id);
  const nameMap = new Map(userOrders.map((o) => [o.id, o.customerName]));

  const rows = await db
    .select()
    .from(schema.returnRequests)
    .where(inArray(schema.returnRequests.orderId, orderIds))
    .orderBy(desc(schema.returnRequests.createdAt));

  if (rows.length === 0) return [];
  const rIds = rows.map((r) => r.id);

  const [retItems, refundReqs, creditNotes] = await Promise.all([
    db
      .select()
      .from(schema.returnItems)
      .where(inArray(schema.returnItems.returnRequestId, rIds)),
    db
      .select()
      .from(schema.refundRequests)
      .where(inArray(schema.refundRequests.orderId, orderIds)),
    db
      .select()
      .from(schema.creditNotes)
      .where(inArray(schema.creditNotes.orderId, orderIds)),
  ]);

  return rows.map((r) => ({
    ...toReturnRecordDto(
      r,
      nameMap.get(r.orderId) ?? user.name,
      retItems.filter((i) => i.returnRequestId === r.id)
    ),
    refundRecords: refundReqs
      .filter((rf) => rf.returnRequestId === r.id || (!rf.returnRequestId && rf.orderId === r.orderId))
      .map((rf) => ({
        id: rf.id,
        status: rf.status,
        amountPaise: rf.amountPaise,
        providerRefundRef: rf.providerRefundRef,
        processedAt: rf.processedAt?.toISOString() ?? null,
      })),
    creditNotes: creditNotes
      .filter((cn) => cn.orderId === r.orderId)
      .map((cn) => ({
        id: cn.id,
        creditNoteNumber: cn.creditNoteNumber,
        amountPaise: cn.amountPaise,
        gstPaise: cn.gstPaise,
        issuedAt: cn.issuedAt.toISOString(),
      })),
  }));
}

export async function advanceReturnWorkflowAction(params: {
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">;
  returnId: string;
  nextStatus: DbReturnStatus | "refunded";
  restock?: boolean;
  pickupCourier?: string;
  pickupTrackingNumber?: string;
  inspectionOutcome?: InspectionOutcome;
  inspectionNote?: string;
  itemInspections?: Array<{
    returnItemId: string;
    outcome: InspectionOutcome;
    resellableQty: number;
    damagedQty: number;
  }>;
  refundAmountPaise?: number;
  rejectionReason?: string;
  sandboxApproveRefund?: boolean;
}): Promise<ReturnRecord> {
  const db = getDb();
  const targetStatus: DbReturnStatus =
    params.nextStatus === "refunded" ? "refunded_restocked" : params.nextStatus;

  let completedReturn: ReturnRecord;
  try {
    completedReturn = await db.transaction(async (tx) => {
      const [ret] = await tx
        .select()
        .from(schema.returnRequests)
        .where(eq(schema.returnRequests.id, params.returnId))
        .limit(1);
      if (!ret) {
        throw new ReturnServiceError(404, "NOT_FOUND", "Return request not found.");
      }

      const currentStatus = ret.status as DbReturnStatus;
      assertValidReturnTransition(currentStatus, targetStatus);

      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, ret.orderId))
        .limit(1);
      if (!order) {
        throw new ReturnServiceError(404, "ORDER_NOT_FOUND", "Associated order not found.");
      }

      const retItems = await tx
        .select()
        .from(schema.returnItems)
        .where(eq(schema.returnItems.returnRequestId, ret.id));

      const now = new Date();
      let updatedRet = ret;

      if (targetStatus === "approved") {
        const [u] = await tx
          .update(schema.returnRequests)
          .set({
            status: "approved",
            adminNote: params.inspectionNote ?? ret.adminNote,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.returnRequests.id, ret.id),
              eq(schema.returnRequests.status, currentStatus)
            )
          )
          .returning();
        if (!u) throw new ReturnServiceError(409, "CONCURRENT_UPDATE", "Return changed concurrently.");
        updatedRet = u;
        await recordOrderEventTx(tx, {
          orderId: order.id,
          eventType: "return.approved",
          customerVisible: true,
          actorUserId: params.actor.id,
          actorName: params.actor.name,
          note: `Return ${ret.returnNumber ?? ret.id} approved for pickup.`,
          referenceId: ret.returnNumber ?? ret.id,
        });
      } else if (targetStatus === "pickup_scheduled") {
        const [u] = await tx
          .update(schema.returnRequests)
          .set({
            status: "pickup_scheduled",
            pickupCourier: params.pickupCourier?.trim() || "Manual Reverse Pickup",
            pickupTrackingNumber: params.pickupTrackingNumber?.trim() || null,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.returnRequests.id, ret.id),
              eq(schema.returnRequests.status, currentStatus)
            )
          )
          .returning();
        if (!u) throw new ReturnServiceError(409, "CONCURRENT_UPDATE", "Return changed concurrently.");
        updatedRet = u;
        await recordOrderEventTx(tx, {
          orderId: order.id,
          eventType: "return.pickup_scheduled",
          customerVisible: true,
          actorUserId: params.actor.id,
          actorName: params.actor.name,
          note: `Reverse pickup scheduled (${u.pickupCourier}${u.pickupTrackingNumber ? ` · ${u.pickupTrackingNumber}` : ""}).`,
          referenceId: ret.returnNumber ?? ret.id,
        });
      } else if (targetStatus === "received") {
        const [u] = await tx
          .update(schema.returnRequests)
          .set({
            status: "received",
            receivedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.returnRequests.id, ret.id),
              eq(schema.returnRequests.status, currentStatus)
            )
          )
          .returning();
        if (!u) throw new ReturnServiceError(409, "CONCURRENT_UPDATE", "Return changed concurrently.");
        updatedRet = u;
        await recordOrderEventTx(tx, {
          orderId: order.id,
          eventType: "return.received",
          customerVisible: true,
          actorUserId: params.actor.id,
          actorName: params.actor.name,
          note: `Returned items physically received at warehouse for inspection.`,
          referenceId: ret.returnNumber ?? ret.id,
        });
      } else if (targetStatus === "inspected") {
        const outcome: InspectionOutcome = params.inspectionOutcome ?? "resellable";
        const restockResult = await performReturnInspectionAndRestockTx(tx, {
          actor: params.actor,
          ret,
          retItems,
          outcome,
          note: params.inspectionNote,
          itemInspections: params.itemInspections,
          allowRestock: outcome === "resellable" || Boolean(params.itemInspections?.some((i) => i.resellableQty > 0)),
        });

        const [u] = await tx
          .update(schema.returnRequests)
          .set({
            status: "inspected",
            inspectedByUserId: params.actor.id,
            inspectedAt: now,
            inspectionOutcome: outcome,
            inspectionNote: params.inspectionNote?.trim() || ret.inspectionNote,
            approvedRestockQty: restockResult.restockedQtyTotal,
            restocked: ret.restocked || restockResult.restockedQtyTotal > 0,
            restockedAt: restockResult.restockedQtyTotal > 0 ? now : ret.restockedAt,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.returnRequests.id, ret.id),
              eq(schema.returnRequests.status, currentStatus)
            )
          )
          .returning();
        if (!u) throw new ReturnServiceError(409, "CONCURRENT_UPDATE", "Return changed concurrently.");
        updatedRet = u;

        await recordOrderEventTx(tx, {
          orderId: order.id,
          eventType: "return.inspected",
          customerVisible: true,
          actorUserId: params.actor.id,
          actorName: params.actor.name,
          note: `Inspection completed (${outcome}): ${restockResult.restockedQtyTotal} resellable restocked, ${restockResult.damagedQtyTotal} damaged/rejected.`,
          referenceId: ret.returnNumber ?? ret.id,
        });
      } else if (targetStatus === "rejected") {
        const reasonText =
          params.rejectionReason?.trim() || params.inspectionNote?.trim() || "Rejected during return review";
        const [u] = await tx
          .update(schema.returnRequests)
          .set({
            status: "rejected",
            inspectionOutcome: "rejected_return",
            inspectionNote: reasonText,
            refundAmountPaise: 0,
            refundStatus: "not_applicable",
            adminNote: reasonText,
            completedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.returnRequests.id, ret.id),
              eq(schema.returnRequests.status, currentStatus)
            )
          )
          .returning();
        if (!u) throw new ReturnServiceError(409, "CONCURRENT_UPDATE", "Return changed concurrently.");
        updatedRet = u;

        // Restore order status to delivered if no other open returns remain
        const otherActive = await tx
          .select({ id: schema.returnRequests.id })
          .from(schema.returnRequests)
          .where(
            and(
              eq(schema.returnRequests.orderId, order.id),
              sql`${schema.returnRequests.status} NOT IN ('rejected', 'completed', 'refunded_restocked')`,
              sql`${schema.returnRequests.id} <> ${ret.id}`
            )
          )
          .limit(1);

        const nextOrderStatus: OrderStatus =
          otherActive.length === 0 ? "delivered" : (order.status as OrderStatus);
        if (nextOrderStatus !== order.status) {
          await tx
            .update(schema.orders)
            .set({ status: nextOrderStatus, updatedAt: now })
            .where(eq(schema.orders.id, order.id));
        }

        await recordOrderEventTx(tx, {
          orderId: order.id,
          eventType: "return.rejected",
          previousStatus: order.status,
          newStatus: nextOrderStatus,
          customerVisible: true,
          actorUserId: params.actor.id,
          actorName: params.actor.name,
          note: `Return ${ret.returnNumber ?? ret.id} rejected: ${reasonText}`,
          referenceId: ret.returnNumber ?? ret.id,
        });
      } else if (targetStatus === "completed" || targetStatus === "refunded_restocked") {
        // Complete inspection/restock if not already inspected
        if (!ret.inspectedAt && currentStatus === "received") {
          const outcome: InspectionOutcome =
            params.restock === false ? "damaged" : params.inspectionOutcome ?? "resellable";
          const restockResult = await performReturnInspectionAndRestockTx(tx, {
            actor: params.actor,
            ret,
            retItems,
            outcome,
            note: params.inspectionNote ?? "Finalized on return completion",
            itemInspections: params.itemInspections,
            allowRestock: params.restock !== false && outcome === "resellable",
          });
          await tx
            .update(schema.returnRequests)
            .set({
              inspectedByUserId: params.actor.id,
              inspectedAt: now,
              inspectionOutcome: outcome,
              approvedRestockQty: restockResult.restockedQtyTotal,
              restocked: ret.restocked || restockResult.restockedQtyTotal > 0,
              restockedAt: restockResult.restockedQtyTotal > 0 ? now : null,
            })
            .where(eq(schema.returnRequests.id, ret.id));
        }

        const requestedRefund = params.refundAmountPaise ?? ret.refundAmountPaise;
        let finalRefundStatus = ret.refundStatus;
        let finalRefundedPaise = ret.refundedPaise;

        if (
          requestedRefund > 0 &&
          (order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded")
        ) {
          const refundOutcome = await authorizeAndExecuteRefund({
            actor: params.actor,
            orderId: order.id,
            returnRequestId: ret.id,
            sourceType: "return",
            amountPaise: requestedRefund,
            reason: `Return ${ret.returnNumber ?? ret.id}: ${ret.reason}`,
            idempotencyKey: `return-refund:${ret.id}`,
            sandboxApprove: params.sandboxApproveRefund,
            externalTx: tx,
          });
          finalRefundStatus = refundOutcome.refundRequest.status;
          finalRefundedPaise += refundOutcome.failed ? 0 : requestedRefund;

          if (!refundOutcome.failed && !refundOutcome.deduplicated) {
            const [inv] = await tx
              .select()
              .from(schema.invoices)
              .where(eq(schema.invoices.orderId, order.id))
              .limit(1);
            if (inv) {
              await issueCreditNoteTx(tx, {
                actor: params.actor,
                invoiceId: inv.id,
                amountPaise: requestedRefund,
                reason: `Return refund (${ret.returnNumber ?? ret.id})`,
                refundRequestId: refundOutcome.refundRequest.id,
              });
            }
          }
        }

        const [u] = await tx
          .update(schema.returnRequests)
          .set({
            status: targetStatus,
            refundStatus: finalRefundStatus,
            refundedPaise: finalRefundedPaise,
            completedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.returnRequests.id, ret.id),
              eq(schema.returnRequests.status, currentStatus)
            )
          )
          .returning();
        if (!u) throw new ReturnServiceError(409, "CONCURRENT_UPDATE", "Return changed concurrently.");
        updatedRet = u;

        const allOrderItems = await tx
          .select({ id: schema.orderItems.id, quantity: schema.orderItems.quantity })
          .from(schema.orderItems)
          .where(eq(schema.orderItems.orderId, order.id));
        const totalOrderedQty = allOrderItems.reduce((s, i) => s + i.quantity, 0);

        const allOrderReturns = await tx
          .select({ id: schema.returnRequests.id, status: schema.returnRequests.status })
          .from(schema.returnRequests)
          .where(eq(schema.returnRequests.orderId, order.id));
        const otherActive = allOrderReturns.some(
          (r) =>
            r.id !== ret.id &&
            r.status !== "rejected" &&
            r.status !== "completed" &&
            r.status !== "refunded_restocked"
        );
        const settledReturnIds = allOrderReturns
          .filter(
            (r) =>
              r.id === ret.id ||
              r.status === "completed" ||
              r.status === "refunded_restocked"
          )
          .map((r) => r.id);
        const settledItems =
          settledReturnIds.length > 0
            ? await tx
                .select({ quantity: schema.returnItems.quantity })
                .from(schema.returnItems)
                .where(inArray(schema.returnItems.returnRequestId, settledReturnIds))
            : [];
        const totalSettledQty = settledItems.reduce((s, i) => s + i.quantity, 0);

        const nextOrderStatus: OrderStatus = otherActive
          ? "return_requested"
          : totalOrderedQty > 0 &&
              settledItems.length > 0 &&
              totalSettledQty < totalOrderedQty
            ? "delivered"
            : "returned";

        if (nextOrderStatus !== order.status) {
          await tx
            .update(schema.orders)
            .set({ status: nextOrderStatus, updatedAt: now })
            .where(eq(schema.orders.id, order.id));
        }

        await recordOrderEventTx(tx, {
          orderId: order.id,
          eventType: "return.completed",
          previousStatus: order.status,
          newStatus: nextOrderStatus,
          customerVisible: true,
          actorUserId: params.actor.id,
          actorName: params.actor.name,
          note: `Return ${ret.returnNumber ?? ret.id} settled (${targetStatus}).`,
          referenceId: ret.returnNumber ?? ret.id,
        });
      }

      const freshItems = await tx
        .select()
        .from(schema.returnItems)
        .where(eq(schema.returnItems.returnRequestId, updatedRet.id));
      return toReturnRecordDto(updatedRet, order.customerName, freshItems);
    });
  } catch (err) {
    if (err instanceof ReturnServiceError) throw err;
    if (err instanceof PaymentServiceError) {
      throw new ReturnServiceError(err.status, err.code, err.message);
    }
    throw err;
  }

  await recordAuditLog({
    actor: params.actor,
    action: `return.${targetStatus}`,
    entityType: "return_request",
    entityId: params.returnId,
    afterData: {
      returnNumber: completedReturn.returnNumber,
      orderNumber: completedReturn.orderNumber,
      status: completedReturn.status,
      restock: completedReturn.restock,
      refundStatus: completedReturn.refundStatus,
    },
  });

  return completedReturn;
}

async function performReturnInspectionAndRestockTx(
  tx: DbExecutor,
  params: {
    actor: Pick<AuthUser, "id" | "name" | "email" | "role">;
    ret: typeof schema.returnRequests.$inferSelect;
    retItems: Array<typeof schema.returnItems.$inferSelect>;
    outcome: InspectionOutcome;
    note?: string;
    itemInspections?: Array<{
      returnItemId: string;
      outcome: InspectionOutcome;
      resellableQty: number;
      damagedQty: number;
    }>;
    allowRestock: boolean;
  }
): Promise<{ restockedQtyTotal: number; damagedQtyTotal: number }> {
  const { ret, retItems } = params;
  if (ret.restocked) {
    throw new ReturnServiceError(
      409,
      "ALREADY_RESTOCKED",
      "Sellable quantities for this return were already restocked."
    );
  }

  let restockedQtyTotal = 0;
  let damagedQtyTotal = 0;
  const itemsToRestock: Array<{ variantId: string; quantity: number }> = [];

  for (const ri of retItems) {
    const spec = params.itemInspections?.find((s) => s.returnItemId === ri.id);
    const itemOutcome = spec?.outcome ?? params.outcome;
    const resellable = spec
      ? spec.resellableQty
      : params.allowRestock && itemOutcome === "resellable"
      ? ri.quantity
      : 0;
    const damaged = spec ? spec.damagedQty : ri.quantity - resellable;

    if (resellable < 0 || damaged < 0 || resellable + damaged > ri.quantity) {
      throw new ReturnServiceError(
        400,
        "INVALID_INSPECTION_QTY",
        `Inspected quantities for ${ri.sku} exceed returned quantity (${ri.quantity}).`
      );
    }

    const effectiveRestock = params.allowRestock ? resellable : 0;
    if (effectiveRestock > 0 && ri.variantId) {
      itemsToRestock.push({ variantId: ri.variantId, quantity: effectiveRestock });
    }
    restockedQtyTotal += effectiveRestock;
    damagedQtyTotal += damaged;

    await tx
      .update(schema.returnItems)
      .set({
        inspectionOutcome: itemOutcome,
        resellableQty: resellable,
        damagedQty: damaged,
        restockedQty: effectiveRestock,
      })
      .where(eq(schema.returnItems.id, ri.id));
  }

  if (itemsToRestock.length > 0) {
    await restockCommittedItems(
      {
        referenceKey: `ret-restock:${ret.id}`,
        items: itemsToRestock,
        reason: "return_restock",
        actorUserId: params.actor.id,
        note: `Return inspection (${ret.returnNumber ?? ret.id}) restocked resellable units${params.note ? `: ${params.note}` : ""}`,
      },
      tx
    );
  }

  return { restockedQtyTotal, damagedQtyTotal };
}

export async function uploadReturnEvidence(params: {
  returnId: string;
  sessionCustomer: CustomerPublicUser | null;
  contact?: string;
  file: {
    declaredMime: string;
    originalName: string;
    buffer: Buffer;
  };
}) {
  const db = getDb();
  const [ret] = await db
    .select()
    .from(schema.returnRequests)
    .where(eq(schema.returnRequests.id, params.returnId))
    .limit(1);

  if (!ret) {
    throw new ReturnServiceError(404, "NOT_FOUND", "Return request not found.");
  }

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, ret.orderId))
    .limit(1);

  const ownsCustomer =
    params.sessionCustomer &&
    (ret.userId === params.sessionCustomer.id ||
      ret.customerEmail.toLowerCase() === params.sessionCustomer.email.toLowerCase());
  const cleanContact = params.contact?.trim().toLowerCase() ?? "";
  const contactMatches =
    cleanContact &&
    (ret.customerEmail.toLowerCase() === cleanContact ||
      (order && order.customerPhone.replace(/\D/g, "").slice(-10) === cleanContact.replace(/\D/g, "").slice(-10)));

  if (!ownsCustomer && !contactMatches) {
    throw new ReturnServiceError(403, "FORBIDDEN", "Not authorized to attach evidence to this return.");
  }

  if ((ret.evidenceKeys?.length ?? 0) >= 5) {
    throw new ReturnServiceError(400, "TOO_MANY_FILES", "Maximum 5 evidence images allowed per return.");
  }

  const checked = validateReturnEvidenceUpload(params.file);
  if (!checked.ok) {
    throw new ReturnServiceError(400, "INVALID_FILE", checked.error);
  }

  const stored = await getStorageProvider().putPrivateFile({
    category: "returns",
    buffer: params.file.buffer,
    ext: checked.ext,
    mimeType: checked.mimeType,
    preferredName: `RET-${ret.id.slice(0, 8)}-${randomBytes(4).toString("hex")}`,
  });

  const nextKeys = [...(ret.evidenceKeys ?? []), stored.key];
  await db
    .update(schema.returnRequests)
    .set({ evidenceKeys: nextKeys, updatedAt: new Date() })
    .where(eq(schema.returnRequests.id, ret.id));

  return { key: stored.key, filename: stored.filename, evidenceKeys: nextKeys };
}

export async function readAuthorizedReturnEvidence(params: {
  returnId: string;
  filename: string;
  adminUser?: AuthUser | null;
  sessionCustomer?: CustomerPublicUser | null;
}) {
  const db = getDb();
  const [ret] = await db
    .select()
    .from(schema.returnRequests)
    .where(eq(schema.returnRequests.id, params.returnId))
    .limit(1);

  if (!ret) {
    throw new ReturnServiceError(404, "NOT_FOUND", "Return request not found.");
  }

  const isAdmin = Boolean(params.adminUser);
  const ownsCustomer =
    params.sessionCustomer &&
    (ret.userId === params.sessionCustomer.id ||
      ret.customerEmail.toLowerCase() === params.sessionCustomer.email.toLowerCase());

  if (!isAdmin && !ownsCustomer) {
    throw new ReturnServiceError(403, "FORBIDDEN", "Not authorized to access return evidence.");
  }

  const targetKey = `returns/${params.filename}`;
  if (!(ret.evidenceKeys ?? []).includes(targetKey)) {
    throw new ReturnServiceError(404, "NOT_FOUND", "Evidence file not attached to this return.");
  }

  const file = await getStorageProvider().readPrivateFile(targetKey);
  if (!file) {
    throw new ReturnServiceError(404, "FILE_MISSING", "Evidence file not found in storage.");
  }

  return file;
}
