import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import { resolveCartIdentity } from "@/lib/server/cart-service";
import {
  cancelPendingCheckoutOrder,
  CheckoutServiceError,
} from "@/lib/server/checkout-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const CancelCheckoutSchema = z.object({
  orderNumber: z.string().trim().min(4).max(64),
  checkoutRef: z.string().trim().optional(),
  customerEmail: z.string().trim().email().optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `checkout-cancel:${ip}`,
    AUTH_RATE_LIMITS.checkoutAttempt.limit,
    AUTH_RATE_LIMITS.checkoutAttempt.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many cancellation requests. Please wait a moment." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = CancelCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid cancellation request." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser().catch(() => null);
  const identity = resolveCartIdentity(request, sessionCustomer?.id ?? null);

  try {
    const result = await cancelPendingCheckoutOrder({
      orderNumber: parsed.data.orderNumber,
      checkoutRef: parsed.data.checkoutRef,
      customerEmail: parsed.data.customerEmail,
      sessionCustomer,
      guestTokenHash: identity.guestTokenHash,
    });

    return NextResponse.json(
      { ok: true, order: result.order, deduplicated: result.deduplicated },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof CheckoutServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
