import { and, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type {
  Coupon,
  PaginatedQuery,
  PaginatedResult,
  PromotionRecord,
} from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

export class PromotionServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "PromotionServiceError";
    this.status = status;
    this.code = code;
  }
}

export function toCouponDto(row: typeof schema.coupons.$inferSelect): Coupon {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    discountType: row.discountType,
    discountValue: row.discountValue,
    minOrderPaise: row.minOrderPaise,
    maxDiscountPaise: row.maxDiscountPaise ?? null,
    categoryLimit: row.categoryFilter ?? null,
    brandLimit: row.brandFilter ?? null,
    productIds: row.productIds ?? [],
    customerEmails: row.customerEmails ?? [],
    firstOrderOnly: row.firstOrderOnly,
    usageCount: row.usageCount,
    usageLimit: row.maxUsageCount ?? null,
    perCustomerLimit: row.perCustomerLimit ?? null,
    isActive: row.isActive,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.expiresAt ? row.expiresAt.toISOString() : null,
  };
}

export function toPromotionDto(
  row: typeof schema.promotions.$inferSelect
): PromotionRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    scopeType: (row.scopeType as PromotionRecord["scopeType"]) || "storewide",
    scopeValues: row.scopeValues ?? [],
    discountType: row.discountType === "flat" ? "flat" : "percent",
    discountValue: row.discountValue,
    maxDiscountPaise: row.maxDiscountPaise ?? null,
    stackableWithCoupons: row.stackableWithCoupons,
    priority: row.priority,
    isActive: row.isActive,
    isVisible: row.isVisible,
    badgeText: row.badgeText,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAdminCoupons(
  query: PaginatedQuery
): Promise<PaginatedResult<Coupon>> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.coupons)
    .orderBy(desc(schema.coupons.createdAt));

  const nowMs = Date.now();
  const q = query.search?.trim().toLowerCase() ?? "";
  const stateFilter = query.filters?.status;

  const filtered = rows.map(toCouponDto).filter((c) => {
    if (stateFilter && stateFilter !== "all") {
      const expired = c.endsAt ? new Date(c.endsAt).getTime() < nowMs : false;
      const scheduled = new Date(c.startsAt).getTime() > nowMs;
      if (stateFilter === "active" && (!c.isActive || expired || scheduled)) return false;
      if (stateFilter === "paused" && c.isActive) return false;
      if (stateFilter === "expired" && !expired) return false;
      if (stateFilter === "scheduled" && (!c.isActive || !scheduled)) return false;
    }
    if (!q) return true;
    return (
      c.code.toLowerCase().includes(q) ||
      (c.description ?? "").toLowerCase().includes(q) ||
      (c.categoryLimit ?? "").toLowerCase().includes(q) ||
      (c.brandLimit ?? "").toLowerCase().includes(q)
    );
  });

  const [field, dirRaw] = (query.sort || "code:asc").split(":");
  const dir = dirRaw === "desc" ? -1 : 1;
  const sorted = [...filtered].sort((a, b) => {
    if (field === "usageCount") return (a.usageCount - b.usageCount) * dir;
    if (field === "discountValue") return (a.discountValue - b.discountValue) * dir;
    return a.code.localeCompare(b.code) * dir;
  });

  const page = Math.max(1, query.page || 1);
  const pageSize = Math.min(150, Math.max(1, query.pageSize || 20));
  const offset = (page - 1) * pageSize;

  return {
    items: sorted.slice(offset, offset + pageSize),
    total: sorted.length,
    nextCursor: offset + pageSize < sorted.length ? page + 1 : null,
  };
}

export async function getCouponUsageHistory(couponId: string) {
  const db = getDb();
  const [coupon] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.id, couponId))
    .limit(1);

  if (!coupon) {
    throw new PromotionServiceError(404, "COUPON_NOT_FOUND", "Coupon not found.");
  }

  const rows = await db
    .select({
      id: schema.couponRedemptions.id,
      orderId: schema.couponRedemptions.orderId,
      orderNumber: schema.orders.orderNumber,
      orderStatus: schema.orders.status,
      customerEmail: schema.couponRedemptions.customerEmail,
      discountPaise: schema.couponRedemptions.discountPaise,
      status: schema.couponRedemptions.status,
      createdAt: schema.couponRedemptions.createdAt,
      releasedAt: schema.couponRedemptions.releasedAt,
    })
    .from(schema.couponRedemptions)
    .innerJoin(schema.orders, eq(schema.couponRedemptions.orderId, schema.orders.id))
    .where(eq(schema.couponRedemptions.couponId, couponId))
    .orderBy(desc(schema.couponRedemptions.createdAt))
    .limit(100);

  return {
    coupon: toCouponDto(coupon),
    redemptions: rows.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      orderNumber: r.orderNumber,
      orderStatus: r.orderStatus,
      customerEmail: r.customerEmail,
      discountPaise: r.discountPaise,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      releasedAt: r.releasedAt ? r.releasedAt.toISOString() : null,
    })),
  };
}

export async function upsertAdminCoupon(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    id?: string;
    code: string;
    description?: string;
    discountType: "percent" | "flat" | "free_shipping";
    discountValue: number;
    minOrderPaise: number;
    maxDiscountPaise?: number | null;
    categoryLimit: string | null;
    brandLimit?: string | null;
    productIds?: string[];
    customerEmails?: string[];
    firstOrderOnly?: boolean;
    usageLimit: number | null;
    perCustomerLimit?: number | null;
    isActive: boolean;
    startsAt: string;
    endsAt: string | null;
  }
): Promise<Coupon> {
  const db = getDb();
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 2) {
    throw new PromotionServiceError(400, "INVALID_CODE", "Coupon code must be at least 2 alphanumeric characters.");
  }
  if (input.discountType === "percent" && (input.discountValue < 1 || input.discountValue > 100)) {
    throw new PromotionServiceError(400, "INVALID_DISCOUNT", "Percentage discount must be 1–100%.");
  }
  if (input.discountType === "flat" && input.discountValue <= 0) {
    throw new PromotionServiceError(400, "INVALID_DISCOUNT", "Flat discount must exceed zero paise.");
  }
  const startsAt = new Date(input.startsAt);
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if (Number.isNaN(startsAt.getTime())) {
    throw new PromotionServiceError(400, "INVALID_DATE", "Invalid coupon start date.");
  }
  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt < startsAt)) {
    throw new PromotionServiceError(400, "INVALID_DATE", "End date must be on or after start date.");
  }

  const normalizedEmails = Array.from(
    new Set((input.customerEmails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean))
  );
  const normalizedProductIds = Array.from(
    new Set((input.productIds ?? []).map((id) => id.trim()).filter(Boolean))
  );

  const payload = {
    code,
    description: (input.description ?? "").trim(),
    discountType: input.discountType,
    discountValue: input.discountType === "free_shipping" ? 0 : input.discountValue,
    minOrderPaise: Math.max(0, input.minOrderPaise),
    maxDiscountPaise: input.maxDiscountPaise ?? null,
    categoryFilter: input.categoryLimit?.trim() || null,
    brandFilter: input.brandLimit?.trim() || null,
    productIds: normalizedProductIds,
    customerEmails: normalizedEmails,
    firstOrderOnly: Boolean(input.firstOrderOnly),
    maxUsageCount: input.usageLimit ?? null,
    perCustomerLimit: input.perCustomerLimit ?? null,
    isActive: input.isActive,
    startsAt,
    expiresAt: endsAt,
    updatedAt: new Date(),
  };

  if (input.id) {
    const [existing] = await db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, input.id))
      .limit(1);

    if (!existing) {
      throw new PromotionServiceError(404, "COUPON_NOT_FOUND", "Coupon not found.");
    }

    const [dup] = await db
      .select({ id: schema.coupons.id })
      .from(schema.coupons)
      .where(eq(schema.coupons.code, code))
      .limit(1);
    if (dup && dup.id !== existing.id) {
      throw new PromotionServiceError(409, "DUPLICATE_CODE", `Coupon code ${code} already exists.`);
    }

    const [updated] = await db
      .update(schema.coupons)
      .set(payload)
      .where(eq(schema.coupons.id, existing.id))
      .returning();

    await recordAuditLog({
      actor,
      action: "coupon.updated",
      entityType: "coupon",
      entityId: updated.id,
      beforeData: { code: existing.code, isActive: existing.isActive },
      afterData: { code: updated.code, isActive: updated.isActive, discountType: updated.discountType },
    });

    return toCouponDto(updated);
  }

  const [dup] = await db
    .select({ id: schema.coupons.id })
    .from(schema.coupons)
    .where(eq(schema.coupons.code, code))
    .limit(1);
  if (dup) {
    throw new PromotionServiceError(409, "DUPLICATE_CODE", `Coupon code ${code} already exists.`);
  }

  const [created] = await db
    .insert(schema.coupons)
    .values(payload)
    .returning();

  await recordAuditLog({
    actor,
    action: "coupon.created",
    entityType: "coupon",
    entityId: created.id,
    afterData: {
      code: created.code,
      discountType: created.discountType,
      discountValue: created.discountValue,
    },
  });

  return toCouponDto(created);
}

export async function toggleCouponActive(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  id: string
): Promise<Coupon> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.id, id))
    .limit(1);

  if (!existing) {
    throw new PromotionServiceError(404, "COUPON_NOT_FOUND", "Coupon not found.");
  }

  const [updated] = await db
    .update(schema.coupons)
    .set({ isActive: !existing.isActive, updatedAt: new Date() })
    .where(eq(schema.coupons.id, id))
    .returning();

  await recordAuditLog({
    actor,
    action: updated.isActive ? "coupon.activated" : "coupon.deactivated",
    entityType: "coupon",
    entityId: updated.id,
    beforeData: { isActive: existing.isActive },
    afterData: { isActive: updated.isActive },
  });

  return toCouponDto(updated);
}

export async function listPromotions(onlyActiveVisible = false): Promise<PromotionRecord[]> {
  const db = getDb();
  const now = new Date();
  const rows = onlyActiveVisible
    ? await db
        .select()
        .from(schema.promotions)
        .where(
          and(
            eq(schema.promotions.isActive, true),
            eq(schema.promotions.isVisible, true),
            lte(schema.promotions.startsAt, now),
            or(isNull(schema.promotions.endsAt), gte(schema.promotions.endsAt, now))
          )
        )
        .orderBy(desc(schema.promotions.priority), desc(schema.promotions.createdAt))
    : await db
        .select()
        .from(schema.promotions)
        .orderBy(desc(schema.promotions.priority), desc(schema.promotions.createdAt));

  return rows.map(toPromotionDto);
}

export async function upsertPromotion(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    id?: string;
    name: string;
    slug?: string;
    description?: string;
    scopeType: "product" | "category" | "brand" | "storewide";
    scopeValues: string[];
    discountType: "percent" | "flat";
    discountValue: number;
    maxDiscountPaise?: number | null;
    stackableWithCoupons?: boolean;
    priority?: number;
    isActive: boolean;
    isVisible?: boolean;
    badgeText?: string;
    startsAt: string;
    endsAt: string | null;
  }
): Promise<PromotionRecord> {
  const db = getDb();
  if (input.discountType === "percent" && (input.discountValue < 1 || input.discountValue > 90)) {
    throw new PromotionServiceError(400, "INVALID_DISCOUNT", "Promotion percentage must be 1–90%.");
  }
  if (input.discountType === "flat" && input.discountValue <= 0) {
    throw new PromotionServiceError(400, "INVALID_DISCOUNT", "Promotion flat discount must exceed zero.");
  }

  const startsAt = new Date(input.startsAt);
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if (Number.isNaN(startsAt.getTime()) || (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt < startsAt))) {
    throw new PromotionServiceError(400, "INVALID_DATE", "Invalid promotion schedule window.");
  }

  const baseSlug = (input.slug?.trim() || input.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const slug = baseSlug || `promo-${Date.now()}`;

  const values = {
    name: input.name.trim(),
    slug,
    description: (input.description ?? "").trim(),
    scopeType: input.scopeType,
    scopeValues: Array.from(new Set(input.scopeValues.map((v) => v.trim()).filter(Boolean))),
    discountType: input.discountType,
    discountValue: input.discountValue,
    maxDiscountPaise: input.maxDiscountPaise ?? null,
    stackableWithCoupons: Boolean(input.stackableWithCoupons),
    priority: input.priority ?? 0,
    isActive: input.isActive,
    isVisible: input.isVisible ?? true,
    badgeText: (input.badgeText ?? "").trim() || input.name.trim(),
    startsAt,
    endsAt,
    updatedAt: new Date(),
  };

  let saved: typeof schema.promotions.$inferSelect;
  if (input.id) {
    const [u] = await db
      .update(schema.promotions)
      .set(values)
      .where(eq(schema.promotions.id, input.id))
      .returning();
    if (!u) throw new PromotionServiceError(404, "PROMO_NOT_FOUND", "Promotion not found.");
    saved = u;
  } else {
    const [c] = await db.insert(schema.promotions).values(values).returning();
    saved = c;
  }

  await recordAuditLog({
    actor,
    action: input.id ? "promotion.updated" : "promotion.created",
    entityType: "promotion",
    entityId: saved.id,
    afterData: {
      name: saved.name,
      scopeType: saved.scopeType,
      isActive: saved.isActive,
    },
  });

  revalidateStorefrontCatalogue();
  return toPromotionDto(saved);
}

export async function togglePromotionActive(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  id: string
): Promise<PromotionRecord> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.promotions)
    .where(eq(schema.promotions.id, id))
    .limit(1);
  if (!existing) throw new PromotionServiceError(404, "PROMO_NOT_FOUND", "Promotion not found.");

  const [updated] = await db
    .update(schema.promotions)
    .set({ isActive: !existing.isActive, updatedAt: new Date() })
    .where(eq(schema.promotions.id, id))
    .returning();

  await recordAuditLog({
    actor,
    action: updated.isActive ? "promotion.activated" : "promotion.deactivated",
    entityType: "promotion",
    entityId: updated.id,
    afterData: { isActive: updated.isActive },
  });

  revalidateStorefrontCatalogue();
  return toPromotionDto(updated);
}

export interface ProductPromoPriceResult {
  effectivePricePaise: number;
  promoDiscountPaise: number;
  appliedPromotion: PromotionRecord | null;
}

/**
 * Computes best non-conflicting active promotion for a single unit price in integer paise.
 * Never lowers effective unit price below 100 paise (Rs 1).
 */
export function computePromotionForProduct(params: {
  unitPricePaise: number;
  productId: string;
  productSlug: string;
  category: string;
  brand: string;
  promotions: PromotionRecord[];
}): ProductPromoPriceResult {
  let bestDiscount = 0;
  let bestPromo: PromotionRecord | null = null;

  for (const promo of params.promotions) {
    if (!promo.isActive) continue;
    const matches =
      promo.scopeType === "storewide" ||
      (promo.scopeType === "product" &&
        (promo.scopeValues.includes(params.productId) ||
          promo.scopeValues.includes(params.productSlug))) ||
      (promo.scopeType === "category" &&
        promo.scopeValues.some(
          (v) => v.toLowerCase() === params.category.toLowerCase()
        )) ||
      (promo.scopeType === "brand" &&
        promo.scopeValues.some(
          (v) => v.toLowerCase() === params.brand.toLowerCase()
        ));

    if (!matches) continue;

    let disc =
      promo.discountType === "percent"
        ? Math.round((params.unitPricePaise * promo.discountValue) / 100)
        : promo.discountValue;

    if (promo.maxDiscountPaise !== null && promo.maxDiscountPaise > 0) {
      disc = Math.min(disc, promo.maxDiscountPaise);
    }
    disc = Math.max(0, Math.min(disc, Math.max(0, params.unitPricePaise - 100)));

    if (
      disc > 0 &&
      (!bestPromo ||
        promo.priority > bestPromo.priority ||
        (promo.priority === bestPromo.priority && disc > bestDiscount))
    ) {
      bestDiscount = disc;
      bestPromo = promo;
    }
  }

  return {
    effectivePricePaise: Math.max(100, params.unitPricePaise - bestDiscount),
    promoDiscountPaise: bestDiscount,
    appliedPromotion: bestPromo,
  };
}
