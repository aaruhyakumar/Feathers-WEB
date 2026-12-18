import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  clearGuestCartCookie,
  mergeGuestCartIntoCustomer,
  resolveCartIdentity,
} from "@/lib/server/cart-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const MergeSchema = z.object({
  guestItems: z
    .array(
      z.object({
        sku: z.string().trim().optional(),
        slug: z.string().trim().optional(),
        colour: z.string().trim().optional(),
        size: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
        stringing: z
          .object({
            mode: z.enum(["standard", "custom"]),
            stringSlug: z.string().trim().optional(),
            stringSku: z.string().trim().optional(),
            stringName: z.string().trim().optional(),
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
    .max(50)
    .optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to merge cart." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => ({}));
  const parsed = MergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid guest cart merge payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const identity = resolveCartIdentity(request, user.id);

  const cart = await mergeGuestCartIntoCustomer({
    userId: user.id,
    guestTokenHash: identity.guestTokenHash,
    guestItems: parsed.data.guestItems,
  });

  const res = NextResponse.json({ cart }, { headers: NO_STORE_HEADERS });
  if (identity.guestTokenHash) {
    clearGuestCartCookie(res, request);
  }
  return res;
}
