import { desc, eq, inArray, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const PreferencesSchema = z.object({
  orderStatusUpdates: z.boolean(),
  backInStockAlerts: z.boolean(),
  wishlistAvailabilityAlerts: z.boolean(),
  priceDropAlerts: z.boolean(),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const [prefRow] = await db
    .select()
    .from(schema.customerNotificationPreferences)
    .where(eq(schema.customerNotificationPreferences.userId, user.id))
    .limit(1);

  const preferences = prefRow
    ? {
        orderStatusUpdates: prefRow.orderStatusUpdates,
        backInStockAlerts: prefRow.backInStockAlerts,
        wishlistAvailabilityAlerts: prefRow.wishlistAvailabilityAlerts,
        priceDropAlerts: prefRow.priceDropAlerts,
      }
    : {
        orderStatusUpdates: true,
        backInStockAlerts: false,
        wishlistAvailabilityAlerts: false,
        priceDropAlerts: false,
      };

  // Real order notifications strictly matching this customer's email
  const orderNotifications = await db
    .select({
      id: schema.notifications.id,
      channel: schema.notifications.channel,
      eventType: schema.notifications.eventType,
      subject: schema.notifications.subject,
      body: schema.notifications.body,
      status: schema.notifications.status,
      createdAt: schema.notifications.createdAt,
    })
    .from(schema.notifications)
    .where(
      sql`lower(${schema.notifications.recipient}) = ${user.email.toLowerCase()}`
    )
    .orderBy(desc(schema.notifications.createdAt))
    .limit(20);

  // Live factual wishlist stock / price status (never fabricated alert claims)
  const wishlistRows = await db
    .select({ productSlug: schema.customerWishlists.productSlug })
    .from(schema.customerWishlists)
    .where(eq(schema.customerWishlists.userId, user.id));

  const slugs = wishlistRows.map((r) => r.productSlug);
  const wishlistSignals: Array<{
    slug: string;
    name: string;
    inStock: boolean;
    hasPriceDrop: boolean;
    pricePaise: number;
    compareAtPricePaise: number | null;
  }> = [];

  if (slugs.length > 0) {
    const dbProducts = await db
      .select()
      .from(schema.products)
      .where(inArray(schema.products.slug, slugs));
    const prodIds = dbProducts.map((p) => p.id);
    const variants =
      prodIds.length > 0
        ? await db
            .select()
            .from(schema.productVariants)
            .where(inArray(schema.productVariants.productId, prodIds))
        : [];

    for (const p of dbProducts) {
      if (p.status !== "published") continue;
      const pVars = variants.filter(
        (v) => v.productId === p.id && !v.isArchived
      );
      const totalAvail = pVars.reduce(
        (sum, v) =>
          sum + Math.max(0, v.onlineAllocation - v.safetyBuffer - v.reservedStock),
        0
      );
      const hasPriceDrop = Boolean(
        p.compareAtPricePaise && p.compareAtPricePaise > p.pricePaise
      );
      wishlistSignals.push({
        slug: p.slug,
        name: p.name,
        inStock: totalAvail > 0,
        hasPriceDrop,
        pricePaise: p.pricePaise,
        compareAtPricePaise: p.compareAtPricePaise,
      });
    }
  }

  return NextResponse.json({
    preferences,
    orderNotifications: orderNotifications.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    })),
    wishlistSignals,
    automatedDispatchStatus: {
      orderEmailsQueuedInDb: true,
      backInStockAndPriceDropPushActive: false,
    },
  });
}

export async function PUT(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid notification preferences." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  await db
    .insert(schema.customerNotificationPreferences)
    .values({
      userId: user.id,
      ...parsed.data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.customerNotificationPreferences.userId,
      set: {
        ...parsed.data,
        updatedAt: new Date(),
      },
    });

  return NextResponse.json({ preferences: parsed.data });
}
