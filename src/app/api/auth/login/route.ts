import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { type AdminRole } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import {
  createUserSession,
  isAdminRole,
  setAuthSessionCookie,
} from "@/lib/auth";
import { LoginFormSchema, type User } from "@/lib/api/types";
import { verifyPassword } from "@/lib/password";
import {
  assertSameOrigin,
  checkLoginIpRateLimit,
  getClientIp,
} from "@/lib/server/admin-gateway";
import {
  clearLoginFailuresAndStampLogin,
  recordFailedPasswordAttempt,
  requestPasswordResetForScope,
  verifyDummyPassword,
} from "@/lib/server/auth-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";
import { verifyTotpCode } from "@/lib/totp";

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  if (!(await checkLoginIpRateLimit(ip, "admin-login"))) {
    return NextResponse.json(
      { error: "Too many login attempts from this network. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = LoginFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter valid credentials." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, normalizedEmail))
    .limit(1);

  if (!dbUser || !isAdminRole(dbUser.role)) {
    verifyDummyPassword(parsed.data.password);
    await recordAuditLog({
      actor: null,
      action: "admin.login_failed",
      entityType: "auth",
      entityId: normalizedEmail,
      afterData: { reason: "unknown_or_non_admin", ip },
    });
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (dbUser.lockedUntil && dbUser.lockedUntil.getTime() > Date.now()) {
    const mins = Math.max(
      1,
      Math.ceil((dbUser.lockedUntil.getTime() - Date.now()) / 60_000)
    );
    await recordAuditLog({
      actor: { id: dbUser.id, email: dbUser.email, role: dbUser.role },
      action: "admin.login_blocked_locked",
      entityType: "user",
      entityId: dbUser.id,
      afterData: { ip, mins },
    });
    return NextResponse.json(
      { error: `Account locked after repeated failed attempts. Try again in ${mins} minute(s).` },
      { status: 423 }
    );
  }

  if (!verifyPassword(parsed.data.password, dbUser.passwordHash)) {
    const fail = await recordFailedPasswordAttempt({
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      failedLoginAttempts: dbUser.failedLoginAttempts,
    });
    await recordAuditLog({
      actor: { id: dbUser.id, email: dbUser.email, role: dbUser.role },
      action: "admin.login_failed",
      entityType: "user",
      entityId: dbUser.id,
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

  if (!dbUser.isActive) {
    await recordAuditLog({
      actor: { id: dbUser.id, email: dbUser.email, role: dbUser.role },
      action: "admin.login_rejected_disabled",
      entityType: "user",
      entityId: dbUser.id,
      afterData: { ip },
    });
    return NextResponse.json(
      { error: "Account is disabled. Contact your store administrator." },
      { status: 403 }
    );
  }

  if (dbUser.twoFactorEnabled) {
    const code = parsed.data.totpCode?.trim();
    if (!code) {
      return NextResponse.json(
        {
          error: "Enter the 6-digit authenticator code to finish signing in.",
          requiresTwoFactor: true,
        },
        { status: 403 }
      );
    }

    const secret =
      dbUser.twoFactorSecret?.trim() ||
      (dbUser.role === "owner" ? process.env.OWNER_TOTP_SECRET?.trim() : undefined);

    if (!secret || !verifyTotpCode(secret, code)) {
      const fail = await recordFailedPasswordAttempt({
        id: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        failedLoginAttempts: dbUser.failedLoginAttempts,
      });
      await recordAuditLog({
        actor: { id: dbUser.id, email: dbUser.email, role: dbUser.role },
        action: "admin.login_failed_2fa",
        entityType: "user",
        entityId: dbUser.id,
        afterData: { ip },
      });
      if (fail.locked) {
        return NextResponse.json(
          {
            error: `Too many failed verification attempts. Account locked for ${fail.lockoutMinutes} minutes.`,
            requiresTwoFactor: true,
          },
          { status: 423 }
        );
      }
      return NextResponse.json(
        { error: "Invalid 6-digit authenticator code.", requiresTwoFactor: true },
        { status: 403 }
      );
    }
  }

  const loginTime = await clearLoginFailuresAndStampLogin(dbUser.id);
  const { cookieValue, expiresAt } = await createUserSession(
    {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      isActive: true,
    },
    {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent") ?? null,
    }
  );

  await recordAuditLog({
    actor: { id: dbUser.id, email: dbUser.email, role: dbUser.role },
    action: "admin.login",
    entityType: "session",
    entityId: dbUser.id,
    afterData: { ip },
  });

  const publicUser: User = {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    phone: dbUser.phone ?? "",
    role: dbUser.role as AdminRole,
    twoFactorEnabled: dbUser.twoFactorEnabled,
    isActive: dbUser.isActive,
    lastLoginAt: loginTime.toISOString(),
  };

  const response = NextResponse.json({
    user: publicUser,
    expiresAt: expiresAt.toISOString(),
  });
  setAuthSessionCookie(response, request, cookieValue, expiresAt);
  return response;
}

export async function PATCH(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rl = await getRateLimiter().checkLimit(
    `admin-reset-req:${ip}`,
    AUTH_RATE_LIMITS.passwordResetRequest.limit,
    AUTH_RATE_LIMITS.passwordResetRequest.windowMs
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many password reset requests. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = z.object({ email: z.string().trim().email() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email required." }, { status: 400 });
  }

  await requestPasswordResetForScope({
    email: parsed.data.email,
    scope: "admin",
    baseUrl: request.nextUrl.origin,
  });

  return NextResponse.json({
    message:
      "If an active administrator account matches this email, reset instructions have been issued.",
  });
}
