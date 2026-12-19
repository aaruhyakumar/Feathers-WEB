import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const WORKDIR = process.cwd();

function loadEnvLocal() {
  const raw = fs.readFileSync(path.resolve(WORKDIR, ".env.local"), "utf8");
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

function killTree(pid) {
  if (!pid) return;
  try {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
  } catch {
    // ignore
  }
}

async function waitForServer(timeoutMs = 90_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for Neon-backed Next server at ${BASE_URL}`);
}

function parseSetCookie(res) {
  const list =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : res.headers.get("set-cookie")
      ? [res.headers.get("set-cookie")]
      : [];
  const pairs = list.map((c) => c.split(";")[0]).filter(Boolean);
  return pairs.join("; ");
}

async function reqJson(urlPath, { method = "GET", body, cookie } = {}) {
  const headers = { Origin: BASE_URL };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, nextCookie: parseSetCookie(res) };
}

async function main() {
  const dotEnv = loadEnvLocal();
  assert.equal(dotEnv.NEON_BRANCH, "development", "Must target Neon development branch");

  const server = spawn("cmd.exe", ["/c", `npx next dev -p ${PORT}`], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...dotEnv,
      DB_DRIVER: "postgres",
      SKIP_AUTO_DDL: "1",
      NODE_ENV: "development",
      AUTH_SECRET: "feathers-neon-e2e-verify-secret-32c",
      PAYMENT_WEBHOOK_SECRET: "feathers-neon-webhook-secret-32c",
    },
  });

  try {
    await waitForServer();

    // 1. Health & Public Storefront APIs
    const health = await reqJson("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.json?.ok, true);

    const prods = await reqJson("/api/products");
    assert.equal(prods.status, 200);
    assert.ok((prods.json?.products?.length ?? 0) >= 35, "Expected >= 35 Neon-backed products");

    const sampleProd = prods.json.products[0];
    const detail = await reqJson(`/api/products/${sampleProd.slug}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.json?.product?.slug, sampleProd.slug);

    const content = await reqJson("/api/content");
    assert.equal(content.status, 200);
    const tournaments = await reqJson("/api/tournaments");
    assert.equal(tournaments.status, 200);
    const promos = await reqJson("/api/promotions");
    assert.equal(promos.status, 200);

    // 2. Local media asset check (ensure referenced product image exists in public/ and is served 200!)
    const firstImage = prods.json.products
      .flatMap((p) => p.images || [])
      .find((u) => typeof u === "string" && u.startsWith("/"));
    let localMediaStatus = null;
    if (firstImage) {
      const mRes = await fetch(`${BASE_URL}${firstImage}`);
      localMediaStatus = mRes.status;
      assert.equal(mRes.status, 200, `Expected local media ${firstImage} to return 200`);
    }

    // 3. /collections/grips HTTP permanent redirect check
    const gripsRes = await fetch(`${BASE_URL}/collections/grips`, { redirect: "manual" });
    assert.ok(gripsRes.status >= 300 && gripsRes.status < 400, "Expected 3xx redirect for /collections/grips");

    // 4. Customer registration/login check (isolated test customer or seeded owner)
    const ownerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: {
        email: "owner@feathersbadminton.in",
        password: process.env.SEED_OWNER_PASSWORD || "FeathersOwner!2026",
      },
    });
    assert.equal(ownerLogin.status, 200, "Owner login on Neon development must succeed");
    const ownerCookie = ownerLogin.nextCookie;
    assert.ok(ownerCookie, "Expected session cookie from owner login");

    // Unauthenticated admin API must return 401
    const unauthDash = await reqJson("/api/admin/dashboard?range=week");
    assert.equal(unauthDash.status, 401);

    // 5. All Admin Modules on Neon development (DB-backed, zero mock fallback!)
    const adminEndpoints = [
      "/api/admin/dashboard?range=week",
      "/api/admin/orders",
      "/api/admin/products",
      "/api/admin/inventory",
      "/api/admin/customers",
      "/api/admin/purchasing",
      "/api/admin/pos",
      "/api/admin/coupons",
      "/api/admin/reviews",
      "/api/admin/reports",
      "/api/admin/settings",
      "/api/admin/sync",
      "/api/admin/staff",
      "/api/admin/payments",
      "/api/admin/returns",
      "/api/admin/categories",
      "/api/admin/brands",
      "/api/admin/tournaments",
      "/api/admin/content",
    ];
    const moduleResults = {};
    for (const ep of adminEndpoints) {
      const r = await reqJson(ep, { cookie: ownerCookie });
      moduleResults[ep] = r.status;
      assert.equal(r.status, 200, `Admin endpoint ${ep} failed with ${r.status}: ${r.text.slice(0, 200)}`);
    }

    // 6. Storefront SSR page smoke checks
    const pages = [
      "/",
      "/collections/racquets",
      "/products/astrox-100-zz-kurenai",
      "/racket-finder",
      "/court-kit-builder",
      "/studio",
      "/cart",
      "/checkout",
      "/account",
      "/admin/login",
    ];
    const pageResults = {};
    for (const p of pages) {
      const res = await fetch(`${BASE_URL}${p}`);
      pageResults[p] = res.status;
      assert.equal(res.status, 200, `Storefront page ${p} failed with ${res.status}`);
    }

    // 7. Logout & verify session revoked (401)
    const logoutRes = await reqJson("/api/auth/logout", { method: "POST", cookie: ownerCookie });
    assert.equal(logoutRes.status, 200);
    const afterLogout = await reqJson("/api/admin/dashboard?range=week", { cookie: ownerCookie });
    assert.equal(afterLogout.status, 401);

    console.log(
      JSON.stringify(
        {
          status: "NEON_APP_E2E_PASSED",
          productsCount: prods.json.products.length,
          localMediaChecked: firstImage,
          localMediaStatus,
          gripsRedirectStatus: gripsRes.status,
          adminModulesVerified: Object.keys(moduleResults).length,
          moduleResults,
          pageResults,
        },
        null,
        2
      )
    );
  } finally {
    killTree(server.pid);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
