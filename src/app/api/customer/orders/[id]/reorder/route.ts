import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  attachGuestCartCookie,
  resolveCartIdentity,
} from "@/lib/server/cart-service";
import { CheckoutServiceError } from "@/lib/server/checkout-service";
import {
  OrderServiceError,
  reorderCustomerOrderToCart,
} from "@/lib/server/order-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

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

  await ensureDbReady();
  const { id } = await context.params;
  const identity = resolveCartIdentity(request, user.id);

  try {
    const result = await reorderCustomerOrderToCart({
      user,
      orderIdOrNumber: id,
      cartIdentity: identity,
    });
    const response = NextResponse.json(result, { headers: NO_STORE_HEADERS });
    attachGuestCartCookie(response, request, identity.newGuestCookieValue);
    return response;
  } catch (err) {
    if (err instanceof OrderServiceError || err instanceof CheckoutServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
