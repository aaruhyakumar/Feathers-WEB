import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import { resolveCartIdentity } from "@/lib/server/cart-service";
import {
  CheckoutServiceError,
  placeCheckoutOrder,
} from "@/lib/server/checkout-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";
import { getWebhookSecret } from "@/lib/server/secret";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const AddressPayloadSchema = z.object({
  fullName: z.string().trim().min(2),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(4),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit Indian PIN code"),
  gstin: z.string().trim().max(20).optional(),
});

const CheckoutSchema = z
  .object({
    idempotencyKey: z.string().trim().min(6).max(128).optional(),
    customerName: z.string().trim().min(2),
    customerEmail: z.string().trim().email(),
    customerPhone: z.string().trim().min(8).max(20),
    paymentMethod: z.enum(["upi", "netbanking", "card", "cod"]),
    couponCode: z.string().trim().optional(),
    shippingAddressId: z.string().uuid().optional(),
    billingAddressId: z.string().uuid().optional(),
    billingSameAsShipping: z.boolean().optional(),
    shippingAddress: AddressPayloadSchema.optional(),
    billingAddress: AddressPayloadSchema.optional(),
    expectedTotalPaise: z.number().int().nonnegative().optional(),
    confirmPriceChanges: z.boolean().optional(),
    items: z
      .array(
        z.object({
          sku: z.string().trim().optional(),
          slug: z.string().trim().optional(),
          colour: z.string().trim().optional(),
          size: z.string().trim().optional(),
          quantity: z.number().int().min(1).max(20),
          unitPriceSnapshotPaise: z.number().int().nonnegative().optional(),
          stringing: z
            .object({
              mode: z.enum(["standard", "custom"]),
              stringSlug: z.string().trim().optional(),
              tensionLbs: z.number().int().min(16).max(35).optional(),
            })
            .optional(),
          kitContext: z
            .object({
              kitId: z.string().trim().max(80).optional(),
              slot: z.string().trim().max(40).optional(),
              kitName: z.string().trim().max(120).optional(),
            })
            .optional(),
        })
      )
      .min(1),
  })
  .refine(
    (d) => Boolean(d.shippingAddressId || d.shippingAddress),
    "Shipping address is required."
  );

export function signWebhookPayload(rawBody: string): string {
  const secret = getWebhookSecret();
  if (!secret) {
    throw new Error("Payment webhook secret is not configured.");
  }
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `checkout:${ip}`,
    AUTH_RATE_LIMITS.checkoutAttempt.limit,
    AUTH_RATE_LIMITS.checkoutAttempt.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many checkout requests. Please wait a moment and retry." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid checkout details",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser().catch(() => null);
  const identity = resolveCartIdentity(request, sessionCustomer?.id ?? null);

  try {
    const result = await placeCheckoutOrder({
      sessionCustomer,
      guestTokenHash: identity.guestTokenHash,
      ...parsed.data,
    });

    if (result.idempotent) {
      return NextResponse.json(
        {
          order: result.order,
          idempotent: true,
          gatewayOrderId: result.gatewayOrderId,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        order: result.order,
        gatewayOrderId: result.gatewayOrderId,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof CheckoutServiceError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          ...(err.details ?? {}),
        },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
