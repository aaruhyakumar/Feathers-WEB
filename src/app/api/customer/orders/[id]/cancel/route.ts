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

const CancelSchema = z.object({
  reason: z.string().trim().min(4, "Please provide a cancellation reason (at least 4 characters).").max(500),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `customer-cancel:${ip}:${user.id}`,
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
  const parsed = CancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid cancellation request." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const { id } = await context.params;

  try {
    const result = await customerCancelOrRequestOrder({
      orderIdOrNumber: id,
      reason: parsed.data.reason,
      sessionCustomer: user,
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
