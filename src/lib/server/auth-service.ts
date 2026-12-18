import { and, eq, inArray } from "drizzle-orm";
import { ADMIN_SESSION_CONFIG } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import type { UserRole } from "@/db/schema";
import { recordAuditLog } from "@/lib/audit";
import {
  consumeAuthToken,
  isAdminRole,
  issueAuthToken,
  revokeUserSessions,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getEmailProvider } from "@/lib/server/mailer";

const DUMMY_PASSWORD_HASH = hashPassword("Feathers-Timing-Equalization-Dummy-2026!");
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function verifyDummyPassword(candidate: string): void {
  verifyPassword(candidate, DUMMY_PASSWORD_HASH);
}

export async function recordFailedPasswordAttempt(user: {
  id: string;
  email: string;
  role: UserRole;
  failedLoginAttempts: number;
}): Promise<{ locked: boolean; lockoutMinutes: number }> {
  const db = getDb();
  const nextAttempts = user.failedLoginAttempts + 1;
  const maxAttempts = ADMIN_SESSION_CONFIG.maxFailedAttempts;
  const lockoutMinutes = ADMIN_SESSION_CONFIG.lockoutMinutes;

  if (nextAttempts >= maxAttempts) {
    const lockedUntil = new Date(Date.now() + lockoutMinutes * 60_000);
    await db
      .update(schema.users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, user.id));

    await recordAuditLog({
      actor: { id: user.id, email: user.email, role: user.role },
      action: `${isAdminRole(user.role) ? "admin" : "customer"}.account_locked`,
      entityType: "user",
      entityId: user.id,
      afterData: { lockoutMinutes },
    });
    return { locked: true, lockoutMinutes };
  }

  await db
    .update(schema.users)
    .set({
      failedLoginAttempts: nextAttempts,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, user.id));

  return { locked: false, lockoutMinutes };
}

export async function clearLoginFailuresAndStampLogin(userId: string): Promise<Date> {
  const db = getDb();
  const now = new Date();
  await db
    .update(schema.users)
    .set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: now,
      updatedAt: now,
    })
    .where(eq(schema.users.id, userId));
  return now;
}

export async function requestPasswordResetForScope(params: {
  email: string;
  scope: "customer" | "admin";
  baseUrl: string;
}): Promise<void> {
  await ensureDbReady();
  const db = getDb();
  const normalizedEmail = params.email.trim().toLowerCase();

  const roles: UserRole[] =
    params.scope === "admin"
      ? ["owner", "manager", "staff", "viewer"]
      : ["customer"];

  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      role: schema.users.role,
      isActive: schema.users.isActive,
    })
    .from(schema.users)
    .where(and(eq(schema.users.email, normalizedEmail), inArray(schema.users.role, roles)))
    .limit(1);

  if (!user || !user.isActive) {
    return;
  }

  const { rawToken, expiresAt } = await issueAuthToken(
    user.id,
    "password_reset",
    RESET_TTL_MS
  );

  const actionPath =
    params.scope === "admin"
      ? `/admin/login?resetToken=${encodeURIComponent(rawToken)}`
      : `/account?resetToken=${encodeURIComponent(rawToken)}`;

  await getEmailProvider().sendAuthEmail({
    to: user.email,
    subject: "FEATHERS Password Reset",
    kind: "password_reset",
    actionUrl: `${params.baseUrl}${actionPath}`,
    token: rawToken,
    expiresAt: expiresAt.toISOString(),
  });

  await recordAuditLog({
    actor: { id: user.id, email: user.email, role: user.role },
    action: `${params.scope}.password_reset_requested`,
    entityType: "user",
    entityId: user.id,
    afterData: { expiresAt: expiresAt.toISOString() },
  });
}

export async function completePasswordResetForScope(params: {
  token: string;
  newPassword: string;
  scope: "customer" | "admin";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureDbReady();
  const db = getDb();

  const consumed = await consumeAuthToken(params.token, "password_reset");
  if (!consumed) {
    return { ok: false, error: "Reset link is invalid or has expired." };
  }

  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      role: schema.users.role,
      isActive: schema.users.isActive,
    })
    .from(schema.users)
    .where(eq(schema.users.id, consumed.userId))
    .limit(1);

  const roleMatches =
    params.scope === "admin" ? Boolean(user && isAdminRole(user.role)) : user?.role === "customer";

  if (!user || !user.isActive || !roleMatches) {
    return { ok: false, error: "Reset link cannot be used for this account." };
  }

  await db
    .update(schema.users)
    .set({
      passwordHash: hashPassword(params.newPassword),
      failedLoginAttempts: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, user.id));

  await revokeUserSessions(user.id);

  await recordAuditLog({
    actor: { id: user.id, email: user.email, role: user.role },
    action: `${params.scope}.password_reset_completed`,
    entityType: "user",
    entityId: user.id,
  });

  return { ok: true };
}

export async function issueCustomerEmailVerification(params: {
  userId: string;
  email: string;
  baseUrl: string;
}): Promise<Date> {
  const { rawToken, expiresAt } = await issueAuthToken(
    params.userId,
    "email_verification",
    VERIFY_TTL_MS
  );

  await getEmailProvider().sendAuthEmail({
    to: params.email,
    subject: "Verify your FEATHERS account email",
    kind: "email_verification",
    actionUrl: `${params.baseUrl}/account?verifyToken=${encodeURIComponent(rawToken)}`,
    token: rawToken,
    expiresAt: expiresAt.toISOString(),
  });

  return expiresAt;
}

export async function verifyCustomerEmailToken(
  token: string
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  await ensureDbReady();
  const db = getDb();

  const consumed = await consumeAuthToken(token, "email_verification");
  if (!consumed) {
    return { ok: false, error: "Verification token is invalid or has expired." };
  }

  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      role: schema.users.role,
      isActive: schema.users.isActive,
      emailVerifiedAt: schema.users.emailVerifiedAt,
    })
    .from(schema.users)
    .where(eq(schema.users.id, consumed.userId))
    .limit(1);

  if (!user || !user.isActive || user.role !== "customer") {
    return { ok: false, error: "Account not eligible for verification." };
  }

  const verifiedAt = user.emailVerifiedAt ?? new Date();
  await db
    .update(schema.users)
    .set({ emailVerifiedAt: verifiedAt, updatedAt: new Date() })
    .where(eq(schema.users.id, user.id));

  await recordAuditLog({
    actor: { id: user.id, email: user.email, role: user.role },
    action: "customer.email_verified",
    entityType: "user",
    entityId: user.id,
  });

  return { ok: true, email: user.email };
}
