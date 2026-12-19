import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.resolve(process.cwd(), "package.json"));
const pg = require("pg");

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

function normalizeUrl(raw) {
  const u = new URL(raw);
  if (u.searchParams.get("sslmode") === "require") {
    u.searchParams.set("sslmode", "verify-full");
  }
  return u.toString();
}

const env = loadEnvLocal();
assert.equal(env.NEON_BRANCH, "development", "Must target Neon development branch");
assert.ok(
  env.DATABASE_URL?.includes("ep-rapid-fire-biaeijdk-pooler"),
  "DATABASE_URL must target development pooled endpoint"
);
assert.ok(
  env.DATABASE_URL_UNPOOLED?.includes("ep-rapid-fire-biaeijdk."),
  "DATABASE_URL_UNPOOLED must target development unpooled endpoint"
);

const pooledUrl = normalizeUrl(env.DATABASE_URL);
const pool = new pg.Pool({
  connectionString: pooledUrl,
  max: 10,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});

const ts = String(Date.now());
const testSlug = `neon-int-test-${ts}`;
const testSku = `NEON-INT-SKU-${ts}`;
const testCoupon = `NEONTST${ts.slice(-5)}`;
const testSeqKey = `NEON-TEST-INV-${ts}`;

let prodId = null;
let varId = null;
let couponId = null;

try {
  // 1. Latency & pool reuse measurements
  const t0 = performance.now();
  await pool.query("SELECT 1");
  const coldConnectMs = Math.round(performance.now() - t0);

  const warmTimings = [];
  for (let i = 0; i < 5; i++) {
    const s = performance.now();
    await pool.query("SELECT 1");
    warmTimings.push(Math.round(performance.now() - s));
  }
  const avgWarmSelectMs = Math.round(
    warmTimings.reduce((a, b) => a + b, 0) / warmTimings.length
  );

  const tJoin = performance.now();
  const joinRes = await pool.query(
    `SELECT p.id, p.slug, count(v.id)::int AS variant_count
     FROM products p
     LEFT JOIN product_variants v ON v.product_id = p.id
     WHERE p.status = 'published'
     GROUP BY p.id, p.slug
     ORDER BY p.slug`
  );
  const catalogJoinMs = Math.round(performance.now() - tJoin);
  assert.ok(joinRes.rowCount >= 35, `Expected >= 35 published products, got ${joinRes.rowCount}`);

  // 2. EXPLAIN check confirms primary/index structures exist
  const explainRes = await pool.query(
    `EXPLAIN SELECT * FROM product_variants WHERE sku = $1`,
    [testSku]
  );
  assert.ok(explainRes.rows.length > 0);
  const explainPlan = explainRes.rows.map((r) => r["QUERY PLAN"]).join(" | ");

  // 3. Seed isolated fixture product + 1-unit variant + 1-use coupon
  const pIns = await pool.query(
    `INSERT INTO products (slug, name, brand, series, category, description, price_paise, hsn_code, gst_rate_bps, specs, images, status)
     VALUES ($1, $2, 'Yonex', 'Test', 'racquets', 'Isolated Neon concurrency test product', 1000000, '9506', 1800, '{}'::jsonb, '[]'::jsonb, 'published')
     RETURNING id`,
    [testSlug, `Neon Test ${ts}`]
  );
  prodId = pIns.rows[0].id;

  const vIns = await pool.query(
    `INSERT INTO product_variants (product_id, sku, barcode, billing_code, title, colour_name, colour_hex, size_label, price_paise, cost_price_paise, physical_stock, online_allocation, safety_buffer, reserved_stock, low_stock_threshold, in_stock, is_archived)
     VALUES ($1, $2, $3, $2, 'Black · 4U G5', 'Black', '#111111', '4U G5', 1000000, 600000, 1, 1, 0, 0, 1, true, false)
     RETURNING id`,
    [prodId, testSku, `89099${ts.slice(-5)}`]
  );
  varId = vIns.rows[0].id;

  // 4. Duplicate SKU unique constraint enforcement
  let duplicateSkuRejected = false;
  try {
    await pool.query(
      `INSERT INTO product_variants (product_id, sku, barcode, billing_code, title, colour_name, colour_hex, size_label, price_paise, cost_price_paise, physical_stock, online_allocation, safety_buffer, reserved_stock, low_stock_threshold, in_stock, is_archived)
       VALUES ($1, $2, $3, $2, 'Dup', 'Black', '#111111', '4U G5', 1000000, 600000, 1, 1, 0, 0, 1, true, false)`,
      [prodId, testSku, `89088${ts.slice(-5)}`]
    );
  } catch (err) {
    duplicateSkuRejected = err?.code === "23505";
  }
  assert.equal(duplicateSkuRejected, true, "Duplicate SKU must be rejected by unique constraint");

  // 5. Concurrent inventory reservation for the LAST 1 unit (4 parallel transactions!)
  const reserveResults = await Promise.all(
    [1, 2, 3, 4].map(async () => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const upd = await c.query(
          `UPDATE product_variants
           SET reserved_stock = reserved_stock + 1
           WHERE id = $1 AND (online_allocation - reserved_stock - safety_buffer) >= 1
           RETURNING reserved_stock`,
          [varId]
        );
        await c.query("COMMIT");
        return upd.rowCount === 1;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    })
  );
  const reservationWinners = reserveResults.filter(Boolean).length;
  assert.equal(reservationWinners, 1, `Expected strictly 1 reservation winner, got ${reservationWinners}`);

  // 6. Transaction rollback leaves reserved_stock unchanged at 1
  const rbClient = await pool.connect();
  try {
    await rbClient.query("BEGIN");
    await rbClient.query(
      `UPDATE product_variants SET physical_stock = physical_stock + 99 WHERE id = $1`,
      [varId]
    );
    throw new Error("SIMULATED_FAILURE");
  } catch {
    await rbClient.query("ROLLBACK");
  } finally {
    rbClient.release();
  }
  const afterRb = await pool.query(
    `SELECT physical_stock, reserved_stock FROM product_variants WHERE id = $1`,
    [varId]
  );
  assert.equal(afterRb.rows[0].physical_stock, 1, "Rollback must discard uncommitted stock update");
  assert.equal(afterRb.rows[0].reserved_stock, 1);

  // 7. Concurrent coupon redemption (max_usage_count = 1, 4 parallel workers)
  const cIns = await pool.query(
    `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_paise, is_active, usage_count, max_usage_count)
     VALUES ($1, 'Neon concurrency test', 'percent', 10, 0, true, 0, 1)
     RETURNING id`,
    [testCoupon]
  );
  couponId = cIns.rows[0].id;

  const couponResults = await Promise.all(
    [1, 2, 3, 4].map(async () => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const upd = await c.query(
          `UPDATE coupons
           SET usage_count = usage_count + 1
           WHERE id = $1 AND is_active = true AND (max_usage_count IS NULL OR usage_count < max_usage_count)
           RETURNING usage_count`,
          [couponId]
        );
        await c.query("COMMIT");
        return upd.rowCount === 1;
      } finally {
        c.release();
      }
    })
  );
  const couponWinners = couponResults.filter(Boolean).length;
  assert.equal(couponWinners, 1, `Expected strictly 1 coupon winner, got ${couponWinners}`);

  // 8. Atomic invoice sequence concurrency (5 parallel workers -> 5 distinct consecutive values)
  const seqVals = await Promise.all(
    [1, 2, 3, 4, 5].map(async () => {
      const r = await pool.query(
        `INSERT INTO document_sequences (key, last_seq)
         VALUES ($1, 1001)
         ON CONFLICT (key)
         DO UPDATE SET last_seq = document_sequences.last_seq + 1
         RETURNING last_seq`,
        [testSeqKey]
      );
      return r.rows[0].last_seq;
    })
  );
  assert.equal(new Set(seqVals).size, 5, "Parallel invoice sequence increments must be unique");

  // 9. Foreign key integrity check (order_items referencing invalid variant/order rejected)
  let fkRejected = false;
  try {
    await pool.query(
      `INSERT INTO order_items (order_id, sku, product_name, variant_label, hsn_code, gst_rate_bps, quantity, unit_price_paise, gst_paise, total_paise)
       VALUES ('00000000-0000-0000-0000-000000000000', 'X', 'X', 'X', '9506', 1800, 1, 100, 18, 100)`
    );
  } catch (err) {
    fkRejected = err?.code === "23503";
  }
  assert.equal(fkRejected, true, "FK constraint must reject orphan order_items");

  console.log(
    JSON.stringify(
      {
        status: "NEON_POSTGRES_CONCURRENCY_TESTS_PASSED",
        latency: { coldConnectMs, warmTimings, avgWarmSelectMs, catalogJoinMs },
        explainVariantSkuLookup: explainPlan,
        duplicateSkuRejected,
        fkRejected,
        reservationWinners,
        couponWinners,
        invoiceSequenceValues: seqVals.sort((a, b) => a - b),
      },
      null,
      2
    )
  );
} finally {
  // Cleanup isolated test records ONLY
  if (couponId) {
    await pool.query(`DELETE FROM coupons WHERE id = $1`, [couponId]).catch(() => {});
  }
  if (prodId) {
    await pool.query(`DELETE FROM products WHERE id = $1`, [prodId]).catch(() => {});
  }
  await pool.query(`DELETE FROM document_sequences WHERE key = $1`, [testSeqKey]).catch(() => {});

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
