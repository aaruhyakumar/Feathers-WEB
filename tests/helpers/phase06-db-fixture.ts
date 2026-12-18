import { eq, like, or } from "drizzle-orm";
import { getDb, getDbState, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";

const mode = process.argv[2];
const arg1 = process.argv[3];
const arg2 = process.argv[4];

async function main() {
  await ensureDbReady();
  const db = getDb();

  if (mode === "setup") {
    const ts = arg1 || String(Date.now());
    const [prodLive] = await db
      .insert(schema.products)
      .values({
        slug: `p06-racket-${ts}`,
        name: `P06 Test Racket ${ts}`,
        brand: "Yonex",
        series: "Nanoflare",
        category: "racquets",
        description: "Isolated Phase 06 published test product.",
        pricePaise: 1000000,
        compareAtPricePaise: 1200000,
        hsnCode: "9506",
        gstRateBps: 1800,
        specs: { weight: "4U", balance: "Head Light", flex: "Medium", level: "Pro" },
        images: [],
        status: "published",
      })
      .returning();

    const [prodDraft] = await db
      .insert(schema.products)
      .values({
        slug: `p06-draft-${ts}`,
        name: `P06 Draft Product ${ts}`,
        brand: "Yonex",
        series: "Astrox",
        category: "racquets",
        description: "Isolated draft product.",
        pricePaise: 900000,
        hsnCode: "9506",
        gstRateBps: 1800,
        specs: { weight: "4U", balance: "Head Heavy", flex: "Stiff", level: "Pro" },
        images: [],
        status: "draft",
      })
      .returning();

    const [varLive1] = await db
      .insert(schema.productVariants)
      .values({
        productId: prodLive.id,
        sku: `P06-LIVE1-${ts}`,
        barcode: `8906001${ts.slice(-4)}`,
        billingCode: `P06-LIVE1-${ts}`,
        title: "Cyan · 4U G5",
        colourName: "Cyan",
        colourHex: "#00AAFF",
        sizeLabel: "4U G5",
        pricePaise: 1000000,
        compareAtPricePaise: 1200000,
        costPricePaise: 650000,
        physicalStock: 12,
        onlineAllocation: 11,
        safetyBuffer: 1,
        reservedStock: 0,
        lowStockThreshold: 2,
        inStock: true,
        isArchived: false,
      })
      .returning();

    const [varLive2] = await db
      .insert(schema.productVariants)
      .values({
        productId: prodLive.id,
        sku: `P06-LIVE2-${ts}`,
        barcode: `8906002${ts.slice(-4)}`,
        billingCode: `P06-LIVE2-${ts}`,
        title: "Amber · 4U G5",
        colourName: "Amber",
        colourHex: "#FFAA00",
        sizeLabel: "4U G5",
        pricePaise: 300000,
        compareAtPricePaise: 350000,
        costPricePaise: 180000,
        physicalStock: 3,
        onlineAllocation: 3,
        safetyBuffer: 1, // available = 2
        reservedStock: 0,
        lowStockThreshold: 1,
        inStock: true,
        isArchived: false,
      })
      .returning();

    const [varArch] = await db
      .insert(schema.productVariants)
      .values({
        productId: prodLive.id,
        sku: `P06-ARCH-${ts}`,
        barcode: `8906003${ts.slice(-4)}`,
        billingCode: `P06-ARCH-${ts}`,
        title: "Archived · 3U G4",
        colourName: "Gray",
        colourHex: "#777777",
        sizeLabel: "3U G4",
        pricePaise: 1000000,
        costPricePaise: 650000,
        physicalStock: 5,
        onlineAllocation: 5,
        safetyBuffer: 1,
        reservedStock: 0,
        lowStockThreshold: 1,
        inStock: false,
        isArchived: true,
      })
      .returning();

    const [varDraft] = await db
      .insert(schema.productVariants)
      .values({
        productId: prodDraft.id,
        sku: `P06-DRAFTV-${ts}`,
        barcode: `8906004${ts.slice(-4)}`,
        billingCode: `P06-DRAFTV-${ts}`,
        title: "Default · 4U",
        colourName: "Black",
        colourHex: "#000000",
        sizeLabel: "4U",
        pricePaise: 900000,
        costPricePaise: 550000,
        physicalStock: 5,
        onlineAllocation: 5,
        safetyBuffer: 1,
        reservedStock: 0,
        lowStockThreshold: 1,
        inStock: true,
        isArchived: false,
      })
      .returning();

    const couponCode = `P06LIMIT${ts.slice(-5)}`;
    const [coupon] = await db
      .insert(schema.coupons)
      .values({
        code: couponCode,
        description: "Phase 06 single-use concurrency test coupon",
        discountType: "percent",
        discountValue: 10,
        minOrderPaise: 100000,
        maxDiscountPaise: 200000,
        isActive: true,
        usageCount: 0,
        maxUsageCount: 1,
      })
      .returning();

    console.log(
      JSON.stringify({
        prodLiveSlug: prodLive.slug,
        prodDraftSlug: prodDraft.slug,
        skuLive1: varLive1.sku,
        varLive1Id: varLive1.id,
        skuLive2: varLive2.sku,
        varLive2Id: varLive2.id,
        skuArch: varArch.sku,
        skuDraft: varDraft.sku,
        couponCode: coupon.code,
        couponId: coupon.id,
      })
    );
  } else if (mode === "bump-price") {
    const sku = arg1;
    const newPricePaise = Number(arg2);
    await db
      .update(schema.productVariants)
      .set({ pricePaise: newPricePaise, updatedAt: new Date() })
      .where(eq(schema.productVariants.sku, sku));
    console.log("BUMPED_PRICE", sku, newPricePaise);
  } else if (mode === "expire-order") {
    const orderNumber = arg1;
    const past = new Date(Date.now() - 60_000);
    await db
      .update(schema.orders)
      .set({ reservedUntil: past })
      .where(eq(schema.orders.orderNumber, orderNumber));
    await db
      .update(schema.stockReservations)
      .set({ expiresAt: past })
      .where(eq(schema.stockReservations.referenceKey, orderNumber));
    console.log("EXPIRED_ORDER", orderNumber);
  } else if (mode === "inspect-state") {
    const sku = arg1;
    const couponCode = arg2;
    const [v] = await db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.sku, sku))
      .limit(1);
    const [c] = await db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.code, couponCode))
      .limit(1);
    console.log(JSON.stringify({ variant: v, coupon: c }));
  } else if (mode === "cleanup") {
    await db
      .delete(schema.orders)
      .where(
        or(
          like(schema.orders.idempotencyKey, "p06-%"),
          like(schema.orders.customerEmail, "p06-%")
        )
      );
    await db.delete(schema.products).where(like(schema.products.slug, "p06-%"));
    await db.delete(schema.users).where(like(schema.users.email, "p06-%"));
    await db.delete(schema.coupons).where(like(schema.coupons.code, "P06LIMIT%"));
    await db
      .delete(schema.auditLogs)
      .where(
        or(
          like(schema.auditLogs.entityId, "p06-%"),
          like(schema.auditLogs.actorEmail, "p06-%")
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
