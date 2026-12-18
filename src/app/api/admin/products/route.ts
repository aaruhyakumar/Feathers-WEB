import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ProductCategorySchema } from "@/lib/api/types";
import { ensureDbReady } from "@/db/bootstrap";
import { adminDb } from "@/lib/server/admin-db";
import { isSafeUrl } from "@/lib/security/sanitize";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";
import {
  ProductAdminError,
  upsertAdminProduct,
} from "@/lib/server/product-admin-service";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();

  const canViewCost = ROLE_PERMISSIONS[auth.user.role].canViewCostAndProfit;
  const query = parsePaginationQuery(request);
  const data = await runWithServerActor(auth.user, () =>
    adminDb.products.list(query, { canViewCost })
  );

  if (request.nextUrl.searchParams.get("meta") === "1") {
    const brands = Array.from(new Set(data.items.map((p) => p.brand))).sort();
    const categories = Array.from(new Set(data.items.map((p) => p.category))).sort();
    return NextResponse.json({ ...data, meta: { brands, categories } });
  }

  return NextResponse.json(data);
}

const ProductUpsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(180).optional(),
  brand: z.string().trim().min(1).max(80),
  series: z.string().trim().min(1).max(80),
  category: ProductCategorySchema,
  subcategory: z.string().trim().max(80).optional(),
  description: z.string().trim().min(2).max(4000),
  highlights: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
  attributes: z.record(z.string(), z.string()),
  hsnCode: z.string().trim().min(4).max(8),
  gstRateBps: z.number().int().min(0).max(2800),
  status: z.enum(["published", "draft", "archived"]),
  images: z.array(z.string().refine(isSafeUrl, "Invalid image URL.")).max(10),
  model3dUrl: z
    .string()
    .refine(isSafeUrl, "Invalid 3D model URL.")
    .nullable()
    .optional(),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  expectedUpdatedAt: z.string().optional(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string().trim().min(2).max(64),
        barcode: z.string().trim().min(4).max(64),
        optionSummary: z.string(),
        colour: z.string().trim().min(1).max(60),
        sizeOrSpec: z.string().trim().min(1).max(60),
        pricePaise: z.number().int().positive(),
        compareAtPricePaise: z.number().int().nonnegative().nullable(),
        costPricePaise: z.number().int().nonnegative(),
        stockQty: z.number().int().nonnegative(),
        lowStockThreshold: z.number().int().nonnegative(),
        isArchived: z.boolean().optional(),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = ProductUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  try {
    const result = await upsertAdminProduct(auth.user, parsed.data);
    return NextResponse.json(result.product, { status: result.created ? 201 : 200 });
  } catch (err) {
    if (err instanceof ProductAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to save product.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
