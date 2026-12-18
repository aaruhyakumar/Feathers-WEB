import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { validateCouponForOrder } from "@/lib/coupons";
import { computeAvailableOnline } from "@/lib/server/inventory-math";

const QuoteSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1),
        sku: z.string().trim().optional(),
        colour: z.string().trim().optional(),
        size: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1),
  couponCode: z.string().trim().optional(),
});

/**
 * Exposes verified active store promos / kit coupons (never fabricated offers).
 */
export async function GET() {
  await ensureDbReady();
  const db = getDb();

  const coupons = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.isActive, true));

  const activeCoupons = coupons
    .filter(
      (c) =>
        (!c.expiresAt || c.expiresAt.getTime() > Date.now()) &&
        (c.maxUsageCount === null || c.usageCount < c.maxUsageCount)
    )
    .map((c) => ({
      code: c.code,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderPaise: c.minOrderPaise,
      maxDiscountPaise: c.maxDiscountPaise,
      categoryFilter: c.categoryFilter,
    }));

  return NextResponse.json({
    hasAutomaticBundleDiscount: false,
    activeCoupons,
  });
}

/**
 * Server-validated quote & stock check for Court Kit selections.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = QuoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide at least one kit item for validation." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [settings] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  const stockErrors: string[] = [];
  const categories: string[] = [];
  const lineItems: Array<{
    slug: string;
    sku: string;
    name: string;
    category: string;
    colour: string;
    size: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
    availableOnline: number;
    inStock: boolean;
  }> = [];

  let originalTotalPaise = 0;

  for (const reqItem of parsed.data.items) {
    const [product] = await db
      .select()
      .from(schema.products)
      .where(
        and(
          eq(schema.products.slug, reqItem.slug),
          eq(schema.products.status, "published")
        )
      )
      .limit(1);

    if (!product) {
      stockErrors.push(`Product "${reqItem.slug}" is currently unavailable.`);
      continue;
    }

    const variants = await db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.productId, product.id));

    const matchedVariant =
      (reqItem.sku
        ? variants.find((v) => v.sku === reqItem.sku)
        : undefined) ??
      variants.find(
        (v) =>
          (!reqItem.colour || v.colourName === reqItem.colour) &&
          (!reqItem.size || v.sizeLabel === reqItem.size)
      ) ??
      variants.find((v) => !reqItem.size || v.sizeLabel === reqItem.size) ??
      variants[0];

    if (!matchedVariant) {
      stockErrors.push(`No purchasable variant found for ${product.name}.`);
      continue;
    }

    const availableOnline = matchedVariant.isArchived
      ? 0
      : computeAvailableOnline(matchedVariant);

    if (availableOnline < reqItem.quantity) {
      stockErrors.push(
        `${product.name} (${matchedVariant.title}) only has ${availableOnline} available online.`
      );
    }

    const lineTotalPaise = matchedVariant.pricePaise * reqItem.quantity;
    originalTotalPaise += lineTotalPaise;
    categories.push(product.category);

    lineItems.push({
      slug: product.slug,
      sku: matchedVariant.sku,
      name: product.name,
      category: product.category,
      colour: matchedVariant.colourName,
      size: matchedVariant.sizeLabel,
      quantity: reqItem.quantity,
      unitPricePaise: matchedVariant.pricePaise,
      lineTotalPaise,
      availableOnline,
      inStock: availableOnline >= reqItem.quantity,
    });
  }

  let discountPaise = 0;
  let couponCode: string | null = null;
  let couponDescription: string | null = null;
  let couponError: string | null = null;

  if (parsed.data.couponCode?.trim()) {
    const couponCheck = await validateCouponForOrder({
      code: parsed.data.couponCode,
      eligibleSubtotalPaise: originalTotalPaise,
      categories,
      items: lineItems.map((i) => ({
        category: i.category,
        lineTotalPaise: i.lineTotalPaise,
      })),
    });

    if (couponCheck.valid) {
      discountPaise = couponCheck.discountPaise;
      couponCode = couponCheck.code ?? null;
      couponDescription = couponCheck.description ?? null;
    } else {
      couponError = couponCheck.error ?? "Coupon not applicable.";
    }
  }

  const discountedSubtotalPaise = Math.max(0, originalTotalPaise - discountPaise);
  const freeShippingThreshold =
    settings?.freeShippingThresholdPaise ?? 499900;
  const defaultShipping = settings?.defaultShippingPaise ?? 14900;
  const shippingPaise =
    lineItems.length === 0
      ? 0
      : discountedSubtotalPaise >= freeShippingThreshold
      ? 0
      : defaultShipping;

  const finalTotalPaise = discountedSubtotalPaise + shippingPaise;

  return NextResponse.json({
    valid: stockErrors.length === 0 && lineItems.length > 0,
    stockErrors,
    lineItems,
    originalTotalPaise,
    discountPaise,
    couponCode,
    couponDescription,
    couponError,
    shippingPaise,
    freeShippingThresholdPaise: freeShippingThreshold,
    finalTotalPaise,
  });
}
