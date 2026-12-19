import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  ROLE_PERMISSIONS,
  type AdminRole,
  type RolePermissionSet,
} from "@/config/admin";
import type { User } from "@/lib/api/types";
import {
  SESSION_COOKIE_NAME,
  getCurrentSessionRecord,
  isAdminRole,
  revokeCurrentSession,
} from "@/lib/auth";
import { getServerEnvConfig } from "@/lib/server/env-config";
import {
  AUTH_RATE_LIMITS,
  RateLimitUnavailableError,
  getRateLimiter,
} from "@/lib/server/rate-limit";
import { getRuntimeSecret } from "@/lib/server/secret";

export const ADMIN_COOKIE_NAME = SESSION_COOKIE_NAME;

const actorStorage = new AsyncLocalStorage<User>();
const g = globalThis as unknown as {
  __feathersGetServerActor?: () => User | null;
};
g.__feathersGetServerActor = () => actorStorage.getStore() ?? null;

export function runWithServerActor<T>(actor: User, fn: () => Promise<T>): Promise<T> {
  return actorStorage.run(actor, fn);
}

/**
 * Extracts best-effort client IP without trusting spoofable leftmost X-Forwarded-For values.
 */
export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "local";
}

/**
 * Verifies same-origin for CSRF protection on state-changing requests (POST/PUT/PATCH/DELETE).
 */
export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite.toLowerCase() === "cross-site") {
    return NextResponse.json(
      { error: "Forbidden: cross-site request rejected (CSRF check)." },
      { status: 403 }
    );
  }

  const origin = request.headers.get("origin");
  const reqHost = request.headers.get("host") || request.nextUrl.host;
  if (!origin) {
    const referer = request.headers.get("referer");
    if (referer && reqHost) {
      try {
        if (new URL(referer).host !== reqHost) {
          return NextResponse.json(
            { error: "Forbidden: cross-origin referer rejected (CSRF check)." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json({ error: "Invalid Referer header." }, { status: 403 });
      }
    }
    return null;
  }
  try {
    const originHost = new URL(origin).host;
    if (reqHost && originHost !== reqHost) {
      return NextResponse.json(
        { error: "Forbidden: cross-origin request rejected (CSRF check)." },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid Origin header." }, { status: 403 });
  }
  return null;
}

/**
 * Prevents unmigrated mock-backed admin routes from serving synthetic data in production.
 */
export function assertMockRouteAllowed(): NextResponse | null {
  const env = getServerEnvConfig();
  if (env.isProduction || !env.mockAllowed) {
    return NextResponse.json(
      { error: "Endpoint not yet migrated to the database backend for production." },
      { status: 501 }
    );
  }
  return null;
}

/**
 * Distributed rate-limit check returning a ready NextResponse on 429 (with Retry-After)
 * or 503 (when Redis is unavailable in fail-closed mode), or null when allowed.
 */
export async function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  message = "Too many requests. Please try again shortly."
): Promise<NextResponse | null> {
  try {
    const res = await getRateLimiter().checkLimit(key, limit, windowMs);
    if (!res.allowed) {
      return NextResponse.json(
        { error: message, retryAfterSeconds: res.retryAfterSeconds },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store, private",
            "Retry-After": String(res.retryAfterSeconds),
          },
        }
      );
    }
    return null;
  } catch (err) {
    if (err instanceof RateLimitUnavailableError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store, private",
            "Retry-After": String(err.retryAfterSeconds),
          },
        }
      );
    }
    throw err;
  }
}

/**
 * Sliding-window IP rate limit delegated to configured RateLimiter.
 */
export async function checkLoginIpRateLimit(
  ip: string,
  bucket = "admin-login"
): Promise<boolean> {
  const rule =
    bucket === "customer-register"
      ? AUTH_RATE_LIMITS.customerRegister
      : bucket === "customer-login"
      ? AUTH_RATE_LIMITS.customerLogin
      : AUTH_RATE_LIMITS.adminLogin;
  const res = await getRateLimiter().checkLimit(
    `${bucket}:${ip}`,
    rule.limit,
    rule.windowMs
  );
  return res.allowed;
}

export async function revokeServerSession(): Promise<string | null> {
  return revokeCurrentSession();
}

export async function getServerSessionUser(): Promise<{
  user: User;
  expiresAt: string;
  sessionTokenHash: string;
} | null> {
  const record = await getCurrentSessionRecord();
  if (!record || !isAdminRole(record.user.role) || !record.user.isActive) {
    return null;
  }

  const publicUser: User = {
    id: record.user.id,
    name: record.user.name,
    email: record.user.email,
    phone: record.user.phone ?? "",
    role: record.user.role as AdminRole,
    twoFactorEnabled: Boolean(record.user.twoFactorEnabled),
    isActive: record.user.isActive,
    lastLoginAt: record.user.lastLoginAt ?? null,
  };

  return {
    user: publicUser,
    expiresAt: record.expiresAt.toISOString(),
    sessionTokenHash: record.tokenHash,
  };
}

export async function requireAdminApi(
  request: NextRequest,
  requiredPerm?: keyof RolePermissionSet
): Promise<{ user: User; sessionTokenHash: string } | { errorResponse: NextResponse }> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    const csrfErr = assertSameOrigin(request);
    if (csrfErr) return { errorResponse: csrfErr };
  }

  const session = await getServerSessionUser();
  if (!session) {
    return {
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (requiredPerm) {
    const perms = ROLE_PERMISSIONS[session.user.role];
    if (!perms[requiredPerm]) {
      return {
        errorResponse: NextResponse.json(
          {
            error: `Forbidden: "${perms.label}" lacks permission (${String(requiredPerm)}).`,
          },
          { status: 403 }
        ),
      };
    }
  }

  return { user: session.user, sessionTokenHash: session.sessionTokenHash };
}

/**
 * Signed Invoice PDF URL token creation and timing-safe verification.
 */
export function signInvoicePdfUrl(invoiceId: string, ttlMs = 300_000): string {
  const exp = Date.now() + ttlMs;
  const sig = createHmac("sha256", getRuntimeSecret())
    .update(`${invoiceId}:${exp}`)
    .digest("hex");
  return `/api/admin/invoices/${encodeURIComponent(invoiceId)}/pdf?exp=${exp}&sig=${sig}`;
}

export function verifyInvoicePdfSignature(
  invoiceId: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = createHmac("sha256", getRuntimeSecret())
    .update(`${invoiceId}:${exp}`)
    .digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function parsePaginationQuery(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const filters: Record<string, string | undefined> = {};
  sp.forEach((v, k) => {
    if (!["page", "pageSize", "sort", "search"].includes(k)) {
      filters[k] = v;
    }
  });
  const rawPage = Number(sp.get("page") || 1);
  const rawSize = Number(sp.get("pageSize") || 20);
  return {
    page: Math.max(1, Number.isFinite(rawPage) ? Math.floor(rawPage) : 1),
    pageSize: Math.min(
      150,
      Math.max(1, Number.isFinite(rawSize) ? Math.floor(rawSize) : 20)
    ),
    sort: sp.get("sort") || undefined,
    search: (sp.get("search") || "").slice(0, 120) || undefined,
    filters,
  };
}
