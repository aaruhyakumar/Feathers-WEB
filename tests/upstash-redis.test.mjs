import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";

function loadEnvLocal() {
  const raw = fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[m[1]] = val;
  }
  return env;
}

const env = loadEnvLocal();
assert.ok(env.UPSTASH_REDIS_REST_URL, "UPSTASH_REDIS_REST_URL missing from .env.local");
assert.ok(env.UPSTASH_REDIS_REST_TOKEN, "UPSTASH_REDIS_REST_TOKEN missing from .env.local");

const redis = new Redis({
  url: env.UPSTASH_REDIS_REST_URL,
  token: env.UPSTASH_REDIS_REST_TOKEN,
});

const ts = Date.now();
const smokeKey = `feathers:smoke:${ts}`;
const rlKey = `feathers:rl:test:${ts}`;

try {
  // 1. Round-trip SET / GET latency test
  const t0 = performance.now();
  await redis.set(smokeKey, "bar", { ex: 60 });
  const val = await redis.get(smokeKey);
  const roundTripMs = Math.round(performance.now() - t0);
  assert.equal(val, "bar");

  // 2. Atomic INCR + PEXPIRE rate-limit test (limit=3)
  const counts = [];
  for (let i = 0; i < 4; i++) {
    const c = await redis.incr(rlKey);
    if (c === 1) await redis.pexpire(rlKey, 30_000);
    counts.push(c);
  }
  assert.deepEqual(counts, [1, 2, 3, 4]);
  const allowed = counts.map((c) => c <= 3);
  assert.deepEqual(allowed, [true, true, true, false]);

  console.log(
    JSON.stringify({
      status: "UPSTASH_REDIS_TESTS_PASSED",
      setGetRoundTripMs: roundTripMs,
      valueVerified: true,
      rateLimitSequence: counts,
      rateLimitAllowed: allowed,
    })
  );
} finally {
  await redis.del(smokeKey, rlKey).catch(() => {});
}
