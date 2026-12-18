import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  CartItemInputSchema,
  getCustomerCartItems,
  replaceCustomerCartItems,
} from "@/lib/server/cart";

const PutCartSchema = z.object({
  items: z.array(CartItemInputSchema).max(50),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const items = await getCustomerCartItems(getDb(), user.id);
  return NextResponse.json({ items });
}

export async function PUT(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PutCartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart items." }, { status: 400 });
  }

  await ensureDbReady();
  const items = await replaceCustomerCartItems(
    getDb(),
    user.id,
    parsed.data.items
  );
  return NextResponse.json({ items });
}

export async function DELETE(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  await replaceCustomerCartItems(getDb(), user.id, []);
  return NextResponse.json({ items: [] });
}
