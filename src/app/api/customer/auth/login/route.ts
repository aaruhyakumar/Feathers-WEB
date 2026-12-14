import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { verifyPassword } from "@/lib/password";
import {
  mergeCustomerWishlistSlugs,
  setCustomerSessionCookie,
} from "@/lib/customerAuth";
import {
  assertSameOrigin,
  checkLoginIpRateLimit,
  getClientIp,
} from "@/lib/server/admin-gateway";

const CustomerLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  guestWishlistSlugs: z.array(z.string()).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  if (!checkLoginIpRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute and retry." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = CustomerLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter valid credentials." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const normalizedEmail = parsed.data.email.toLowerCase();

  // Strictly scope customer sign-in to role='customer' accounts
  const [user] = await db
    .select()
    .from(schema.users)
    .where(
      and(
        eq(schema.users.email, normalizedEmail),
        eq(schema.users.role, "customer")
      )
    )
    .limit(1);

  if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  await db
    .update(schema.users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.users.id, user.id));

  const mergedWishlistSlugs = await mergeCustomerWishlistSlugs(
    user.id,
    parsed.data.guestWishlistSlugs ?? []
  );

  const response = NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: "customer",
      createdAt: user.createdAt.toISOString(),
    },
    wishlistSlugs: mergedWishlistSlugs,
  });

  await setCustomerSessionCookie(response, request, user);
  return response;
}
