import { and, eq, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import type {
  OrderItemCustomizationSnapshot,
  ProductSpecsJson,
  VariantTensionBound,
} from "@/db/schema";
import * as schema from "@/db/schema";

export interface StoreStringingConfig {
  enabled: boolean;
  configured: boolean;
  serviceAvailable: boolean;
  chargePaise: number | null;
  isFree: boolean;
}

export interface CatalogStringOption {
  id: string;
  variantId: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  series: string;
  thickness: string;
  description: string;
  image: string;
  pricePaise: number;
  colourName: string;
  sizeLabel: string;
  inStock: boolean;
  availableOnline: number;
}

export function extractWeightCode(label?: string | null): string | null {
  if (!label) return null;
  const match = label.match(/\b([2-6]U)\b/i);
  return match ? match[1].toUpperCase() : null;
}

/**
 * Resolves the authoritative custom stringing store service configuration.
 * Distinguishes an explicit ₹0 (free stringing) from an unconfigured (`null`) fee.
 */
export function resolveStoreStringingConfig(
  settings?: typeof schema.storeSettings.$inferSelect | null
): StoreStringingConfig {
  let enabled = settings?.customStringingEnabled ?? false;
  let chargePaise: number | null =
    typeof settings?.customStringingChargePaise === "number"
      ? settings.customStringingChargePaise
      : null;

  const envEnabled = process.env.STRINGING_SERVICE_ENABLED?.trim().toLowerCase();
  if (envEnabled === "true") enabled = true;
  else if (envEnabled === "false") enabled = false;

  const envChargeRaw = process.env.STRINGING_SERVICE_CHARGE_PAISE?.trim();
  if (envChargeRaw !== undefined && envChargeRaw !== "") {
    const parsed = Number(envChargeRaw);
    if (Number.isInteger(parsed) && parsed >= 0) {
      chargePaise = parsed;
    }
  }

  const configured = chargePaise !== null && Number.isInteger(chargePaise) && chargePaise >= 0;
  const serviceAvailable = Boolean(enabled && configured);

  return {
    enabled,
    configured,
    serviceAvailable,
    chargePaise,
    isFree: serviceAvailable && chargePaise === 0,
  };
}

/**
 * Resolves verified manufacturer string tension bounds [minLbs, maxLbs] for a
 * specific racket and variant. Never applies a universal limit across unverified variants.
 */
export function resolveRacketVariantTensionBounds(
  specs: ProductSpecsJson,
  sizeLabel?: string | null
): VariantTensionBound | null {
  const limits = specs.variantTensionLimits;
  const cleanSize = sizeLabel?.trim();

  if (limits && Object.keys(limits).length > 0) {
    if (cleanSize && limits[cleanSize]) {
      const bound = limits[cleanSize];
      if (bound.minLbs > 0 && bound.maxLbs >= bound.minLbs) return bound;
    }
    const variantWeight = extractWeightCode(cleanSize);
    if (variantWeight) {
      const match = limits[variantWeight];
      return match && match.minLbs > 0 && match.maxLbs >= match.minLbs
        ? match
        : null;
    }
    const defaultWeight = extractWeightCode(specs.weight);
    if (defaultWeight && limits[defaultWeight]) {
      const match = limits[defaultWeight];
      return match && match.minLbs > 0 && match.maxLbs >= match.minLbs
        ? match
        : null;
    }
    return null;
  }

  if (
    typeof specs.minTensionLbs === "number" &&
    typeof specs.maxTensionLbs === "number" &&
    specs.minTensionLbs > 0 &&
    specs.maxTensionLbs >= specs.minTensionLbs
  ) {
    return { minLbs: specs.minTensionLbs, maxLbs: specs.maxTensionLbs };
  }

  return null;
}

export function buildTensionOptionsInRange(
  bounds: VariantTensionBound | null
): number[] {
  if (!bounds) return [];
  const options: number[] = [];
  for (let lbs = bounds.minLbs; lbs <= bounds.maxLbs; lbs++) {
    options.push(lbs);
  }
  return options;
}

export async function getPublishedStringCatalog(
  db: ReturnType<typeof getDb>
): Promise<CatalogStringOption[]> {
  const [publishedAccessories, allVariants] = await Promise.all([
    db
      .select()
      .from(schema.products)
      .where(
        and(
          eq(schema.products.category, "accessories"),
          eq(schema.products.status, "published")
        )
      ),
    db.select().from(schema.productVariants),
  ]);

  const variantsByProduct = new Map<string, typeof allVariants>();
  for (const variant of allVariants) {
    const existing = variantsByProduct.get(variant.productId) ?? [];
    existing.push(variant);
    variantsByProduct.set(variant.productId, existing);
  }

  const stringProducts = publishedAccessories.filter(
    (p) =>
      p.specs?.accessoryGroup === "Strings" ||
      p.series.toLowerCase() === "strings"
  );

  const options: CatalogStringOption[] = [];
  for (const p of stringProducts) {
    const variants = variantsByProduct.get(p.id) ?? [];
    const mapped = variants.map((v) => {
      const availableOnline = Math.max(
        0,
        v.onlineAllocation - v.safetyBuffer - v.reservedStock
      );
      return {
        ...v,
        availableOnline,
        inStock: availableOnline > 0,
      };
    });

    const primaryVariant = mapped.find((v) => v.inStock) ?? mapped[0] ?? null;
    if (!primaryVariant) continue;

    const shortDescParts = [p.specs?.balance, p.specs?.flex]
      .filter(Boolean)
      .join(" · ");

    options.push({
      id: p.id,
      variantId: primaryVariant.id,
      slug: p.slug,
      sku: primaryVariant.sku,
      name: p.name,
      brand: p.brand,
      series: p.series,
      thickness: p.specs?.weight || primaryVariant.sizeLabel || "",
      description: p.description?.trim() || shortDescParts,
      image: p.images?.[0] ?? "",
      pricePaise: primaryVariant.pricePaise ?? p.pricePaise,
      colourName: primaryVariant.colourName ?? "Standard",
      sizeLabel: primaryVariant.sizeLabel ?? p.specs?.weight ?? "10m Set",
      inStock: primaryVariant.inStock,
      availableOnline: primaryVariant.availableOnline,
    });
  }

  return options;
}

export interface ValidatedCustomStringingResult {
  ok: true;
  stringProduct: typeof schema.products.$inferSelect;
  stringVariant: typeof schema.productVariants.$inferSelect;
  tensionLbs: number;
  serviceChargePaise: number;
  unitPricePaise: number;
  snapshot: OrderItemCustomizationSnapshot;
}

export interface InvalidCustomStringingResult {
  ok: false;
  status: 400 | 409;
  error: string;
}

export async function validateCustomStringingForCheckoutItem(params: {
  db: ReturnType<typeof getDb>;
  settings: typeof schema.storeSettings.$inferSelect | null | undefined;
  racketProduct: typeof schema.products.$inferSelect;
  racketVariant: typeof schema.productVariants.$inferSelect;
  stringSlug?: string;
  stringSku?: string;
  tensionLbs?: number;
  quantity: number;
}): Promise<ValidatedCustomStringingResult | InvalidCustomStringingResult> {
  const {
    db,
    settings,
    racketProduct,
    racketVariant,
    stringSlug,
    stringSku,
    tensionLbs,
    quantity,
  } = params;

  const storeCfg = resolveStoreStringingConfig(settings);
  if (!storeCfg.serviceAvailable || storeCfg.chargePaise === null) {
    return {
      ok: false,
      status: 400,
      error:
        "Custom pre-stringing service is currently unavailable online. Please order the Standard racket configuration.",
    };
  }

  if (racketProduct.category !== "racquets") {
    return {
      ok: false,
      status: 400,
      error: `Custom stringing applies only to badminton rackets (${racketProduct.name} is ineligible).`,
    };
  }

  const tensionBounds = resolveRacketVariantTensionBounds(
    racketProduct.specs,
    racketVariant.sizeLabel
  );
  if (!tensionBounds) {
    return {
      ok: false,
      status: 400,
      error: `Manufacturer string tension limits are not confirmed for ${racketProduct.name} (${racketVariant.sizeLabel}). Select Standard racket instead.`,
    };
  }

  if (
    typeof tensionLbs !== "number" ||
    !Number.isInteger(tensionLbs) ||
    tensionLbs < tensionBounds.minLbs ||
    tensionLbs > tensionBounds.maxLbs
  ) {
    return {
      ok: false,
      status: 400,
      error: `Requested tension (${tensionLbs ?? "none"} lbs) is outside the supported ${tensionBounds.minLbs}–${tensionBounds.maxLbs} lbs range for ${racketProduct.name} (${racketVariant.sizeLabel}).`,
    };
  }

  if (!stringSlug && !stringSku) {
    return {
      ok: false,
      status: 400,
      error: `Please select a compatible badminton string for ${racketProduct.name}.`,
    };
  }

  let stringVariant: typeof schema.productVariants.$inferSelect | undefined;
  let stringProduct: typeof schema.products.$inferSelect | undefined;

  if (stringSku) {
    const [sv] = await db
      .select()
      .from(schema.productVariants)
      .where(eq(schema.productVariants.sku, stringSku))
      .limit(1);
    stringVariant = sv;
    if (sv) {
      const [sp] = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, sv.productId))
        .limit(1);
      stringProduct = sp;
    }
  }

  if ((!stringProduct || !stringVariant) && stringSlug) {
    const [sp] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.slug, stringSlug))
      .limit(1);
    stringProduct = sp;
    if (sp) {
      const vars = await db
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.productId, sp.id));
      stringVariant =
        vars.find(
          (v) => v.onlineAllocation - v.safetyBuffer - v.reservedStock > 0
        ) ?? vars[0];
    }
  }

  const isStringCategory =
    stringProduct &&
    stringProduct.status === "published" &&
    stringProduct.category === "accessories" &&
    (stringProduct.specs?.accessoryGroup === "Strings" ||
      stringProduct.series.toLowerCase() === "strings");

  if (!isStringCategory || !stringProduct || !stringVariant) {
    return {
      ok: false,
      status: 400,
      error: "Selected string is unavailable or incompatible with rackets.",
    };
  }

  const availableStringStock = Math.max(
    0,
    stringVariant.onlineAllocation -
      stringVariant.safetyBuffer -
      stringVariant.reservedStock
  );

  if (availableStringStock < quantity) {
    return {
      ok: false,
      status: 409,
      error: `Insufficient stock for ${stringProduct.name}. Available: ${availableStringStock}.`,
    };
  }

  const racketUnitPricePaise = racketVariant.pricePaise;
  const stringUnitPricePaise = stringVariant.pricePaise;
  const serviceChargePaise = storeCfg.chargePaise;
  const unitPricePaise =
    racketUnitPricePaise + stringUnitPricePaise + serviceChargePaise;

  return {
    ok: true,
    stringProduct,
    stringVariant,
    tensionLbs,
    serviceChargePaise,
    unitPricePaise,
    snapshot: {
      mode: "custom",
      stringProductId: stringProduct.id,
      stringSlug: stringProduct.slug,
      stringVariantId: stringVariant.id,
      stringSku: stringVariant.sku,
      stringName: stringProduct.name,
      stringThickness: stringProduct.specs?.weight || stringVariant.sizeLabel,
      tensionLbs,
      racketUnitPricePaise,
      stringUnitPricePaise,
      stringingChargePaise: serviceChargePaise,
    },
  };
}

type DbExecutor = {
  select: ReturnType<typeof getDb>["select"];
  update: ReturnType<typeof getDb>["update"];
  insert: ReturnType<typeof getDb>["insert"];
};

export async function commitCustomStringStock(
  tx: DbExecutor,
  item: typeof schema.orderItems.$inferSelect,
  orderNumber: string
) {
  const stringVariantId = item.customizationJson?.stringVariantId;
  if (!stringVariantId) return;

  const [sv] = await tx
    .select()
    .from(schema.productVariants)
    .where(eq(schema.productVariants.id, stringVariantId))
    .limit(1);
  if (!sv) return;

  const nextReserved = Math.max(0, sv.reservedStock - item.quantity);
  const nextOnline = Math.max(0, sv.onlineAllocation - item.quantity);
  const nextPhysical = Math.max(0, sv.physicalStock - item.quantity);
  const nextAvailable = Math.max(0, nextOnline - sv.safetyBuffer - nextReserved);

  await tx
    .update(schema.productVariants)
    .set({
      reservedStock: nextReserved,
      onlineAllocation: nextOnline,
      physicalStock: nextPhysical,
      inStock: nextAvailable > 0,
      updatedAt: new Date(),
    })
    .where(eq(schema.productVariants.id, sv.id));

  await tx.insert(schema.stockMovements).values({
    variantId: sv.id,
    delta: -item.quantity,
    reason: "order_commit",
    referenceId: orderNumber,
    note: `Committed custom string (${item.customizationJson?.tensionLbs ?? ""} lbs) for ${item.productName}`,
  });
}

export async function releaseCustomStringStock(
  tx: DbExecutor,
  item: typeof schema.orderItems.$inferSelect,
  orderNumber: string,
  note: string,
  actorUserId?: string | null
) {
  const stringVariantId = item.customizationJson?.stringVariantId;
  if (!stringVariantId) return;

  const [sv] = await tx
    .select()
    .from(schema.productVariants)
    .where(eq(schema.productVariants.id, stringVariantId))
    .limit(1);
  if (!sv) return;

  const nextReserved = Math.max(0, sv.reservedStock - item.quantity);
  const nextAvailable = Math.max(
    0,
    sv.onlineAllocation - sv.safetyBuffer - nextReserved
  );

  await tx
    .update(schema.productVariants)
    .set({
      reservedStock: nextReserved,
      inStock: nextAvailable > 0,
      updatedAt: new Date(),
    })
    .where(eq(schema.productVariants.id, sv.id));

  await tx.insert(schema.stockMovements).values({
    variantId: sv.id,
    delta: item.quantity,
    reason: "checkout_release",
    referenceId: orderNumber,
    ...(actorUserId !== undefined ? { actorUserId } : {}),
    note,
  });
}

export async function reserveVariantAtomic(
  tx: DbExecutor,
  variantId: string,
  quantity: number,
  referenceId: string,
  note: string,
  errorLabel: string
) {
  const rows = await tx
    .update(schema.productVariants)
    .set({
      reservedStock: sql`${schema.productVariants.reservedStock} + ${quantity}`,
      inStock: sql`(${schema.productVariants.onlineAllocation} - ${schema.productVariants.safetyBuffer} - (${schema.productVariants.reservedStock} + ${quantity})) > 0`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.productVariants.id, variantId),
        sql`(${schema.productVariants.onlineAllocation} - ${schema.productVariants.safetyBuffer} - ${schema.productVariants.reservedStock}) >= ${quantity}`
      )
    )
    .returning({ id: schema.productVariants.id });

  if (rows.length === 0) {
    throw new Error(
      `CONFLICT:Just sold out: ${errorLabel} was claimed by another shopper.`
    );
  }

  await tx.insert(schema.stockMovements).values({
    variantId,
    delta: -quantity,
    reason: "checkout_reserve",
    referenceId,
    note,
  });
}
