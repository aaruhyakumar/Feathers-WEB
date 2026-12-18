import { eq, like, or } from "drizzle-orm";
import { getDb, getDbState, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { hashPassword } from "@/lib/password";
import { queueNotification } from "@/lib/notifications";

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
        slug: `p07-racket-${ts}`,
        name: `P07 Test Racket ${ts}`,
        brand: "Yonex",
        series: "Astrox",
        category: "racquets",
        description: "Isolated Phase 07 test product.",
        pricePaise: 1200000,
        compareAtPricePaise: 1400000,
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
        sku: `P07-SKU1-${ts}`,
        barcode: `8907001${ts.slice(-4)}`,
        billingCode: `P07-SKU1-${ts}`,
        title: "Obsidian · 4U G5",
        colourName: "Obsidian",
        colourHex: "#111111",
        sizeLabel: "4U G5",
        pricePaise: 1200000,
        compareAtPricePaise: 1400000,
        costPricePaise: 700000,
        physicalStock: 10,
        onlineAllocation: 10,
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
        sku: `P07-SKU2-${ts}`,
        barcode: `8907002${ts.slice(-4)}`,
        billingCode: `P07-SKU2-${ts}`,
        title: "OutOfStock · 3U G4",
        colourName: "Silver",
        colourHex: "#CCCCCC",
        sizeLabel: "3U G4",
        pricePaise: 800000,
        costPricePaise: 500000,
        physicalStock: 0,
        onlineAllocation: 0,
        safetyBuffer: 0,
        reservedStock: 0,
        lowStockThreshold: 1,
        inStock: false,
        isArchived: false,
      })
      .returning();

    const viewerEmail = `p07-viewer-${ts}@feathers.local`;
    const adminPassword = `P07Admin#${ts.slice(-6)}`;
    const ownerEmail = `p07-owner-${ts}@feathers.local`;

    await db.insert(schema.users).values([
      {
        name: "P07 Test Owner",
        email: ownerEmail,
        phone: "9876599901",
        role: "owner",
        passwordHash: hashPassword(adminPassword),
        isActive: true,
        emailVerifiedAt: new Date(),
      },
      {
        name: "P07 Test Viewer",
        email: viewerEmail,
        phone: "9876599902",
        role: "viewer",
        passwordHash: hashPassword(adminPassword),
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    ]);

    const couponCode = `P07SAVE${ts.slice(-5)}`;
    const [coupon] = await db
      .insert(schema.coupons)
      .values({
        code: couponCode,
        description: "Phase 07 cancellation coupon test",
        discountType: "percent",
        discountValue: 10,
        minOrderPaise: 100000,
        maxDiscountPaise: 200000,
        isActive: true,
        usageCount: 0,
        maxUsageCount: 5,
      })
      .returning();

    console.log(
      JSON.stringify({
        prodSlug: prod.slug,
        sku1: v1.sku,
        v1Id: v1.id,
        sku2: v2.sku,
        v2Id: v2.id,
        ownerEmail,
        viewerEmail,
        adminPassword,
        couponCode: coupon.code,
      })
    );
  } else if (mode === "bump-price") {
    const sku = arg1;
    const nextPrice = Number(arg2);
    await db
      .update(schema.productVariants)
      .set({ pricePaise: nextPrice, updatedAt: new Date() })
      .where(eq(schema.productVariants.sku, sku));
    console.log("BUMPED_PRICE", sku, nextPrice);
  } else if (mode === "test-notif-dedupe") {
    const orderId = arg1;
    const dedupeKey = `p07-dedupe:${orderId}`;
    await queueNotification({
      orderId,
      channel: "email",
      recipient: `p07-dedupe@feathers.local`,
      eventType: "order_confirmed",
      subject: "First notification",
      body: "Body 1",
      dedupeKey,
    });
    await queueNotification({
      orderId,
      channel: "email",
      recipient: `p07-dedupe@feathers.local`,
      eventType: "order_confirmed",
      subject: "Duplicate notification",
      body: "Body 2",
      dedupeKey,
    });
    const rows = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.dedupeKey, dedupeKey));
    console.log(JSON.stringify({ count: rows.length }));
  } else if (mode === "inspect-order") {
    const orderId = arg1;
    const [order] = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    const items = await db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, orderId));
    const events = await db
      .select()
      .from(schema.orderEvents)
      .where(eq(schema.orderEvents.orderId, orderId));
    const [shipment] = await db
      .select()
      .from(schema.orderShipments)
      .where(eq(schema.orderShipments.orderId, orderId))
      .limit(1);
    const [cancellation] = await db
      .select()
      .from(schema.orderCancellations)
      .where(eq(schema.orderCancellations.orderId, orderId))
      .limit(1);
    console.log(
      JSON.stringify({ order, items, events, shipment, cancellation })
    );
  } else if (mode === "inspect-stock") {
    const sku = arg1;
    const [v] = await db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.sku, sku))
      .limit(1);
    const [c] = arg2
      ? await db
          .select()
          .from(schema.coupons)
          .where(eq(schema.coupons.code, arg2))
          .limit(1)
      : [null];
    console.log(JSON.stringify({ variant: v, coupon: c }));
  } else if (mode === "cleanup") {
    await db
      .delete(schema.orders)
      .where(
        or(
          like(schema.orders.idempotencyKey, "p07-%"),
          like(schema.orders.customerEmail, "p07-%")
        )
      );
    await db.delete(schema.products).where(like(schema.products.slug, "p07-%"));
    await db.delete(schema.users).where(like(schema.users.email, "p07-%"));
    await db.delete(schema.coupons).where(like(schema.coupons.code, "P07SAVE%"));
    await db
      .delete(schema.auditLogs)
      .where(
        or(
          like(schema.auditLogs.entityId, "p07-%"),
          like(schema.auditLogs.actorEmail, "p07-%")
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
