import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { parsePaginationQuery, requireAdminApi } from "@/lib/server/admin-gateway";
import {
  getCouponUsageHistory,
  listAdminCoupons,
  listPromotions,
  PromotionServiceError,
  toggleCouponActive,
  togglePromotionActive,
  upsertAdminCoupon,
  upsertPromotion,
} from "@/lib/server/promotions-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCoupons");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();

  const usageFor = request.nextUrl.searchParams.get("usageFor");
  if (usageFor) {
    try {
      const history = await getCouponUsageHistory(usageFor);
      return NextResponse.json(history, { headers: NO_STORE_HEADERS });
    } catch (err) {
      if (err instanceof PromotionServiceError) {
        return NextResponse.json(
          { error: err.message, code: err.code },
          { status: err.status, headers: NO_STORE_HEADERS }
        );
      }
      throw err;
    }
  }

  const kind = request.nextUrl.searchParams.get("kind") || "coupons";
  if (kind === "promotions") {
    const items = await listPromotions(false);
    return NextResponse.json({ items, total: items.length }, { headers: NO_STORE_HEADERS });
  }

  const query = parsePaginationQuery(request);
  const res = await listAdminCoupons(query);
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const CouponUpsertSchema = z
  .object({
    kind: z.literal("coupon").optional(),
    id: z.string().uuid().optional(),
    code: z.string().trim().min(2),
    description: z.string().trim().max(300).optional(),
    discountType: z.enum(["percent", "flat", "free_shipping"]),
    discountValue: z.number().int().nonnegative(),
    minOrderPaise: z.number().int().nonnegative(),
    maxDiscountPaise: z.number().int().positive().nullable().optional(),
    categoryLimit: z.string().nullable(),
    brandLimit: z.string().nullable().optional(),
    productIds: z.array(z.string()).optional(),
    customerEmails: z.array(z.string().email()).optional(),
    firstOrderOnly: z.boolean().optional(),
    usageLimit: z.number().int().positive().nullable(),
    perCustomerLimit: z.number().int().positive().nullable().optional(),
    isActive: z.boolean(),
    startsAt: z.string(),
    endsAt: z.string().nullable(),
  })
  .refine(
    (d) => d.discountType === "free_shipping" || d.discountValue > 0,
    "Discount value must be greater than zero."
  )
  .refine(
    (d) => d.discountType !== "percent" || d.discountValue <= 100,
    "Percentage discount cannot exceed 100%."
  );

const PromotionUpsertSchema = z.object({
  kind: z.literal("promotion"),
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  scopeType: z.enum(["product", "category", "brand", "storewide"]),
  scopeValues: z.array(z.string()).default([]),
  discountType: z.enum(["percent", "flat"]),
  discountValue: z.number().int().positive(),
  maxDiscountPaise: z.number().int().positive().nullable().optional(),
  stackableWithCoupons: z.boolean().optional(),
  priority: z.number().int().optional(),
  isActive: z.boolean(),
  isVisible: z.boolean().optional(),
  badgeText: z.string().trim().max(40).optional(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCoupons");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  await ensureDbReady();

  try {
    if (body && typeof body === "object" && "kind" in body && body.kind === "promotion") {
      const parsedPromo = PromotionUpsertSchema.safeParse(body);
      if (!parsedPromo.success) {
        return NextResponse.json(
          { error: parsedPromo.error.issues[0]?.message || "Invalid promotion payload." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const saved = await upsertPromotion(auth.user, parsedPromo.data);
      return NextResponse.json(saved, {
        status: parsedPromo.data.id ? 200 : 201,
        headers: NO_STORE_HEADERS,
      });
    }

    const parsed = CouponUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon payload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const res = await upsertAdminCoupon(auth.user, parsed.data);
    return NextResponse.json(res, {
      status: parsed.data.id ? 200 : 201,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    if (err instanceof PromotionServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCoupons");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      id: z.string().uuid(),
      kind: z.enum(["coupon", "promotion"]).optional(),
    })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid coupon or promotion ID." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const res =
      parsed.data.kind === "promotion"
        ? await togglePromotionActive(auth.user, parsed.data.id)
        : await toggleCouponActive(auth.user, parsed.data.id);
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof PromotionServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
