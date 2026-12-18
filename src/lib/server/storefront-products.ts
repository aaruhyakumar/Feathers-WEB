import { and, eq } from "drizzle-orm";
import { getProductBySlug, type Product, type ProductCategory } from "@/data/products";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import type { FilterableProduct } from "@/lib/collectionFilter";
import { getProductRatingSummaryMap } from "@/lib/reviews";
import { computeAvailableOnline } from "@/lib/server/inventory-math";
import { computePromotionForProduct, listPromotions } from "@/lib/server/promotions-service";

export interface PublicVariantDto {
  id: string;
  productId: string;
  sku: string;
  title: string;
  colourName: string;
  colourHex: string;
  sizeLabel: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  inStock: boolean;
  availableOnline: number;
}

export interface LiveStorefrontProductDetail {
  product: Product;
  liveMeta: {
    id: string;
    slug: string;
    name: string;
    brand: string;
    series: string;
    category: Product["category"];
    subcategory: string;
    description: string;
    highlights: string[];
    specs: Product["specs"];
    pricePaise: number;
    compareAtPricePaise: number | null;
    discountPercent: number | null;
    hsnCode: string;
    gstRateBps: number;
    images: string[];
    model3dUrl: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
    ratingAverage: number | null;
    ratingCount: number;
    variants: PublicVariantDto[];
  };
}

function normalizeStorefrontCategory(raw: string): ProductCategory {
  switch (raw) {
    case "racquets":
    case "shoes":
    case "bags":
    case "apparel":
      return raw;
    case "grips":
    case "accessories":
    default:
      return "accessories";
  }
}

function normalizeLevel(raw: string | undefined): Product["specs"]["level"] {
  if (raw === "Beginner" || raw === "Intermediate" || raw === "Advanced" || raw === "Pro") {
    return raw;
  }
  return "Intermediate";
}

function normalizePlayStyle(raw: string | undefined): Product["specs"]["playStyle"] {
  if (raw === "Attacking" || raw === "Speed" || raw === "Balanced") {
    return raw;
  }
  return undefined;
}

function normalizeAccessoryGroup(
  raw: string | undefined
): Product["specs"]["accessoryGroup"] {
  if (
    raw === "Shuttles" ||
    raw === "Grips" ||
    raw === "Strings" ||
    raw === "Bands" ||
    raw === "Bottles"
  ) {
    return raw;
  }
  return undefined;
}

function toPublicVariantDto(v: typeof schema.productVariants.$inferSelect): PublicVariantDto {
  const availableOnline = v.isArchived ? 0 : computeAvailableOnline(v);
  return {
    id: v.id,
    productId: v.productId,
    sku: v.sku,
    title: v.title,
    colourName: v.colourName,
    colourHex: v.colourHex,
    sizeLabel: v.sizeLabel,
    pricePaise: v.pricePaise,
    compareAtPricePaise: v.compareAtPricePaise ?? null,
    inStock: availableOnline > 0,
    availableOnline,
  };
}

export async function listPublishedStorefrontProducts(): Promise<FilterableProduct[]> {
  await ensureDbReady();
  const db = getDb();

  const [publishedProducts, allVariants, ratingMap, activePromotions] = await Promise.all([
    db
      .select()
      .from(schema.products)
      .where(eq(schema.products.status, "published")),
    db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.isArchived, false)),
    getProductRatingSummaryMap(),
    listPromotions(true),
  ]);

  const variantsByProduct = new Map<string, Array<typeof schema.productVariants.$inferSelect>>();
  for (const v of allVariants) {
    const arr = variantsByProduct.get(v.productId) ?? [];
    arr.push(v);
    variantsByProduct.set(v.productId, arr);
  }

  return publishedProducts.map((p) => {
    const baseVars = (variantsByProduct.get(p.id) ?? []).map(toPublicVariantDto);
    const vars = baseVars.map((v) => {
      const promo = computePromotionForProduct({
        unitPricePaise: v.pricePaise,
        productId: p.id,
        productSlug: p.slug,
        category: p.category,
        brand: p.brand,
        promotions: activePromotions,
      });
      if (promo.promoDiscountPaise > 0) {
        return {
          ...v,
          compareAtPricePaise: Math.max(v.compareAtPricePaise ?? v.pricePaise, v.pricePaise),
          pricePaise: promo.effectivePricePaise,
        };
      }
      return v;
    });
    const totalAvailable = vars.reduce((s, v) => s + v.availableOnline, 0);
    const ratingInfo = ratingMap.get(p.id);
    const productPromo = computePromotionForProduct({
      unitPricePaise: p.pricePaise,
      productId: p.id,
      productSlug: p.slug,
      category: p.category,
      brand: p.brand,
      promotions: activePromotions,
    });
    const minPricePaise =
      vars.length > 0 ? Math.min(...vars.map((v) => v.pricePaise)) : productPromo.effectivePricePaise;
    const compareAtPaise =
      productPromo.promoDiscountPaise > 0
        ? Math.max(
            p.compareAtPricePaise ?? p.pricePaise,
            vars.length > 0 ? Math.min(...baseVars.map((v) => v.pricePaise)) : p.pricePaise
          )
        : p.compareAtPricePaise ??
          vars.find((v) => v.compareAtPricePaise && v.compareAtPricePaise > v.pricePaise)
            ?.compareAtPricePaise ??
          null;
    const promoBadge = productPromo.appliedPromotion?.badgeText;
    const mergedBadges = promoBadge && !p.badges.includes(promoBadge)
      ? [promoBadge, ...p.badges]
      : p.badges;

    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      series: p.series,
      category: p.category,
      description: p.description,
      pricePaise: minPricePaise,
      compareAtPricePaise: compareAtPaise,
      hsnCode: p.hsnCode,
      gstRateBps: p.gstRateBps,
      theme: p.theme,
      badges: mergedBadges,
      specs: {
        weight: String(p.specs?.weight ?? "Standard"),
        balance: String(p.specs?.balance ?? "Balanced"),
        flex: String(p.specs?.flex ?? "Medium"),
        level: String(p.specs?.level ?? "Intermediate"),
        playStyle: p.specs?.playStyle ? String(p.specs.playStyle) : undefined,
        accessoryGroup: p.specs?.accessoryGroup
          ? String(p.specs.accessoryGroup)
          : p.category === "grips"
          ? "Grips"
          : undefined,
      },
      images: p.images,
      variants: vars,
      totalAvailable,
      inStock: totalAvailable > 0,
      ratingAverage: ratingInfo ? ratingInfo.ratingAverage : null,
      ratingCount: ratingInfo ? ratingInfo.ratingCount : 0,
      createdAt: p.createdAt ? p.createdAt.toISOString() : null,
    };
  });
}

export async function getPublishedStorefrontProductBySlug(
  slug: string
): Promise<LiveStorefrontProductDetail | null> {
  await ensureDbReady();
  const db = getDb();

  const [product] = await db
    .select()
    .from(schema.products)
    .where(and(eq(schema.products.slug, slug), eq(schema.products.status, "published")))
    .limit(1);

  if (!product) return null;

  const [variants, ratingMap, activePromotions] = await Promise.all([
    db
      .select()
      .from(schema.productVariants)
      .where(
        and(
          eq(schema.productVariants.productId, product.id),
          eq(schema.productVariants.isArchived, false)
        )
      ),
    getProductRatingSummaryMap(),
    listPromotions(true),
  ]);

  const rawVariants = variants.map(toPublicVariantDto);
  const publicVariants = rawVariants.map((v) => {
    const promo = computePromotionForProduct({
      unitPricePaise: v.pricePaise,
      productId: product.id,
      productSlug: product.slug,
      category: product.category,
      brand: product.brand,
      promotions: activePromotions,
    });
    if (promo.promoDiscountPaise > 0) {
      return {
        ...v,
        compareAtPricePaise: Math.max(v.compareAtPricePaise ?? v.pricePaise, v.pricePaise),
        pricePaise: promo.effectivePricePaise,
      };
    }
    return v;
  });
  const ratingInfo = ratingMap.get(product.id);
  const staticSeed = getProductBySlug(slug);
  const productPromo = computePromotionForProduct({
    unitPricePaise: product.pricePaise,
    productId: product.id,
    productSlug: product.slug,
    category: product.category,
    brand: product.brand,
    promotions: activePromotions,
  });

  const minPricePaise =
    publicVariants.length > 0
      ? Math.min(...publicVariants.map((v) => v.pricePaise))
      : productPromo.effectivePricePaise;
  const compareAtPaise =
    productPromo.promoDiscountPaise > 0
      ? Math.max(
          product.compareAtPricePaise ?? product.pricePaise,
          rawVariants.length > 0
            ? Math.min(...rawVariants.map((v) => v.pricePaise))
            : product.pricePaise
        )
      : product.compareAtPricePaise ??
        publicVariants.find(
          (v) => v.compareAtPricePaise && v.compareAtPricePaise > v.pricePaise
        )?.compareAtPricePaise ??
        null;

  const discountPercent =
    compareAtPaise && compareAtPaise > minPricePaise
      ? Math.round(((compareAtPaise - minPricePaise) / compareAtPaise) * 100)
      : null;

  const colourMap = new Map<
    string,
    { name: string; hex: string; front?: string; back?: string }
  >();
  for (const v of publicVariants) {
    if (!colourMap.has(v.colourName)) {
      const staticCol = staticSeed?.colours.find((c) => c.name === v.colourName);
      colourMap.set(v.colourName, {
        name: v.colourName,
        hex: v.colourHex || staticCol?.hex || "#161B19",
        front: staticCol?.front,
        back: staticCol?.back,
      });
    }
  }

  const sizeMap = new Map<string, boolean>();
  for (const v of publicVariants) {
    const prev = sizeMap.get(v.sizeLabel) ?? false;
    sizeMap.set(v.sizeLabel, prev || v.inStock);
  }

  const images =
    product.images.length > 0
      ? product.images
      : staticSeed?.gallery ?? [staticSeed?.front ?? ""].filter(Boolean);

  const frontImg = images[0] || staticSeed?.front || "";
  const backImg = images[1] || staticSeed?.back || frontImg;

  const specs: Product["specs"] = {
    weight: String(product.specs?.weight ?? staticSeed?.specs.weight ?? "Standard"),
    balance: String(product.specs?.balance ?? staticSeed?.specs.balance ?? "Balanced"),
    flex: String(product.specs?.flex ?? staticSeed?.specs.flex ?? "Medium"),
    level: normalizeLevel(product.specs?.level ?? staticSeed?.specs.level),
    playStyle: normalizePlayStyle(
      product.specs?.playStyle ?? staticSeed?.specs.playStyle
    ),
    accessoryGroup: normalizeAccessoryGroup(
      product.specs?.accessoryGroup ?? staticSeed?.specs.accessoryGroup
    ),
    maxTensionLbs:
      typeof product.specs?.maxTensionLbs === "number"
        ? product.specs.maxTensionLbs
        : staticSeed?.specs.maxTensionLbs,
    recommendedTension:
      product.specs?.recommendedTension ?? staticSeed?.specs.recommendedTension,
  };

  const category = normalizeStorefrontCategory(product.category);
  const priceInr = Math.round(minPricePaise / 100);
  const compareAtInr =
    compareAtPaise && compareAtPaise > minPricePaise
      ? Math.round(compareAtPaise / 100)
      : undefined;

  const storefrontProduct: Product = {
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    series: product.series,
    category,
    description: product.description,
    price: priceInr,
    compareAtPrice: compareAtInr,
    front: frontImg,
    back: backImg,
    gallery: images,
    colours:
      colourMap.size > 0
        ? Array.from(colourMap.values())
        : staticSeed?.colours ?? [{ name: "Standard", hex: "#161B19" }],
    sizes:
      sizeMap.size > 0
        ? Array.from(sizeMap.entries()).map(([label, inStock]) => ({
            label,
            inStock,
          }))
        : staticSeed?.sizes ?? [{ label: "Standard", inStock: true }],
    specs,
    theme: product.theme === "dark" ? "dark" : "light",
    badges: product.badges ?? [],
    inStock: publicVariants.some((v) => v.inStock),
  };

  return {
    product: storefrontProduct,
    liveMeta: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      series: product.series,
      category,
      subcategory: product.subcategory || "",
      description: product.description,
      highlights: Array.isArray(product.highlights) ? product.highlights : [],
      specs,
      pricePaise: minPricePaise,
      compareAtPricePaise: compareAtPaise,
      discountPercent,
      hsnCode: product.hsnCode,
      gstRateBps: product.gstRateBps,
      images,
      model3dUrl: product.model3dUrl ?? null,
      seoTitle: product.seoTitle ?? null,
      seoDescription: product.seoDescription ?? null,
      ratingAverage: ratingInfo ? ratingInfo.ratingAverage : null,
      ratingCount: ratingInfo ? ratingInfo.ratingCount : 0,
      variants: publicVariants,
    },
  };
}
