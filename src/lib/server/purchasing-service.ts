import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type {
  PaginatedQuery,
  PaginatedResult,
  PurchaseOrder,
  Supplier,
} from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import { InventoryServiceError } from "./inventory-math";
import {
  applyVariantAdjustmentTx,
  recordStockMovementTx,
} from "./inventory-service";
import { getIndianFinancialYear, nextDocumentSequenceTx } from "./invoice-service";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

export class PurchasingServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "PurchasingServiceError";
    this.status = status;
    this.code = code;
  }
}

const VALID_PO_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ["approved", "ordered", "cancelled"],
  approved: ["ordered", "cancelled"],
  ordered: ["partial_received", "received", "cancelled"],
  partial_received: ["partial_received", "received"],
  received: [],
  cancelled: [],
};

export async function listAdminSuppliers(options?: {
  search?: string;
  status?: string;
}): Promise<Supplier[]> {
  const db = getDb();
  const [supRows, poRows] = await Promise.all([
    db.select().from(schema.suppliers).orderBy(desc(schema.suppliers.createdAt)),
    db.select().from(schema.purchaseOrders),
  ]);

  const poAgg = new Map<string, { count: number; totalPaise: number }>();
  for (const po of poRows) {
    if (po.status === "cancelled") continue;
    const prev = poAgg.get(po.supplierId) ?? { count: 0, totalPaise: 0 };
    prev.count += 1;
    prev.totalPaise += po.totalPaise;
    poAgg.set(po.supplierId, prev);
  }

  const q = options?.search?.trim().toLowerCase() ?? "";
  const statusFilter = options?.status?.trim();

  return supRows
    .filter((s) => {
      if (statusFilter && statusFilter !== "all" && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.gstin.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    })
    .map((s) => {
      const stats = poAgg.get(s.id) ?? { count: 0, totalPaise: 0 };
      return {
        id: s.id,
        name: s.name,
        gstin: s.gstin,
        phone: s.phone,
        email: s.email,
        city: s.city,
        address: s.address,
        contactPerson: s.contactPerson,
        status: s.status === "inactive" ? "inactive" : "active",
        notes: s.notes,
        purchaseOrdersCount: stats.count,
        totalPurchasedPaise: stats.totalPaise,
      };
    });
}

export async function upsertAdminSupplier(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    id?: string;
    name: string;
    gstin: string;
    phone: string;
    email: string;
    city: string;
    address?: string;
    contactPerson?: string;
    status?: "active" | "inactive";
    notes?: string;
  }
): Promise<Supplier> {
  const db = getDb();
  const cleanGstin = input.gstin.trim().toUpperCase();
  if (cleanGstin.length < 10) {
    throw new PurchasingServiceError(400, "INVALID_GSTIN", "Supplier GSTIN must be valid.");
  }

  const [dup] = await db
    .select({ id: schema.suppliers.id })
    .from(schema.suppliers)
    .where(eq(schema.suppliers.gstin, cleanGstin))
    .limit(1);

  if (dup && dup.id !== input.id) {
    throw new PurchasingServiceError(
      409,
      "DUPLICATE_GSTIN",
      `Supplier GSTIN ${cleanGstin} already exists.`
    );
  }

  const values = {
    name: input.name.trim(),
    gstin: cleanGstin,
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    city: input.city.trim(),
    address: (input.address ?? "").trim(),
    contactPerson: (input.contactPerson ?? "").trim(),
    status: input.status ?? "active",
    notes: (input.notes ?? "").trim(),
    updatedAt: new Date(),
  };

  let row: typeof schema.suppliers.$inferSelect;
  if (input.id) {
    const [u] = await db
      .update(schema.suppliers)
      .set(values)
      .where(eq(schema.suppliers.id, input.id))
      .returning();
    if (!u) throw new PurchasingServiceError(404, "SUPPLIER_NOT_FOUND", "Supplier not found.");
    row = u;
  } else {
    const [c] = await db.insert(schema.suppliers).values(values).returning();
    row = c;
  }

  await recordAuditLog({
    actor,
    action: input.id ? "supplier.updated" : "supplier.created",
    entityType: "supplier",
    entityId: row.id,
    afterData: { name: row.name, gstin: row.gstin, status: row.status },
  });

  return {
    id: row.id,
    name: row.name,
    gstin: row.gstin,
    phone: row.phone,
    email: row.email,
    city: row.city,
    address: row.address,
    contactPerson: row.contactPerson,
    status: row.status === "inactive" ? "inactive" : "active",
    notes: row.notes,
  };
}

function mapPurchaseOrderDto(
  po: typeof schema.purchaseOrders.$inferSelect,
  supplierName: string,
  items: Array<typeof schema.purchaseOrderItems.$inferSelect>
): PurchaseOrder {
  const totalItems = items.reduce((s, i) => s + i.orderedQty, 0);
  return {
    id: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    supplierName,
    status: po.status as PurchaseOrder["status"],
    subtotalPaise: po.subtotalPaise,
    taxPaise: po.taxPaise,
    totalPaise: po.totalPaise,
    itemsCount: totalItems || items.length,
    expectedDeliveryDate: po.expectedDeliveryDate ?? null,
    notes: po.notes,
    supplierInvoiceNo: po.supplierInvoiceNo ?? null,
    items: items.map((i) => ({
      id: i.id,
      variantId: i.variantId,
      sku: i.sku,
      productName: i.productName,
      variantLabel: i.variantLabel,
      orderedQty: i.orderedQty,
      receivedQty: i.receivedQty,
      damagedQty: i.damagedQty,
      unitCostPaise: i.unitCostPaise,
      gstRateBps: i.gstRateBps,
      gstPaise: i.gstPaise,
      lineTotalPaise: i.lineTotalPaise,
    })),
    createdAt: po.createdAt.toISOString(),
  };
}

export async function listAdminPurchaseOrders(
  query: PaginatedQuery
): Promise<PaginatedResult<PurchaseOrder>> {
  const db = getDb();
  const [pos, suppliers, items] = await Promise.all([
    db.select().from(schema.purchaseOrders).orderBy(desc(schema.purchaseOrders.createdAt)),
    db.select({ id: schema.suppliers.id, name: schema.suppliers.name }).from(schema.suppliers),
    db.select().from(schema.purchaseOrderItems),
  ]);

  const supMap = new Map(suppliers.map((s) => [s.id, s.name]));
  const itemsByPo = new Map<string, Array<typeof schema.purchaseOrderItems.$inferSelect>>();
  for (const it of items) {
    const arr = itemsByPo.get(it.purchaseOrderId) ?? [];
    arr.push(it);
    itemsByPo.set(it.purchaseOrderId, arr);
  }

  const q = query.search?.trim().toLowerCase() ?? "";
  const statusFilter = query.filters?.status;

  const dtos = pos
    .map((po) =>
      mapPurchaseOrderDto(po, supMap.get(po.supplierId) ?? "Unknown Supplier", itemsByPo.get(po.id) ?? [])
    )
    .filter((po) => {
      if (statusFilter && statusFilter !== "all" && po.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        (po.supplierInvoiceNo?.toLowerCase().includes(q) ?? false)
      );
    });

  const page = Math.max(1, query.page || 1);
  const pageSize = Math.min(150, Math.max(1, query.pageSize || 20));
  const offset = (page - 1) * pageSize;

  return {
    items: dtos.slice(offset, offset + pageSize),
    total: dtos.length,
    nextCursor: offset + pageSize < dtos.length ? page + 1 : null,
  };
}

export async function createPurchaseOrderAction(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    supplierId: string;
    expectedDeliveryDate?: string | null;
    notes?: string;
    status?: "draft" | "approved" | "ordered";
    items: Array<{
      variantId: string;
      quantity: number;
      unitCostPaise: number;
      gstRateBps?: number;
    }>;
  }
): Promise<PurchaseOrder> {
  const db = getDb();
  const [supplier] = await db
    .select()
    .from(schema.suppliers)
    .where(eq(schema.suppliers.id, input.supplierId))
    .limit(1);

  if (!supplier) {
    throw new PurchasingServiceError(404, "SUPPLIER_NOT_FOUND", "Selected supplier does not exist.");
  }
  if (supplier.status !== "active") {
    throw new PurchasingServiceError(409, "SUPPLIER_INACTIVE", "Cannot issue purchase order for inactive supplier.");
  }

  const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
  const variantRows = await db
    .select({
      variant: schema.productVariants,
      product: schema.products,
    })
    .from(schema.productVariants)
    .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
    .where(inArray(schema.productVariants.id, variantIds));

  const varMap = new Map(variantRows.map((r) => [r.variant.id, r]));

  const linePayloads: Array<{
    variantId: string;
    sku: string;
    productName: string;
    variantLabel: string;
    orderedQty: number;
    unitCostPaise: number;
    gstRateBps: number;
    gstPaise: number;
    lineTotalPaise: number;
  }> = [];

  let subtotalPaise = 0;
  let taxPaise = 0;

  for (const item of input.items) {
    const resolved = varMap.get(item.variantId);
    if (!resolved) {
      throw new PurchasingServiceError(404, "VARIANT_NOT_FOUND", `Variant ${item.variantId} not found.`);
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new PurchasingServiceError(400, "INVALID_QTY", "Ordered quantity must be positive.");
    }
    if (!Number.isInteger(item.unitCostPaise) || item.unitCostPaise < 0) {
      throw new PurchasingServiceError(400, "INVALID_COST", "Unit cost cannot be negative.");
    }
    const gstBps = item.gstRateBps ?? resolved.product.gstRateBps ?? 1200;
    const lineSub = item.unitCostPaise * item.quantity;
    const lineGst = Math.round((lineSub * gstBps) / 10000);
    subtotalPaise += lineSub;
    taxPaise += lineGst;

    linePayloads.push({
      variantId: resolved.variant.id,
      sku: resolved.variant.sku,
      productName: resolved.product.name,
      variantLabel: resolved.variant.title,
      orderedQty: item.quantity,
      unitCostPaise: item.unitCostPaise,
      gstRateBps: gstBps,
      gstPaise: lineGst,
      lineTotalPaise: lineSub + lineGst,
    });
  }

  const totalPaise = subtotalPaise + taxPaise;
  const now = new Date();
  const initialStatus = input.status ?? "ordered";

  const created = await db.transaction(async (tx) => {
    const fy = getIndianFinancialYear(now);
    const seq = await nextDocumentSequenceTx(tx, `PO:${fy}`, 100);
    const poNumber = `PO/${fy}/${String(seq).padStart(4, "0")}`;

    const [po] = await tx
      .insert(schema.purchaseOrders)
      .values({
        poNumber,
        supplierId: supplier.id,
        status: initialStatus,
        subtotalPaise,
        taxPaise,
        totalPaise,
        expectedDeliveryDate: input.expectedDeliveryDate?.trim() || null,
        notes: (input.notes ?? "").trim(),
        approvedByUserId: initialStatus !== "draft" ? actor.id : null,
        approvedAt: initialStatus !== "draft" ? now : null,
        createdByUserId: actor.id,
      })
      .returning();

    const poItems: Array<typeof schema.purchaseOrderItems.$inferSelect> = [];
    for (const lp of linePayloads) {
      const [insertedItem] = await tx
        .insert(schema.purchaseOrderItems)
        .values({
          purchaseOrderId: po.id,
          ...lp,
        })
        .returning();
      poItems.push(insertedItem);
    }

    return { po, poItems };
  });

  await recordAuditLog({
    actor,
    action: "purchasing.po_created",
    entityType: "purchase_order",
    entityId: created.po.id,
    afterData: {
      poNumber: created.po.poNumber,
      supplierId: supplier.id,
      totalPaise,
      status: created.po.status,
    },
  });

  return mapPurchaseOrderDto(created.po, supplier.name, created.poItems);
}

export async function transitionPurchaseOrderAction(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  poId: string,
  nextStatus: "approved" | "ordered" | "cancelled",
  reason?: string
): Promise<PurchaseOrder> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.purchaseOrders)
    .where(eq(schema.purchaseOrders.id, poId))
    .limit(1);

  if (!existing) {
    throw new PurchasingServiceError(404, "PO_NOT_FOUND", "Purchase order not found.");
  }

  const allowed = VALID_PO_TRANSITIONS[existing.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new PurchasingServiceError(
      409,
      "INVALID_PO_TRANSITION",
      `Cannot transition PO from "${existing.status}" to "${nextStatus}".`
    );
  }

  const now = new Date();
  const [updated] = await db
    .update(schema.purchaseOrders)
    .set({
      status: nextStatus,
      approvedByUserId:
        nextStatus === "approved" || nextStatus === "ordered"
          ? existing.approvedByUserId ?? actor.id
          : existing.approvedByUserId,
      approvedAt:
        nextStatus === "approved" || nextStatus === "ordered"
          ? existing.approvedAt ?? now
          : existing.approvedAt,
      cancelledAt: nextStatus === "cancelled" ? now : existing.cancelledAt,
      notes: reason?.trim()
        ? `${existing.notes ? `${existing.notes}\n` : ""}${reason.trim()}`
        : existing.notes,
      updatedAt: now,
    })
    .where(eq(schema.purchaseOrders.id, poId))
    .returning();

  const [sup] = await db
    .select({ name: schema.suppliers.name })
    .from(schema.suppliers)
    .where(eq(schema.suppliers.id, updated.supplierId))
    .limit(1);
  const items = await db
    .select()
    .from(schema.purchaseOrderItems)
    .where(eq(schema.purchaseOrderItems.purchaseOrderId, poId));

  await recordAuditLog({
    actor,
    action: `purchasing.po_${nextStatus}`,
    entityType: "purchase_order",
    entityId: updated.id,
    beforeData: { status: existing.status },
    afterData: { status: updated.status },
  });

  return mapPurchaseOrderDto(updated, sup?.name ?? "Supplier", items);
}

export async function receivePurchaseOrderGoodsAction(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    poId: string;
    supplierInvoiceNo: string;
    supplierGstin: string;
    idempotencyKey?: string;
    allocateToOnline?: boolean;
    authorizeExcess?: boolean;
    note?: string;
    itemReceipts?: Array<{
      poItemId?: string;
      variantId?: string;
      acceptedQty: number;
      damagedQty?: number;
    }>;
  }
): Promise<{
  purchaseOrder: PurchaseOrder;
  receiptId: string;
  receiptNumber: string;
  deduplicated: boolean;
}> {
  const db = getDb();
  const invNo = input.supplierInvoiceNo.trim();
  const supGstin = input.supplierGstin.trim().toUpperCase();
  if (invNo.length < 2) {
    throw new PurchasingServiceError(400, "INVALID_INVOICE_NO", "Supplier invoice number is required.");
  }
  if (supGstin.length < 10) {
    throw new PurchasingServiceError(400, "INVALID_GSTIN", "Supplier GSTIN is required.");
  }

  const idemKey = input.idempotencyKey?.trim() || null;
  if (idemKey) {
    const [existingGr] = await db
      .select()
      .from(schema.goodsReceipts)
      .where(eq(schema.goodsReceipts.idempotencyKey, idemKey))
      .limit(1);
    if (existingGr) {
      const list = await listAdminPurchaseOrders({ page: 1, pageSize: 50, search: "" });
      const po = list.items.find((p) => p.id === existingGr.purchaseOrderId);
      if (po) {
        return {
          purchaseOrder: po,
          receiptId: existingGr.id,
          receiptNumber: existingGr.receiptNumber,
          deduplicated: true,
        };
      }
    }
  }

  const allocateToOnline = input.allocateToOnline !== false;
  const touchedSlugs = new Set<string>();

  let result: {
    po: typeof schema.purchaseOrders.$inferSelect;
    poItems: Array<typeof schema.purchaseOrderItems.$inferSelect>;
    receipt: typeof schema.goodsReceipts.$inferSelect;
    supplierName: string;
  };

  try {
    result = await db.transaction(async (tx) => {
      const [po] = await tx
        .select()
        .from(schema.purchaseOrders)
        .where(eq(schema.purchaseOrders.id, input.poId))
        .limit(1);

      if (!po) {
        throw new PurchasingServiceError(404, "PO_NOT_FOUND", "Purchase order not found.");
      }

      if (po.status !== "ordered" && po.status !== "partial_received" && po.status !== "approved") {
        throw new PurchasingServiceError(
          409,
          "PO_NOT_RECEIVABLE",
          `Purchase order ${po.poNumber} in status "${po.status}" cannot receive goods.`
        );
      }

      const [supplier] = await tx
        .select({ name: schema.suppliers.name })
        .from(schema.suppliers)
        .where(eq(schema.suppliers.id, po.supplierId))
        .limit(1);

      const poItems = await tx
        .select()
        .from(schema.purchaseOrderItems)
        .where(eq(schema.purchaseOrderItems.purchaseOrderId, po.id));

      if (poItems.length === 0) {
        throw new PurchasingServiceError(400, "PO_EMPTY", "Purchase order has no line items.");
      }

      // Compute per-line receipt quantities
      const linePlan: Array<{
        item: typeof schema.purchaseOrderItems.$inferSelect;
        acceptedQty: number;
        damagedQty: number;
      }> = [];

      if (input.itemReceipts && input.itemReceipts.length > 0) {
        for (const spec of input.itemReceipts) {
          const item = poItems.find(
            (x) =>
              (spec.poItemId && x.id === spec.poItemId) ||
              (spec.variantId && x.variantId === spec.variantId)
          );
          if (!item) {
            throw new PurchasingServiceError(
              404,
              "PO_ITEM_NOT_FOUND",
              "Receipt references a line item not on this purchase order."
            );
          }
          const accepted = spec.acceptedQty;
          const damaged = spec.damagedQty ?? 0;
          if (!Number.isInteger(accepted) || accepted < 0 || !Number.isInteger(damaged) || damaged < 0) {
            throw new PurchasingServiceError(400, "INVALID_QTY", "Receipt quantities must be non-negative integers.");
          }
          const remaining = Math.max(0, item.orderedQty - item.receivedQty - item.damagedQty);
          if (accepted + damaged > remaining && !input.authorizeExcess) {
            throw new PurchasingServiceError(
              400,
              "EXCESS_RECEIPT",
              `Receipt for ${item.sku} (${accepted + damaged}) exceeds remaining quantity (${remaining}).`
            );
          }
          if (accepted + damaged > 0) {
            linePlan.push({ item, acceptedQty: accepted, damagedQty: damaged });
          }
        }
      } else {
        // Full remaining receipt across all lines
        for (const item of poItems) {
          const remaining = Math.max(0, item.orderedQty - item.receivedQty - item.damagedQty);
          if (remaining > 0) {
            linePlan.push({ item, acceptedQty: remaining, damagedQty: 0 });
          }
        }
      }

      if (linePlan.length === 0) {
        throw new PurchasingServiceError(
          409,
          "NOTHING_TO_RECEIVE",
          "All ordered quantities on this purchase order have already been received."
        );
      }

      const fy = getIndianFinancialYear(new Date());
      const grSeq = await nextDocumentSequenceTx(tx, `GRN:${fy}`, 100);
      const receiptNumber = `GRN/${fy}/${String(grSeq).padStart(4, "0")}`;

      const [receipt] = await tx
        .insert(schema.goodsReceipts)
        .values({
          receiptNumber,
          purchaseOrderId: po.id,
          supplierInvoiceNo: invNo,
          supplierGstin: supGstin,
          idempotencyKey: idemKey,
          note: (input.note ?? "").trim(),
          receivedByUserId: actor.id,
        })
        .returning();

      for (const line of linePlan) {
        if (line.acceptedQty > 0) {
          const adj = await applyVariantAdjustmentTx(tx, {
            variantId: line.item.variantId,
            mode: "add",
            quantity: line.acceptedQty,
            target: allocateToOnline ? "both" : "physical_stock",
            reason: "stock_received",
            referenceId: `${po.poNumber}:${receiptNumber}`,
            note: `PO receipt ${po.poNumber} (${invNo}) accepted ${line.acceptedQty} unit(s)`,
            actor,
          });
          touchedSlugs.add(adj.slug);
        }

        if (line.damagedQty > 0) {
          const [curVar] = await tx
            .select({ physicalStock: schema.productVariants.physicalStock })
            .from(schema.productVariants)
            .where(eq(schema.productVariants.id, line.item.variantId))
            .limit(1);
          const phys = curVar?.physicalStock ?? 0;
          await recordStockMovementTx(tx, {
            variantId: line.item.variantId,
            delta: 0,
            previousQty: phys,
            newQty: phys,
            fieldAffected: "physical_stock",
            reason: "damage",
            referenceId: `${po.poNumber}:${receiptNumber}`,
            actorUserId: actor.id,
            note: `Damaged on PO receipt ${po.poNumber}: ${line.damagedQty} unit(s) rejected from sellable inventory.`,
          });
        }

        await tx.insert(schema.goodsReceiptItems).values({
          goodsReceiptId: receipt.id,
          purchaseOrderItemId: line.item.id,
          variantId: line.item.variantId,
          acceptedQty: line.acceptedQty,
          damagedQty: line.damagedQty,
        });

        await tx
          .update(schema.purchaseOrderItems)
          .set({
            receivedQty: line.item.receivedQty + line.acceptedQty,
            damagedQty: line.item.damagedQty + line.damagedQty,
          })
          .where(eq(schema.purchaseOrderItems.id, line.item.id));
      }

      const freshItems = await tx
        .select()
        .from(schema.purchaseOrderItems)
        .where(eq(schema.purchaseOrderItems.purchaseOrderId, po.id));

      const allSettled = freshItems.every(
        (it) => it.receivedQty + it.damagedQty >= it.orderedQty
      );
      const nextStatus = allSettled ? "received" : "partial_received";
      const now = new Date();

      const [updatedPo] = await tx
        .update(schema.purchaseOrders)
        .set({
          status: nextStatus,
          supplierInvoiceNo: invNo,
          supplierGstin: supGstin,
          receivedAt: allSettled ? now : po.receivedAt,
          updatedAt: now,
        })
        .where(eq(schema.purchaseOrders.id, po.id))
        .returning();

      return {
        po: updatedPo,
        poItems: freshItems,
        receipt,
        supplierName: supplier?.name ?? "Supplier",
      };
    });
  } catch (err) {
    if (err instanceof InventoryServiceError) {
      throw new PurchasingServiceError(err.status, err.code, err.message);
    }
    throw err;
  }

  revalidateStorefrontCatalogue(Array.from(touchedSlugs));

  await recordAuditLog({
    actor,
    action: "purchasing.goods_received",
    entityType: "purchase_order",
    entityId: result.po.id,
    afterData: {
      poNumber: result.po.poNumber,
      receiptNumber: result.receipt.receiptNumber,
      status: result.po.status,
      supplierInvoiceNo: invNo,
    },
  });

  return {
    purchaseOrder: mapPurchaseOrderDto(result.po, result.supplierName, result.poItems),
    receiptId: result.receipt.id,
    receiptNumber: result.receipt.receiptNumber,
    deduplicated: false,
  };
}
