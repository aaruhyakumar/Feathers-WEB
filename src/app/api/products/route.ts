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

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function fuzzyMatch(haystack: string, query: string): boolean {
  const h = haystack.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return true;
  if (h.includes(q)) return true;

  const qTokens = q.split(/\s+/).filter(Boolean);
  const hWords = h.split(/[^a-z0-9]+/).filter(Boolean);
  return qTokens.every(
    (qt) =>
      h.includes(qt) ||
      (qt.length >= 4 &&
        qt.length <= 24 &&
        hWords.some((hw) => Math.abs(hw.length - qt.length) <= 2 && levenshtein(qt, hw) <= 2))
  );
}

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
    const text = [
      p.name,
      p.brand,
      p.series,
      p.category,
      p.slug,
      p.specs.weight,
      p.specs.balance,
      p.specs.flex,
      p.specs.level,
      p.specs.playStyle ?? "",
      p.specs.accessoryGroup ?? "",
      ...p.variants.map((v) => `${v.sku} ${v.title}`),
    ].join(" ");
    return fuzzyMatch(text, q);
  });

  const { products: filtered, facets } = filterAndSortProducts(
    searchMatched,
    filterState
  );

  return NextResponse.json({
    products: filtered,
    facets,
  });
}
