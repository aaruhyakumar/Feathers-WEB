import { desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { InvoiceLineItemSnapshotJson } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import type {
  CreditNote,
  DebitNote,
  Invoice,
  PaginatedQuery,
  PaginatedResult,
} from "@/lib/api/types";
import { queueNotification } from "@/lib/notifications";
import type { DbExecutor } from "./inventory-service";
import { generateTaxInvoicePdf } from "./invoice-pdf";
import { recordOrderEventTx } from "./order-events";
import { getStorageProvider } from "./storage";

export class InvoiceServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "InvoiceServiceError";
    this.status = status;
    this.code = code;
  }
}

export function getIndianFinancialYear(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth(); // 0-indexed: April = 3
  const startYear = month >= 3 ? year : year - 1;
  const endYear = (startYear + 1) % 100;
  return `${String(startYear).slice(-2)}-${String(endYear).padStart(2, "0")}`;
}

export async function nextDocumentSequenceTx(
  tx: DbExecutor,
  key: string,
  initialMin = 100
): Promise<number> {
  await tx
    .insert(schema.documentSequences)
    .values({ key, lastSeq: initialMin })
    .onConflictDoNothing();

  const [updated] = await tx
    .update(schema.documentSequences)
    .set({
      lastSeq: sql`${schema.documentSequences.lastSeq} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(schema.documentSequences.key, key))
    .returning({ lastSeq: schema.documentSequences.lastSeq });

  return updated.lastSeq;
}

function splitGstByPlaceOfSupply(params: {
  totalGstPaise: number;
  sellerState: string;
  buyerState: string;
}): { cgstPaise: number; sgstPaise: number; igstPaise: number } {
  const seller = params.sellerState.trim().toLowerCase();
  const buyer = params.buyerState.trim().toLowerCase();
  if (!buyer || !seller || seller === buyer) {
    const half = Math.floor(params.totalGstPaise / 2);
    const rem = params.totalGstPaise - half * 2;
    return { cgstPaise: half + rem, sgstPaise: half, igstPaise: 0 };
  }
  return { cgstPaise: 0, sgstPaise: 0, igstPaise: params.totalGstPaise };
}

function toInvoiceDto(row: typeof schema.invoices.$inferSelect): Invoice {
  return {
    id: row.id,
    invoiceNumber: row.invoiceNumber,
    orderId: row.orderId,
    orderNumber: row.orderNumber,
    sellerName: row.sellerName,
    sellerGstin: row.sellerGstin,
    sellerState: row.sellerState,
    sellerAddress: row.sellerAddress,
    customerName: row.customerName,
    customerGstin: row.customerGstin ?? null,
    taxablePaise: row.taxablePaise,
    cgstPaise: row.cgstPaise,
    sgstPaise: row.sgstPaise,
    igstPaise: row.igstPaise,
    totalPaise: row.totalPaise,
    status: row.status === "cancelled_by_credit_note" ? "cancelled_by_credit_note" : "issued",
    pdfUrl: `/api/admin/invoices/${row.id}/pdf`,
    issuedAt: row.issuedAt.toISOString(),
  };
}

function toCreditNoteDto(row: typeof schema.creditNotes.$inferSelect): CreditNote {
  return {
    id: row.id,
    creditNoteNumber: row.creditNoteNumber,
    invoiceId: row.invoiceId,
    invoiceNumber: row.invoiceNumber,
    orderNumber: row.orderNumber,
    reason: row.reason,
    amountPaise: row.amountPaise,
    gstPaise: row.gstPaise,
    issuedAt: row.issuedAt.toISOString(),
  };
}

function toDebitNoteDto(row: typeof schema.debitNotes.$inferSelect): DebitNote {
  return {
    id: row.id,
    debitNoteNumber: row.debitNoteNumber,
    invoiceId: row.invoiceId,
    invoiceNumber: row.invoiceNumber,
    orderNumber: row.orderNumber,
    reason: row.reason,
    amountPaise: row.amountPaise,
    gstPaise: row.gstPaise,
    issuedAt: row.issuedAt.toISOString(),
  };
}

export async function issueInvoiceForOrderTx(
  tx: DbExecutor,
  orderId: string,
  actorUserId?: string | null
): Promise<{
  invoice: typeof schema.invoices.$inferSelect;
  newlyIssued: boolean;
}> {
  const [existing] = await tx
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.orderId, orderId))
    .limit(1);

  if (existing) {
    return { invoice: existing, newlyIssued: false };
  }

  const [order] = await tx
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId))
    .limit(1);

  if (!order) {
    throw new InvoiceServiceError(404, "ORDER_NOT_FOUND", "Order not found.");
  }

  if (order.status === "cancelled" || order.status === "payment_failed") {
    throw new InvoiceServiceError(
      409,
      "INVOICE_INELIGIBLE",
      `Cannot issue tax invoice for order in "${order.status}" state.`
    );
  }

  const [settings] = await tx
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  if (!settings || !settings.sellerName.trim() || !settings.sellerGstin.trim() || !settings.sellerAddress.trim()) {
    throw new InvoiceServiceError(
      503,
      "SELLER_CONFIG_MISSING",
      "Store seller GSTIN and registered billing details must be configured before issuing invoices."
    );
  }

  const orderItems = await tx
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));

  const now = new Date();
  const fy = getIndianFinancialYear(now);
  const seq = await nextDocumentSequenceTx(
    tx,
    `INV:${fy}`,
    Math.max(100, (settings.nextInvoiceSeq ?? 105) - 1)
  );
  const prefix = settings.invoicePrefix.trim() || `FB/${fy}/`;
  const invoiceNumber = order.billingInvoiceNumber || `${prefix}${String(seq).padStart(4, "0")}`;

  const billingAddr = order.billingAddress ?? order.shippingAddress;
  const lineItems: InvoiceLineItemSnapshotJson[] = orderItems.map((i) => {
    const taxable = Math.max(0, i.totalPaise - i.gstPaise);
    const split = splitGstByPlaceOfSupply({
      totalGstPaise: i.gstPaise,
      sellerState: settings.sellerState,
      buyerState: billingAddr.state,
    });
    return {
      orderItemId: i.id,
      sku: i.sku,
      productName: i.productName,
      variantLabel: i.variantLabel,
      hsnCode: i.hsnCode,
      gstRateBps: i.gstRateBps,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      taxablePaise: taxable,
      ...split,
      totalPaise: i.totalPaise,
    };
  });

  const orderSplit = splitGstByPlaceOfSupply({
    totalGstPaise: order.gstPaise,
    sellerState: settings.sellerState,
    buyerState: billingAddr.state,
  });

  const [created] = await tx
    .insert(schema.invoices)
    .values({
      invoiceNumber,
      financialYear: fy,
      orderId: order.id,
      orderNumber: order.orderNumber,
      sellerName: settings.sellerName,
      sellerGstin: settings.sellerGstin,
      sellerState: settings.sellerState,
      sellerAddress: settings.sellerAddress,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerGstin: billingAddr.gstin ?? order.shippingAddress.gstin ?? null,
      billingAddress: billingAddr,
      shippingAddress: order.shippingAddress,
      lineItems,
      taxablePaise: order.subtotalPaise,
      discountPaise: order.discountPaise,
      shippingPaise: order.shippingPaise,
      cgstPaise: orderSplit.cgstPaise,
      sgstPaise: orderSplit.sgstPaise,
      igstPaise: orderSplit.igstPaise,
      totalPaise: order.totalPaise,
      status: "issued",
      issuedAt: now,
    })
    .onConflictDoNothing()
    .returning();

  if (!created) {
    const [raced] = await tx
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.orderId, order.id))
      .limit(1);
    return { invoice: raced!, newlyIssued: false };
  }

  // Persist immutable PDF artifact to private storage
  const pdfBuf = generateTaxInvoicePdf({
    invoiceNumber: created.invoiceNumber,
    financialYear: created.financialYear,
    orderNumber: created.orderNumber,
    issuedAt: created.issuedAt,
    sellerName: created.sellerName,
    sellerGstin: created.sellerGstin,
    sellerState: created.sellerState,
    sellerAddress: created.sellerAddress,
    customerName: created.customerName,
    customerEmail: created.customerEmail,
    customerGstin: created.customerGstin,
    billingAddress: created.billingAddress,
    shippingAddress: created.shippingAddress,
    lineItems: created.lineItems,
    taxablePaise: created.taxablePaise,
    discountPaise: created.discountPaise,
    shippingPaise: created.shippingPaise,
    cgstPaise: created.cgstPaise,
    sgstPaise: created.sgstPaise,
    igstPaise: created.igstPaise,
    totalPaise: created.totalPaise,
    status: created.status,
  });

  const stored = await getStorageProvider().putPrivateFile({
    category: "invoices",
    buffer: pdfBuf,
    ext: "pdf",
    mimeType: "application/pdf",
    preferredName: `INV-${created.id}`,
  });

  const [finalInvoice] = await tx
    .update(schema.invoices)
    .set({ storageKey: stored.key })
    .where(eq(schema.invoices.id, created.id))
    .returning();

  await tx
    .update(schema.orders)
    .set({
      billingInvoiceNumber: finalInvoice.invoiceNumber,
      billingInvoiceUrl: `/api/admin/invoices/${finalInvoice.id}/pdf`,
      updatedAt: now,
    })
    .where(eq(schema.orders.id, order.id));

  await recordOrderEventTx(tx, {
    orderId: order.id,
    eventType: "invoice.issued",
    previousStatus: order.status,
    newStatus: order.status,
    customerVisible: true,
    actorUserId: actorUserId ?? null,
    actorName: "System",
    note: `GST tax invoice ${finalInvoice.invoiceNumber} issued.`,
    referenceId: finalInvoice.invoiceNumber,
  });

  return { invoice: finalInvoice, newlyIssued: true };
}

export async function ensureOrderInvoice(
  orderId: string,
  actorUserId?: string | null
) {
  const db = getDb();
  return db.transaction((tx) => issueInvoiceForOrderTx(tx, orderId, actorUserId));
}

export async function getInvoicePdfBytes(invoiceId: string): Promise<{
  invoice: typeof schema.invoices.$inferSelect;
  buffer: Buffer;
} | null> {
  const db = getDb();
  const [inv] = await db
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.id, invoiceId))
    .limit(1);
  if (!inv) return null;

  if (inv.storageKey) {
    const file = await getStorageProvider().readPrivateFile(inv.storageKey);
    if (file) {
      return { invoice: inv, buffer: file.buffer };
    }
  }

  // Deterministic regeneration from immutable invoice snapshot if local cache cleared
  const pdfBuf = generateTaxInvoicePdf({
    invoiceNumber: inv.invoiceNumber,
    financialYear: inv.financialYear,
    orderNumber: inv.orderNumber,
    issuedAt: inv.issuedAt,
    sellerName: inv.sellerName,
    sellerGstin: inv.sellerGstin,
    sellerState: inv.sellerState,
    sellerAddress: inv.sellerAddress,
    customerName: inv.customerName,
    customerEmail: inv.customerEmail,
    customerGstin: inv.customerGstin,
    billingAddress: inv.billingAddress,
    shippingAddress: inv.shippingAddress,
    lineItems: inv.lineItems,
    taxablePaise: inv.taxablePaise,
    discountPaise: inv.discountPaise,
    shippingPaise: inv.shippingPaise,
    cgstPaise: inv.cgstPaise,
    sgstPaise: inv.sgstPaise,
    igstPaise: inv.igstPaise,
    totalPaise: inv.totalPaise,
    status: inv.status,
  });

  return { invoice: inv, buffer: pdfBuf };
}

export async function listAdminInvoices(
  query: PaginatedQuery
): Promise<PaginatedResult<Invoice>> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.invoices)
    .orderBy(desc(schema.invoices.issuedAt));

  const q = query.search?.trim().toLowerCase() ?? "";
  const statusFilter = query.filters?.status;
  const filtered = rows
    .map(toInvoiceDto)
    .filter((inv) => {
      if (statusFilter && statusFilter !== "all" && inv.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.orderNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerGstin?.toLowerCase().includes(q) ?? false)
      );
    });

  const [sortField, sortDir] = (query.sort || "issuedAt:desc").split(":");
  const dir = sortDir === "asc" ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    if (sortField === "totalPaise") return (a.totalPaise - b.totalPaise) * dir;
    if (sortField === "taxablePaise") return (a.taxablePaise - b.taxablePaise) * dir;
    if (sortField === "invoiceNumber") {
      return a.invoiceNumber.localeCompare(b.invoiceNumber) * dir;
    }
    return a.issuedAt.localeCompare(b.issuedAt) * dir;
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

export async function listAdminCreditNotes(
  query: PaginatedQuery
): Promise<PaginatedResult<CreditNote>> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.creditNotes)
    .orderBy(desc(schema.creditNotes.issuedAt));

  const q = query.search?.trim().toLowerCase() ?? "";
  const filtered = rows
    .map(toCreditNoteDto)
    .filter((cn) =>
      !q
        ? true
        : cn.creditNoteNumber.toLowerCase().includes(q) ||
          cn.invoiceNumber.toLowerCase().includes(q) ||
          cn.orderNumber.toLowerCase().includes(q) ||
          cn.reason.toLowerCase().includes(q)
    );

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

export async function listAdminDebitNotes(): Promise<DebitNote[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.debitNotes)
    .orderBy(desc(schema.debitNotes.issuedAt));
  return rows.map(toDebitNoteDto);
}

export async function issueCreditNoteTx(
  tx: DbExecutor,
  params: {
    actor: Pick<AuthUser, "id" | "name" | "email" | "role">;
    invoiceId: string;
    amountPaise: number;
    reason: string;
    refundRequestId?: string | null;
  }
): Promise<CreditNote> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 2) {
    throw new InvoiceServiceError(400, "INVALID_REASON", "Credit note reason is required.");
  }
  if (!Number.isInteger(params.amountPaise) || params.amountPaise <= 0) {
    throw new InvoiceServiceError(400, "INVALID_AMOUNT", "Credit note amount must be positive.");
  }

  const [inv] = await tx
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.id, params.invoiceId))
    .limit(1);

  if (!inv) {
    throw new InvoiceServiceError(404, "INVOICE_NOT_FOUND", "Invoice not found.");
  }

  const existingCns = await tx
    .select()
    .from(schema.creditNotes)
    .where(eq(schema.creditNotes.invoiceId, inv.id));

  const alreadyCreditedPaise = existingCns.reduce((s, c) => s + c.amountPaise, 0);
  if (alreadyCreditedPaise + params.amountPaise > inv.totalPaise) {
    throw new InvoiceServiceError(
      409,
      "CREDIT_NOTE_EXCEEDS_INVOICE",
      `Cumulative credit notes cannot exceed invoice total of ₹${Math.round(inv.totalPaise / 100)}.`
    );
  }

  const totalInvGst = inv.cgstPaise + inv.sgstPaise + inv.igstPaise;
  const proportionalGst =
    inv.totalPaise > 0
      ? Math.round((totalInvGst * params.amountPaise) / inv.totalPaise)
      : 0;
  const taxablePaise = Math.max(0, params.amountPaise - proportionalGst);
  const split = splitGstByPlaceOfSupply({
    totalGstPaise: proportionalGst,
    sellerState: inv.sellerState,
    buyerState: inv.billingAddress.state,
  });

  const now = new Date();
  const fy = getIndianFinancialYear(now);
  const seq = await nextDocumentSequenceTx(tx, `CN:${fy}`, 0);
  const creditNoteNumber = `CN/${fy}/${String(seq).padStart(4, "0")}`;

  const [created] = await tx
    .insert(schema.creditNotes)
    .values({
      creditNoteNumber,
      financialYear: fy,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      orderId: inv.orderId,
      orderNumber: inv.orderNumber,
      refundRequestId: params.refundRequestId ?? null,
      reason: cleanReason,
      taxablePaise,
      cgstPaise: split.cgstPaise,
      sgstPaise: split.sgstPaise,
      igstPaise: split.igstPaise,
      gstPaise: proportionalGst,
      amountPaise: params.amountPaise,
      issuedByUserId: params.actor.id,
      issuedAt: now,
    })
    .returning();

  if (alreadyCreditedPaise + params.amountPaise >= inv.totalPaise) {
    await tx
      .update(schema.invoices)
      .set({ status: "cancelled_by_credit_note" })
      .where(eq(schema.invoices.id, inv.id));
  }

  await recordOrderEventTx(tx, {
    orderId: inv.orderId,
    eventType: "credit_note.issued",
    customerVisible: true,
    actorUserId: params.actor.id,
    actorName: params.actor.name,
    note: `GST Credit Note ${created.creditNoteNumber} issued for ₹${(params.amountPaise / 100).toFixed(2)}: ${cleanReason}`,
    referenceId: created.creditNoteNumber,
  });

  return toCreditNoteDto(created);
}

export async function issueCreditNoteAction(params: {
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">;
  invoiceId: string;
  amountPaise: number;
  reason: string;
}): Promise<CreditNote> {
  const db = getDb();
  const created = await db.transaction((tx) => issueCreditNoteTx(tx, params));

  await recordAuditLog({
    actor: params.actor,
    action: "invoice.credit_note_issued",
    entityType: "invoice",
    entityId: params.invoiceId,
    afterData: {
      creditNoteNumber: created.creditNoteNumber,
      amountPaise: created.amountPaise,
      reason: created.reason,
    },
  });

  return created;
}

export async function issueDebitNoteAction(params: {
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">;
  invoiceId: string;
  amountPaise: number;
  reason: string;
}): Promise<DebitNote> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 2) {
    throw new InvoiceServiceError(400, "INVALID_REASON", "Debit note reason is required.");
  }
  if (!Number.isInteger(params.amountPaise) || params.amountPaise <= 0) {
    throw new InvoiceServiceError(400, "INVALID_AMOUNT", "Debit note amount must be positive.");
  }

  const db = getDb();
  const created = await db.transaction(async (tx) => {
    const [inv] = await tx
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.id, params.invoiceId))
      .limit(1);
    if (!inv) {
      throw new InvoiceServiceError(404, "INVOICE_NOT_FOUND", "Invoice not found.");
    }

    const totalInvGst = inv.cgstPaise + inv.sgstPaise + inv.igstPaise;
    const proportionalGst =
      inv.totalPaise > 0
        ? Math.round((totalInvGst * params.amountPaise) / inv.totalPaise)
        : 0;

    const now = new Date();
    const fy = getIndianFinancialYear(now);
    const seq = await nextDocumentSequenceTx(tx, `DN:${fy}`, 0);
    const debitNoteNumber = `DN/${fy}/${String(seq).padStart(4, "0")}`;

    const [row] = await tx
      .insert(schema.debitNotes)
      .values({
        debitNoteNumber,
        financialYear: fy,
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        orderId: inv.orderId,
        orderNumber: inv.orderNumber,
        reason: cleanReason,
        gstPaise: proportionalGst,
        amountPaise: params.amountPaise,
        issuedByUserId: params.actor.id,
        issuedAt: now,
      })
      .returning();

    await recordOrderEventTx(tx, {
      orderId: inv.orderId,
      eventType: "debit_note.issued",
      customerVisible: true,
      actorUserId: params.actor.id,
      actorName: params.actor.name,
      note: `GST Debit Note ${row.debitNoteNumber} issued for ₹${(params.amountPaise / 100).toFixed(2)}: ${cleanReason}`,
      referenceId: row.debitNoteNumber,
    });

    return toDebitNoteDto(row);
  });

  await recordAuditLog({
    actor: params.actor,
    action: "invoice.debit_note_issued",
    entityType: "invoice",
    entityId: params.invoiceId,
    afterData: {
      debitNoteNumber: created.debitNoteNumber,
      amountPaise: created.amountPaise,
      reason: created.reason,
    },
  });

  return created;
}

export async function resendInvoiceEmailAction(params: {
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">;
  invoiceId: string;
}): Promise<{ message: string }> {
  const db = getDb();
  const [inv] = await db
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.id, params.invoiceId))
    .limit(1);
  if (!inv) {
    throw new InvoiceServiceError(404, "INVOICE_NOT_FOUND", "Invoice not found.");
  }

  await queueNotification({
    orderId: inv.orderId,
    channel: "email",
    recipient: inv.customerEmail,
    eventType: "invoice_copy",
    subject: `Tax Invoice ${inv.invoiceNumber} · ${inv.orderNumber}`,
    body: `Attached GST Tax Invoice ${inv.invoiceNumber} for order ${inv.orderNumber} (₹${Math.round(
      inv.totalPaise / 100
    ).toLocaleString("en-IN")}).`,
  });

  await recordAuditLog({
    actor: params.actor,
    action: "invoice.email_queued",
    entityType: "invoice",
    entityId: inv.id,
    afterData: { invoiceNumber: inv.invoiceNumber, recipient: inv.customerEmail },
  });

  return {
    message: `Tax Invoice ${inv.invoiceNumber} queued for ${inv.customerEmail}.`,
  };
}
