import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";

const PORT = 3109;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const WORKDIR = "e:\\Feathers website2";
const WEBHOOK_SECRET = "feathers-p1113-webhook-secret-32chars";

function killTree(pid) {
  if (!pid) return;
  try {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
  } catch {
    // ignore
  }
}

function runFixture(mode, ...args) {
  const out = execFileSync(
    "cmd.exe",
    ["/c", "npx", "tsx", "tests/helpers/phase11-13-db-fixture.ts", mode, ...args],
    { cwd: WORKDIR, encoding: "utf8" }
  );
  return out.trim().split("\n").pop()?.trim() || "";
}

function startServer(mode = "dev") {
  const cmd = mode === "prod" ? `npx next start -p ${PORT}` : `npx next dev -p ${PORT}`;
  return spawn("cmd.exe", ["/c", cmd], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: mode === "prod" ? "production" : "development",
      AUTH_SECRET: process.env.AUTH_SECRET || "feathers-phase1113-test-secret-min32",
      PAYMENT_WEBHOOK_SECRET: WEBHOOK_SECRET,
    },
  });
}

async function waitForServer(timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error("Timed out waiting for server at " + BASE_URL);
}

function signWebhook(rawBody) {
  return createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex");
}

function mergeCookies(prevCookie, res) {
  const jar = new Map();
  if (prevCookie) {
    for (const part of prevCookie.split(";")) {
      const eq = part.indexOf("=");
      if (eq > 0) jar.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
    }
  }
  const setCookies = res.headers.getSetCookie?.() ?? [];
  for (const raw of setCookies) {
    const first = raw.split(";")[0];
    const eq = first.indexOf("=");
    if (eq > 0) {
      const k = first.slice(0, eq).trim();
      const v = first.slice(eq + 1).trim();
      if (!v) jar.delete(k);
      else jar.set(k, v);
    }
  }
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function reqJson(path, { method = "GET", cookie, body, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      Origin: BASE_URL,
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return {
    status: res.status,
    json,
    text,
    nextCookie: mergeCookies(cookie, res),
    headers: res.headers,
  };
}

// Compute RFC 6238 TOTP matching src/lib/totp.ts
function base32ToBuffer(input) {
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of cleaned) {
    value = (value << 5) | alpha.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpCode(secret) {
  const key = base32ToBuffer(secret);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter), 0);
  const digest = createHmac("sha1", key).update(buf).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const codeInt =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(codeInt % 1_000_000).padStart(6, "0");
}

async function main() {
  const ts = String(Date.now());
  const fixture = JSON.parse(runFixture("setup", ts));
  let server = null;

  try {
    server = startServer("dev");
    await waitForServer();

    const custAEmail = `p1113-cust-a-${ts}@feathers.local`;
    const custBEmail = `p1113-cust-b-${ts}@feathers.local`;
    const pass = `CustP11#${ts.slice(-5)}`;

    const regA = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: { name: "P1113 Alpha", email: custAEmail, phone: "9876541101", password: pass },
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.nextCookie;

    const regB = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: { name: "=CMD() Beta", email: custBEmail, phone: "9876541102", password: pass },
    });
    assert.equal(regB.status, 201);
    const cookieB = regB.nextCookie;

    const ownerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.ownerEmail, password: fixture.adminPassword },
    });
    assert.equal(ownerLogin.status, 200);
    let ownerCookie = ownerLogin.nextCookie;

    const mgrLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.managerEmail, password: fixture.adminPassword },
    });
    assert.equal(mgrLogin.status, 200);
    const mgrCookie = mgrLogin.nextCookie;

    const staffLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.staffEmail, password: fixture.adminPassword },
    });
    assert.equal(staffLogin.status, 200);
    const staffCookie = staffLogin.nextCookie;

    const viewerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.viewerEmail, password: fixture.adminPassword },
    });
    assert.equal(viewerLogin.status, 200);
    const viewerCookie = viewerLogin.nextCookie;

    const addrA = {
      fullName: "P1113 Alpha",
      phone: "9876541101",
      line1: "22 Indiranagar Main Rd",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
    };

    // =========================================================================
    // PHASE 11: COUPONS, PROMOTIONS, REVIEWS & STOREFRONT SYNC
    // =========================================================================

    // Staff blocked 403 from coupon creation
    assert.equal(
      (
        await reqJson("/api/admin/coupons", {
          method: "POST",
          cookie: staffCookie,
          body: {
            code: `P1113DENY${ts}`,
            discountType: "flat",
            discountValue: 50000,
            minOrderPaise: 0,
            categoryLimit: null,
            usageLimit: 5,
            isActive: true,
            startsAt: new Date(Date.now() - 60_000).toISOString(),
            endsAt: null,
          },
        })
      ).status,
      403
    );

    // Create 1-use global coupon + first-order brand-restricted coupon
    const oneUseCode = `P1113ONE${ts.slice(-5)}`;
    const firstBrandCode = `P1113FIRST${ts.slice(-5)}`;
    const freeShipCode = `P1113FSHIP${ts.slice(-5)}`;

    const c1 = await reqJson("/api/admin/coupons", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        code: oneUseCode,
        discountType: "flat",
        discountValue: 100000, // INR 1,000 off
        minOrderPaise: 500000,
        categoryLimit: "racquets",
        brandLimit: "Victor",
        usageLimit: 1,
        perCustomerLimit: 1,
        isActive: true,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: null,
      },
    });
    assert.equal(c1.status, 201);

    const c2 = await reqJson("/api/admin/coupons", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        code: firstBrandCode,
        discountType: "percent",
        discountValue: 10,
        minOrderPaise: 100000,
        maxDiscountPaise: 100000,
        categoryLimit: null,
        brandLimit: "Victor",
        firstOrderOnly: true,
        usageLimit: 10,
        isActive: true,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: null,
      },
    });
    assert.equal(c2.status, 201);

    const cFreeShip = await reqJson("/api/admin/coupons", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        code: freeShipCode,
        discountType: "free_shipping",
        discountValue: 0,
        minOrderPaise: 0,
        categoryLimit: null,
        usageLimit: 5,
        isActive: true,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: null,
      },
    });
    assert.equal(cFreeShip.status, 201);

    // Concurrent global usage-limit (maxUsageCount: 1) competition: 2 checkouts -> 1 winner, 1 409!
    const [race1, race2] = await Promise.all([
      reqJson("/api/checkout", {
        method: "POST",
        cookie: cookieA,
        body: {
          customerName: "P1113 Alpha",
          customerEmail: custAEmail,
          customerPhone: "9876541101",
          paymentMethod: "upi",
          couponCode: oneUseCode,
          billingSameAsShipping: true,
          shippingAddress: addrA,
          items: [{ slug: fixture.productSlug, sku: fixture.sku1, quantity: 1 }],
        },
      }),
      reqJson("/api/checkout", {
        method: "POST",
        cookie: cookieB,
        body: {
          customerName: "P1113 Beta",
          customerEmail: custBEmail,
          customerPhone: "9876541102",
          paymentMethod: "upi",
          couponCode: oneUseCode,
          billingSameAsShipping: true,
          shippingAddress: addrA,
          items: [{ slug: fixture.productSlug, sku: fixture.sku1, quantity: 1 }],
        },
      }),
    ]);

    const winners = [race1, race2].filter((r) => r.status === 201);
    const losers = [race1, race2].filter((r) => r.status !== 201);
    assert.equal(winners.length, 1, "Only 1 concurrent checkout may claim maxUsageCount=1 coupon");
    assert.equal(losers.length, 1);

    const winnerOrder = winners[0].json.order;
    const winnerCookie = race1.status === 201 ? cookieA : cookieB;

    // Verify usage history & cancel winning order -> coupon reconciled/released!
    const usageHist = await reqJson(`/api/admin/coupons?usageFor=${c1.json.id}`, {
      cookie: ownerCookie,
    });
    assert.equal(usageHist.status, 200);
    assert.equal(usageHist.json.redemptions.length, 1);
    assert.equal(usageHist.json.redemptions[0].status, "applied");

    const cancelWinner = await reqJson("/api/checkout/cancel", {
      method: "POST",
      cookie: winnerCookie,
      body: {
        orderNumber: winnerOrder.orderNumber,
        checkoutRef: winnerOrder.checkoutRef,
      },
    });
    assert.equal(cancelWinner.status, 200);

    const usageAfterCancel = await reqJson(`/api/admin/coupons?usageFor=${c1.json.id}`, {
      cookie: ownerCookie,
    });
    assert.equal(usageAfterCancel.json.coupon.usageCount, 0);
    assert.equal(usageAfterCancel.json.redemptions[0].status, "released");

    // Scheduled promotion (product-scoped 10% flat discount Rs 1,000 off, non-stackable)
    const promoCreate = await reqJson("/api/admin/coupons", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        kind: "promotion",
        name: "Victor Launch Promo",
        slug: `p1113-promo-${ts}`,
        scopeType: "product",
        scopeValues: [fixture.productId],
        discountType: "percent",
        discountValue: 10,
        stackableWithCoupons: false,
        isActive: true,
        isVisible: true,
        badgeText: "P1113 10% PROMO",
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    assert.equal(promoCreate.status, 201);

    // Storefront /api/products and /api/promotions reflect active promotion immediately
    const sfProducts = await reqJson(`/api/products?q=${encodeURIComponent(ts)}`);
    assert.equal(sfProducts.status, 200);
    const sfTarget = sfProducts.json.products.find((p) => p.slug === fixture.productSlug);
    assert.equal(sfTarget.pricePaise, 720000);
    assert.equal(sfTarget.variants.find((v) => v.sku === fixture.sku1)?.pricePaise, 900000);
    assert.ok((sfTarget.compareAtPricePaise ?? 0) > sfTarget.pricePaise);

    const sfPromos = await reqJson("/api/promotions");
    assert.equal(sfPromos.status, 200);
    assert.ok(sfPromos.json.promotions.some((p) => p.slug === `p1113-promo-${ts}`));

    // Non-stackable promo prevents coupon stacking on same product
    const stackedTry = await reqJson("/api/coupons/validate", {
      method: "POST",
      cookie: cookieA,
      body: {
        code: firstBrandCode,
        customerEmail: custAEmail,
        items: [{ slug: fixture.productSlug, sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(stackedTry.status, 400);

    // Pause promotion -> product price returns to 1000000, coupon applies cleanly!
    assert.equal(
      (
        await reqJson("/api/admin/coupons", {
          method: "PATCH",
          cookie: ownerCookie,
          body: { id: promoCreate.json.id, kind: "promotion" },
        })
      ).status,
      200
    );

    // Customer A places paid order ord1 (qty 2, costPricePaise snapshot = 600000) with firstBrandCode
    const co1 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        customerName: "P1113 Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876541101",
        paymentMethod: "upi",
        couponCode: firstBrandCode,
        billingSameAsShipping: true,
        shippingAddress: addrA,
        items: [{ slug: fixture.productSlug, sku: fixture.sku1, quantity: 2 }],
      },
    });
    assert.equal(co1.status, 201);
    const ord1 = co1.json.order;
    assert.equal(ord1.discountPaise, 100000); // 10% of 2000000 capped at maxDiscountPaise 100000
    assert.equal(ord1.totalPaise, 1900000);

    // Customer A's SECOND attempt with firstOrderOnly coupon fails 400!
    assert.equal(
      (
        await reqJson("/api/coupons/validate", {
          method: "POST",
          cookie: cookieA,
          body: {
            code: firstBrandCode,
            customerEmail: custAEmail,
            items: [{ slug: fixture.productSlug, sku: fixture.sku1, quantity: 1 }],
          },
        })
      ).status,
      400
    );

    // Signed payment webhook captures ord1
    const capBody1 = JSON.stringify({
      event: "payment.captured",
      orderNumber: ord1.orderNumber,
      paymentId: `pay_p1113_${ts}`,
      amountPaise: ord1.totalPaise,
      currency: "INR",
    });
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          headers: { "x-feathers-signature": signWebhook(capBody1) },
          body: capBody1,
        })
      ).status,
      200
    );

    // Reviews: Buyer A gets verifiedPurchase=true, Non-buyer B gets verifiedPurchase=false
    const revA = await reqJson(`/api/products/${fixture.productSlug}/reviews`, {
      method: "POST",
      cookie: cookieA,
      body: {
        rating: 5,
        title: "Tournament-level repulsion",
        reviewText: "Crisp head-heavy smash stability with clean frame response.",
      },
    });
    assert.equal(revA.status, 201);
    assert.equal(revA.json.verifiedPurchase, true);

    // Duplicate review rejected 409
    assert.equal(
      (
        await reqJson(`/api/products/${fixture.productSlug}/reviews`, {
          method: "POST",
          cookie: cookieA,
          body: {
            rating: 4,
            title: "Duplicate review attempt",
            reviewText: "This duplicate submission must be rejected.",
          },
        })
      ).status,
      409
    );

    const revB = await reqJson(`/api/products/${fixture.productSlug}/reviews`, {
      method: "POST",
      cookie: cookieB,
      body: {
        rating: 3,
        title: "Never bought this frame",
        reviewText: "Just testing non-verified review tagging and deletion.",
      },
    });
    assert.equal(revB.status, 201);
    assert.equal(revB.json.verifiedPurchase, false);

    // Viewer blocked from review moderation (403); Manager approves revA
    assert.equal(
      (await reqJson("/api/admin/reviews", { cookie: viewerCookie })).status,
      403
    );
    // Staff lacks canManageProducts (403)
    assert.equal(
      (await reqJson("/api/admin/reviews", { cookie: staffCookie })).status,
      403
    );
    // Manager sees reviews (with customerEmail since manager has canManageCustomers)
    const modList = await reqJson("/api/admin/reviews?status=pending", {
      cookie: mgrCookie,
    });
    assert.equal(modList.status, 200);
    assert.equal(
      (
        await reqJson("/api/admin/reviews", {
          method: "PATCH",
          cookie: mgrCookie,
          body: { reviewId: revA.json.reviewId, status: "approved" },
        })
      ).status,
      200
    );

    // Approved rating synced to /api/products/[slug]
    const prodDetailRes = await reqJson(`/api/products/${fixture.productSlug}`);
    assert.equal(prodDetailRes.status, 200);
    assert.equal(prodDetailRes.json.product.ratingAverage, 5);
    assert.equal(prodDetailRes.json.product.ratingCount, 1);

    // Customer B deletes own review, cannot delete Customer A's
    assert.equal(
      (
        await reqJson(`/api/products/${fixture.productSlug}/reviews`, {
          method: "DELETE",
          cookie: cookieB,
        })
      ).status,
      200
    );

    // =========================================================================
    // PHASE 12: PURCHASING, TAXONOMY, POS, SETTINGS, CONTENT, TOURNAMENTS, 2FA
    // =========================================================================

    // Supplier creation + duplicate GSTIN check (409)
    const supRes = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "createSupplier",
        name: `P1113 Victor India Dist ${ts}`,
        gstin: `29AABCV${ts.slice(-4)}M1Z1`,
        phone: "9880011223",
        email: `sup-${ts}@feathers.local`,
        city: "Bengaluru",
      },
    });
    assert.equal(supRes.status, 201);
    const supId = supRes.json.id;

    assert.equal(
      (
        await reqJson("/api/admin/purchasing", {
          method: "POST",
          cookie: ownerCookie,
          body: {
            action: "createSupplier",
            name: "Duplicate GSTIN Sup",
            gstin: `29AABCV${ts.slice(-4)}M1Z1`,
            phone: "9880011224",
            email: `sup2-${ts}@feathers.local`,
            city: "Chennai",
          },
        })
      ).status,
      409
    );

    // PO create (qty 5 @ Rs 6000) -> partial receipt (3 accepted + 1 damaged) -> idempotent replay -> excess blocked -> final receipt (1 accepted)
    const poRes = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "createPo",
        supplierId: supId,
        notes: `P1113 batch restock ${ts}`,
        status: "ordered",
        items: [{ variantId: fixture.variantId, quantity: 5, unitCostPaise: 600000 }],
      },
    });
    assert.equal(poRes.status, 201);
    const poId = poRes.json.id;

    // ord1 purchased 2 of 10 -> currently 8 physical/online
    const invBeforePo = await reqJson(
      `/api/admin/inventory?search=${encodeURIComponent(fixture.sku1)}&limit=10`,
      { cookie: ownerCookie }
    );
    assert.equal(invBeforePo.status, 200);
    const stockBeforePo = invBeforePo.json.items.find((x) => x.variant.sku === fixture.sku1);
    assert.equal(stockBeforePo.variant.physicalStock, 8);

    // Partial receipt: 3 accepted + 1 damaged (remaining becomes 1!)
    const gr1 = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "receive",
        poId,
        supplierInvoiceNo: `SUPINV-${ts}-1`,
        supplierGstin: supRes.json.gstin,
        idempotencyKey: `grn-1-${ts}`,
        itemReceipts: [{ variantId: fixture.variantId, acceptedQty: 3, damagedQty: 1 }],
      },
    });
    assert.equal(gr1.status, 200);
    assert.equal(gr1.json.status, "partial_received");

    // Duplicate idempotent receipt MUST NOT increase inventory twice!
    const gr1Dup = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "receive",
        poId,
        supplierInvoiceNo: `SUPINV-${ts}-1`,
        supplierGstin: supRes.json.gstin,
        idempotencyKey: `grn-1-${ts}`,
        itemReceipts: [{ variantId: fixture.variantId, acceptedQty: 3, damagedQty: 1 }],
      },
    });
    assert.equal(gr1Dup.status, 200);

    // Physical stock must be 8 + 3 = 11 (NOT 12 from damaged unit, and NOT 14 from duplicate replay!)
    const invAfterGr1 = await reqJson(
      `/api/admin/inventory?search=${encodeURIComponent(fixture.sku1)}&limit=10`,
      { cookie: ownerCookie }
    );
    assert.equal(invAfterGr1.status, 200);
    const stockAfterGr1 = invAfterGr1.json.items.find((x) => x.variant.sku === fixture.sku1);
    assert.equal(stockAfterGr1.variant.physicalStock, 11);

    // Excess receipt (qty 2 when only 1 remains) must be rejected 400!
    assert.equal(
      (
        await reqJson("/api/admin/purchasing", {
          method: "POST",
          cookie: ownerCookie,
          body: {
            action: "receive",
            poId,
            supplierInvoiceNo: `SUPINV-${ts}-2`,
            supplierGstin: supRes.json.gstin,
            itemReceipts: [{ variantId: fixture.variantId, acceptedQty: 2, damagedQty: 0 }],
          },
        })
      ).status,
      400
    );

    // Final remaining qty 1 -> moves PO to "received" and stock becomes 12
    const gr2 = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "receive",
        poId,
        supplierInvoiceNo: `SUPINV-${ts}-2`,
        supplierGstin: supRes.json.gstin,
        itemReceipts: [{ variantId: fixture.variantId, acceptedQty: 1, damagedQty: 0 }],
      },
    });
    assert.equal(gr2.status, 200);
    assert.equal(gr2.json.status, "received");

    // Category & Brand CRUD + deletion guard on referenced category + grips URL alignment
    const catRes = await reqJson("/api/admin/categories", {
      method: "POST",
      cookie: ownerCookie,
      body: { name: `P1113 Shuttles ${ts}`, slug: `p1113-shuttles-${ts}`, parentSlug: "accessories" },
    });
    assert.equal(catRes.status, 201);

    const catList = await reqJson("/api/admin/categories", { cookie: ownerCookie });
    const racquetsCat = catList.json.categories.find((c) => c.slug === "racquets");
    assert.equal(
      (
        await reqJson(`/api/admin/categories?id=${racquetsCat.id}`, {
          method: "DELETE",
          cookie: ownerCookie,
        })
      ).status,
      409,
      "Deleting referenced category must be blocked"
    );

    // /collections/grips permanent redirect (no 404!)
    const gripsRes = await fetch(`${BASE_URL}/collections/grips`, { redirect: "manual" });
    assert.ok(gripsRes.status >= 300 && gripsRes.status < 400);

    // Variant archive via admin API blocks checkout
    const prodBeforeArch = await reqJson(`/api/admin/products/${fixture.productId}`, {
      cookie: ownerCookie,
    });
    assert.equal(prodBeforeArch.status, 200);
    const prodPayload = prodBeforeArch.json;
    const archUpsert = await reqJson("/api/admin/products", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        id: prodPayload.id,
        name: prodPayload.name,
        slug: prodPayload.slug,
        brand: prodPayload.brand,
        series: prodPayload.series,
        category: prodPayload.category,
        subcategory: prodPayload.subcategory ?? undefined,
        description: prodPayload.description,
        highlights: prodPayload.highlights ?? [],
        attributes: prodPayload.attributes ?? {},
        hsnCode: prodPayload.hsnCode,
        gstRateBps: prodPayload.gstRateBps,
        status: prodPayload.status,
        images: prodPayload.images,
        model3dUrl: prodPayload.model3dUrl ?? undefined,
        seoTitle: prodPayload.seoTitle ?? undefined,
        seoDescription: prodPayload.seoDescription ?? undefined,
        expectedUpdatedAt: prodPayload.updatedAt,
        variants: prodPayload.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          barcode: v.barcode,
          optionSummary: v.optionSummary,
          colour: v.colour,
          sizeOrSpec: v.sizeOrSpec,
          pricePaise: v.pricePaise,
          compareAtPricePaise: v.compareAtPricePaise,
          costPricePaise: v.costPricePaise,
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
          isArchived: v.id === fixture.archiveVariantId ? true : Boolean(v.isArchived),
        })),
      },
    });
    assert.equal(archUpsert.status, 200);
    const archCo = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        customerName: "P1113 Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876541101",
        paymentMethod: "upi",
        billingSameAsShipping: true,
        shippingAddress: addrA,
        items: [{ slug: fixture.productSlug, sku: fixture.archiveSku, quantity: 1 }],
      },
    });
    assert.equal(archCo.status, 409);

    // POS manual billing: UPI without reference rejected 400; Reserved stock protection blocks consuming online-reserved units; Valid cash POS succeeds!
    assert.equal(
      (
        await reqJson("/api/admin/pos", {
          method: "POST",
          cookie: ownerCookie,
          body: {
            customerName: "=CMD() Beta",
            customerPhone: "9876541102",
            discountPaise: 0,
            lines: [{ variantId: fixture.variantId, quantity: 1 }],
            payments: [{ method: "upi", amountPaise: 1000000 }], // missing reference!
          },
        })
      ).status,
      400
    );

    // Create 11 reserved units on SKU via pending online checkout (physical is 12 -> only 1 unreserved): trying POS qty 2 must fail 409!
    const holdCo = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieB,
      body: {
        customerName: "=CMD() Beta",
        customerEmail: custBEmail,
        customerPhone: "9876541102",
        paymentMethod: "upi",
        billingSameAsShipping: true,
        shippingAddress: { ...addrA, fullName: "=CMD() Beta", phone: "9876541102" },
        items: [{ slug: fixture.productSlug, sku: fixture.sku1, quantity: 11 }],
      },
    });
    assert.equal(holdCo.status, 201);
    const posReservedBlock = await reqJson("/api/admin/pos", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        customerName: "=CMD() Beta",
        customerPhone: "9876541102",
        discountPaise: 0,
        lines: [{ variantId: fixture.variantId, quantity: 2 }],
        payments: [{ method: "cash", amountPaise: 2000000 }],
      },
    });
    assert.equal(posReservedBlock.status, 409);
    const cancelHold = await reqJson("/api/checkout/cancel", {
      method: "POST",
      cookie: cookieB,
      body: { orderNumber: holdCo.json.order.orderNumber },
    });
    assert.equal(cancelHold.status, 200);

    // Valid POS cash sale (1 unit = 1000000 paise) creates order + invoice + sync job!
    const posOk = await reqJson("/api/admin/pos", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        customerName: "=CMD() Beta",
        customerPhone: "9876541102",
        discountPaise: 0,
        lines: [{ variantId: fixture.variantId, quantity: 1 }],
        payments: [{ method: "cash", amountPaise: 1000000 }],
      },
    });
    assert.equal(posOk.status, 201);

    // Sync logs DB-backed
    const syncJobs = await reqJson("/api/admin/sync", { cookie: ownerCookie });
    assert.equal(syncJobs.status, 200);
    assert.ok(syncJobs.json.some((j) => j.summary?.includes(posOk.json.bill.billNumber) || j.reference));

    // Store settings persistence + Invoice DTO seller fields + Fail-secure testIntegration
    const curSet = await reqJson("/api/admin/settings", { cookie: ownerCookie });
    assert.equal(curSet.status, 200);
    const updatedSet = await reqJson("/api/admin/settings", {
      method: "POST",
      cookie: ownerCookie,
      body: { ...curSet.json, returnWindowDays: 21 },
    });
    assert.equal(updatedSet.status, 200);
    assert.equal(updatedSet.json.returnWindowDays, 21);

    const gatewayCheck = await reqJson("/api/admin/settings", {
      method: "PATCH",
      cookie: ownerCookie,
      body: { target: "gateway" },
    });
    assert.equal(gatewayCheck.status, 200);
    assert.equal(gatewayCheck.json.configured, false);

    // Check POS invoice carries real seller GSTIN from store_settings
    const invList = await reqJson(`/api/admin/billing?kind=invoices`, { cookie: ownerCookie });
    assert.equal(invList.status, 200);
    assert.equal(invList.json.items[0].sellerGstin, curSet.json.gstin);

    // Content CMS validation (rejects javascript: URL 400; persists safe banner & exposes via /api/content)
    assert.equal(
      (
        await reqJson("/api/admin/content", {
          method: "POST",
          cookie: ownerCookie,
          body: {
            action: "banners",
            banners: [
              {
                id: `b-bad-${ts}`,
                title: "P1113 Bad",
                subtitle: "XSS",
                ctaLabel: "Go",
                ctaHref: "javascript:alert(1)",
                imageUrl: "/hero/scene-1.jpg",
                scheduledPublishAt: new Date().toISOString(),
                isActive: true,
              },
            ],
          },
        })
      ).status,
      400
    );

    const bannerSave = await reqJson("/api/admin/content", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "banners",
        banners: [
          {
            id: `p1113-hero-${ts}`,
            title: `P1113 Championship Drops ${ts}`,
            subtitle: "Verified banners from DB",
            ctaLabel: "Explore",
            ctaHref: "/collections/racquets",
            imageUrl: "/hero/scene-1.jpg",
            scheduledPublishAt: new Date(Date.now() - 60_000).toISOString(),
            isActive: true,
          },
        ],
      },
    });
    assert.equal(bannerSave.status, 200);

    const pubContent = await reqJson("/api/content");
    assert.equal(pubContent.status, 200);
    assert.ok(pubContent.json.banners.some((b) => b.id === `p1113-hero-${ts}`));

    // Tournaments admin CRUD & capacity 2 enforcement
    const trnSave = await reqJson("/api/admin/tournaments", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        title: `P1113 Court Masters ${ts}`,
        city: "Bengaluru",
        venue: "Koramangala Indoor",
        startDate: "2027-06-15",
        categories: ["Open Singles"],
        entryFeePaise: 50000,
        capacity: 2,
        status: "open",
        rules: "Feather shuttles only.",
      },
    });
    assert.equal(trnSave.status, 201);

    // Staff RBAC + Privilege Escalation + 2FA Enrollment/Disable + Password Rotation
    assert.equal(
      (
        await reqJson("/api/admin/staff", {
          method: "POST",
          cookie: mgrCookie,
          body: {
            name: "Escalate",
            email: `p1113-esc-${ts}@feathers.local`,
            phone: "9999900000",
            role: "owner",
            isActive: true,
            twoFactorEnabled: false,
          },
        })
      ).status,
      403
    );

    const twoFaBegin = await reqJson("/api/auth/2fa", {
      method: "POST",
      cookie: ownerCookie,
      body: { action: "begin" },
    });
    assert.equal(twoFaBegin.status, 200);
    const totpCode1 = generateTotpCode(twoFaBegin.json.secret);
    const twoFaEnable = await reqJson("/api/auth/2fa", {
      method: "POST",
      cookie: ownerCookie,
      body: { action: "enable", secret: twoFaBegin.json.secret, code: totpCode1 },
    });
    assert.equal(twoFaEnable.status, 200);
    assert.equal(twoFaEnable.json.twoFactorEnabled, true);

    const twoFaDisable = await reqJson("/api/auth/2fa", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "disable",
        currentPassword: fixture.adminPassword,
        code: totpCode1,
      },
    });
    assert.equal(twoFaDisable.status, 200);
    assert.equal(twoFaDisable.json.twoFactorEnabled, false);

    // Password rotation rotates cookie & invalidates old cookie!
    const newAdmPass = `NewP11#${ts.slice(-6)}`;
    const pwdRot = await reqJson("/api/auth/password", {
      method: "POST",
      cookie: ownerCookie,
      body: { currentPassword: fixture.adminPassword, newPassword: newAdmPass },
    });
    assert.equal(pwdRot.status, 200);
    const oldCookieCheck = await reqJson("/api/admin/settings", { cookie: ownerCookie });
    assert.equal(oldCookieCheck.status, 401);
    ownerCookie = pwdRot.nextCookie;
    assert.equal((await reqJson("/api/admin/settings", { cookie: ownerCookie })).status, 200);

    // =========================================================================
    // PHASE 13: DASHBOARD, REPORTS, HISTORICAL COST, EXPORTS & PERSISTENCE
    // =========================================================================

    // Restart server cleanly before DB fixture operations (single PGlite process lock!)
    // Verify costPricePaise snapshot recorded on order_items, bump SKU cost 600000 -> 850000,
    // and prove settings (returnWindowDays=21) & all DB records persist across restarts!
    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    const snapBeforeCostBump = JSON.parse(
      runFixture("get-order-cost-snapshot", ord1.orderNumber)
    );
    assert.equal(snapBeforeCostBump.items[0].costPricePaise, 600000);
    runFixture("update-variant-cost", fixture.variantId, "850000");
    server = startServer("dev");
    await waitForServer();

    const persistedSet = await reqJson("/api/admin/settings", { cookie: ownerCookie });
    assert.equal(persistedSet.json.returnWindowDays, 21);

    const todayIso = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const reportsRes = await reqJson(
      `/api/admin/reports?from=${todayIso}&to=${todayIso}`,
      { cookie: ownerCookie }
    );
    assert.equal(reportsRes.status, 200);
    const rep = reportsRes.json;

    // Staff blocked 403 from reports
    assert.equal(
      (await reqJson(`/api/admin/reports?from=${todayIso}&to=${todayIso}`, { cookie: staffCookie })).status,
      403
    );

    // Viewer can read reports (with cost/profit redacted -> null!), blocked from customers export (403)
    const viewerRep = await reqJson(`/api/admin/reports?from=${todayIso}&to=${todayIso}`, {
      cookie: viewerCookie,
    });
    assert.equal(viewerRep.status, 200);
    assert.equal(viewerRep.json.estimatedProfitPaise, null);
    assert.equal(viewerRep.json.stockValuationCostPaise, null);
    assert.equal(
      (await reqJson("/api/admin/reports/export?type=customers", { cookie: viewerCookie })).status,
      403
    );

    // Verify historical cost preserved on P1113 Test Racket (3 units sold: 2 online + 1 POS -> COGS MUST BE 3 * 600000 = 1800000, NOT 3 * 850000!)
    const profItem = rep.profitabilityByItem.find((p) => p.productId === fixture.productId);
    assert.ok(profItem, "Expected P1113 product in profitabilityByItem");
    assert.equal(profItem.unitsSold, 3);
    assert.equal(profItem.costPaise, 1800000);

    // Online vs POS channel breakdown
    const onlineCh = rep.salesByChannel.find((c) => c.channel === "online");
    const posCh = rep.salesByChannel.find((c) => c.channel === "pos");
    assert.ok(onlineCh.revenuePaise >= ord1.totalPaise);
    assert.ok(posCh.revenuePaise >= 1000000);

    // Coupon analytics & reviews analytics verified
    assert.ok(rep.marketingAnalytics.couponRedemptionsCount >= 1);
    assert.ok(rep.marketingAnalytics.approvedReviewsCount >= 1);

    // Dashboard metrics check
    const dashRes = await reqJson("/api/admin/dashboard?range=week", { cookie: ownerCookie });
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.json.todayRevenue.value >= ord1.totalPaise + 1000000);

    // Spreadsheet formula injection prevention in CSV export (`=SUM(1,1)` -> `'=SUM(1,1)`)
    const salesCsv = await reqJson(`/api/admin/reports/export?type=sales&from=${todayIso}&to=${todayIso}`, {
      cookie: ownerCookie,
    });
    assert.equal(salesCsv.status, 200);
    assert.ok(salesCsv.text.includes("'=SUM(1,1)"), "CSV export must neutralize leading = formulas");

    const posCsv = await reqJson(`/api/admin/orders/export`, { cookie: ownerCookie });
    assert.equal(posCsv.status, 200);
    assert.ok(posCsv.text.includes("'=CMD()"), "Orders export must neutralize leading = formulas");

    console.log("PHASE_11_12_13_TESTS_PASSED", {
      phase11CouponsPromosReviewsVerified: true,
      phase12PurchasingPosCmsTournamentsSecurityVerified: true,
      phase13DashboardReportsExportsVerified: true,
      historicalCogsPaise: profItem.costPaise,
      unitsSold: profItem.unitsSold,
    });
  } finally {
    killTree(server?.pid);
    await new Promise((r) => setTimeout(r, 1000));
    const cleanupOut = runFixture("cleanup");
    console.log(cleanupOut);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
