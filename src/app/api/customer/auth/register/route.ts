import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { hashPassword } from "@/lib/password";
import {
  mergeCustomerWishlistSlugs,
  setCustomerSessionCookie,
} from "@/lib/customerAuth";
import {
  assertSameOrigin,
  checkLoginIpRateLimit,
  getClientIp,
} from "@/lib/server/admin-gateway";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().email("Enter a valid email address").max(120),
  phone: z
    .string()
    .trim()
    .min(8, "Enter a valid phone number")
    .max(20)
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  guestWishlistSlugs: z.array(z.string()).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  if (!checkLoginIpRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please wait a minute and retry." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid signup details." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const normalizedEmail = parsed.data.email.toLowerCase();

  const [existing] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please sign in." },
      { status: 409 }
    );
  }

  const [created] = await db
    .insert(schema.users)
    .values({
      name: parsed.data.name,
      email: normalizedEmail,
      phone: parsed.data.phone?.trim() || null,
      passwordHash: hashPassword(parsed.data.password),
      role: "customer",
      isActive: true,
    })
    .returning({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      createdAt: schema.users.createdAt,
    });

  // Create default notification preferences
  await db
    .insert(schema.customerNotificationPreferences)
    .values({
      userId: created.id,
      orderStatusUpdates: true,
      backInStockAlerts: false,
      wishlistAvailabilityAlerts: false,
      priceDropAlerts: false,
    })
    .onConflictDoNothing();

  const mergedWishlistSlugs = await mergeCustomerWishlistSlugs(
    created.id,
    parsed.data.guestWishlistSlugs ?? []
  );

  const response = NextResponse.json(
    {
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        phone: created.phone,
        role: "customer",
        createdAt: created.createdAt.toISOString(),
      },
      wishlistSlugs: mergedWishlistSlugs,
    },
    { status: 201 }
  );

  await setCustomerSessionCookie(response, request, created);
  return response;
}
