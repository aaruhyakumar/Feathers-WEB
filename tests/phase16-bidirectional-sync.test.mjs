import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.resolve(process.cwd(), "package.json"));
const pg = require("pg");

const PORT = 3201;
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

function normalizeUrl(raw) {
  const u = new URL(raw);
  if (u.searchParams.get("sslmode") === "require") {
    u.searchParams.set("sslmode", "verify-full");
  }
  return u.toString();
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
  throw new Error(`Timed out waiting for Next server at ${BASE_URL}`);
}

function parseSetCookie(res) {
  const list =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : res.headers.get("set-cookie")
      ? [res.headers.get("set-cookie")]
      : [];
  return list.map((c) => c.split(";")[0]).filter(Boolean).join("; ");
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
  return { status: res.status, json, text, headers: res.headers, nextCookie: parseSetCookie(res) };
}

async function main() {
  const dotEnv = loadEnvLocal();
  assert.equal(dotEnv.NEON_BRANCH, "development", "Must target Neon development branch");

  const ts = String(Date.now());
  const slug = `p16-sync-racket-${ts}`;
  const sku = `P16-SYNC-${ts}`;
  const custEmail = `p16-cust-${ts}@feathers.local`;
  const custPass = `P16Cust!${ts.slice(-5)}`;
  const couponCode = `P16OFF${ts.slice(-5)}`;

  const pool = new pg.Pool({ connectionString: normalizeUrl(dotEnv.DATABASE_URL_UNPOOLED) });
  const server = spawn("cmd.exe", ["/c", `npx next dev -p ${PORT}`], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...dotEnv,
      DB_DRIVER: "postgres",
      SKIP_AUTO_DDL: "1",
      NODE_ENV: "development",
      REDIS_KEY_PREFIX: "test",
      AUTH_SECRET: "feathers-phase16-sync-secret-32chars",
      PAYMENT_WEBHOOK_SECRET: "feathers-phase16-webhook-secret-32c",
    },
  });

  let createdProductId = null;
  let createdVariantId = null;
  let createdCouponId = null;

  try {
    await waitForServer();

    // Owner login
    const ownerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: {
        email: "owner@feathersbadminton.in",
        password: process.env.SEED_OWNER_PASSWORD || "FeathersOwner!2026",
      },
    });
    assert.equal(ownerLogin.status, 200);
    const ownerCookie = ownerLogin.nextCookie;

    // Scenario 1: Draft product hidden from storefront, then published -> visible!
    const createProd = await reqJson("/api/admin/products", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        name: `P16 Sync Test Racket ${ts}`,
        slug,
        brand: "Yonex",
        series: "Astrox",
        category: "racquets",
        description: "Isolated Phase 16 Neon bidirectional synchronization test racket.",
        highlights: ["Full graphite shaft"],
        attributes: { weight: "4U", balance: "Head Heavy", flex: "Stiff", level: "Pro" },
        hsnCode: "9506",
        gstRateBps: 1800,
        status: "draft",
        images: ["/images/runway-racket-navy.png"],
        variants: [
          {
            sku,
            barcode: `89160${ts.slice(-5)}`,
            optionSummary: "Navy · 4U G5",
            colour: "Navy",
            sizeOrSpec: "4U G5",
            pricePaise: 1000000,
            compareAtPricePaise: 1200000,
            costPricePaise: 600000,
            stockQty: 5,
            lowStockThreshold: 1,
          },
        ],
      },
    });
    assert.equal(createProd.status, 201);
    createdProductId = createProd.json.id;
    createdVariantId = createProd.json.variants[0].id;

    // Draft MUST NOT appear publicly
    const draftPublic = await reqJson(`/api/products/${slug}`);
    assert.equal(draftPublic.status, 404, "Draft product must not be visible publicly");

    // Publish product -> MUST appear publicly
    const pubRes = await reqJson(`/api/admin/products/${createdProductId}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "publish" },
    });
    assert.equal(pubRes.status, 200);
    const pubPublic = await reqJson(`/api/products/${slug}`);
    assert.equal(pubPublic.status, 200);
    assert.equal(pubPublic.json.product.pricePaise, 1000000);

    // Scenario 2: Admin updates variant price -> storefront reflects live!
    const refreshedProd = await reqJson(`/api/admin/products/${createdProductId}`, {
      cookie: ownerCookie,
    });
    const p = refreshedProd.json;
    const priceUpd = await reqJson("/api/admin/products", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        id: p.id,
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        series: p.series,
        category: p.category,
        description: p.description,
        highlights: p.highlights ?? [],
        attributes: p.attributes ?? {},
        hsnCode: p.hsnCode,
        gstRateBps: p.gstRateBps,
        status: p.status,
        images: p.images,
        expectedUpdatedAt: p.updatedAt,
        variants: p.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          barcode: v.barcode,
          optionSummary: v.optionSummary,
          colour: v.colour,
          sizeOrSpec: v.sizeOrSpec,
          pricePaise: 1150000,
          compareAtPricePaise: v.compareAtPricePaise,
          costPricePaise: v.costPricePaise,
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
        })),
      },
    });
    assert.equal(priceUpd.status, 200);
    const afterPrice = await reqJson(`/api/products/${slug}`);
    assert.equal(afterPrice.json.product.pricePaise, 1150000, "Updated price must sync to storefront");

    // Scenario 3: Admin adjusts inventory -> storefront availability updates live!
    const invBefore = afterPrice.json.product.variants.reduce((s, v) => s + v.availableOnline, 0);
    const invAdj = await reqJson("/api/admin/inventory", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "adjust",
        variantId: createdVariantId,
        mode: "add",
        quantity: 4,
        reason: "stock_received",
        target: "both",
        note: "Phase 16 Neon sync restock",
      },
    });
    assert.equal(invAdj.status, 200);
    const afterInv = await reqJson(`/api/products/${slug}`);
    const invAfter = afterInv.json.product.variants.reduce((s, v) => s + v.availableOnline, 0);
    assert.equal(invAfter, invBefore + 4);

    // Scenario 4: Customer registration -> visible in admin customer directory!
    const regRes = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: { name: "P16 Sync Customer", email: custEmail, phone: "9876516001", password: custPass },
    });
    assert.equal(regRes.status, 201);
    const custCookie = regRes.nextCookie;
    const adminCusts = await reqJson(`/api/admin/customers?search=${encodeURIComponent(custEmail)}`, {
      cookie: ownerCookie,
    });
    assert.equal(adminCusts.status, 200);
    assert.ok(
      adminCusts.json.items.some((c) => c.email.toLowerCase() === custEmail.toLowerCase()),
      "Registered customer must appear in admin customer directory"
    );

    // Scenario 9: Coupon create -> validate OK -> deactivate -> validate rejected!
    const cCreate = await reqJson("/api/admin/coupons", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        code: couponCode,
        description: "P16 sync test coupon",
        discountType: "percent",
        discountValue: 10,
        minOrderPaise: 100000,
        maxDiscountPaise: 200000,
        categoryLimit: null,
        usageLimit: 10,
        isActive: true,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: null,
      },
    });
    assert.equal(cCreate.status, 201);
    createdCouponId = cCreate.json.id;

    const cValid = await reqJson("/api/coupons/validate", {
      method: "POST",
      cookie: custCookie,
      body: {
        code: couponCode,
        customerEmail: custEmail,
        items: [{ slug, sku, quantity: 1 }],
      },
    });
    assert.equal(cValid.status, 200);
    assert.equal(cValid.json.valid, true);
    assert.equal(cValid.json.discountPaise, 115000); // 10% of 1150000

    const cDeact = await reqJson("/api/admin/coupons", {
      method: "PATCH",
      cookie: ownerCookie,
      body: { id: createdCouponId, isActive: false },
    });
    assert.equal(cDeact.status, 200);
    const cInvalid = await reqJson("/api/coupons/validate", {
      method: "POST",
      cookie: custCookie,
      body: {
        code: couponCode,
        customerEmail: custEmail,
        items: [{ slug, sku, quantity: 1 }],
      },
    });
    assert.equal(cInvalid.status, 400);

    // Scenario 14: Admin archives product -> removed from storefront!
    const archRes = await reqJson(`/api/admin/products/${createdProductId}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "archive", reason: "Phase 16 archive sync check" },
    });
    assert.equal(archRes.status, 200);
    const archPublic = await reqJson(`/api/products/${slug}`);
    assert.equal(archPublic.status, 404, "Archived product must not be publicly accessible");

    // Verify customer checkout on archived product is rejected
    const archCo = await reqJson("/api/checkout", {
      method: "POST",
      cookie: custCookie,
      body: {
        customerName: "P16 Sync Customer",
        customerEmail: custEmail,
        customerPhone: "9876516001",
        paymentMethod: "upi",
        billingSameAsShipping: true,
        shippingAddress: {
          fullName: "P16 Sync Customer",
          phone: "9876516001",
          line1: "100ft Road Indiranagar",
          city: "Bengaluru",
          state: "Karnataka",
          pincode: "560038",
        },
        items: [{ slug, sku, quantity: 1 }],
      },
    });
    assert.ok(archCo.status === 404 || archCo.status === 409 || archCo.status === 400);

    console.log(
      JSON.stringify({
        status: "PHASE_16_BIDIRECTIONAL_SYNC_PASSED",
        draftHiddenVerified: true,
        publishVisibleVerified: true,
        priceSyncPaise: 1150000,
        inventoryDeltaVerified: 4,
        customerRegistrationInAdminVerified: true,
        couponLifecycleVerified: true,
        archiveBlocksStorefrontAndCheckout: true,
      })
    );
  } finally {
    killTree(server.pid);
    if (createdCouponId) {
      await pool.query("DELETE FROM coupons WHERE id = $1", [createdCouponId]).catch(() => {});
    }
    if (createdVariantId) {
      await pool.query("DELETE FROM stock_movements WHERE variant_id = $1", [createdVariantId]).catch(() => {});
    }
    if (createdProductId) {
      await pool.query("DELETE FROM products WHERE id = $1", [createdProductId]).catch(() => {});
    }
    await pool.query("DELETE FROM users WHERE email = $1", [custEmail]).catch(() => {});
    const [pCnt, vCnt, oCnt] = await Promise.all([
      pool.query("SELECT count(*)::int AS cnt FROM products"),
      pool.query("SELECT count(*)::int AS cnt FROM product_variants"),
      pool.query("SELECT count(*)::int AS cnt FROM orders"),
    ]);
    console.log(
      JSON.stringify({
        cleanupDone: true,
        neonBaseline: {
          products: pCnt.rows[0].cnt,
          variants: vCnt.rows[0].cnt,
          orders: oCnt.rows[0].cnt,
        },
      })
    );
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
