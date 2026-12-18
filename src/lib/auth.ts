import { createHash, randomBytes } from "crypto";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { ADMIN_SESSION_CONFIG, type AdminRole } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import { getDb, schema } from "@/db";
import type { AuthTokenPurpose, UserRole } from "@/db/schema";
import { getRuntimeSecretKey } from "@/lib/server/secret";

export const SESSION_COOKIE_NAME = "feathers_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const LAST_ACTIVITY_TOUCH_MS = 15_000;

export const ADMIN_ROLES: readonly AdminRole[] = [
  "owner",
  "manager",
  "staff",
  "viewer",
];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  isActive: boolean;
  twoFactorEnabled?: boolean;
  emailVerifiedAt?: string | null;
  lastLoginAt?: string | null;
}

export interface SessionRecord {
  sessionId: string;
  tokenHash: string;
  expiresAt: Date;
  lastActivityAt: Date;
  user: AuthUser;
}

export function getJwtSecretKey(): Uint8Array {
  return getRuntimeSecretKey();
}

export function isAdminRole(role: string | undefined): role is AdminRole {
  return Boolean(role && (ADMIN_ROLES as readonly string[]).includes(role));
}

export const PERMISSIONS = {
  canManageProducts: (role: UserRole) =>
    role === "owner" || role === "manager",
  canEditPrices: (role: UserRole) => role === "owner" || role === "manager",
  canEditStock: (role: UserRole) =>
    role === "owner" || role === "manager" || role === "staff",
  canManageOrders: (role: UserRole) =>
    role === "owner" || role === "manager" || role === "staff",
  canEditSettings: (role: UserRole) => role === "owner",
  canViewAuditLogs: (role: UserRole) =>
    role === "owner" || role === "manager",
};

export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function isHttpsRequest(request: NextRequest): boolean {
  return (
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:"
  );
}

export function setAuthSessionCookie(
  response: NextResponse,
  request: NextRequest,
  cookieValue: string,
  expiresAt: Date
): void {
  response.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    expires: expiresAt,
  });
}

export function clearAuthSessionCookie(
  response: NextResponse,
  request: NextRequest
): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0,
  });
}

export async function createUserSession(
  user: Pick<AuthUser, "id" | "name" | "email" | "role" | "isActive">,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ cookieValue: string; expiresAt: Date; sessionId: string; tokenHash: string }> {
  await ensureDbReady();
  const db = getDb();

  // Session fixation prevention: revoke any pre-existing session from incoming cookie.
  await revokeCurrentSession();

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

  const [createdSession] = await db
    .insert(schema.sessions)
    .values({
      userId: user.id,
      tokenHash,
      expiresAt,
      lastActivityAt: now,
      revokedAt: null,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent?.slice(0, 250) ?? null,
    })
    .returning({ id: schema.sessions.id });

  const cookieValue = await new SignJWT({
    sub: user.id,
    role: user.role,
    jti: rawToken,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getJwtSecretKey());

  return {
    cookieValue,
    expiresAt,
    sessionId: createdSession.id,
    tokenHash,
  };
}

export async function revokeSessionByTokenHash(tokenHash: string): Promise<void> {
  await ensureDbReady();
  const db = getDb();
  await db
    .update(schema.sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.sessions.tokenHash, tokenHash), isNull(schema.sessions.revokedAt)));
}

export async function revokeUserSessions(
  userId: string,
  exceptTokenHash?: string
): Promise<void> {
  await ensureDbReady();
  const db = getDb();
  const condition = exceptTokenHash
    ? and(
        eq(schema.sessions.userId, userId),
        isNull(schema.sessions.revokedAt),
        ne(schema.sessions.tokenHash, exceptTokenHash)
      )
    : and(eq(schema.sessions.userId, userId), isNull(schema.sessions.revokedAt));

  await db
    .update(schema.sessions)
    .set({ revokedAt: new Date() })
    .where(condition);
}

export async function revokeCurrentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    const rawToken = typeof payload.jti === "string" ? payload.jti : null;
    if (rawToken) {
      await revokeSessionByTokenHash(hashToken(rawToken));
      return typeof payload.sub === "string" ? payload.sub : null;
    }
  } catch {
    // Ignore invalid/expired tokens during logout or rotation
  }
  return null;
}

export async function getCurrentSessionRecord(): Promise<SessionRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    const rawToken = typeof payload.jti === "string" ? payload.jti : null;
    const userId = typeof payload.sub === "string" ? payload.sub : null;
    if (!rawToken || !userId) return null;

    await ensureDbReady();
    const db = getDb();
    const now = new Date();
    const tokenHash = hashToken(rawToken);

    const rows = await db
      .select({
        sessionId: schema.sessions.id,
        expiresAt: schema.sessions.expiresAt,
        lastActivityAt: schema.sessions.lastActivityAt,
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        role: schema.users.role,
        isActive: schema.users.isActive,
        twoFactorEnabled: schema.users.twoFactorEnabled,
        emailVerifiedAt: schema.users.emailVerifiedAt,
        lastLoginAt: schema.users.lastLoginAt,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
      .where(
        and(
          eq(schema.sessions.tokenHash, tokenHash),
          eq(schema.users.id, userId),
          isNull(schema.sessions.revokedAt),
          gt(schema.sessions.expiresAt, now)
        )
      )
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    if (!row.isActive) {
      await revokeSessionByTokenHash(tokenHash);
      return null;
    }

    if (isAdminRole(row.role)) {
      const idleMs = now.getTime() - row.lastActivityAt.getTime();
      if (idleMs > ADMIN_SESSION_CONFIG.inactivityTimeoutMs) {
        await revokeSessionByTokenHash(tokenHash);
        return null;
      }
      if (idleMs > LAST_ACTIVITY_TOUCH_MS) {
        await db
          .update(schema.sessions)
          .set({ lastActivityAt: now })
          .where(eq(schema.sessions.id, row.sessionId));
      }
    }

    return {
      sessionId: row.sessionId,
      tokenHash,
      expiresAt: row.expiresAt,
      lastActivityAt: row.lastActivityAt,
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        role: row.role,
        isActive: row.isActive,
        twoFactorEnabled: row.twoFactorEnabled,
        emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
        lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
      },
    };
  } catch {
    return null;
  }
}

export async function getCurrentSessionUser(): Promise<AuthUser | null> {
  const rec = await getCurrentSessionRecord();
  return rec?.user ?? null;
}

export async function requireAdminUser(): Promise<AuthUser | null> {
  const user = await getCurrentSessionUser();
  if (!user || !isAdminRole(user.role)) return null;
  return user;
}

/**
 * Generates and stores a single-use cryptographic token hash in `auth_tokens`.
 * Any prior unused tokens for the same user + purpose are invalidated immediately.
 */
export async function issueAuthToken(
  userId: string,
  purpose: AuthTokenPurpose,
  ttlMs: number
): Promise<{ rawToken: string; expiresAt: Date }> {
  await ensureDbReady();
  const db = getDb();
  const now = new Date();

  await db
    .update(schema.authTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(schema.authTokens.userId, userId),
        eq(schema.authTokens.purpose, purpose),
        isNull(schema.authTokens.consumedAt)
      )
    );

  const rawToken = randomBytes(32).toString("hex");
  const expiresAt = new Date(now.getTime() + ttlMs);

  await db.insert(schema.authTokens).values({
    userId,
    purpose,
    tokenHash: hashToken(rawToken),
    expiresAt,
    consumedAt: null,
  });

  return { rawToken, expiresAt };
}

/**
 * Atomically verifies and consumes a single-use unexpired token.
 */
export async function consumeAuthToken(
  rawToken: string,
  purpose: AuthTokenPurpose
): Promise<{ userId: string } | null> {
  const clean = rawToken.trim();
  if (clean.length < 32) return null;

  await ensureDbReady();
  const db = getDb();
  const now = new Date();

  const updated = await db
    .update(schema.authTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(schema.authTokens.tokenHash, hashToken(clean)),
        eq(schema.authTokens.purpose, purpose),
        isNull(schema.authTokens.consumedAt),
        gt(schema.authTokens.expiresAt, now)
      )
    )
    .returning({ userId: schema.authTokens.userId });

  return updated[0] ? { userId: updated[0].userId } : null;
}
