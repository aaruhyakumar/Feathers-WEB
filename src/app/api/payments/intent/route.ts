import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import {
  createOrRetryPaymentIntent,
  PaymentServiceError,
} from "@/lib/server/payment-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const IntentSchema = z.object({
  orderNumber: z.string().trim().min(3),
  paymentMethod: z.enum(["upi", "netbanking", "card"]).optional(),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
  contact: z.string().trim().min(4).max(120).optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `payment-intent:${ip}`,
    AUTH_RATE_LIMITS.checkoutAttempt.limit,
    AUTH_RATE_LIMITS.checkoutAttempt.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many payment attempts. Please wait a moment and try again." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = IntentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment intent request." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser().catch(() => null);

  try {
    const res = await createOrRetryPaymentIntent({
      orderIdOrNumber: parsed.data.orderNumber,
      paymentMethod: parsed.data.paymentMethod,
      idempotencyKey: parsed.data.idempotencyKey,
      sessionCustomer,
      contact: parsed.data.contact,
    });
    return NextResponse.json(
      {
        intent: res.intent,
        orderNumber: res.order.orderNumber,
        amountPaise: res.order.totalPaise,
        currency: "INR",
        status: res.order.status,
        idempotent: res.idempotent,
      },
      { status: res.idempotent ? 200 : 201, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof PaymentServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
