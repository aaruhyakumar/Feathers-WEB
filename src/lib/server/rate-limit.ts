/**
 * Distributed rate-limiter backed by Upstash Redis using a single atomic Lua script
 * (INCR + conditional PEXPIRE + PTTL) with environment-isolated, hashed keys.
 *
 * Security policy:
 * - Production strictly requires Upstash Redis and fails closed (503) if unavailable.
 * - In-memory fallback is permitted ONLY in explicit non-production/test environments
 *   when Redis is not configured.
 */

import { buildRedisKey, getUpstashRedis } from "@/lib/server/redis";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  checkLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

export class RateLimitUnavailableError extends Error {
  readonly status = 503;
  readonly code = "RATE_LIMIT_UNAVAILABLE";
  readonly retryAfterSeconds = 5;

  constructor(message = "Security rate-limiting service is temporarily unavailable. Please try again shortly.") {
    super(message);
    this.name = "RateLimitUnavailableError";
  }
}

export function getRetryAfterSeconds(resetAt: number, now = Date.now()): number {
  return Math.max(1, Math.ceil((resetAt - now) / 1000));
}

const ATOMIC_FIXED_WINDOW_LUA = `
local key = KEYS[1]
local windowMs = tonumber(ARGV[1])
local current = redis.call('INCR', key)
local ttl = redis.call('PTTL', key)
if current == 1 or ttl < 0 then
  redis.call('PEXPIRE', key, windowMs)
  ttl = windowMs
end
return {current, ttl}
`;

const MAX_TRACKED_KEYS = 2000;
const g = globalThis as unknown as {
  __feathersRateWindows?: Map<string, number[]>;
};

function getRateMap(): Map<string, number[]> {
  if (!g.__feathersRateWindows) {
    g.__feathersRateWindows = new Map();
  }
  return g.__feathersRateWindows;
}

class InMemorySlidingWindowRateLimiter implements RateLimiter {
  async checkLimit(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    const store = getRateMap();
    const now = Date.now();
    const namespaced = buildRedisKey("rl", key);

    if (store.size > MAX_TRACKED_KEYS) {
      for (const [entryKey, timestamps] of store.entries()) {
        const fresh = timestamps.filter((ts) => now - ts < windowMs);
        if (fresh.length === 0) store.delete(entryKey);
        else store.set(entryKey, fresh);
      }
    }

    const active = (store.get(namespaced) ?? []).filter((ts) => now - ts < windowMs);
    const oldest = active[0] ?? now;
    const resetAt = oldest + windowMs;

    if (active.length >= limit) {
      store.set(namespaced, active);
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt,
        retryAfterSeconds: getRetryAfterSeconds(resetAt, now),
      };
    }

    active.push(now);
    store.set(namespaced, active);
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - active.length),
      resetAt,
      retryAfterSeconds: 0,
    };
  }
}

const REDIS_EVAL_TIMEOUT_MS = 2_500;

function withRedisTimeout<T>(promise: Promise<T>, ms = REDIS_EVAL_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("REDIS_TIMEOUT")), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

class UpstashRedisRateLimiter implements RateLimiter {
  async checkLimit(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    const redis = getUpstashRedis();
    if (!redis) {
      throw new RateLimitUnavailableError();
    }

    const now = Date.now();
    const namespacedKey = buildRedisKey("rl", key);

    try {
      const raw = await withRedisTimeout(
        redis.eval<[number], [number, number]>(
          ATOMIC_FIXED_WINDOW_LUA,
          [namespacedKey],
          [Math.max(1000, Math.trunc(windowMs))]
        )
      );
      const count = Number(raw?.[0] ?? 0);
      const ttlMs = Math.max(1, Number(raw?.[1] ?? windowMs));
      const resetAt = now + ttlMs;
      const allowed = count <= limit;

      return {
        allowed,
        limit,
        remaining: Math.max(0, limit - count),
        resetAt,
        retryAfterSeconds: allowed ? 0 : getRetryAfterSeconds(resetAt, now),
      };
    } catch {
      console.error("[rate-limit] Distributed Redis rate limiter unavailable.");
      throw new RateLimitUnavailableError();
    }
  }
}

const memoryLimiter: RateLimiter = new InMemorySlidingWindowRateLimiter();
const upstashLimiter: RateLimiter = new UpstashRedisRateLimiter();

export function getRateLimiter(): RateLimiter {
  const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();
  const isProd = nodeEnv === "production";
  const explicitDriver = process.env.RATE_LIMIT_DRIVER?.trim().toLowerCase();

  if (isProd) {
    if (explicitDriver === "memory") {
      throw new RateLimitUnavailableError(
        "In-memory rate limiting is forbidden in production."
      );
    }
    if (!getUpstashRedis()) {
      throw new RateLimitUnavailableError();
    }
    return upstashLimiter;
  }

  if (explicitDriver === "memory") {
    return memoryLimiter;
  }

  if (getUpstashRedis()) {
    return upstashLimiter;
  }

  return memoryLimiter;
}

export const AUTH_RATE_LIMITS = {
  customerLogin: { limit: 15, windowMs: 60_000 },
  customerRegister: { limit: 10, windowMs: 60_000 },
  adminLogin: { limit: 25, windowMs: 60_000 },
  passwordResetRequest: { limit: 6, windowMs: 60_000 },
  emailVerificationRequest: { limit: 6, windowMs: 60_000 },
  checkoutAttempt: { limit: 20, windowMs: 60_000 },
  couponValidate: { limit: 30, windowMs: 60_000 },
  orderTrack: { limit: 30, windowMs: 60_000 },
  customerCancel: { limit: 15, windowMs: 60_000 },
} as const;

