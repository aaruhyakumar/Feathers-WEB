import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import {
  customerCancelOrRequestOrder,
  OrderServiceError,
} from "@/lib/server/order-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const GuestCancelSchema = z.object({
  orderNumber: z.string().trim().min(3),
  contact: z.string().trim().min(4).optional(),
  reason: z.string().trim().min(4, "Please provide a cancellation reason.").max(500),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `guest-cancel:${ip}`,
    AUTH_RATE_LIMITS.customerCancel.limit,
    AUTH_RATE_LIMITS.customerCancel.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many cancellation requests. Please try again shortly." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = GuestCancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter order number, contact, and reason." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser();

  try {
    const result = await customerCancelOrRequestOrder({
      orderIdOrNumber: parsed.data.orderNumber,
      reason: parsed.data.reason,
      sessionCustomer,
      contact: parsed.data.contact,
    });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof OrderServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
