import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import type { OrderStatus, PaymentStatus } from "@/config/admin";
import { getDb, schema } from "@/db";
import type {
  Order,
  OrderItem,
  OrderNotificationEntry,
  PaginatedQuery,
  PaginatedResult,
  PaymentMethod,
} from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import type { CustomerPublicUser } from "@/lib/customerAuth";
import {
  assertPrepaidFulfilmentAllowed,
  assertValidOrderTransition,
  COMMITTED_STOCK_STATUSES,
  ORDER_CANCELLABLE_STATUSES,
} from "@/lib/domain/orders";
import { queueNotification } from "@/lib/notifications";
import { releaseOrderCouponTx } from "./checkout-service";
import { computeAvailableOnline, InventoryServiceError } from "./inventory-math";
import {
  commitReservation,
  releaseReservation,
  restockCommittedItems,
  type DbExecutor,
} from "./inventory-service";
import { issueInvoiceForOrderTx } from "./invoice-service";
import { recordOrderEventTx } from "./order-events";
import { recordCodCollectionTransactionTx } from "./payment-service";
import { upsertOrderShipmentTx, validateTrackingUrl } from "./shipment-service";
import { addItemToCart, type CartIdentity } from "./cart-service";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

export { recordOrderEventTx };

export class OrderServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "OrderServiceError";
    this.status = status;
    this.code = code;
  }
}

const VALID_TIMELINE_STATUSES = new Set<string>([
  "pending_payment",
  "payment_failed",
  "placed",
  "paid",
  "confirmed",
  "processing",
  "invoiced",
  "packed",
  "ready_for_dispatch",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "return_requested",
  "returned",
]);

function asOrderStatus(raw: string | null | undefined, fallback: OrderStatus): OrderStatus {
  if (raw && VALID_TIMELINE_STATUSES.has(raw)) {
    return raw as OrderStatus;
  }
  return fallback;
}

export async function hydrateOrdersDtoList(
  orderRows: Array<typeof schema.orders.$inferSelect>
): Promise<Order[]> {
  if (orderRows.length === 0) return [];
  const db = getDb();
  const orderIds = orderRows.map((o) => o.id);

  const [itemRows, shipmentRows, cancellationRows, eventRows, invoiceRows] =
    await Promise.all([
      db
        .select()
        .from(schema.orderItems)
        .where(inArray(schema.orderItems.orderId, orderIds)),
      db
        .select()
        .from(schema.orderShipments)
        .where(inArray(schema.orderShipments.orderId, orderIds)),
      db
        .select()
        .from(schema.orderCancellations)
        .where(inArray(schema.orderCancellations.orderId, orderIds)),
      db
        .select()
        .from(schema.orderEvents)
        .where(inArray(schema.orderEvents.orderId, orderIds)),
      db
        .select()
        .from(schema.invoices)
        .where(inArray(schema.invoices.orderId, orderIds)),
    ]);

  const variantIds = Array.from(
    new Set(itemRows.map((i) => i.variantId).filter(Boolean) as string[])
  );
  const variantMetaMap = new Map<
    string,
    { productId: string; thumbnailUrl: string }
  >();
  if (variantIds.length > 0) {
    const joined = await db
      .select({
        variantId: schema.productVariants.id,
        productId: schema.products.id,
        images: schema.products.images,
      })
      .from(schema.productVariants)
      .innerJoin(
        schema.products,
        eq(schema.productVariants.productId, schema.products.id)
      )
      .where(inArray(schema.productVariants.id, variantIds));
    for (const row of joined) {
      variantMetaMap.set(row.variantId, {
        productId: row.productId,
        thumbnailUrl: row.images?.[0] ?? "",
      });
    }
  }

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const row of itemRows) {
    const meta = row.variantId ? variantMetaMap.get(row.variantId) : undefined;
    const arr = itemsByOrder.get(row.orderId) ?? [];
    arr.push({
      id: row.id,
      productId: meta?.productId ?? "",
      variantId: row.variantId ?? "",
      sku: row.sku,
      productName: row.productName,
      variantLabel: row.variantLabel,
      thumbnailUrl: meta?.thumbnailUrl ?? "",
      hsnCode: row.hsnCode,
      gstRateBps: row.gstRateBps,
      quantity: row.quantity,
      unitPricePaise: row.unitPricePaise,
      gstPaise: row.gstPaise,
      totalPaise: row.totalPaise,
    });
    itemsByOrder.set(row.orderId, arr);
  }

  const shipmentByOrder = new Map(shipmentRows.map((s) => [s.orderId, s]));
  const cancellationByOrder = new Map(
    cancellationRows.map((c) => [c.orderId, c])
  );
  const invoiceByOrder = new Map(invoiceRows.map((inv) => [inv.orderId, inv]));
  const eventsByOrder = new Map<
    string,
    Array<typeof schema.orderEvents.$inferSelect>
  >();
  for (const ev of eventRows) {
    const arr = eventsByOrder.get(ev.orderId) ?? [];
    arr.push(ev);
    eventsByOrder.set(ev.orderId, arr);
  }

  return orderRows.map((dbOrder) => {
    const status = dbOrder.status as OrderStatus;
    const paymentStatus: PaymentStatus = dbOrder.paymentStatus;
    const paymentMethod: PaymentMethod = dbOrder.paymentMethod;
    const shippingAddr = dbOrder.shippingAddress;
    const createdIso = dbOrder.createdAt.toISOString();
    const updatedIso = dbOrder.updatedAt.toISOString();
    const items = itemsByOrder.get(dbOrder.id) ?? [];
    const shipRow = shipmentByOrder.get(dbOrder.id);
    const cancelRow = cancellationByOrder.get(dbOrder.id);
    const invRow = invoiceByOrder.get(dbOrder.id);
    const rawEvents = (eventsByOrder.get(dbOrder.id) ?? []).sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );

    const timeline =
      rawEvents.length > 0
        ? rawEvents.map((ev) => ({
            id: ev.id,
            status: asOrderStatus(ev.newStatus, status),
            eventType: ev.eventType,
            previousStatus: ev.previousStatus,
            newStatus: ev.newStatus,
            customerVisible: ev.customerVisible,
            referenceId: ev.referenceId,
            actorName: ev.actorName,
            note: ev.note,
            createdAt: ev.createdAt.toISOString(),
          }))
        : [
            {
              id: `tl-${dbOrder.id}`,
              status,
              eventType: "order.created",
              previousStatus: null,
              newStatus: status,
              customerVisible: true,
              referenceId: dbOrder.orderNumber,
              actorName: "System",
              note: `Order recorded with status "${status}"`,
              createdAt: createdIso,
            },
          ];

    return {
      id: dbOrder.id,
      orderNumber: dbOrder.orderNumber,
      customerId: dbOrder.customerId ?? "",
      customerName: dbOrder.customerName,
      customerEmail: dbOrder.customerEmail,
      customerPhone: dbOrder.customerPhone,
      city: shippingAddr?.city ?? "",
      state: shippingAddr?.state ?? "",
      pincode: shippingAddr?.pincode ?? "",
      addressLine: shippingAddr?.line1 ?? "",
      gstin: shippingAddr?.gstin ?? null,
      channel: "online",
      status,
      paymentStatus,
      paymentMethod,
      payment: {
        id: `payment-${dbOrder.id}`,
        method: paymentMethod,
        status: paymentStatus,
        gatewayRef: dbOrder.paymentGatewayRef ?? null,
        amountPaise: dbOrder.totalPaise,
        paidAt: paymentStatus === "paid" ? updatedIso : null,
      },
      shipment: {
        id: shipRow?.id ?? `shipment-${dbOrder.id}`,
        provider: (shipRow?.provider as "manual" | "shiprocket") ?? "manual",
        courier: shipRow?.courier ?? dbOrder.courierName ?? null,
        trackingNumber: shipRow?.trackingNumber ?? dbOrder.trackingNumber ?? null,
        trackingUrl: shipRow?.trackingUrl ?? null,
        labelUrl: shipRow?.labelUrl ?? null,
        status: shipRow?.shipmentStatus ?? undefined,
        events: shipRow?.events ?? undefined,
        shippedAt:
          shipRow?.dispatchedAt?.toISOString() ??
          (status === "shipped" || status === "out_for_delivery" || status === "delivered"
            ? updatedIso
            : null),
        deliveredAt:
          shipRow?.deliveredAt?.toISOString() ??
          (status === "delivered" ? updatedIso : null),
      },
      invoiceId: invRow?.id ?? (dbOrder.billingInvoiceNumber ? dbOrder.id : null),
      invoiceNumber: invRow?.invoiceNumber ?? dbOrder.billingInvoiceNumber ?? null,
      itemsCount: items.reduce((sum, i) => sum + i.quantity, 0),
      items,
      subtotalPaise: dbOrder.subtotalPaise,
      gstPaise: dbOrder.gstPaise,
      shippingPaise: dbOrder.shippingPaise,
      discountPaise: dbOrder.discountPaise,
      totalPaise: dbOrder.totalPaise,
      refundedPaise: dbOrder.refundedPaise ?? 0,
      billingAddress: dbOrder.billingAddress ?? null,
      cancellation: cancelRow
        ? {
            status: cancelRow.status,
            requestedBy: cancelRow.requestedBy,
            reason: cancelRow.reason,
            refundRequired: cancelRow.refundRequired,
            refundStatus: cancelRow.refundStatus,
            refundAmountPaise: cancelRow.refundAmountPaise,
            inventoryAction: cancelRow.inventoryAction,
          }
        : null,
      notes: dbOrder.notes ?? null,
      timeline,
      createdAt: createdIso,
      updatedAt: updatedIso,
    };
  });
}

export async function listAdminOrders(
  query: PaginatedQuery
): Promise<PaginatedResult<Order>> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.orders)
    .orderBy(desc(schema.orders.createdAt));

  const allOrders = await hydrateOrdersDtoList(rows);

  const q = query.search?.trim().toLowerCase() ?? "";
  const f = query.filters ?? {};
  const filtered = allOrders.filter((o) => {
    if (f.status && f.status !== "all" && o.status !== f.status) return false;
    if (
      f.paymentStatus &&
      f.paymentStatus !== "all" &&
      o.paymentStatus !== f.paymentStatus
    ) {
      return false;
    }
    if (
      f.paymentMethod &&
      f.paymentMethod !== "all" &&
      o.paymentMethod !== f.paymentMethod
    ) {
      return false;
    }
    if (f.cityOrPin) {
      const cp = f.cityOrPin.toLowerCase();
      if (
        !o.city.toLowerCase().includes(cp) &&
        !o.pincode.includes(cp)
      ) {
        return false;
      }
    }
    if (f.dateFrom && o.createdAt < f.dateFrom) return false;
    if (f.dateTo && o.createdAt > `${f.dateTo}T23:59:59.999Z`) return false;
    if (f.minAmountRs) {
      const minPaise = Number(f.minAmountRs) * 100;
      if (!Number.isNaN(minPaise) && o.totalPaise < minPaise) return false;
    }
    if (
      f.view === "to_pack" &&
      !["paid", "confirmed", "processing", "invoiced"].includes(o.status)
    ) {
      return false;
    }
    if (f.view === "awaiting_payment" && o.paymentStatus !== "pending") {
      return false;
    }
    if (
      f.view === "needs_attention" &&
      o.paymentStatus !== "failed" &&
      o.status !== "payment_failed" &&
      o.status !== "pending_payment" &&
      o.status !== "return_requested" &&
      o.cancellation?.status !== "requested" &&
      !o.cancellation?.refundRequired
    ) {
      return false;
    }
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerPhone.toLowerCase().includes(q) ||
      o.customerEmail.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q) ||
      o.pincode.includes(q) ||
      (o.shipment.trackingNumber?.toLowerCase().includes(q) ?? false)
    );
  });

  const [sortField, sortDir] = (query.sort || "createdAt:desc").split(":");
  const sorted = [...filtered].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    switch (sortField) {
      case "totalPaise":
        return (a.totalPaise - b.totalPaise) * dir;
      case "orderNumber":
        return a.orderNumber.localeCompare(b.orderNumber) * dir;
      case "customerName":
        return a.customerName.localeCompare(b.customerName) * dir;
      case "status":
        return a.status.localeCompare(b.status) * dir;
      case "createdAt":
      default:
        return a.createdAt.localeCompare(b.createdAt) * dir;
    }
  });

  const page = Math.max(1, query.page || 1);
  const pageSize = Math.min(150, Math.max(1, query.pageSize || 20));
  const offset = (page - 1) * pageSize;
  const items = sorted.slice(offset, offset + pageSize);

  return {
    items,
    total: sorted.length,
    nextCursor: offset + items.length < sorted.length ? page + 1 : null,
  };
}

export async function getAdminOrderById(id: string): Promise<Order | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id))
    .limit(1);
  if (!row) return null;
  const [dto] = await hydrateOrdersDtoList([row]);
  return dto ?? null;
}

export async function listOrderNotifications(
  orderId: string
): Promise<OrderNotificationEntry[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.orderId, orderId))
    .orderBy(desc(schema.notifications.createdAt));

  return rows.map((r) => ({
    id: r.id,
    orderId: r.orderId ?? orderId,
    channel: r.channel,
    template: r.eventType,
    recipient: r.recipient,
    status: r.status === "sent" ? "sent" : r.status === "failed" ? "failed" : "queued",
    sentAt: r.createdAt.toISOString(),
  }));
}

async function ensureOrderStockCommittedTx(
  tx: DbExecutor,
  order: typeof schema.orders.$inferSelect,
  actorUserId: string | null
): Promise<void> {
  const items = await tx
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));
  await commitReservation(
    {
      referenceKey: order.orderNumber,
      orderId: order.id,
      legacyItems: items
        .filter((i): i is typeof i & { variantId: string } => Boolean(i.variantId))
        .map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      actorUserId,
      note: `Stock committed upon order confirmation (${order.orderNumber})`,
    },
    tx
  );
}

function transitionOrThrow(
  order: typeof schema.orders.$inferSelect,
  targetStatus: OrderStatus
): void {
  const currentStatus = order.status as OrderStatus;
  try {
    assertPrepaidFulfilmentAllowed({
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      targetStatus,
    });
    assertValidOrderTransition(currentStatus, targetStatus);
  } catch (err) {
    throw new OrderServiceError(
      409,
      "INVALID_TRANSITION",
      err instanceof Error ? err.message : "Invalid order status transition."
    );
  }
}

export async function confirmOrderAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string
): Promise<Order> {
  const db = getDb();

  const updated = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }

    if (order.status === "confirmed") {
      throw new OrderServiceError(409, "ALREADY_CONFIRMED", "Order is already confirmed.");
    }

    // Legacy COD orders that were created as pending_payment may confirm directly into confirmed
    if (
      order.status === "pending_payment" &&
      order.paymentMethod === "cod"
    ) {
      // Permitted COD confirmation
    } else {
      transitionOrThrow(order, "confirmed");
    }

    await ensureOrderStockCommittedTx(tx, order, actor.id);

    const now = new Date();
    const [claimed] = await tx
      .update(schema.orders)
      .set({
        status: "confirmed",
        reservedUntil: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.orders.id, order.id),
          eq(schema.orders.status, order.status)
        )
      )
      .returning();

    if (!claimed) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_UPDATE",
        "Order changed concurrently; refresh and retry."
      );
    }

    await recordOrderEventTx(tx, {
      orderId: claimed.id,
      eventType: "order.confirmed",
      previousStatus: order.status,
      newStatus: "confirmed",
      customerVisible: true,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `Order confirmed by ${actor.name}`,
      referenceId: claimed.orderNumber,
    });

    await queueNotification(
      {
        orderId: claimed.id,
        channel: "email",
        recipient: claimed.customerEmail,
        eventType: "order_confirmed",
        subject: `Order ${claimed.orderNumber} Confirmed`,
        body: `Your order ${claimed.orderNumber} has been confirmed and queued for packing.`,
        dedupeKey: `order_confirmed:${claimed.id}:email`,
      },
      tx
    );

    return claimed;
  });

  revalidateStorefrontCatalogue();
  await recordAuditLog({
    actor,
    action: "order.confirmed",
    entityType: "order",
    entityId: updated.id,
    afterData: { orderNumber: updated.orderNumber, status: updated.status },
  });

  return (await getAdminOrderById(updated.id))!;
}

export async function transitionSimpleFulfilmentAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  targetStatus: "processing" | "invoiced" | "ready_for_dispatch" | "out_for_delivery" | "delivered",
  options?: { courier?: string; note?: string; labelUrl?: string }
): Promise<Order> {
  const db = getDb();

  const updated = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }

    transitionOrThrow(order, targetStatus);

    if (
      (targetStatus === "processing" || targetStatus === "invoiced") &&
      order.paymentMethod === "cod" &&
      order.status === "placed"
    ) {
      await ensureOrderStockCommittedTx(tx, order, actor.id);
    }

    const now = new Date();
    let invoiceNumber = order.billingInvoiceNumber;
    if (targetStatus === "invoiced") {
      const issued = await issueInvoiceForOrderTx(tx, order.id, actor.id);
      invoiceNumber = issued.invoice.invoiceNumber;
    }

    const [claimed] = await tx
      .update(schema.orders)
      .set({
        status: targetStatus,
        ...(invoiceNumber ? { billingInvoiceNumber: invoiceNumber } : {}),
        ...(targetStatus === "invoiced" ? { reservedUntil: null } : {}),
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.orders.id, order.id),
          eq(schema.orders.status, order.status)
        )
      )
      .returning();

    if (!claimed) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_UPDATE",
        "Order changed concurrently; refresh and retry."
      );
    }

    if (targetStatus === "ready_for_dispatch") {
      await upsertOrderShipmentTx(tx, {
        orderId: claimed.id,
        courier: options?.courier ?? claimed.courierName,
        labelUrl: options?.labelUrl ?? `/api/admin/orders/${claimed.id}?label=1`,
        shipmentStatus: "label_created",
        eventNote: `Shipment label prepared (${options?.courier || claimed.courierName || "Standard Courier"})`,
      });
    } else if (targetStatus === "out_for_delivery") {
      await upsertOrderShipmentTx(tx, {
        orderId: claimed.id,
        shipmentStatus: "out_for_delivery",
        eventNote: options?.note || "Shipment out for delivery",
      });
    } else if (targetStatus === "delivered") {
      await upsertOrderShipmentTx(tx, {
        orderId: claimed.id,
        shipmentStatus: "delivered",
        deliveredAt: now,
        eventNote: options?.note || "Order delivered to customer",
      });
    }

    await recordOrderEventTx(tx, {
      orderId: claimed.id,
      eventType: `order.${targetStatus}`,
      previousStatus: order.status,
      newStatus: targetStatus,
      customerVisible: targetStatus !== "invoiced",
      actorUserId: actor.id,
      actorName: actor.name,
      note:
        options?.note?.trim() ||
        `Order moved from "${order.status}" to "${targetStatus}"`,
      referenceId: invoiceNumber ?? claimed.orderNumber,
    });

    if (
      targetStatus === "processing" ||
      targetStatus === "out_for_delivery" ||
      targetStatus === "delivered"
    ) {
      await queueNotification(
        {
          orderId: claimed.id,
          channel: "email",
          recipient: claimed.customerEmail,
          eventType: `order_${targetStatus}`,
          subject: `Order ${claimed.orderNumber} · ${targetStatus.replaceAll("_", " ").toUpperCase()}`,
          body: `Hi ${claimed.customerName}, your order ${claimed.orderNumber} is now ${targetStatus.replaceAll("_", " ")}.`,
          dedupeKey: `order_${targetStatus}:${claimed.id}:email`,
        },
        tx
      );
    }

    return claimed;
  });

  await recordAuditLog({
    actor,
    action: `order.${targetStatus}`,
    entityType: "order",
    entityId: updated.id,
    afterData: {
      orderNumber: updated.orderNumber,
      status: updated.status,
      invoiceNumber: updated.billingInvoiceNumber,
    },
  });

  return (await getAdminOrderById(updated.id))!;
}

export async function packOrderAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  scannedSkus: string[]
): Promise<Order> {
  const db = getDb();
  const normalizedScanned = new Set(
    scannedSkus.map((s) => s.trim().toUpperCase()).filter(Boolean)
  );

  const updated = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }

    transitionOrThrow(order, "packed");

    const items = await tx
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id));

    const missingSkus = items
      .map((i) => i.sku.toUpperCase())
      .filter((sku) => !normalizedScanned.has(sku));
    if (missingSkus.length > 0) {
      throw new OrderServiceError(
        400,
        "MISSING_SCANNED_SKUS",
        `Cannot mark packed before scanning all SKUs: missing ${missingSkus.join(", ")}.`
      );
    }

    if (order.paymentMethod === "cod" && order.status === "placed") {
      await ensureOrderStockCommittedTx(tx, order, actor.id);
    }

    const now = new Date();
    const [claimed] = await tx
      .update(schema.orders)
      .set({
        status: "packed",
        reservedUntil: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.orders.id, order.id),
          eq(schema.orders.status, order.status)
        )
      )
      .returning();

    if (!claimed) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_UPDATE",
        "Order changed concurrently."
      );
    }

    await recordOrderEventTx(tx, {
      orderId: claimed.id,
      eventType: "order.packed",
      previousStatus: order.status,
      newStatus: "packed",
      customerVisible: true,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `All ${items.length} SKU line(s) verified and packed`,
      referenceId: claimed.orderNumber,
      metadata: { scannedSkus: Array.from(normalizedScanned) },
    });

    return claimed;
  });

  await recordAuditLog({
    actor,
    action: "order.packed",
    entityType: "order",
    entityId: updated.id,
    afterData: { orderNumber: updated.orderNumber, status: updated.status },
  });

  return (await getAdminOrderById(updated.id))!;
}

export async function markOrderShippedAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  input: { courier: string; trackingNumber: string; trackingUrl?: string }
): Promise<Order> {
  const courier = input.courier.trim();
  const trackingNumber = input.trackingNumber.trim();
  if (courier.length < 2 || trackingNumber.length < 2) {
    throw new OrderServiceError(
      400,
      "INVALID_SHIPMENT",
      "Courier name and tracking number are required to dispatch."
    );
  }
  let trackingUrl: string | null = null;
  try {
    trackingUrl = validateTrackingUrl(input.trackingUrl);
  } catch (err) {
    throw new OrderServiceError(
      400,
      "INVALID_TRACKING_URL",
      err instanceof Error ? err.message : "Invalid tracking URL."
    );
  }

  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }

    transitionOrThrow(order, "shipped");

    const now = new Date();
    const [claimed] = await tx
      .update(schema.orders)
      .set({
        status: "shipped",
        courierName: courier,
        trackingNumber,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.orders.id, order.id),
          eq(schema.orders.status, order.status)
        )
      )
      .returning();

    if (!claimed) {
      throw new OrderServiceError(409, "CONCURRENT_UPDATE", "Order state changed.");
    }

    await upsertOrderShipmentTx(tx, {
      orderId: claimed.id,
      courier,
      trackingNumber,
      trackingUrl,
      shipmentStatus: "shipped",
      dispatchedAt: now,
      eventNote: `Dispatched via ${courier} (AWB: ${trackingNumber})`,
    });

    await recordOrderEventTx(tx, {
      orderId: claimed.id,
      eventType: "shipment.dispatched",
      previousStatus: order.status,
      newStatus: "shipped",
      customerVisible: true,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `Shipped via ${courier} · Tracking ${trackingNumber}`,
      referenceId: trackingNumber,
      metadata: { courier, trackingNumber, trackingUrl },
    });

    await queueNotification(
      {
        orderId: claimed.id,
        channel: "email",
        recipient: claimed.customerEmail,
        eventType: "order_shipped",
        subject: `Order ${claimed.orderNumber} Shipped (${courier})`,
        body: `Your order ${claimed.orderNumber} has shipped via ${courier}. Tracking number: ${trackingNumber}.`,
        dedupeKey: `order_shipped:${claimed.id}:${trackingNumber}`,
      },
      tx
    );

    return claimed;
  });

  await recordAuditLog({
    actor,
    action: "order.shipped",
    entityType: "order",
    entityId: updated.id,
    afterData: {
      orderNumber: updated.orderNumber,
      courier,
      trackingNumber,
    },
  });

  return (await getAdminOrderById(updated.id))!;
}

export async function updateOrderTrackingAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  input: { courier?: string; trackingNumber?: string; trackingUrl?: string; note?: string }
): Promise<Order> {
  let validatedUrl: string | null = null;
  try {
    validatedUrl = validateTrackingUrl(input.trackingUrl);
  } catch (err) {
    throw new OrderServiceError(
      400,
      "INVALID_TRACKING_URL",
      err instanceof Error ? err.message : "Invalid tracking URL."
    );
  }

  const db = getDb();
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }
    if (
      order.status === "cancelled" ||
      order.status === "payment_failed" ||
      order.status === "pending_payment"
    ) {
      throw new OrderServiceError(
        409,
        "INVALID_STATE",
        `Cannot update tracking details while order is "${order.status}".`
      );
    }

    const shipment = await upsertOrderShipmentTx(tx, {
      orderId: order.id,
      courier: input.courier?.trim() || undefined,
      trackingNumber: input.trackingNumber?.trim() || undefined,
      trackingUrl: validatedUrl,
      shipmentStatus:
        order.status === "delivered"
          ? "delivered"
          : order.status === "out_for_delivery"
          ? "out_for_delivery"
          : order.status === "shipped"
          ? "shipped"
          : "label_created",
      eventNote:
        input.note?.trim() ||
        `Tracking updated (${input.courier || order.courierName || "Courier"}: ${input.trackingNumber || order.trackingNumber || "pending"})`,
    });

    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "shipment.tracking_updated",
      previousStatus: order.status,
      newStatus: order.status,
      customerVisible: true,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `Tracking updated: ${shipment.courier ?? "Courier"} · ${shipment.trackingNumber ?? "—"}`,
      referenceId: shipment.trackingNumber,
    });
  });

  await recordAuditLog({
    actor,
    action: "order.tracking_updated",
    entityType: "order",
    entityId: orderId,
    afterData: input,
  });

  return (await getAdminOrderById(orderId))!;
}

export async function markCodCollectedAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  reference?: string
): Promise<Order> {
  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }
    if (order.paymentMethod !== "cod") {
      throw new OrderServiceError(
        400,
        "NOT_COD",
        "COD collection is only valid for COD orders."
      );
    }
    if (order.status === "cancelled" || order.status === "payment_failed") {
      throw new OrderServiceError(
        409,
        "ORDER_CANCELLED",
        "Cannot record COD collection on a cancelled order."
      );
    }
    if (order.paymentStatus === "paid") {
      return order;
    }

    await ensureOrderStockCommittedTx(tx, order, actor.id);

    const ref = reference?.trim() || `COD-${order.orderNumber}`;
    const [claimed] = await tx
      .update(schema.orders)
      .set({
        paymentStatus: "paid",
        paymentGatewayRef: ref,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.orders.id, order.id),
          eq(schema.orders.paymentStatus, "pending")
        )
      )
      .returning();

    const target = claimed ?? order;
    await recordCodCollectionTransactionTx(tx, {
      orderId: target.id,
      amountPaise: target.totalPaise,
      reference: ref,
      actorUserId: actor.id,
    });
    await recordOrderEventTx(tx, {
      orderId: target.id,
      eventType: "payment.cod_collected",
      previousStatus: order.status,
      newStatus: target.status,
      customerVisible: true,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `COD cash collection recorded (${ref})`,
      referenceId: ref,
    });

    return target;
  });

  await recordAuditLog({
    actor,
    action: "order.cod_collected",
    entityType: "order",
    entityId: updated.id,
    afterData: { orderNumber: updated.orderNumber, paymentStatus: "paid" },
  });

  return (await getAdminOrderById(updated.id))!;
}

export async function addOrderNoteAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  note: string
): Promise<Order> {
  const cleanNote = note.trim();
  if (!cleanNote) {
    throw new OrderServiceError(400, "INVALID_NOTE", "Note cannot be empty.");
  }

  const db = getDb();
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!order) {
      throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
    }

    const stamp = `[${new Date().toISOString().slice(0, 16).replace("T", " ")} ${actor.name}] ${cleanNote}`;
    const mergedNotes = order.notes ? `${order.notes}\n${stamp}` : stamp;

    await tx
      .update(schema.orders)
      .set({ notes: mergedNotes, updatedAt: new Date() })
      .where(eq(schema.orders.id, order.id));

    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "order.note_added",
      previousStatus: order.status,
      newStatus: order.status,
      customerVisible: false,
      actorUserId: actor.id,
      actorName: actor.name,
      note: cleanNote,
      referenceId: order.orderNumber,
    });
  });

  await recordAuditLog({
    actor,
    action: "order.note_added",
    entityType: "order",
    entityId: orderId,
    afterData: { noteLength: cleanNote.length },
  });

  return (await getAdminOrderById(orderId))!;
}

async function performEligibleCancellationTx(
  tx: DbExecutor,
  params: {
    order: typeof schema.orders.$inferSelect;
    requestedBy: "admin" | "customer";
    actorUserId: string | null;
    actorName: string;
    reason: string;
  }
): Promise<{
  order: typeof schema.orders.$inferSelect;
  inventoryAction: "none" | "reservation_released" | "committed_restocked";
  refundRequired: boolean;
}> {
  const { order } = params;
  const currentStatus = order.status as OrderStatus;

  if (!ORDER_CANCELLABLE_STATUSES.has(currentStatus)) {
    throw new OrderServiceError(
      409,
      "CANCELLATION_NOT_ELIGIBLE",
      `Order in status "${currentStatus}" cannot be cancelled.`
    );
  }

  const now = new Date();
  const [claimed] = await tx
    .update(schema.orders)
    .set({
      status: "cancelled",
      reservedUntil: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.orders.id, order.id),
        eq(schema.orders.status, order.status)
      )
    )
    .returning();

  if (!claimed) {
    throw new OrderServiceError(
      409,
      "CONCURRENT_UPDATE",
      "Order state changed concurrently during cancellation."
    );
  }

  const items = await tx
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));
  const variantItems = items
    .filter((i): i is typeof i & { variantId: string } => Boolean(i.variantId))
    .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));

  let inventoryAction: "none" | "reservation_released" | "committed_restocked" =
    "none";

  const activeReservationRows = await tx
    .select({ id: schema.stockReservations.id })
    .from(schema.stockReservations)
    .where(
      and(
        eq(schema.stockReservations.status, "active"),
        sql`(${schema.stockReservations.referenceKey} = ${order.orderNumber} OR ${schema.stockReservations.orderId} = ${order.id})`
      )
    )
    .limit(1);

  if (activeReservationRows.length > 0 || !COMMITTED_STOCK_STATUSES.has(currentStatus)) {
    const releaseRes = await releaseReservation(
      {
        referenceKey: order.orderNumber,
        orderId: order.id,
        legacyItems: variantItems,
        targetStatus: "released",
        movementReason: "order_cancellation",
        actorUserId: params.actorUserId,
        note: `Order cancelled (${params.requestedBy}): ${params.reason}`,
      },
      tx
    );
    if (releaseRes.releasedCount > 0) {
      inventoryAction = "reservation_released";
    }
  } else if (COMMITTED_STOCK_STATUSES.has(currentStatus) && variantItems.length > 0) {
    const restockRes = await restockCommittedItems(
      {
        referenceKey: `cancel:${order.orderNumber}`,
        items: variantItems,
        reason: "order_cancellation",
        actorUserId: params.actorUserId,
        note: `Cancelled unshipped order restocked (${params.requestedBy}): ${params.reason}`,
      },
      tx
    );
    if (restockRes.restockedCount > 0) {
      inventoryAction = "committed_restocked";
    }
  }

  await releaseOrderCouponTx(tx, order.id);

  const refundRequired = order.paymentStatus === "paid";
  const [cancelRow] = await tx
    .insert(schema.orderCancellations)
    .values({
      orderId: order.id,
      requestedBy: params.requestedBy,
      actorUserId: params.actorUserId,
      reason: params.reason,
      status: "approved",
      refundRequired,
      refundAmountPaise: refundRequired ? order.totalPaise : 0,
      refundStatus: refundRequired ? "pending_refund" : "not_applicable",
      inventoryAction,
      approvedByUserId: params.actorUserId,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.orderCancellations.orderId,
      set: {
        status: "approved",
        reason: params.reason,
        refundRequired,
        refundAmountPaise: refundRequired ? order.totalPaise : 0,
        refundStatus: refundRequired ? "pending_refund" : "not_applicable",
        inventoryAction,
        approvedByUserId: params.actorUserId,
        approvedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  if (refundRequired) {
    await tx
      .insert(schema.refundRequests)
      .values({
        orderId: order.id,
        cancellationId: cancelRow.id,
        sourceType: "cancellation",
        reason: params.reason,
        amountPaise: order.totalPaise,
        gstPaise: order.gstPaise,
        status: "pending_refund",
        provider: process.env.NODE_ENV === "production" ? "razorpay" : "sandbox",
        idempotencyKey: `cancel-refund:${order.id}`,
        requestedByUserId: params.actorUserId,
      })
      .onConflictDoNothing();
  }

  await recordOrderEventTx(tx, {
    orderId: order.id,
    eventType: "order.cancelled",
    previousStatus: order.status,
    newStatus: "cancelled",
    customerVisible: true,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    note: `Order cancelled: ${params.reason}`,
    referenceId: order.orderNumber,
    metadata: { inventoryAction, refundRequired },
  });

  if (refundRequired) {
    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "refund.required",
      previousStatus: "cancelled",
      newStatus: "cancelled",
      customerVisible: true,
      actorUserId: params.actorUserId,
      actorName: "System",
      note: `Refund required (${order.totalPaise} paise) queued for Phase 08 financial processing.`,
      referenceId: order.orderNumber,
      metadata: {
        refundStatus: "pending_refund",
        refundAmountPaise: order.totalPaise,
      },
    });
  }

  await queueNotification(
    {
      orderId: order.id,
      channel: "email",
      recipient: order.customerEmail,
      eventType: "order_cancelled",
      subject: `Order ${order.orderNumber} Cancelled`,
      body: refundRequired
        ? `Your order ${order.orderNumber} has been cancelled (${params.reason}). A refund of ₹${Math.round(
            order.totalPaise / 100
          ).toLocaleString("en-IN")} is queued for processing.`
        : `Your order ${order.orderNumber} has been cancelled (${params.reason}).`,
      dedupeKey: `order_cancelled:${order.id}:email`,
    },
    tx
  );

  return { order: claimed, inventoryAction, refundRequired };
}

export async function cancelOrderByAdminAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  reason: string
): Promise<Order> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 2) {
    throw new OrderServiceError(
      400,
      "INVALID_REASON",
      "A cancellation reason is required."
    );
  }

  const db = getDb();
  let result;
  try {
    result = await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);
      if (!order) {
        throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
      }

      if (order.status === "cancelled") {
        throw new OrderServiceError(
          409,
          "ALREADY_CANCELLED",
          "Order is already cancelled."
        );
      }

      return performEligibleCancellationTx(tx, {
        order,
        requestedBy: "admin",
        actorUserId: actor.id,
        actorName: actor.name,
        reason: cleanReason,
      });
    });
  } catch (err) {
    throwIfInventoryOrOrderError(err);
  }

  revalidateStorefrontCatalogue();
  await recordAuditLog({
    actor,
    action: "order.cancelled",
    entityType: "order",
    entityId: result.order.id,
    afterData: {
      orderNumber: result.order.orderNumber,
      reason: cleanReason,
      inventoryAction: result.inventoryAction,
      refundRequired: result.refundRequired,
    },
  });

  return (await getAdminOrderById(result.order.id))!;
}

export async function bulkOrderAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  input: {
    action: "bulkMarkPacked" | "bulkConfirm" | "bulkMarkReadyForDispatch";
    ids: string[];
    courier?: string;
  }
): Promise<{ updatedCount: number; updatedIds: string[] }> {
  const uniqueIds = Array.from(new Set(input.ids.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new OrderServiceError(400, "EMPTY_SELECTION", "Select at least one order.");
  }

  const db = getDb();
  const updatedIds = await db.transaction(async (tx) => {
    const orders = await tx
      .select()
      .from(schema.orders)
      .where(inArray(schema.orders.id, uniqueIds));

    if (orders.length !== uniqueIds.length) {
      throw new OrderServiceError(
        404,
        "NOT_FOUND",
        "One or more selected orders were not found."
      );
    }

    const now = new Date();
    const touched: string[] = [];

    for (const order of orders) {
      const targetStatus: OrderStatus =
        input.action === "bulkConfirm"
          ? "confirmed"
          : input.action === "bulkMarkReadyForDispatch"
          ? "ready_for_dispatch"
          : "packed";

      if (
        input.action === "bulkConfirm" &&
        order.status === "pending_payment" &&
        order.paymentMethod === "cod"
      ) {
        await ensureOrderStockCommittedTx(tx, order, actor.id);
      } else {
        transitionOrThrow(order, targetStatus);
        if (order.paymentMethod === "cod" && order.status === "placed") {
          await ensureOrderStockCommittedTx(tx, order, actor.id);
        }
      }

      const [claimed] = await tx
        .update(schema.orders)
        .set({
          status: targetStatus,
          reservedUntil: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.orders.id, order.id),
            eq(schema.orders.status, order.status)
          )
        )
        .returning({ id: schema.orders.id });

      if (!claimed) {
        throw new OrderServiceError(
          409,
          "CONCURRENT_UPDATE",
          `Order ${order.orderNumber} changed concurrently during bulk operation.`
        );
      }

      if (targetStatus === "ready_for_dispatch") {
        await upsertOrderShipmentTx(tx, {
          orderId: order.id,
          courier: input.courier ?? order.courierName,
          labelUrl: `/api/admin/orders/${order.id}?label=1`,
          shipmentStatus: "label_created",
          eventNote: `Bulk dispatch prep (${input.courier || order.courierName || "Standard Courier"})`,
        });
      }

      await recordOrderEventTx(tx, {
        orderId: order.id,
        eventType: `order.${targetStatus}`,
        previousStatus: order.status,
        newStatus: targetStatus,
        customerVisible: true,
        actorUserId: actor.id,
        actorName: actor.name,
        note: `Bulk ${input.action} by ${actor.name}`,
        referenceId: order.orderNumber,
      });

      touched.push(order.id);
    }

    return touched;
  });

  revalidateStorefrontCatalogue();
  await recordAuditLog({
    actor,
    action: `order.${input.action}`,
    entityType: "order",
    entityId: "bulk",
    afterData: { updatedCount: updatedIds.length, updatedIds },
  });

  return { updatedCount: updatedIds.length, updatedIds };
}

export async function resendOrderNotificationAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string,
  channel: "email" | "sms" | "whatsapp"
): Promise<OrderNotificationEntry> {
  const db = getDb();
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId))
    .limit(1);
  if (!order) {
    throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
  }

  const recipient = channel === "email" ? order.customerEmail : order.customerPhone;
  const [inserted] = await db
    .insert(schema.notifications)
    .values({
      orderId: order.id,
      channel,
      recipient,
      eventType: `manual_${order.status}`,
      subject: `Order ${order.orderNumber} Status Update`,
      body: `Order ${order.orderNumber} is currently "${order.status.replaceAll("_", " ")}".`,
      status: "queued",
    })
    .returning();

  await db.transaction(async (tx) => {
    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "notification.queued",
      previousStatus: order.status,
      newStatus: order.status,
      customerVisible: false,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `Manual ${channel} status update queued to ${recipient}`,
      referenceId: inserted.id,
    });
  });

  return {
    id: inserted.id,
    channel: inserted.channel,
    template: inserted.eventType,
    recipient: inserted.recipient,
    status: "queued",
    sentAt: inserted.createdAt.toISOString(),
  };
}

export async function resendOrderInvoiceAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  orderId: string
): Promise<{ message: string }> {
  const db = getDb();
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId))
    .limit(1);
  if (!order) {
    throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
  }
  if (
    order.paymentStatus !== "paid" &&
    !order.billingInvoiceNumber &&
    order.status !== "delivered"
  ) {
    throw new OrderServiceError(
      409,
      "INVOICE_NOT_AVAILABLE",
      "Invoice notification requires paid, invoiced, or delivered order status."
    );
  }

  const issued = await db.transaction(async (tx) => {
    const invRes = await issueInvoiceForOrderTx(tx, order.id, actor.id);
    await queueNotification(
      {
        orderId: order.id,
        channel: "email",
        recipient: order.customerEmail,
        eventType: "invoice_resent",
        subject: `GST Invoice ${invRes.invoice.invoiceNumber} for ${order.orderNumber}`,
        body: `Your GST invoice (${invRes.invoice.invoiceNumber}) is ready for download in your Feathers account.`,
      },
      tx
    );
    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "invoice.resent",
      previousStatus: order.status,
      newStatus: order.status,
      customerVisible: false,
      actorUserId: actor.id,
      actorName: actor.name,
      note: `Tax invoice notification queued (${invRes.invoice.invoiceNumber}) to ${order.customerEmail}`,
      referenceId: invRes.invoice.invoiceNumber,
    });
    return invRes.invoice;
  });

  return { message: `Tax invoice notification (${issued.invoiceNumber}) queued to ${order.customerEmail}.` };
}

/* ========================================================================== */
/* CUSTOMER & GUEST ORDER QUERIES, CANCELLATION & REORDER                     */
/* ========================================================================== */

function toCustomerOrderDto(params: {
  order: typeof schema.orders.$inferSelect;
  items: Array<typeof schema.orderItems.$inferSelect>;
  returns: Array<typeof schema.returnRequests.$inferSelect>;
  shipment?: typeof schema.orderShipments.$inferSelect;
  cancellation?: typeof schema.orderCancellations.$inferSelect;
  creditNotes?: Array<typeof schema.creditNotes.$inferSelect>;
  events: Array<typeof schema.orderEvents.$inferSelect>;
  includePii: boolean;
}) {
  const { order, items, returns, shipment, cancellation, events, includePii } =
    params;
  const visibleEvents = events
    .filter((ev) => ev.customerVisible)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((ev) => ({
      id: ev.id,
      eventType: ev.eventType,
      status: ev.newStatus ?? order.status,
      note: ev.note,
      createdAt: ev.createdAt.toISOString(),
    }));

  const canCancelImmediate = [
    "pending_payment",
    "placed",
    "paid",
    "confirmed",
  ].includes(order.status);
  const canRequestCancellation = [
    "processing",
    "invoiced",
    "packed",
    "ready_for_dispatch",
  ].includes(order.status) && !cancellation;
  const canReturn =
    (order.status === "shipped" ||
      order.status === "out_for_delivery" ||
      order.status === "delivered") &&
    !returns.some((r) => r.status !== "rejected");
  const invoiceAvailable =
    Boolean(order.billingInvoiceNumber) ||
    order.paymentStatus === "paid" ||
    order.status === "invoiced" ||
    order.status === "delivered";

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    ...(includePii
      ? {
          customerEmail: order.customerEmail,
          customerPhone: order.customerPhone,
        }
      : {}),
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalPaise: order.subtotalPaise,
    gstPaise: order.gstPaise,
    shippingPaise: order.shippingPaise,
    discountPaise: order.discountPaise,
    totalPaise: order.totalPaise,
    billingInvoiceNumber: order.billingInvoiceNumber,
    billingInvoiceUrl: order.billingInvoiceUrl,
    invoiceAvailable,
    canCancel: canCancelImmediate || canRequestCancellation,
    cancelMode: canCancelImmediate
      ? "immediate"
      : canRequestCancellation
      ? "request"
      : null,
    canReturn,
    courierName: shipment?.courier ?? order.courierName,
    trackingNumber: shipment?.trackingNumber ?? order.trackingNumber,
    trackingUrl: shipment?.trackingUrl ?? null,
    shipmentStatus: shipment?.shipmentStatus ?? null,
    shipmentEvents: shipment?.events ?? [],
    shippingAddress: {
      fullName: order.shippingAddress.fullName,
      line1: order.shippingAddress.line1,
      line2: order.shippingAddress.line2,
      city: order.shippingAddress.city,
      state: order.shippingAddress.state,
      pincode: order.shippingAddress.pincode,
      ...(includePii && order.shippingAddress.gstin
        ? { gstin: order.shippingAddress.gstin }
        : {}),
    },
    ...(includePii && order.billingAddress
      ? { billingAddress: order.billingAddress }
      : {}),
    cancellation: cancellation
      ? {
          status: cancellation.status,
          reason: cancellation.reason,
          refundRequired: cancellation.refundRequired,
          refundStatus: cancellation.refundStatus,
          refundAmountPaise: cancellation.refundAmountPaise,
        }
      : null,
    timeline: visibleEvents,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: items.map((i) => ({
      id: i.id,
      sku: i.sku,
      productName: i.productName,
      variantLabel: i.variantLabel,
      hsnCode: i.hsnCode,
      gstRateBps: i.gstRateBps,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      totalPaise: i.totalPaise,
    })),
    returns: returns.map((r) => ({
      id: r.id,
      returnNumber: r.returnNumber ?? null,
      status: r.status,
      refundStatus: r.refundStatus,
      reason: r.reason,
      refundAmountPaise: r.refundAmountPaise,
      refundedPaise: r.refundedPaise,
      createdAt: r.createdAt.toISOString(),
    })),
    creditNotes: (params.creditNotes ?? []).map((cn) => ({
      id: cn.id,
      creditNoteNumber: cn.creditNoteNumber,
      amountPaise: cn.amountPaise,
      gstPaise: cn.gstPaise,
      reason: cn.reason,
      issuedAt: cn.issuedAt.toISOString(),
    })),
  };
}

export async function listCustomerOrders(user: CustomerPublicUser) {
  const db = getDb();
  const orders = await db
    .select()
    .from(schema.orders)
    .where(
      or(
        eq(schema.orders.customerId, user.id),
        sql`lower(${schema.orders.customerEmail}) = ${user.email.toLowerCase()}`
      )
    )
    .orderBy(desc(schema.orders.createdAt));

  if (orders.length === 0) return [];
  const orderIds = orders.map((o) => o.id);

  const [items, returns, shipments, cancellations, creditNotes, events] = await Promise.all([
    db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, orderIds)),
    db.select().from(schema.returnRequests).where(inArray(schema.returnRequests.orderId, orderIds)),
    db.select().from(schema.orderShipments).where(inArray(schema.orderShipments.orderId, orderIds)),
    db.select().from(schema.orderCancellations).where(inArray(schema.orderCancellations.orderId, orderIds)),
    db.select().from(schema.creditNotes).where(inArray(schema.creditNotes.orderId, orderIds)),
    db.select().from(schema.orderEvents).where(inArray(schema.orderEvents.orderId, orderIds)),
  ]);

  return orders.map((order) =>
    toCustomerOrderDto({
      order,
      items: items.filter((i) => i.orderId === order.id),
      returns: returns.filter((r) => r.orderId === order.id),
      shipment: shipments.find((s) => s.orderId === order.id),
      cancellation: cancellations.find((c) => c.orderId === order.id),
      creditNotes: creditNotes.filter((cn) => cn.orderId === order.id),
      events: events.filter((e) => e.orderId === order.id),
      includePii: true,
    })
  );
}

export async function getCustomerOrderById(
  user: CustomerPublicUser,
  orderIdOrNumber: string
) {
  const db = getDb();
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        or(
          eq(schema.orders.id, orderIdOrNumber),
          eq(schema.orders.orderNumber, orderIdOrNumber.toUpperCase())
        ),
        or(
          eq(schema.orders.customerId, user.id),
          sql`lower(${schema.orders.customerEmail}) = ${user.email.toLowerCase()}`
        )
      )
    )
    .limit(1);

  if (!order) return null;

  const [items, returns, [shipment], [cancellation], creditNotes, events] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id)),
    db.select().from(schema.returnRequests).where(eq(schema.returnRequests.orderId, order.id)),
    db.select().from(schema.orderShipments).where(eq(schema.orderShipments.orderId, order.id)).limit(1),
    db.select().from(schema.orderCancellations).where(eq(schema.orderCancellations.orderId, order.id)).limit(1),
    db.select().from(schema.creditNotes).where(eq(schema.creditNotes.orderId, order.id)),
    db.select().from(schema.orderEvents).where(eq(schema.orderEvents.orderId, order.id)),
  ]);

  return toCustomerOrderDto({
    order,
    items,
    returns,
    shipment,
    cancellation,
    creditNotes,
    events,
    includePii: true,
  });
}

export async function getGuestTrackedOrder(params: {
  orderNumber: string;
  contact: string;
}) {
  const db = getDb();
  const orderNumber = params.orderNumber.trim().toUpperCase();
  const contact = params.contact.trim().toLowerCase();

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNumber))
    .limit(1);

  const emailMatches = order?.customerEmail.toLowerCase() === contact;
  const cleanPhone = order ? order.customerPhone.replace(/\D/g, "").slice(-10) : "";
  const cleanContact = contact.replace(/\D/g, "").slice(-10);
  const phoneMatches =
    cleanContact.length >= 10 &&
    cleanPhone.length >= 10 &&
    cleanPhone === cleanContact;

  if (!order || (!emailMatches && !phoneMatches)) {
    return null;
  }

  const [items, returns, [shipment], [cancellation], events] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id)),
    db.select().from(schema.returnRequests).where(eq(schema.returnRequests.orderId, order.id)),
    db.select().from(schema.orderShipments).where(eq(schema.orderShipments.orderId, order.id)).limit(1),
    db.select().from(schema.orderCancellations).where(eq(schema.orderCancellations.orderId, order.id)).limit(1),
    db.select().from(schema.orderEvents).where(eq(schema.orderEvents.orderId, order.id)),
  ]);

  return toCustomerOrderDto({
    order,
    items,
    returns,
    shipment,
    cancellation,
    events,
    includePii: false,
  });
}

export async function customerCancelOrRequestOrder(params: {
  orderIdOrNumber: string;
  reason: string;
  sessionCustomer: CustomerPublicUser | null;
  contact?: string;
}): Promise<{
  mode: "cancelled" | "requested";
  status: string;
  refundRequired: boolean;
}> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 3) {
    throw new OrderServiceError(
      400,
      "INVALID_REASON",
      "Please enter a short cancellation reason."
    );
  }

  const db = getDb();
  const lookup = params.orderIdOrNumber.trim();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lookup);

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(
      isUuid
        ? eq(schema.orders.id, lookup)
        : eq(schema.orders.orderNumber, lookup.toUpperCase())
    )
    .limit(1);

  if (!order) {
    throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
  }

  // Ownership / guest verification check
  const ownsCustomer =
    params.sessionCustomer &&
    (order.customerId === params.sessionCustomer.id ||
      order.customerEmail.toLowerCase() === params.sessionCustomer.email.toLowerCase());

  const cleanContact = params.contact?.trim().toLowerCase() ?? "";
  const emailMatches = cleanContact && order.customerEmail.toLowerCase() === cleanContact;
  const phoneDigits = order.customerPhone.replace(/\D/g, "").slice(-10);
  const contactDigits = cleanContact.replace(/\D/g, "").slice(-10);
  const phoneMatches =
    contactDigits.length >= 10 &&
    phoneDigits.length >= 10 &&
    phoneDigits === contactDigits;

  if (!ownsCustomer && !emailMatches && !phoneMatches) {
    throw new OrderServiceError(
      403,
      "FORBIDDEN",
      "You are not authorized to cancel this order."
    );
  }

  if (order.status === "cancelled") {
    throw new OrderServiceError(409, "ALREADY_CANCELLED", "Order is already cancelled.");
  }

  const currentStatus = order.status as OrderStatus;
  if (!ORDER_CANCELLABLE_STATUSES.has(currentStatus)) {
    throw new OrderServiceError(
      409,
      "CANCELLATION_NOT_ELIGIBLE",
      `Orders in "${currentStatus}" cannot be cancelled. Request a return after delivery.`
    );
  }

  const immediateStages = new Set<OrderStatus>([
    "pending_payment",
    "placed",
    "paid",
    "confirmed",
  ]);

  if (immediateStages.has(currentStatus)) {
    let res;
    try {
      res = await db.transaction((tx) =>
        performEligibleCancellationTx(tx, {
          order,
          requestedBy: "customer",
          actorUserId: params.sessionCustomer?.id ?? null,
          actorName: params.sessionCustomer?.name ?? order.customerName,
          reason: cleanReason,
        })
      );
    } catch (err) {
      throwIfInventoryOrOrderError(err);
    }
    revalidateStorefrontCatalogue();
    await recordAuditLog({
      actor: params.sessionCustomer
        ? { id: params.sessionCustomer.id, email: params.sessionCustomer.email, role: "customer" }
        : null,
      action: "order.customer_cancelled",
      entityType: "order",
      entityId: res.order.id,
      afterData: {
        orderNumber: res.order.orderNumber,
        reason: cleanReason,
        refundRequired: res.refundRequired,
        inventoryAction: res.inventoryAction,
      },
    });
    return {
      mode: "cancelled",
      status: "cancelled",
      refundRequired: res.refundRequired,
    };
  }

  // Packed / Invoiced / Processing / Ready for Dispatch -> create approval request
  const [existingCancel] = await db
    .select()
    .from(schema.orderCancellations)
    .where(eq(schema.orderCancellations.orderId, order.id))
    .limit(1);

  if (existingCancel) {
    throw new OrderServiceError(
      409,
      "REQUEST_EXISTS",
      "A cancellation request for this order is already pending review."
    );
  }

  await db.transaction(async (tx) => {
    await tx.insert(schema.orderCancellations).values({
      orderId: order.id,
      requestedBy: "customer",
      actorUserId: params.sessionCustomer?.id ?? null,
      reason: cleanReason,
      status: "requested",
      refundRequired: order.paymentStatus === "paid",
      refundAmountPaise: order.paymentStatus === "paid" ? order.totalPaise : 0,
      refundStatus: order.paymentStatus === "paid" ? "pending_refund" : "not_applicable",
      inventoryAction: "none",
    });

    await recordOrderEventTx(tx, {
      orderId: order.id,
      eventType: "cancellation.requested",
      previousStatus: order.status,
      newStatus: order.status,
      customerVisible: true,
      actorUserId: params.sessionCustomer?.id ?? null,
      actorName: params.sessionCustomer?.name ?? order.customerName,
      note: `Cancellation requested (${order.status}): ${cleanReason}`,
      referenceId: order.orderNumber,
    });
  });

  await recordAuditLog({
    actor: params.sessionCustomer
      ? { id: params.sessionCustomer.id, email: params.sessionCustomer.email, role: "customer" }
      : null,
    action: "order.cancellation_requested",
    entityType: "order",
    entityId: order.id,
    afterData: { orderNumber: order.orderNumber, reason: cleanReason },
  });

  return {
    mode: "requested",
    status: order.status,
    refundRequired: order.paymentStatus === "paid",
  };
}

export async function reorderCustomerOrderToCart(params: {
  user: CustomerPublicUser;
  orderIdOrNumber: string;
  cartIdentity: CartIdentity;
}) {
  const db = getDb();
  const lookup = params.orderIdOrNumber.trim();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lookup);

  const [order] = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        isUuid
          ? eq(schema.orders.id, lookup)
          : eq(schema.orders.orderNumber, lookup.toUpperCase()),
        or(
          eq(schema.orders.customerId, params.user.id),
          sql`lower(${schema.orders.customerEmail}) = ${params.user.email.toLowerCase()}`
        )
      )
    )
    .limit(1);

  if (!order) {
    throw new OrderServiceError(404, "NOT_FOUND", "Order not found.");
  }

  const orderItems = await db
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));

  let addedCount = 0;
  const skippedItems: Array<{ sku: string; productName: string; reason: string }> = [];
  const priceChanges: Array<{
    sku: string;
    productName: string;
    historicalUnitPricePaise: number;
    currentUnitPricePaise: number;
  }> = [];

  let latestCart = null;

  for (const item of orderItems) {
    const [variant] = item.variantId
      ? await db
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.id, item.variantId))
          .limit(1)
      : await db
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.sku, item.sku))
          .limit(1);

    const [product] = variant
      ? await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.id, variant.productId))
          .limit(1)
      : [];

    if (!variant || !product || product.status !== "published" || variant.isArchived) {
      skippedItems.push({
        sku: item.sku,
        productName: item.productName,
        reason: "Product or variant is no longer published.",
      });
      continue;
    }

    const available = computeAvailableOnline(variant);
    if (available <= 0) {
      skippedItems.push({
        sku: item.sku,
        productName: item.productName,
        reason: "Currently out of stock.",
      });
      continue;
    }

    const qtyToAdd = Math.min(item.quantity, available, 20);
    if (variant.pricePaise !== item.unitPricePaise) {
      priceChanges.push({
        sku: variant.sku,
        productName: product.name,
        historicalUnitPricePaise: item.unitPricePaise,
        currentUnitPricePaise: variant.pricePaise,
      });
    }

    latestCart = await addItemToCart(params.cartIdentity, {
      sku: variant.sku,
      slug: product.slug,
      colour: variant.colourName,
      size: variant.sizeLabel,
      quantity: qtyToAdd,
    });
    addedCount += qtyToAdd;
  }

  return {
    addedCount,
    skippedItems,
    priceChanges,
    cart: latestCart,
  };
}

export function throwIfInventoryOrOrderError(err: unknown): never {
  if (err instanceof OrderServiceError) throw err;
  if (err instanceof InventoryServiceError) {
    throw new OrderServiceError(err.status, err.code, err.message);
  }
  throw err;
}
