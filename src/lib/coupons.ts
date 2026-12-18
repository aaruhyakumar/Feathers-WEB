import { and, eq, ne, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

export interface CouponValidationItemInput {
  productId?: string;
  category: string;
  brand?: string;
  lineTotalPaise: number;
  hasNonStackablePromo?: boolean;
}

export interface CouponValidationResult {
  valid: boolean;
  error?: string;
  couponId?: string;
  code?: string;
  discountPaise: number;
  freeShipping?: boolean;
  description?: string;
}

export async function validateCouponForOrder(params: {
  code: string;
  eligibleSubtotalPaise: number;
  categories: string[];
  brands?: string[];
  productIds?: string[];
  customerId?: string | null;
  customerEmail?: string | null;
  allowPromotionCouponStacking?: boolean;
  items?: CouponValidationItemInput[];
}): Promise<CouponValidationResult> {
  const normalized = params.code.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountPaise: 0, error: "Enter a coupon code." };
  }

  const db = getDb();
  const [coupon] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.code, normalized))
    .limit(1);

  if (!coupon || !coupon.isActive) {
    return { valid: false, discountPaise: 0, error: "Invalid or inactive coupon code." };
  }

  const nowMs = Date.now();
  if (coupon.startsAt && coupon.startsAt.getTime() > nowMs) {
    return {
      valid: false,
      discountPaise: 0,
      error: `${coupon.code} is scheduled for a future date and not active yet.`,
    };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < nowMs) {
    return { valid: false, discountPaise: 0, error: "This coupon has expired." };
  }
  if (
    coupon.maxUsageCount !== null &&
    coupon.usageCount >= coupon.maxUsageCount
  ) {
    return { valid: false, discountPaise: 0, error: "Coupon usage limit reached." };
  }

  const cleanEmail = params.customerEmail?.trim().toLowerCase() ?? "";

  if (coupon.customerEmails && coupon.customerEmails.length > 0) {
    if (!cleanEmail || !coupon.customerEmails.includes(cleanEmail)) {
      return {
        valid: false,
        discountPaise: 0,
        error: `${coupon.code} is restricted to invited customer accounts.`,
      };
    }
  }

  if (coupon.firstOrderOnly) {
    if (!params.customerId && !cleanEmail) {
      return {
        valid: false,
        discountPaise: 0,
        error: `Enter your email or sign in to verify first-order eligibility for ${coupon.code}.`,
      };
    }
    const existingOrders = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(
        and(
          params.customerId
            ? eq(schema.orders.customerId, params.customerId)
            : eq(schema.orders.customerEmail, cleanEmail),
          ne(schema.orders.status, "cancelled"),
          ne(schema.orders.status, "payment_failed")
        )
      )
      .limit(1);

    if (existingOrders.length > 0) {
      return {
        valid: false,
        discountPaise: 0,
        error: `${coupon.code} is valid for first orders only.`,
      };
    }
  }

  if (coupon.perCustomerLimit !== null && coupon.perCustomerLimit > 0) {
    if (!cleanEmail && !params.customerId) {
      return {
        valid: false,
        discountPaise: 0,
        error: `Enter customer email or sign in to redeem ${coupon.code}.`,
      };
    }
    const [{ cnt }] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(schema.couponRedemptions)
      .where(
        and(
          eq(schema.couponRedemptions.couponId, coupon.id),
          eq(schema.couponRedemptions.status, "applied"),
          params.customerId
            ? eq(schema.couponRedemptions.customerId, params.customerId)
            : eq(schema.couponRedemptions.customerEmail, cleanEmail)
        )
      );

    if (Number(cnt ?? 0) >= coupon.perCustomerLimit) {
      return {
        valid: false,
        discountPaise: 0,
        error: `Per-customer limit reached for ${coupon.code}.`,
      };
    }
  }

  if (params.eligibleSubtotalPaise < coupon.minOrderPaise) {
    return {
      valid: false,
      discountPaise: 0,
      error: `Minimum order ₹${Math.round(
        coupon.minOrderPaise / 100
      ).toLocaleString("en-IN")} required for ${coupon.code}.`,
    };
  }

  if (
    coupon.categoryFilter &&
    !params.categories.some(
      (c) => c.toLowerCase() === coupon.categoryFilter!.toLowerCase()
    )
  ) {
    return {
      valid: false,
      discountPaise: 0,
      error: `${coupon.code} applies to ${coupon.categoryFilter} only.`,
    };
  }

  if (
    coupon.brandFilter &&
    params.brands &&
    !params.brands.some(
      (b) => b.toLowerCase() === coupon.brandFilter!.toLowerCase()
    )
  ) {
    return {
      valid: false,
      discountPaise: 0,
      error: `${coupon.code} applies to ${coupon.brandFilter} items only.`,
    };
  }

  if (
    coupon.productIds &&
    coupon.productIds.length > 0 &&
    params.productIds &&
    !params.productIds.some((pid) => coupon.productIds.includes(pid))
  ) {
    return {
      valid: false,
      discountPaise: 0,
      error: `${coupon.code} is not valid for the selected products.`,
    };
  }

  // Respect non-stackable active promotions
  const eligibleItems = (params.items ?? []).filter((i) => {
    if (
      !params.allowPromotionCouponStacking &&
      i.hasNonStackablePromo
    ) {
      return false;
    }
    if (
      coupon.categoryFilter &&
      i.category.toLowerCase() !== coupon.categoryFilter.toLowerCase()
    ) {
      return false;
    }
    if (
      coupon.brandFilter &&
      (!i.brand || i.brand.toLowerCase() !== coupon.brandFilter.toLowerCase())
    ) {
      return false;
    }
    if (
      coupon.productIds &&
      coupon.productIds.length > 0 &&
      (!i.productId || !coupon.productIds.includes(i.productId))
    ) {
      return false;
    }
    return true;
  });

  if (
    params.items &&
    params.items.length > 0 &&
    eligibleItems.length === 0
  ) {
    return {
      valid: false,
      discountPaise: 0,
      error: `${coupon.code} cannot be combined with active non-stackable promotions or does not match eligible items.`,
    };
  }

  if (coupon.discountType === "free_shipping") {
    return {
      valid: true,
      couponId: coupon.id,
      code: coupon.code,
      discountPaise: 0,
      freeShipping: true,
      description: coupon.description || "Free standard delivery",
    };
  }

  const discountBasePaise =
    params.items && params.items.length > 0
      ? eligibleItems.reduce((s, i) => s + i.lineTotalPaise, 0)
      : params.eligibleSubtotalPaise;

  let discountPaise =
    coupon.discountType === "percent"
      ? Math.round((discountBasePaise * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountPaise !== null && coupon.maxDiscountPaise > 0) {
    discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
  }
  discountPaise = Math.max(0, Math.min(discountPaise, discountBasePaise));

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountPaise,
    freeShipping: false,
    description: coupon.description,
  };
}
