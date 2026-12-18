import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import {
  mergeCustomerWishlistSlugs,
  requireCustomerUser,
} from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const WishlistMutationSchema = z.object({
  slug: z.string().trim().min(1).max(120),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const savedRows = await db
    .select()
    .from(schema.customerWishlists)
    .where(eq(schema.customerWishlists.userId, user.id))
    .orderBy(desc(schema.customerWishlists.createdAt));

  const slugs = savedRows.map((r) => r.productSlug);
  if (slugs.length === 0) {
    return NextResponse.json({ slugs: [], items: [] });
  }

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

  const savedRowMap = new Map(savedRows.map((r) => [r.productSlug, r]));
  const productMap = new Map(dbProducts.map((p) => [p.slug, p]));
  const unavailableSlugs: string[] = [];

  const items = slugs
    .map((slug) => {
      const p = productMap.get(slug);
      if (!p || p.status !== "published") {
        unavailableSlugs.push(slug);
        return null;
      }
      const savedMeta = savedRowMap.get(slug);
      const pVars = variants
        .filter((v) => v.productId === p.id && !v.isArchived)
        .map((v) => {
          const availableOnline = Math.max(
            0,
            v.onlineAllocation - v.safetyBuffer - v.reservedStock
          );
          return {
            sku: v.sku,
            colourName: v.colourName,
            sizeLabel: v.sizeLabel,
            pricePaise: v.pricePaise,
            availableOnline,
            lowStockThreshold: v.lowStockThreshold,
            inStock: availableOnline > 0,
          };
        });
      const totalAvailable = pVars.reduce((sum, v) => sum + v.availableOnline, 0);
      return {
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        series: p.series,
        category: p.category,
        pricePaise: p.pricePaise,
        compareAtPricePaise: p.compareAtPricePaise,
        savedPricePaise: savedMeta?.savedPricePaise ?? null,
        preferredColour: savedMeta?.preferredColour ?? null,
        preferredSize: savedMeta?.preferredSize ?? null,
        createdAt: savedMeta?.createdAt.toISOString() ?? null,
        images: p.images,
        specs: p.specs,
        inStock: totalAvailable > 0,
        totalAvailable,
        variants: pVars,
      };
    })
    .filter(Boolean);

  return NextResponse.json({ slugs, items, unavailableSlugs });
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = WishlistMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product slug." }, { status: 400 });
  }

  const slugs = await mergeCustomerWishlistSlugs(user.id, [parsed.data.slug]);
  return NextResponse.json({ slugs });
}

export async function DELETE(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const slug = request.nextUrl.searchParams.get("slug")?.trim() ?? "";
  if (!slug) {
    return NextResponse.json({ error: "Product slug is required." }, { status: 400 });
  }

  await ensureDbReady();
  const db = getDb();

  await db
    .delete(schema.customerWishlists)
    .where(
      and(
        eq(schema.customerWishlists.userId, user.id),
        eq(schema.customerWishlists.productSlug, slug)
      )
    );

  const remaining = await db
    .select({ productSlug: schema.customerWishlists.productSlug })
    .from(schema.customerWishlists)
    .where(eq(schema.customerWishlists.userId, user.id))
    .orderBy(desc(schema.customerWishlists.createdAt));

  return NextResponse.json({ slugs: remaining.map((r) => r.productSlug) });
}
