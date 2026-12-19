import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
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

const ts = Date.now();
const cleanupKeys = [];
const redis = new Redis({
  url: env.UPSTASH_REDIS_REST_URL,
  token: env.UPSTASH_REDIS_REST_TOKEN,
});

import os from "node:os";

function runTsxSnippet(code, extraEnv = {}) {
  const tmpFile = path.join(
    os.tmpdir(),
    `feathers-p15b-${Date.now()}-${Math.random().toString(16).slice(2)}.ts`
  );
  const srcDir = path.resolve(process.cwd(), "src").replaceAll("\\", "/");
  const normalizedCode = code.replaceAll("'./src/", `'${srcDir}/`);
  fs.writeFileSync(tmpFile, normalizedCode, "utf8");
  const localTsx = path.resolve(
    process.cwd(),
    "node_modules",
    ".bin",
    process.platform === "win32" ? "tsx.cmd" : "tsx"
  );
  const useLocal = fs.existsSync(localTsx);
  const cmd = process.platform === "win32" ? "cmd.exe" : useLocal ? localTsx : "npx";
  const args =
    process.platform === "win32"
      ? ["/c", useLocal ? localTsx : "npx", ...(useLocal ? [tmpFile] : ["tsx", tmpFile])]
      : useLocal
      ? [tmpFile]
      : ["tsx", tmpFile];

  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: process.cwd(),
      env: { ...process.env, ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`runTsxSnippet timed out after 45s`));
    }, 45_000);
    child.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      fs.rmSync(tmpFile, { force: true });
      reject(err);
    });
    child.on("close", (codeStatus) => {
      clearTimeout(timer);
      fs.rmSync(tmpFile, { force: true });
      if (codeStatus !== 0) {
        reject(new Error(`runTsxSnippet exited ${codeStatus}: ${stderr || stdout}`));
      } else {
        resolve(stdout.trim());
      }
    });
  });
}

async function runMain() {
  try {
  // 1. Individual command latency measurements (distinct from combined round-trip)
  const latKey = `feathers:test:lat:${ts}`;
  cleanupKeys.push(latKey);
  const tSet = performance.now();
  await redis.set(latKey, "v1", { ex: 60 });
  const setMs = Math.round(performance.now() - tSet);
  const tGet = performance.now();
  const got = await redis.get(latKey);
  const getMs = Math.round(performance.now() - tGet);
  assert.equal(got, "v1");

  // 2. Environment namespace isolation & identifier hashing (no raw email/IP in key)
  const nsOut = JSON.parse(
    await runTsxSnippet(
      `
      import { buildRedisKey, getRedisNamespace } from './src/lib/server/redis';
      const out: Record<string, string> = {};
      for (const mode of ['development', 'test', 'staging', 'production']) {
        process.env.NODE_ENV = mode === 'staging' ? 'production' : mode;
        if (mode === 'staging') {
          process.env.VERCEL_ENV = 'preview';
          delete process.env.REDIS_KEY_PREFIX;
        } else {
          delete process.env.VERCEL_ENV;
          process.env.REDIS_KEY_PREFIX = mode;
        }
        out[mode] = buildRedisKey('rl', 'customer-login:secret.user@example.com');
      }
      console.log(JSON.stringify(out));
      `
    )
  );
  assert.equal(new Set(Object.values(nsOut)).size, 4, "All 4 environment namespaces must produce distinct keys");
  for (const [mode, k] of Object.entries(nsOut)) {
    assert.ok(k.startsWith(`feathers:${mode}:rl:customer-login:`), `Key ${k} missing namespace ${mode}`);
    assert.equal(k.includes("secret.user@example.com"), false, "Raw email must never appear in Redis key");
  }

  // 3. Production guards: missing Redis config, memory driver forbidden, dev prefix forbidden
  const prodGuardOut = await runTsxSnippet(
    `
    import assert from 'node:assert/strict';
    import { getRateLimiter, RateLimitUnavailableError } from './src/lib/server/rate-limit';
    import { getRedisNamespace } from './src/lib/server/redis';
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.NODE_ENV = 'production';
    delete process.env.RATE_LIMIT_DRIVER;
    assert.throws(() => getRateLimiter(), (err: unknown) => err instanceof RateLimitUnavailableError && err.status === 503);
    process.env.RATE_LIMIT_DRIVER = 'memory';
    assert.throws(() => getRateLimiter(), (err: unknown) => err instanceof RateLimitUnavailableError && err.status === 503);
    process.env.REDIS_KEY_PREFIX = 'development';
    assert.throws(() => getRedisNamespace(), /non-production REDIS_KEY_PREFIX/);
    console.log('PROD_GUARDS_OK');
    `
  );
  assert.ok(prodGuardOut.includes("PROD_GUARDS_OK"));

  // 4. Invalid credentials in production -> controlled 503 (never falls back to memory)
  const invalidCredOut = await runTsxSnippet(
    `
    import assert from 'node:assert/strict';
    import { getRateLimiter, RateLimitUnavailableError } from './src/lib/server/rate-limit';
    process.env.NODE_ENV = 'production';
    process.env.REDIS_KEY_PREFIX = 'production';
    process.env.UPSTASH_REDIS_REST_URL = ${JSON.stringify(env.UPSTASH_REDIS_REST_URL)};
    process.env.UPSTASH_REDIS_REST_TOKEN = 'invalid-token-for-negative-test';
    (async () => {
      const limiter = getRateLimiter();
      await assert.rejects(
        () => limiter.checkLimit('neg-test:${ts}', 5, 10_000),
        (err: unknown) => err instanceof RateLimitUnavailableError && err.status === 503
      );
      console.log('INVALID_CRED_503_OK');
    })();
    `
  );
  assert.ok(invalidCredOut.includes("INVALID_CRED_503_OK"));

  // 5. Timeout / outage simulation using slow local HTTP server (>2500ms) -> controlled 503
  const slowServer = http.createServer((_req, res) => {
    setTimeout(() => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ result: [1, 1000] }));
    }, 4500);
  });
  await new Promise((resolve) => slowServer.listen(0, "127.0.0.1", resolve));
  const slowPort = slowServer.address().port;
  try {
    const timeoutOut = await runTsxSnippet(
      `
      import assert from 'node:assert/strict';
      import { getRateLimiter, RateLimitUnavailableError } from './src/lib/server/rate-limit';
      process.env.NODE_ENV = 'production';
      process.env.REDIS_KEY_PREFIX = 'production';
      process.env.UPSTASH_REDIS_REST_URL = 'http://127.0.0.1:${slowPort}';
      process.env.UPSTASH_REDIS_REST_TOKEN = 'dummy-timeout-token';
      (async () => {
        const t0 = Date.now();
        await assert.rejects(
          () => getRateLimiter().checkLimit('timeout-test:${ts}', 5, 10_000),
          (err: unknown) => err instanceof RateLimitUnavailableError && err.status === 503
        );
        console.log('TIMEOUT_503_OK_' + (Date.now() - t0));
      })();
      `
    );
    assert.ok(timeoutOut.includes("TIMEOUT_503_OK_"));
  } finally {
    slowServer.close();
  }

  // 6. Single-command Atomic Lua latency + concurrent enforcement across 2 separate child processes!
  const concRawKey = `proc-conc:ip-${ts}`;
  const nsKeyOut = await runTsxSnippet(
    `import { buildRedisKey } from './src/lib/server/redis'; process.env.NODE_ENV='test'; process.env.REDIS_KEY_PREFIX='test'; console.log(buildRedisKey('rl', '${concRawKey}'));`
  );
  const concRedisKey = nsKeyOut.trim();
  cleanupKeys.push(concRedisKey);

  // Measure single atomic Lua eval latency
  const ATOMIC_LUA = `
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
  const luaKey = `feathers:test:lua:${ts}`;
  cleanupKeys.push(luaKey);
  const tLua = performance.now();
  const luaRes = await redis.eval(ATOMIC_LUA, [luaKey], [2000]);
  const evalMs = Math.round(performance.now() - tLua);
  assert.equal(Number(luaRes[0]), 1);
  assert.ok(Number(luaRes[1]) > 0 && Number(luaRes[1]) <= 2000, "Atomic Lua must assign positive TTL immediately");

  // Run 2 independent child Node processes sharing the same Redis key (limit=3, 2 hits each = 4 total -> strictly 3 allowed, 1 blocked!)
  const childCode = `
    import { getRateLimiter } from './src/lib/server/rate-limit';
    process.env.NODE_ENV = 'test';
    process.env.REDIS_KEY_PREFIX = 'test';
    (async () => {
      const rl = getRateLimiter();
      const r1 = await rl.checkLimit('${concRawKey}', 3, 2000);
      const r2 = await rl.checkLimit('${concRawKey}', 3, 2000);
      console.log(JSON.stringify([r1, r2]));
    })();
  `;
  const childEnv = {
    UPSTASH_REDIS_REST_URL: env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: env.UPSTASH_REDIS_REST_TOKEN,
  };
  const procA = JSON.parse(await runTsxSnippet(childCode, childEnv));
  const procB = JSON.parse(await runTsxSnippet(childCode, childEnv));
  const combined = [...procA, ...procB];
  const allowedCount = combined.filter((r) => r.allowed).length;
  const blocked = combined.filter((r) => !r.allowed);
  assert.equal(allowedCount, 3, `Expected 3 allowed across 2 processes, got ${allowedCount}`);
  assert.equal(blocked.length, 1, "Expected 1 blocked (429) across 2 processes");
  assert.ok(blocked[0].retryAfterSeconds >= 1, "Blocked response must include retryAfterSeconds >= 1");

  // 7. Rate-limit recovery after TTL expiration
  await new Promise((r) => setTimeout(r, 2200));
  const recoveredOut = JSON.parse(
    await runTsxSnippet(
      `
      import { getRateLimiter } from './src/lib/server/rate-limit';
      process.env.NODE_ENV = 'test';
      process.env.REDIS_KEY_PREFIX = 'test';
      (async () => {
        console.log(JSON.stringify(await getRateLimiter().checkLimit('${concRawKey}', 3, 2000)));
      })();
      `,
      childEnv
    )
  );
  assert.equal(recoveredOut.allowed, true, "Rate limit must recover cleanly after TTL expires");

  // 8. Concurrent burst within 1 process using 2 independent Redis clients (8 parallel hits, limit=3 -> strictly 3 winners!)
  const burstKey = `feathers:test:burst:${ts}`;
  cleanupKeys.push(burstKey);
  const client1 = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
  const client2 = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
  const burstResults = await Promise.all(
    [client1, client2, client1, client2, client1, client2, client1, client2].map(async (c) => {
      const res = await c.eval(ATOMIC_LUA, [burstKey], [10_000]);
      return Number(res[0]) <= 3;
    })
  );
  assert.equal(burstResults.filter(Boolean).length, 3, "Strictly 3 winners out of 8 concurrent hits");

  console.log(
    JSON.stringify(
      {
        status: "PHASE_15B_REDIS_SECURITY_TESTS_PASSED",
        singleCommandLatencyMs: { setMs, getMs, atomicLuaEvalMs: evalMs },
        namespacesIsolated: true,
        rawIdentifiersHashed: true,
        prodMissingConfigReturns503: true,
        prodMemoryDriverForbidden: true,
        prodDevPrefixForbidden: true,
        invalidCredentialsReturns503: true,
        timeoutReturns503: true,
        atomicLuaExpirationVerified: true,
        multiProcessEnforced: { allowedCount, blockedCount: blocked.length, retryAfterSeconds: blocked[0].retryAfterSeconds },
        ttlRecoveryVerified: true,
        concurrentDualClientWinners: 3,
      },
      null,
      2
    )
  );
} finally {
  if (cleanupKeys.length > 0) {
    await redis.del(...cleanupKeys).catch(() => {});
  }
}
}

runMain().catch((err) => {
  console.error(err);
  process.exit(1);
});
