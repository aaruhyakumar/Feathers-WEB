import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import { priceCheckoutItems } from "@/lib/server/checkout-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const ValidateSchema = z.object({
  code: z.string().trim().min(1),
  customerEmail: z.string().trim().email().optional(),
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1),
        sku: z.string().trim().optional(),
        colour: z.string().trim().optional(),
        size: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `coupon-validate:${ip}`,
    AUTH_RATE_LIMITS.couponValidate.limit,
    AUTH_RATE_LIMITS.couponValidate.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { valid: false, error: "Too many coupon attempts. Please wait a minute." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ValidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { valid: false, error: "Invalid coupon request" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser().catch(() => null);
  const priced = await priceCheckoutItems({
    items: parsed.data.items,
    couponCode: parsed.data.code,
    customerId: sessionCustomer?.id ?? null,
    customerEmail: sessionCustomer?.email ?? parsed.data.customerEmail ?? null,
  });

  if (priced.resolvedLines.length === 0 || priced.couponError) {
    return NextResponse.json(
      {
        valid: false,
        discountPaise: 0,
        error:
          priced.couponError ||
          priced.issues[0] ||
          "Coupon not applicable to selected items.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      valid: true,
      couponId: priced.appliedCouponId,
      code: priced.couponCode,
      discountPaise: priced.discountPaise,
      freeShipping: priced.shippingPaise === 0 && priced.discountPaise === 0,
      description: priced.couponDescription,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
