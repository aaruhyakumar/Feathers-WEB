import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";
import {
  createCustomerReturnRequest,
  ReturnServiceError,
} from "@/lib/server/return-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const ReturnSchema = z.object({
  orderNumber: z.string().trim().min(3),
  contact: z.string().trim().min(4).optional(),
  reason: z.string().trim().min(5).max(400),
  items: z
    .array(
      z.object({
        orderItemId: z.string().uuid().optional(),
        sku: z.string().trim().min(1).optional(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `order-return:${ip}`,
    AUTH_RATE_LIMITS.customerCancel.limit,
    AUTH_RATE_LIMITS.customerCancel.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter order number, contact, and a return reason." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser().catch(() => null);

  try {
    const returnRequest = await createCustomerReturnRequest({
      orderNumber: parsed.data.orderNumber,
      contact: parsed.data.contact,
      sessionCustomer,
      reason: parsed.data.reason,
      items: parsed.data.items,
    });
    return NextResponse.json(
      { returnRequest },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ReturnServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
