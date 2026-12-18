import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { getClientIp } from "@/lib/server/admin-gateway";
import { getGuestTrackedOrder } from "@/lib/server/order-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `order-track:${ip}`,
    AUTH_RATE_LIMITS.orderTrack.limit,
    AUTH_RATE_LIMITS.orderTrack.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many tracking requests. Please wait a minute and try again." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const orderNumber =
    request.nextUrl.searchParams.get("orderNumber")?.trim().toUpperCase() ?? "";
  const contact =
    request.nextUrl.searchParams.get("contact")?.trim().toLowerCase() ?? "";

  if (!orderNumber || !contact) {
    return NextResponse.json(
      { error: "Enter both Order Number and Email or Phone." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const order = await getGuestTrackedOrder({ orderNumber, contact });
  if (!order) {
    return NextResponse.json(
      { error: "No matching order found for those details." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json({ order }, { headers: NO_STORE_HEADERS });
}
