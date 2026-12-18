import { randomBytes } from "node:crypto";
import { desc, eq, inArray } from "drizzle-orm";
import { ROLE_PERMISSIONS, type AdminRole } from "@/config/admin";
import { getDb, schema } from "@/db";
import type { PosBillRecord, PosSplitPaymentInput } from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import { InventoryServiceError } from "./inventory-math";
import { consumePhysicalStockForPosTx } from "./inventory-service";
import {
  getIndianFinancialYear,
  issueInvoiceForOrderTx,
  nextDocumentSequenceTx,
} from "./invoice-service";
import { recordOrderEventTx } from "./order-events";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

export class PosServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "PosServiceError";
    this.status = status;
    this.code = code;
  }
}

export async function listPosBills(limit = 50): Promise<PosBillRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.posBills)
    .orderBy(desc(schema.posBills.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    billNumber: r.billNumber,
    orderId: r.orderId ?? null,
    invoiceId: r.invoiceId ?? null,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    customerGstin: r.customerGstin ?? null,
    customerState: r.customerState,
    subtotalPaise: r.subtotalPaise,
    discountPaise: r.discountPaise,
    gstPaise: r.gstPaise,
    totalPaise: r.totalPaise,
    payments: r.payments,
    paymentEvidence: r.paymentEvidence ?? null,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createPosBillSale(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    customerGstin?: string | null;
    customerState?: string;
    lines: Array<{ variantId: string; quantity: number }>;
    discountPaise: number;
    payments: PosSplitPaymentInput[];
    paymentEvidence?: string;
  }
): Promise<PosBillRecord> {
  if (!Number.isInteger(input.discountPaise) || input.discountPaise < 0) {
    throw new PosServiceError(400, "INVALID_DISCOUNT", "Discount cannot be negative.");
  }

  const perms = ROLE_PERMISSIONS[actor.role as AdminRole];
  if (input.discountPaise > 0 && !perms.canApplyUnlimitedDiscount && input.discountPaise > 200000) {
    throw new PosServiceError(
      403,
      "DISCOUNT_LIMIT_EXCEEDED",
      "Discount exceeds staff limit; Manager or Owner approval required."
    );
  }

  // Validate external payment evidence when non-cash payment is used
  for (const p of input.payments) {
    if (p.amountPaise <= 0) {
      throw new PosServiceError(400, "INVALID_PAYMENT", "Payment amount must be positive.");
    }
    if ((p.method === "upi" || p.method === "card") && !p.reference?.trim() && !input.paymentEvidence?.trim()) {
      throw new PosServiceError(
        400,
        "PAYMENT_EVIDENCE_REQUIRED",
        `Provide a transaction reference or payment evidence for "${p.method}" POS settlement.`
      );
    }
  }

  const db = getDb();
  const variantIds = Array.from(new Set(input.lines.map((l) => l.variantId)));
  const variantRows = await db
    .select({
      variant: schema.productVariants,
      product: schema.products,
    })
    .from(schema.productVariants)
    .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
    .where(inArray(schema.productVariants.id, variantIds));

  const varMap = new Map(variantRows.map((r) => [r.variant.id, r]));
  const [settings] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  const buyerState = input.customerState?.trim() || settings?.sellerState || "Karnataka";
  const now = new Date();
  const fy = getIndianFinancialYear(now);
  const touchedSlugs = new Set<string>();

  let createdBill: typeof schema.posBills.$inferSelect;
  try {
    createdBill = await db.transaction(async (tx) => {
      const seq = await nextDocumentSequenceTx(tx, `POS:${fy}`, 100);
      const billNumber = `POS-${fy}-${String(seq).padStart(4, "0")}`;
      const orderNumber = `FB-POS-${randomBytes(3).toString("hex").toUpperCase()}`;

      let grossTotalPaise = 0;
      let totalGstPaise = 0;
      const computedLines: Array<{
        variant: typeof schema.productVariants.$inferSelect;
        product: typeof schema.products.$inferSelect;
        quantity: number;
        lineTotalPaise: number;
        lineGstPaise: number;
      }> = [];

      for (const reqLine of input.lines) {
        const entry = varMap.get(reqLine.variantId);
        if (!entry) {
          throw new PosServiceError(404, "VARIANT_NOT_FOUND", "POS variant not found.");
        }
        if (!Number.isInteger(reqLine.quantity) || reqLine.quantity <= 0) {
          throw new PosServiceError(400, "INVALID_QTY", "Quantity must be a positive integer.");
        }
        const consumed = await consumePhysicalStockForPosTx(tx, {
          variantId: reqLine.variantId,
          quantity: reqLine.quantity,
          referenceId: billNumber,
          actor,
          note: `In-store bill ${billNumber} (${input.customerName.trim()})`,
        });
        touchedSlugs.add(consumed.slug);

        const lineTotal = entry.variant.pricePaise * reqLine.quantity;
        const lineGst = Math.round(
          (lineTotal * entry.product.gstRateBps) / (10000 + entry.product.gstRateBps)
        );
        grossTotalPaise += lineTotal;
        totalGstPaise += lineGst;
        computedLines.push({
          variant: entry.variant,
          product: entry.product,
          quantity: reqLine.quantity,
          lineTotalPaise: lineTotal,
          lineGstPaise: lineGst,
        });
      }

      if (input.discountPaise > grossTotalPaise) {
        throw new PosServiceError(400, "INVALID_DISCOUNT", "Discount cannot exceed bill subtotal.");
      }

      const netPayablePaise = Math.max(0, grossTotalPaise - input.discountPaise);
      const paidTotal = input.payments.reduce((s, p) => s + p.amountPaise, 0);
      if (paidTotal !== netPayablePaise) {
        throw new PosServiceError(
          400,
          "PAYMENT_MISMATCH",
          `Split payments total (${paidTotal} paise) must match payable bill amount (${netPayablePaise} paise).`
        );
      }

      const adjGstPaise =
        grossTotalPaise > 0
          ? Math.round((totalGstPaise * netPayablePaise) / grossTotalPaise)
          : 0;
      const exclGstPaise = Math.max(0, netPayablePaise - adjGstPaise);

      const hasPendingCredit = input.payments.some((p) => p.method === "pending");
      const primaryMethod =
        input.payments.some((p) => p.method === "upi")
          ? "upi"
          : input.payments.some((p) => p.method === "card")
          ? "card"
          : "cod";

      const addrSnap = {
        fullName: input.customerName.trim(),
        phone: input.customerPhone.trim(),
        line1: "Walk-in Court Pro Shop Counter",
        city: settings?.sellerState === buyerState ? "Bengaluru" : buyerState,
        state: buyerState,
        pincode: "560038",
        gstin: input.customerGstin?.trim() ? input.customerGstin.trim().toUpperCase() : undefined,
      };

      const [order] = await tx
        .insert(schema.orders)
        .values({
          orderNumber,
          sessionScope: "pos",
          customerId: input.customerId ?? null,
          customerName: input.customerName.trim(),
          customerEmail: `pos-${billNumber.toLowerCase()}@walkin.feathers.local`,
          customerPhone: input.customerPhone.trim(),
          shippingAddress: addrSnap,
          billingAddress: addrSnap,
          status: "delivered",
          paymentMethod: primaryMethod,
          paymentStatus: hasPendingCredit ? "pending" : "paid",
          paymentGatewayRef:
            input.payments.map((p) => p.reference).filter(Boolean).join(", ") || billNumber,
          subtotalPaise: exclGstPaise,
          gstPaise: adjGstPaise,
          shippingPaise: 0,
          discountPaise: input.discountPaise,
          totalPaise: netPayablePaise,
          billingSyncStatus: "synced",
        })
        .returning();

      for (const l of computedLines) {
        await tx.insert(schema.orderItems).values({
          orderId: order.id,
          variantId: l.variant.id,
          sku: l.variant.sku,
          productName: l.product.name,
          variantLabel: l.variant.title,
          hsnCode: l.product.hsnCode,
          gstRateBps: l.product.gstRateBps,
          quantity: l.quantity,
          unitPricePaise: l.variant.pricePaise,
          costPricePaise: l.variant.costPricePaise,
          gstPaise: l.lineGstPaise,
          totalPaise: l.lineTotalPaise,
        });
      }

      for (const p of input.payments) {
        await tx.insert(schema.paymentTransactions).values({
          orderId: order.id,
          provider: "pos_manual",
          providerTransactionRef:
            p.reference?.trim() || `${billNumber}_${p.method}_${randomBytes(3).toString("hex")}`,
          transactionType: p.method === "cash" ? "cod_collection" : "capture",
          paymentMethod: p.method,
          status: p.method === "pending" ? "pending" : "succeeded",
          amountPaise: p.amountPaise,
          currency: "INR",
          actorUserId: actor.id,
          processedAt: p.method === "pending" ? null : now,
        });
      }

      const issued = await issueInvoiceForOrderTx(tx, order.id, actor.id);

      await recordOrderEventTx(tx, {
        orderId: order.id,
        eventType: "pos.bill_created",
        previousStatus: null,
        newStatus: "delivered",
        customerVisible: true,
        actorUserId: actor.id,
        actorName: actor.name,
        note: `In-store bill ${billNumber} completed (Invoice ${issued.invoice.invoiceNumber}).`,
        referenceId: billNumber,
      });

      const [billRow] = await tx
        .insert(schema.posBills)
        .values({
          billNumber,
          orderId: order.id,
          invoiceId: issued.invoice.id,
          customerId: input.customerId ?? null,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          customerGstin: input.customerGstin?.trim()?.toUpperCase() || null,
          customerState: buyerState,
          items: computedLines.map((l) => ({
            variantId: l.variant.id,
            productId: l.product.id,
            sku: l.variant.sku,
            productName: l.product.name,
            variantLabel: l.variant.title,
            hsnCode: l.product.hsnCode,
            gstRateBps: l.product.gstRateBps,
            quantity: l.quantity,
            unitPricePaise: l.variant.pricePaise,
            costPricePaise: l.variant.costPricePaise,
            gstPaise: l.lineGstPaise,
            totalPaise: l.lineTotalPaise,
          })),
          subtotalPaise: exclGstPaise,
          discountPaise: input.discountPaise,
          gstPaise: adjGstPaise,
          totalPaise: netPayablePaise,
          payments: input.payments,
          paymentEvidence: input.paymentEvidence?.trim() || null,
          status: "completed",
          cashierUserId: actor.id,
        })
        .returning();

      await tx.insert(schema.billingSyncJobs).values({
        mode: settings?.billingMode ?? "case_c_builtin",
        jobType: "billing_invoice_push",
        reference: issued.invoice.invoiceNumber,
        direction: "outbound",
        status: "completed",
        attempts: 1,
        itemsProcessed: computedLines.reduce((s, l) => s + l.quantity, 0),
        summary: `POS bill ${billNumber} -> ${issued.invoice.invoiceNumber}`,
        actorUserId: actor.id,
      });

      return billRow;
    });
  } catch (err) {
    if (err instanceof InventoryServiceError) {
      throw new PosServiceError(err.status, err.code, err.message);
    }
    throw err;
  }

  revalidateStorefrontCatalogue(Array.from(touchedSlugs));

  await recordAuditLog({
    actor,
    action: "pos.bill_created",
    entityType: "pos_bill",
    entityId: createdBill.id,
    afterData: {
      billNumber: createdBill.billNumber,
      totalPaise: createdBill.totalPaise,
    },
  });

  return {
    id: createdBill.id,
    billNumber: createdBill.billNumber,
    orderId: createdBill.orderId ?? null,
    invoiceId: createdBill.invoiceId ?? null,
    customerName: createdBill.customerName,
    customerPhone: createdBill.customerPhone,
    customerGstin: createdBill.customerGstin ?? null,
    customerState: createdBill.customerState,
    subtotalPaise: createdBill.subtotalPaise,
    discountPaise: createdBill.discountPaise,
    gstPaise: createdBill.gstPaise,
    totalPaise: createdBill.totalPaise,
    payments: createdBill.payments,
    paymentEvidence: createdBill.paymentEvidence ?? null,
    status: createdBill.status,
    createdAt: createdBill.createdAt.toISOString(),
  };
}
