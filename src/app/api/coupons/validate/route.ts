import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { validateCouponForOrder } from "@/lib/coupons";
import { resolveStoreStringingConfig } from "@/lib/server/stringing";

const ValidateSchema = z.object({
  code: z.string().trim().min(1),
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1),
        sku: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
        stringing: z
          .object({
            mode: z.enum(["standard", "custom"]),
            stringSlug: z.string().trim().optional(),
            stringSku: z.string().trim().optional(),
          })
          .optional(),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = ValidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { valid: false, error: "Invalid coupon request" },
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
  const storeCfg = resolveStoreStringingConfig(settings);

  let subtotalPaise = 0;
  const categories: string[] = [];
  const itemsBreakdown: Array<{ category: string; lineTotalPaise: number }> = [];

  for (const item of parsed.data.items) {
    let pricePaise = 0;
    let category = "";
    if (item.sku) {
      const [variant] = await db
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.sku, item.sku))
        .limit(1);
      if (variant) {
        const [prod] = await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.id, variant.productId))
          .limit(1);
        if (prod) {
          pricePaise = variant.pricePaise;
          category = prod.category;
        }
      }
    }
    if (!pricePaise) {
      const [prod] = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.slug, item.slug))
        .limit(1);
      if (prod) {
        pricePaise = prod.pricePaise;
        category = prod.category;
      }
    }

    if (
      item.stringing?.mode === "custom" &&
      storeCfg.serviceAvailable &&
      storeCfg.chargePaise !== null
    ) {
      let strPrice = 0;
      if (item.stringing.stringSku) {
        const [sv] = await db
          .select()
          .from(schema.productVariants)
          .where(eq(schema.productVariants.sku, item.stringing.stringSku))
          .limit(1);
        if (sv) strPrice = sv.pricePaise;
      } else if (item.stringing.stringSlug) {
        const [sp] = await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.slug, item.stringing.stringSlug))
          .limit(1);
        if (sp) strPrice = sp.pricePaise;
      }
      pricePaise += strPrice + storeCfg.chargePaise;
    }

    const lineTotalPaise = pricePaise * item.quantity;
    subtotalPaise += lineTotalPaise;
    if (category) {
      categories.push(category);
      itemsBreakdown.push({ category, lineTotalPaise });
    }
  }

  const result = await validateCouponForOrder({
    code: parsed.data.code,
    eligibleSubtotalPaise: subtotalPaise,
    categories,
    items: itemsBreakdown,
  });

  return NextResponse.json(result, { status: result.valid ? 200 : 400 });
}
