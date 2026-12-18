/**
 * Rate-limiter abstraction compatible with future Upstash Redis integration.
 * Uses a bounded sliding-window in-memory store for local/single-node runtime.
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  checkLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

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

    if (store.size > MAX_TRACKED_KEYS) {
      for (const [entryKey, timestamps] of store.entries()) {
        const fresh = timestamps.filter((ts) => now - ts < windowMs);
        if (fresh.length === 0) store.delete(entryKey);
        else store.set(entryKey, fresh);
      }
    }

    const active = (store.get(key) ?? []).filter((ts) => now - ts < windowMs);
    const oldest = active[0] ?? now;
    const resetAt = oldest + windowMs;

    if (active.length >= limit) {
      store.set(key, active);
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt,
      };
    }

    active.push(now);
    store.set(key, active);
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - active.length),
      resetAt,
    };
  }
}

const defaultLimiter: RateLimiter = new InMemorySlidingWindowRateLimiter();

export function getRateLimiter(): RateLimiter {
  // Future Phase: Swap in UpstashRatelimiter when UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN are configured.
  return defaultLimiter;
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
