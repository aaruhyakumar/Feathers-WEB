import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { hashPassword } from "@/lib/password";
import {
  mergeCustomerWishlistSlugs,
  setCustomerSessionCookie,
} from "@/lib/customerAuth";
import {
  assertSameOrigin,
  enforceRateLimit,
  getClientIp,
} from "@/lib/server/admin-gateway";
import { AUTH_RATE_LIMITS } from "@/lib/server/rate-limit";
import { issueCustomerEmailVerification } from "@/lib/server/auth-service";
import {
  clearGuestCartCookie,
  mergeGuestCartIntoCustomer,
  resolveCartIdentity,
} from "@/lib/server/cart-service";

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
  const rlErr = await enforceRateLimit(
    `customer-register:${ip}`,
    AUTH_RATE_LIMITS.customerRegister.limit,
    AUTH_RATE_LIMITS.customerRegister.windowMs,
    "Too many signup attempts. Please wait a minute and retry."
  );
  if (rlErr) return rlErr;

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
      emailVerifiedAt: null,
    })
    .returning({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      createdAt: schema.users.createdAt,
    });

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

  await issueCustomerEmailVerification({
    userId: created.id,
    email: created.email,
    baseUrl: request.nextUrl.origin,
  });

  const mergedWishlistSlugs = await mergeCustomerWishlistSlugs(
    created.id,
    parsed.data.guestWishlistSlugs ?? []
  );

  const cartIdentity = resolveCartIdentity(request, created.id);
  if (cartIdentity.guestTokenHash) {
    await mergeGuestCartIntoCustomer({
      userId: created.id,
      guestTokenHash: cartIdentity.guestTokenHash,
    });
  }

  await recordAuditLog({
    actor: { id: created.id, email: created.email, role: "customer" },
    action: "customer.register",
    entityType: "user",
    entityId: created.id,
    afterData: { ip },
  });

  const response = NextResponse.json(
    {
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        phone: created.phone,
        role: "customer",
        emailVerifiedAt: null,
        createdAt: created.createdAt.toISOString(),
      },
      wishlistSlugs: mergedWishlistSlugs,
      verificationEmailQueued: true,
    },
    { status: 201 }
  );

  await setCustomerSessionCookie(response, request, created);
  if (cartIdentity.guestTokenHash) {
    clearGuestCartCookie(response, request);
  }
  return response;
}
