import { eq, inArray, like, or } from "drizzle-orm";
import fs from "node:fs/promises";
import path from "node:path";
import { getDb, getDbState, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { hashPassword } from "@/lib/password";

const mode = process.argv[2];
const arg1 = process.argv[3];
const arg2 = process.argv[4];

async function main() {
  await ensureDbReady();
  const db = getDb();

  if (mode === "setup") {
    const ts = arg1 || String(Date.now());
    const [prod] = await db
      .insert(schema.products)
      .values({
        slug: `p08-racket-${ts}`,
        name: `P0810 Test Racket ${ts}`,
        brand: "Yonex",
        series: "Astrox",
        category: "racquets",
        description: "Isolated Phase 08-10 test product.",
        pricePaise: 1000000,
        compareAtPricePaise: 1200000,
        hsnCode: "9506",
        gstRateBps: 1800,
        specs: { weight: "4U", balance: "Head Heavy", flex: "Stiff", level: "Pro" },
        images: [],
        status: "published",
      })
      .returning();

    const [v1] = await db
      .insert(schema.productVariants)
      .values({
        productId: prod.id,
        sku: `P0810-SKU1-${ts}`,
        barcode: `8908001${ts.slice(-4)}`,
        billingCode: `P0810-SKU1-${ts}`,
        title: "Crimson · 4U G5",
        colourName: "Crimson",
        colourHex: "#AA1122",
        sizeLabel: "4U G5",
        pricePaise: 1000000, // INR 10,000 (inclusive of 18% GST)
        compareAtPricePaise: 1200000,
        costPricePaise: 600000,
        physicalStock: 20,
        onlineAllocation: 20,
        safetyBuffer: 0,
        reservedStock: 0,
        lowStockThreshold: 2,
        inStock: true,
        isArchived: false,
      })
      .returning();

    const [v2] = await db
      .insert(schema.productVariants)
      .values({
        productId: prod.id,
        sku: `P0810-LOW-${ts}`,
        barcode: `8908002${ts.slice(-4)}`,
        billingCode: `P0810-LOW-${ts}`,
        title: "Single Unit · 3U G4",
        colourName: "Black",
        colourHex: "#000000",
        sizeLabel: "3U G4",
        pricePaise: 500000,
        costPricePaise: 300000,
        physicalStock: 1,
        onlineAllocation: 1,
        safetyBuffer: 0,
        reservedStock: 0,
        lowStockThreshold: 1,
        inStock: true,
        isArchived: false,
      })
      .returning();

    const ownerEmail = `p0810-owner-${ts}@feathers.local`;
    const viewerEmail = `p0810-viewer-${ts}@feathers.local`;
    const adminPassword = `P0810Adm#${ts.slice(-6)}`;

    await db.insert(schema.users).values([
      {
        name: "P0810 Test Owner",
        email: ownerEmail,
        phone: "9876588801",
        role: "owner",
        passwordHash: hashPassword(adminPassword),
        isActive: true,
        emailVerifiedAt: new Date(),
      },
      {
        name: "P0810 Test Viewer",
        email: viewerEmail,
        phone: "9876588802",
        role: "viewer",
        passwordHash: hashPassword(adminPassword),
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    ]);

    console.log(
      JSON.stringify({
        prodSlug: prod.slug,
        sku1: v1.sku,
        v1Id: v1.id,
        skuLow: v2.sku,
        vLowId: v2.id,
        ownerEmail,
        viewerEmail,
        adminPassword,
      })
    );
  } else if (mode === "expire-order") {
    const orderNumber = arg1;
    const past = new Date(Date.now() - 120_000);
    await db
      .update(schema.orders)
      .set({ reservedUntil: past })
      .where(eq(schema.orders.orderNumber, orderNumber));
    await db
      .update(schema.stockReservations)
      .set({ expiresAt: past })
      .where(eq(schema.stockReservations.referenceKey, orderNumber));
    console.log("EXPIRED_ORDER", orderNumber);
  } else if (mode === "bump-price") {
    const sku = arg1;
    const pricePaise = Number(arg2);
    await db
      .update(schema.productVariants)
      .set({ pricePaise, updatedAt: new Date() })
      .where(eq(schema.productVariants.sku, sku));
    console.log("BUMPED_PRICE", sku, pricePaise);
  } else if (mode === "inspect-stock") {
    const sku = arg1;
    const [v] = await db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.sku, sku))
      .limit(1);
    console.log(JSON.stringify({ variant: v }));
  } else if (mode === "inspect-order") {
    const orderId = arg1;
    const [order] = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    const txRows = await db
      .select()
      .from(schema.paymentTransactions)
      .where(eq(schema.paymentTransactions.orderId, orderId));
    const refundRows = await db
      .select()
      .from(schema.refundRequests)
      .where(eq(schema.refundRequests.orderId, orderId));
    const [invoice] = await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.orderId, orderId))
      .limit(1);
    const creditNotes = await db
      .select()
      .from(schema.creditNotes)
      .where(eq(schema.creditNotes.orderId, orderId));
    console.log(JSON.stringify({ order, txRows, refundRows, invoice, creditNotes }));
  } else if (mode === "cleanup") {
    const testOrders = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(
        or(
          like(schema.orders.idempotencyKey, "p0810-%"),
          like(schema.orders.customerEmail, "p0810-%")
        )
      );
    const testOrderIds = testOrders.map((o) => o.id);
    if (testOrderIds.length > 0) {
      const invs = await db
        .select({ storageKey: schema.invoices.storageKey })
        .from(schema.invoices)
        .where(inArray(schema.invoices.orderId, testOrderIds));
      const rets = await db
        .select({ evidenceKeys: schema.returnRequests.evidenceKeys })
        .from(schema.returnRequests)
        .where(inArray(schema.returnRequests.orderId, testOrderIds));

      for (const inv of invs) {
        if (inv.storageKey) {
          await fs
            .unlink(path.resolve(process.cwd(), ".data", "private-storage", inv.storageKey))
            .catch(() => {});
        }
      }
      for (const ret of rets) {
        for (const k of ret.evidenceKeys ?? []) {
          await fs
            .unlink(path.resolve(process.cwd(), ".data", "private-storage", k))
            .catch(() => {});
        }
      }

      await db
        .delete(schema.orders)
        .where(inArray(schema.orders.id, testOrderIds));
    }

    await db.delete(schema.products).where(like(schema.products.slug, "p08-%"));
    await db.delete(schema.users).where(like(schema.users.email, "p0810-%"));
    await db
      .delete(schema.auditLogs)
      .where(
        or(
          like(schema.auditLogs.entityId, "p0810-%"),
          like(schema.auditLogs.actorEmail, "p0810-%")
        )
      );

    const [pCount, vCount, oCount] = await Promise.all([
      db.select().from(schema.products),
      db.select().from(schema.productVariants),
      db.select().from(schema.orders),
    ]);
    console.log(
      JSON.stringify({
        cleanupDone: true,
        baseline: {
          products: pCount.length,
          variants: vCount.length,
          orders: oCount.length,
        },
      })
    );
  }

  await getDbState().close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
