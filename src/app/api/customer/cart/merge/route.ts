import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  CartItemInputSchema,
  mergeCustomerCartItems,
} from "@/lib/server/cart";

const MergeCartSchema = z.object({
  items: z.array(CartItemInputSchema).max(50),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = MergeCartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart payload." }, { status: 400 });
  }

  await ensureDbReady();
  const items = await mergeCustomerCartItems(
    getDb(),
    user.id,
    parsed.data.items
  );
  return NextResponse.json({ items });
}
