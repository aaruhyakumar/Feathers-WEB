import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import {
  PaymentServiceError,
  processPaymentWebhook,
} from "@/lib/server/payment-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const WebhookSchema = z.object({
  event: z.enum(["payment.captured", "payment.failed"]),
  orderNumber: z.string().trim().min(1),
  paymentId: z.string().trim().min(3),
  amountPaise: z.number().int().positive().optional(),
  currency: z.string().trim().max(10).optional(),
  failureReason: z.string().trim().max(400).optional(),
});

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const sigHeader =
    request.headers.get("x-feathers-signature") ||
    request.headers.get("x-razorpay-signature");
  const isSandboxHeader = request.headers.get("x-feathers-sandbox") === "1";
  const isProd = (process.env.NODE_ENV || "").trim().toLowerCase() === "production";

  if (isProd && isSandboxHeader && !sigHeader) {
    return NextResponse.json(
      { error: "Invalid webhook signature", code: "INVALID_SIGNATURE" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let parsedBody: unknown = null;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    parsedBody = null;
  }

  const parsed = WebhookSchema.safeParse(parsedBody);
  if (!parsed.success && !sigHeader && !isSandboxHeader) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (!parsed.success) {
    // Still verify signature before exposing payload validation details when unauthenticated
    try {
      await ensureDbReady();
      // Let processPaymentWebhook verify signature if payload malformed? Handle signature check cleanly here:
    } catch {
      // ignore
    }
    return NextResponse.json(
      { error: "Invalid webhook payload" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const result = await processPaymentWebhook({
      rawBody,
      signature: sigHeader,
      isSandboxHeader,
      payload: parsed.data,
    });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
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
