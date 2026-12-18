import { eq, inArray, like, or } from "drizzle-orm";
import { getDb, getDbState, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { hashPassword } from "@/lib/password";

const mode = process.argv[2];
const arg1 = process.argv[3];
const arg2 = process.argv[4];
const arg3 = process.argv[5];

async function main() {
  await ensureDbReady();
  const db = getDb();

  if (mode === "setup") {
    const ts = arg1 || String(Date.now());
    const [prod] = await db
      .insert(schema.products)
      .values({
        slug: `p1113-racket-${ts}`,
        name: `=SUM(1,1) P1113 Test Racket ${ts}`,
        brand: "Victor",
        series: "Thruster",
        category: "racquets",
        description: "Isolated Phase 11-13 test product.",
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
        sku: `P1113-SKU1-${ts}`,
        barcode: `8911001${ts.slice(-4)}`,
        billingCode: `P1113-SKU1-${ts}`,
        title: "Cobalt · 4U G5",
        colourName: "Cobalt",
        colourHex: "#1E3A8A",
        sizeLabel: "4U G5",
        pricePaise: 1000000,
        compareAtPricePaise: 1200000,
        costPricePaise: 600000,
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
        sku: `P1113-ARCH-${ts}`,
        barcode: `8911002${ts.slice(-4)}`,
        billingCode: `P1113-ARCH-${ts}`,
        title: "Archive Target · 3U G4",
        colourName: "Black",
        colourHex: "#000000",
        sizeLabel: "3U G4",
        pricePaise: 800000,
        costPricePaise: 500000,
        physicalStock: 5,
        onlineAllocation: 5,
        safetyBuffer: 0,
        reservedStock: 0,
        lowStockThreshold: 1,
        inStock: true,
        isArchived: false,
      })
      .returning();

    const ownerEmail = `p1113-owner-${ts}@feathers.local`;
    const managerEmail = `p1113-mgr-${ts}@feathers.local`;
    const staffEmail = `p1113-staff-${ts}@feathers.local`;
    const viewerEmail = `p1113-viewer-${ts}@feathers.local`;
    const adminPassword = `P1113Adm#${ts.slice(-6)}`;

    await db.insert(schema.users).values([
      {
        name: "P1113 Test Owner",
        email: ownerEmail,
        phone: "9876511101",
        passwordHash: hashPassword(adminPassword),
        role: "owner",
        isActive: true,
        emailVerifiedAt: new Date(),
      },
      {
        name: "P1113 Test Manager",
        email: managerEmail,
        phone: "9876511102",
        passwordHash: hashPassword(adminPassword),
        role: "manager",
        isActive: true,
        emailVerifiedAt: new Date(),
      },
      {
        name: "P1113 Test Staff",
        email: staffEmail,
        phone: "9876511103",
        passwordHash: hashPassword(adminPassword),
        role: "staff",
        isActive: true,
        emailVerifiedAt: new Date(),
      },
      {
        name: "P1113 Test Viewer",
        email: viewerEmail,
        phone: "9876511104",
        passwordHash: hashPassword(adminPassword),
        role: "viewer",
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    ]);

    console.log(
      JSON.stringify({
        productId: prod.id,
        productSlug: prod.slug,
        variantId: v1.id,
        sku1: v1.sku,
        archiveVariantId: v2.id,
        archiveSku: v2.sku,
        ownerEmail,
        managerEmail,
        staffEmail,
        viewerEmail,
        adminPassword,
      })
    );
    return;
  }

  if (mode === "update-variant-cost") {
    const variantId = arg1;
    const costPaise = Number(arg2 || "850000");
    await db
      .update(schema.productVariants)
      .set({ costPricePaise: costPaise })
      .where(eq(schema.productVariants.id, variantId));
    console.log(JSON.stringify({ updatedCostPaise: costPaise }));
    return;
  }

  if (mode === "archive-variant") {
    const variantId = arg1;
    const archived = arg2 !== "false";
    await db
      .update(schema.productVariants)
      .set({ isArchived: archived })
      .where(eq(schema.productVariants.id, variantId));
    console.log(JSON.stringify({ variantId, isArchived: archived }));
    return;
  }

  if (mode === "inspect-stock") {
    const sku = arg1;
    const [v] = await db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.sku, sku))
      .limit(1);
    const movements = v
      ? await db
          .select()
          .from(schema.stockMovements)
          .where(eq(schema.stockMovements.variantId, v.id))
      : [];
    console.log(JSON.stringify({ variant: v, movementsCount: movements.length }));
    return;
  }

  if (mode === "set-reserved-stock") {
    const sku = arg1;
    const qty = Number(arg2 || "0");
    await db
      .update(schema.productVariants)
      .set({ reservedStock: qty })
      .where(eq(schema.productVariants.sku, sku));
    console.log(JSON.stringify({ sku, reservedStock: qty }));
    return;
  }

  if (mode === "get-order-cost-snapshot") {
    const orderNumber = arg1;
    const [ord] = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(eq(schema.orders.orderNumber, orderNumber))
      .limit(1);
    const items = ord
      ? await db
          .select({
            sku: schema.orderItems.sku,
            costPricePaise: schema.orderItems.costPricePaise,
          })
          .from(schema.orderItems)
          .where(eq(schema.orderItems.orderId, ord.id))
      : [];
    console.log(JSON.stringify({ items }));
    return;
  }

  if (mode === "cleanup") {
    const testUsers = await db
      .select({ id: schema.users.id, email: schema.users.email })
      .from(schema.users)
      .where(like(schema.users.email, "p1113-%@feathers.local"));
    const userIds = testUsers.map((u) => u.id);

    const testProds = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(like(schema.products.slug, "p1113-%"));
    const prodIds = testProds.map((p) => p.id);

    const testVariants =
      prodIds.length > 0
        ? await db
            .select({ id: schema.productVariants.id })
            .from(schema.productVariants)
            .where(inArray(schema.productVariants.productId, prodIds))
        : [];
    const variantIds = testVariants.map((v) => v.id);

    const testOrders = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(
        or(
          like(schema.orders.customerEmail, "p1113-%@feathers.local"),
          like(schema.orders.customerName, "P1113%"),
          like(schema.orders.customerName, "=SUM(1,1)%"),
          like(schema.orders.customerName, "=CMD()%"),
        )
      );
    const orderIds = testOrders.map((o) => o.id);

    if (orderIds.length > 0) {
      await db.delete(schema.posBills).where(inArray(schema.posBills.orderId, orderIds));
      await db.delete(schema.invoices).where(inArray(schema.invoices.orderId, orderIds));
      await db
        .delete(schema.stockReservations)
        .where(inArray(schema.stockReservations.orderId, orderIds));
      await db.delete(schema.orders).where(inArray(schema.orders.id, orderIds));
    }

    await db
      .delete(schema.coupons)
      .where(like(schema.coupons.code, "P1113%"));
    await db
      .delete(schema.promotions)
      .where(like(schema.promotions.slug, "p1113-%"));

    await db
      .delete(schema.purchaseOrders)
      .where(like(schema.purchaseOrders.notes, "%P1113%"));
    await db
      .delete(schema.suppliers)
      .where(like(schema.suppliers.name, "P1113%"));

    await db
      .delete(schema.catalogCategories)
      .where(like(schema.catalogCategories.slug, "p1113-%"));
    await db
      .delete(schema.catalogBrands)
      .where(like(schema.catalogBrands.slug, "p1113-%"));

    await db
      .delete(schema.storeBanners)
      .where(like(schema.storeBanners.title, "P1113%"));
    const remBanners = await db.select({ id: schema.storeBanners.id }).from(schema.storeBanners).limit(1);
    if (remBanners.length === 0) {
      await db.insert(schema.storeBanners).values({
        externalKey: "banner-hero-default",
        title: "Precision Engineered For Tournament Play",
        subtitle: "Pro-spec carbon frames, non-marking court shoes, and tournament shuttles.",
        ctaLabel: "Shop Pro Racquets",
        ctaHref: "/collections/racquets",
        imageUrl: "/hero/scene-1.jpg",
        placement: "hero",
        isActive: true,
        sortOrder: 0,
      }).onConflictDoNothing();
    }
    await db
      .delete(schema.tournaments)
      .where(like(schema.tournaments.title, "P1113%"));

    await db
      .delete(schema.billingSyncJobs)
      .where(like(schema.billingSyncJobs.summary, "%P1113%"));

    if (variantIds.length > 0) {
      await db
        .delete(schema.stockMovements)
        .where(inArray(schema.stockMovements.variantId, variantIds));
    }
    if (prodIds.length > 0) {
      await db.delete(schema.products).where(inArray(schema.products.id, prodIds));
    }
    if (userIds.length > 0) {
      await db.delete(schema.users).where(inArray(schema.users.id, userIds));
    }

    // Restore default 14-day returnWindowDays & COD pincode settings on store_settings
    await db
      .update(schema.storeSettings)
      .set({
        returnWindowDays: 14,
        allowPromotionCouponStacking: false,
        codAllowedPincodes: [],
      })
      .where(eq(schema.storeSettings.id, 1));

    const [pCnt, vCnt, oCnt] = await Promise.all([
      db.select({ id: schema.products.id }).from(schema.products),
      db.select({ id: schema.productVariants.id }).from(schema.productVariants),
      db.select({ id: schema.orders.id }).from(schema.orders),
    ]);

    console.log(
      JSON.stringify({
        cleanupDone: true,
        baseline: {
          products: pCnt.length,
          variants: vCnt.length,
          orders: oCnt.length,
        },
      })
    );
    return;
  }

  throw new Error(`Unknown mode: ${mode}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await getDbState().close().catch(() => {});
  });
