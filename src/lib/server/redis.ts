import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

const g = globalThis as unknown as {
  __feathersUpstashRedis?: Redis | null;
  __feathersUpstashRedisFingerprint?: string | null;
};

/**
 * Resolves an explicit environment-isolated Redis key namespace:
 * feathers:<namespace>:<category>:<identifier>
 * Prevents production from accidentally sharing development/test namespaces.
 */
export function getRedisNamespace(): string {
  const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();
  const vercelEnv = process.env.VERCEL_ENV?.trim().toLowerCase();
  const explicitPrefix = process.env.REDIS_KEY_PREFIX?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");

  if (nodeEnv === "production") {
    if (
      explicitPrefix &&
      ["dev", "development", "test", "testing", "local"].includes(explicitPrefix)
    ) {
      throw new Error(
        `CRITICAL: Production cannot use non-production REDIS_KEY_PREFIX="${explicitPrefix}".`
      );
    }
    if (explicitPrefix) return explicitPrefix;
    if (vercelEnv === "preview") return "staging";
    return "production";
  }

  if (explicitPrefix) return explicitPrefix;
  if (vercelEnv === "preview") return "staging";
  if (nodeEnv === "test") return "test";
  return "development";
}

/**
 * One-way SHA-256 truncation so raw emails, phones, or IP addresses
 * are never stored in plain text inside Redis keys.
 */
export function hashRedisIdentifier(raw: string): string {
  return createHash("sha256").update(raw.trim().toLowerCase()).digest("hex").slice(0, 24);
}

/**
 * Builds a namespaced, privacy-safe Redis key.
 * Preserves the first colon segment as the operational bucket name and hashes the remainder.
 */
export function buildRedisKey(category: string, rawKey: string): string {
  const ns = getRedisNamespace();
  const safeCat = category.replace(/[^a-z0-9_-]/gi, "").toLowerCase() || "gen";
  const sepIdx = rawKey.indexOf(":");
  if (sepIdx > 0) {
    const bucket = rawKey
      .slice(0, sepIdx)
      .replace(/[^a-z0-9_-]/gi, "")
      .toLowerCase();
    const idPart = rawKey.slice(sepIdx + 1);
    return `feathers:${ns}:${safeCat}:${bucket}:${hashRedisIdentifier(idPart)}`;
  }
  return `feathers:${ns}:${safeCat}:${hashRedisIdentifier(rawKey)}`;
}

/**
 * Returns a shared server-only Upstash Redis client with bounded timeout and retry.
 * Reads credentials strictly from process.env; returns null when unconfigured.
 */
export function getUpstashRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  const fingerprint = createHash("sha256")
    .update(`${url}|${token}`)
    .digest("hex")
    .slice(0, 16);

  if (!g.__feathersUpstashRedis || g.__feathersUpstashRedisFingerprint !== fingerprint) {
    g.__feathersUpstashRedis = new Redis({
      url,
      token,
      retry: {
        retries: 1,
        backoff: (retryCount) => retryCount * 100,
      },
    });
    g.__feathersUpstashRedisFingerprint = fingerprint;
  }

  return g.__feathersUpstashRedis;
}
