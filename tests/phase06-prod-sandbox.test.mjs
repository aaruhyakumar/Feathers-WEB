import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";

const PORT = 3107;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const WORKDIR = "e:\\Feathers website2";

function killTree(pid) {
  if (!pid) return;
  try {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } catch {
    // ignore
  }
}

async function waitForPort(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

async function main() {
  // Part A: Production server (`next start`, NODE_ENV=production)
  const prodServer = spawn("cmd.exe", ["/c", `npx next start -p ${PORT}`], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      AUTH_SECRET: "feathers-phase06-prod-verify-secret-32c",
      PAYMENT_WEBHOOK_SECRET: "feathers-phase06-webhook-secret-32c",
    },
  });

  try {
    await waitForPort(`${BASE_URL}/cart`);

    // 1. Production webhook sandbox bypass must be rejected with 401
    const whBypass = await fetch(`${BASE_URL}/api/webhooks/payments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-feathers-sandbox": "1",
      },
      body: JSON.stringify({
        event: "payment.captured",
        orderNumber: "FB-2026-NONEXISTENT",
        paymentId: "pay_bypass_attempt",
      }),
    });
    assert.equal(whBypass.status, 401, "Production must reject x-feathers-sandbox bypass");

    // 2. /cart SSR page returns 200 and excludes sandbox controls
    const cartHtmlRes = await fetch(`${BASE_URL}/cart`);
    assert.equal(cartHtmlRes.status, 200);
    const cartHtml = await cartHtmlRes.text();
    assert.equal(
      cartHtml.includes("Authorize & Capture Payment"),
      false,
      "Production UI must not render sandbox trigger button"
    );
  } finally {
    killTree(prodServer.pid);
    await new Promise((r) => setTimeout(r, 1000));
  }

  // Part B: Kit Builder & Checkout Validate GST/shipping parity against local PGlite server
  const devServer = spawn("cmd.exe", ["/c", `npx next dev -p ${PORT}`], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "development",
      AUTH_SECRET: "feathers-phase06-prod-verify-secret-32c",
    },
  });

  try {
    await waitForPort(`${BASE_URL}/api/health`, 90_000);

    const prodListRes = await fetch(`${BASE_URL}/api/products`);
    assert.equal(prodListRes.status, 200);
    const prodList = await prodListRes.json();
    const firstProd = prodList.products.find((p) => p.inStock && p.variants?.length > 0);
    assert.ok(firstProd, "Expected at least one in-stock published product");
    const v = firstProd.variants.find((x) => x.availableOnline > 0) ?? firstProd.variants[0];

    const quoteRes = await fetch(`${BASE_URL}/api/kits/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        items: [{ slug: firstProd.slug, sku: v.sku, quantity: 1 }],
      }),
    });
    assert.equal(quoteRes.status, 200);
    const quoteJson = await quoteRes.json();

    const validateRes = await fetch(`${BASE_URL}/api/checkout/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        pincode: "560038",
        items: [{ slug: firstProd.slug, sku: v.sku, quantity: 1 }],
      }),
    });
    assert.equal(validateRes.status, 200);
    const validateJson = await validateRes.json();
    assert.equal(validateJson.valid, true);
    assert.equal(validateJson.summary.grossItemsTotalPaise, quoteJson.originalTotalPaise);
    assert.equal(validateJson.summary.shippingPaise, quoteJson.shippingPaise);
    assert.equal(validateJson.summary.totalPaise, quoteJson.finalTotalPaise);
    assert.ok(validateJson.summary.gstPaise > 0);
    assert.equal(
      validateJson.summary.subtotalExclGstPaise + validateJson.summary.gstPaise,
      validateJson.summary.grossItemsTotalPaise
    );

    console.log("PRODUCTION_SANDBOX_AND_PRICING_TESTS_PASSED", {
      sku: v.sku,
      grossPaise: validateJson.summary.grossItemsTotalPaise,
      gstPaise: validateJson.summary.gstPaise,
      totalPaise: validateJson.summary.totalPaise,
    });
  } finally {
    killTree(devServer.pid);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
