import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  addItemToCart,
  attachGuestCartCookie,
  clearCart,
  getHydratedCart,
  removeCartItem,
  resolveCartIdentity,
  setCartCoupon,
  updateCartItemQuantity,
} from "@/lib/server/cart-service";
import { CheckoutServiceError } from "@/lib/server/checkout-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const StringingConfigSchema = z.object({
  mode: z.enum(["standard", "custom"]),
  stringSlug: z.string().trim().optional(),
  stringSku: z.string().trim().optional(),
  stringName: z.string().trim().optional(),
  tensionLbs: z.number().int().min(16).max(35).optional(),
});

const KitContextSchema = z.object({
  kitId: z.string().trim().max(80).optional(),
  slot: z.string().trim().max(40).optional(),
  kitName: z.string().trim().max(120).optional(),
});

const CartPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add"),
    sku: z.string().trim().optional(),
    slug: z.string().trim().optional(),
    colour: z.string().trim().optional(),
    size: z.string().trim().optional(),
    quantity: z.number().int().min(1).max(20).default(1),
    stringing: StringingConfigSchema.optional(),
    kitContext: KitContextSchema.optional(),
  }),
  z.object({
    action: z.literal("updateQuantity"),
    itemId: z.string().uuid().optional(),
    signature: z.string().trim().optional(),
    quantity: z.number().int().min(0).max(20),
  }),
  z.object({
    action: z.literal("remove"),
    itemId: z.string().uuid().optional(),
    signature: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("clear"),
  }),
  z.object({
    action: z.literal("applyCoupon"),
    code: z.string().trim().min(1).max(40),
  }),
  z.object({
    action: z.literal("removeCoupon"),
  }),
]);

export async function GET(request: NextRequest) {
  await ensureDbReady();
  const user = await requireCustomerUser().catch(() => null);
  const identity = resolveCartIdentity(request, user?.id ?? null);

  const pincode = request.nextUrl.searchParams.get("pincode")?.trim() || undefined;
  const couponParam = request.nextUrl.searchParams.get("couponCode");
  const cart = await getHydratedCart(identity, {
    pincode,
    couponCodeOverride: couponParam !== null ? couponParam.trim() || null : undefined,
  });

  return NextResponse.json({ cart }, { headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const body = await request.json().catch(() => null);
  const parsed = CartPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid cart payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const user = await requireCustomerUser().catch(() => null);
  const identity = resolveCartIdentity(request, user?.id ?? null, {
    issueGuestCookieIfMissing: true,
  });

  try {
    let cart;
    switch (parsed.data.action) {
      case "add":
        if (!parsed.data.sku && !parsed.data.slug) {
          return NextResponse.json(
            { error: "Product slug or SKU is required." },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        cart = await addItemToCart(identity, parsed.data);
        break;
      case "updateQuantity":
        cart = await updateCartItemQuantity(identity, parsed.data);
        break;
      case "remove":
        cart = await removeCartItem(identity, parsed.data);
        break;
      case "clear":
        cart = await clearCart(identity);
        break;
      case "applyCoupon":
        cart = await setCartCoupon(identity, parsed.data.code);
        break;
      case "removeCoupon":
        cart = await setCartCoupon(identity, null);
        break;
    }

    const res = NextResponse.json({ cart }, { headers: NO_STORE_HEADERS });
    attachGuestCartCookie(res, request, identity.newGuestCookieValue);
    return res;
  } catch (err) {
    if (err instanceof CheckoutServiceError) {
      const res = NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
      attachGuestCartCookie(res, request, identity.newGuestCookieValue);
      return res;
    }
    throw err;
  }
}

export async function DELETE(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  await ensureDbReady();
  const user = await requireCustomerUser().catch(() => null);
  const identity = resolveCartIdentity(request, user?.id ?? null);

  const itemId = request.nextUrl.searchParams.get("itemId") || undefined;
  const signature = request.nextUrl.searchParams.get("signature") || undefined;
  const cart =
    itemId || signature
      ? await removeCartItem(identity, { itemId, signature })
      : await clearCart(identity);

  return NextResponse.json({ cart }, { headers: NO_STORE_HEADERS });
}
