import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { getProductRatingSummaryMap } from "@/lib/reviews";
import {
  FilterableProduct,
  filterAndSortProducts,
  parseCollectionFilterParams,
} from "@/lib/collectionFilter";
import {
  buildProductSearchText,
  matchesSearchQuery,
  scoreSearchProduct,
} from "@/lib/search";

export async function GET(request: NextRequest) {
  await ensureDbReady();
  const db = getDb();

  const filterState = parseCollectionFilterParams(request.nextUrl.searchParams);
  const q = filterState.q;

  const [publishedProducts, allVariants, ratingMap] = await Promise.all([
    db
      .select()
      .from(schema.products)
      .where(eq(schema.products.status, "published")),
    db.select().from(schema.productVariants),
    getProductRatingSummaryMap(),
  ]);

  const variantsByProduct = new Map<string, typeof allVariants>();
  for (const v of allVariants) {
    const arr = variantsByProduct.get(v.productId) ?? [];
    arr.push(v);
    variantsByProduct.set(v.productId, arr);
  }

  const enriched: FilterableProduct[] = publishedProducts.map((p) => {
    const vars = (variantsByProduct.get(p.id) ?? []).map((v) => {
      const availableOnline = Math.max(
        0,
        v.onlineAllocation - v.safetyBuffer - v.reservedStock
      );
      return {
        id: v.id,
        productId: v.productId,
        sku: v.sku,
        title: v.title,
        colourName: v.colourName,
        colourHex: v.colourHex,
        sizeLabel: v.sizeLabel,
        pricePaise: v.pricePaise,
        inStock: availableOnline > 0,
        availableOnline,
        lowStockThreshold: v.lowStockThreshold,
      };
    });
    const totalAvailable = vars.reduce((s, v) => s + v.availableOnline, 0);
    const ratingInfo = ratingMap.get(p.id);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      series: p.series,
      category: p.category,
      description: p.description,
      pricePaise: p.pricePaise,
      compareAtPricePaise: p.compareAtPricePaise,
      hsnCode: p.hsnCode,
      gstRateBps: p.gstRateBps,
      theme: p.theme,
      badges: p.badges,
      specs: p.specs,
      images: p.images,
      variants: vars,
      totalAvailable,
      inStock: totalAvailable > 0,
      ratingAverage: ratingInfo ? ratingInfo.ratingAverage : null,
      ratingCount: ratingInfo ? ratingInfo.ratingCount : 0,
      createdAt: p.createdAt ? p.createdAt.toISOString() : null,
    };
  });

  // Search match before facet filtering so facet counts reflect search query
  const searchMatched = enriched.filter((p) => {
    if (!q) return true;
    return matchesSearchQuery(buildProductSearchText(p), q);
  });

  const { products: filtered, facets } = filterAndSortProducts(
    searchMatched,
    filterState
  );

  // When searching with default sort, surface the strongest relevance matches first
  const ordered =
    q && filterState.sort === "featured"
      ? [...filtered].sort(
          (a, b) => scoreSearchProduct(b, q) - scoreSearchProduct(a, q)
        )
      : filtered;

  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "0");
  const limited =
    Number.isFinite(limitParam) && limitParam > 0
      ? ordered.slice(0, Math.min(limitParam, 50))
      : ordered;

  return NextResponse.json({
    products: limited,
    facets,
  });
}
