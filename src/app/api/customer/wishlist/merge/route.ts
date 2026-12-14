import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  mergeCustomerWishlistSlugs,
  requireCustomerUser,
} from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const MergeSchema = z.object({
  slugs: z.array(z.string().trim().min(1)).max(100),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = MergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid wishlist payload." }, { status: 400 });
  }

  const slugs = await mergeCustomerWishlistSlugs(user.id, parsed.data.slugs);
  return NextResponse.json({ slugs });
}
