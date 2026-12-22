import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import {
  createUserSession,
  isAdminRole,
  setAuthSessionCookie,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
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
import {
  clearLoginFailuresAndStampLogin,
  recordFailedPasswordAttempt,
  verifyDummyPassword,
} from "@/lib/server/auth-service";
import {
  clearGuestCartCookie,
  mergeGuestCartIntoCustomer,
  resolveCartIdentity,
} from "@/lib/server/cart-service";

const CustomerLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  guestWishlistSlugs: z.array(z.string()).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rlErr = await enforceRateLimit(
    `customer-login:${ip}`,
    AUTH_RATE_LIMITS.customerLogin.limit,
    AUTH_RATE_LIMITS.customerLogin.windowMs,
    "Too many login attempts. Please wait a minute and retry."
  );
  if (rlErr) return rlErr;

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

  // Look up by email; support both customer and admin roles in a single unified login endpoint.
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, normalizedEmail))
    .limit(1);

  if (!user || (user.role !== "customer" && !isAdminRole(user.role))) {
    verifyDummyPassword(parsed.data.password);
    await recordAuditLog({
      actor: null,
      action: "customer.login_failed",
      entityType: "auth",
      entityId: normalizedEmail,
      afterData: { reason: "unknown_account", ip },
    });
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    const mins = Math.max(
      1,
      Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000)
    );
    return NextResponse.json(
      { error: `Account temporarily locked after failed attempts. Try again in ${mins} minute(s).` },
      { status: 423 }
    );
  }

  if (!verifyPassword(parsed.data.password, user.passwordHash)) {
    const fail = await recordFailedPasswordAttempt({
      id: user.id,
      email: user.email,
      role: user.role,
      failedLoginAttempts: user.failedLoginAttempts,
    });
    await recordAuditLog({
      actor: { id: user.id, email: user.email, role: user.role },
      action: "customer.login_failed",
      entityType: "user",
      entityId: user.id,
      afterData: { reason: "invalid_password", ip },
    });
    if (fail.locked) {
      return NextResponse.json(
        { error: `Too many failed attempts. Account locked for ${fail.lockoutMinutes} minutes.` },
        { status: 423 }
      );
    }
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (!user.isActive) {
    await recordAuditLog({
      actor: { id: user.id, email: user.email, role: user.role },
      action: "customer.login_rejected_disabled",
      entityType: "user",
      entityId: user.id,
      afterData: { ip },
    });
    return NextResponse.json(
      { error: "This account is disabled. Please contact support." },
      { status: 403 }
    );
  }

  await clearLoginFailuresAndStampLogin(user.id);

  // Admin / staff role: issue admin session and direct straight to /admin (no second login).
  if (isAdminRole(user.role)) {
    if (user.twoFactorEnabled) {
      return NextResponse.json({
        requiresTwoFactor: true,
        redirectTo: "/admin/login",
      });
    }

    const { cookieValue, expiresAt } = await createUserSession(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
      {
        ipAddress: ip,
        userAgent: request.headers.get("user-agent") ?? null,
      }
    );

    await recordAuditLog({
      actor: { id: user.id, email: user.email, role: user.role },
      action: "admin.login",
      entityType: "session",
      entityId: user.id,
      afterData: { ip, via: "unified_account_login" },
    });

    const response = NextResponse.json({
      redirectTo: "/admin",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
    setAuthSessionCookie(response, request, cookieValue, expiresAt);
    return response;
  }

  const mergedWishlistSlugs = await mergeCustomerWishlistSlugs(
    user.id,
    parsed.data.guestWishlistSlugs ?? []
  );

  const cartIdentity = resolveCartIdentity(request, user.id);
  if (cartIdentity.guestTokenHash) {
    await mergeGuestCartIntoCustomer({
      userId: user.id,
      guestTokenHash: cartIdentity.guestTokenHash,
    });
  }

  await recordAuditLog({
    actor: { id: user.id, email: user.email, role: user.role },
    action: "customer.login",
    entityType: "session",
    entityId: user.id,
    afterData: { ip },
  });

  const response = NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: "customer",
      emailVerifiedAt: user.emailVerifiedAt
        ? user.emailVerifiedAt.toISOString()
        : null,
      createdAt: user.createdAt.toISOString(),
    },
    wishlistSlugs: mergedWishlistSlugs,
  });

  await setCustomerSessionCookie(response, request, user);
  if (cartIdentity.guestTokenHash) {
    clearGuestCartCookie(response, request);
  }
  return response;
}
