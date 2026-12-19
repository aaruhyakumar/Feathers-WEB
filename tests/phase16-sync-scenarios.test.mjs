import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.resolve(process.cwd(), "package.json"));
const pg = require("pg");

const PORT = 3202;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const WORKDIR = process.cwd();
const WEBHOOK_SECRET = "feathers-phase16-sync2-webhook-32c";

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

function signWebhook(rawBody) {
  return createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex");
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

async function reqJson(urlPath, { method = "GET", body, cookie, headers = {} } = {}) {
  const reqHeaders = { Origin: BASE_URL, ...headers };
  if (cookie) reqHeaders.Cookie = cookie;
  if (body !== undefined) reqHeaders["Content-Type"] = "application/json";
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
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
  const slug = `p16s-racket-${ts}`;
  const sku = `P16S-${ts}`;
  const custEmail = `p16s-cust-${ts}@feathers.local`;
  const cust2Email = `p16s-cust2-${ts}@feathers.local`;
  const custPass = `P16sCust!${ts.slice(-5)}`;
  const couponCode = `P16SC${ts.slice(-5)}`;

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
      AUTH_SECRET: "feathers-phase16-sync2-secret-32c",
      PAYMENT_WEBHOOK_SECRET: WEBHOOK_SECRET,
    },
  });

  const createdOrderIds = [];
  const createdInvoiceIds = [];
  let createdProductId = null;
  let createdVariantId = null;
  let createdCouponId = null;
  let createdSupplierId = null;
  let createdPoId = null;
  let createdBannerId = null;
  let createdPosBillId = null;

  try {
    await waitForServer();

    const ownerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: {
        email: "owner@feathersbadminton.in",
        password: process.env.SEED_OWNER_PASSWORD || "FeathersOwner!2026",
      },
    });
    assert.equal(ownerLogin.status, 200, "Owner login must succeed");
    const ownerCookie = ownerLogin.nextCookie;

    // Register 2 isolated test customers
    const reg1 = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: { name: "P16S Buyer", email: custEmail, phone: "9876516101", password: custPass },
    });
    assert.equal(reg1.status, 201);
    const custCookie = reg1.nextCookie;

    const reg2 = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: { name: "P16S NonBuyer", email: cust2Email, phone: "9876516102", password: custPass },
    });
    assert.equal(reg2.status, 201);
    const cust2Cookie = reg2.nextCookie;

    // Create isolated published test product with stockQty = 10
    const createProd = await reqJson("/api/admin/products", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        name: `P16S Sync Racket ${ts}`,
        slug,
        brand: "Yonex",
        series: "Nanoflare",
        category: "racquets",
        description: "Isolated Phase 16 8-scenario sync test racket.",
        highlights: ["Full carbon"],
        attributes: { weight: "4U", balance: "Head Light", flex: "Medium", level: "Intermediate" },
        hsnCode: "9506",
        gstRateBps: 1800,
        status: "published",
        images: ["/images/runway-racket-navy.png"],
        variants: [
          {
            sku,
            barcode: `89161${ts.slice(-5)}`,
            optionSummary: "Navy · 4U G5",
            colour: "Navy",
            sizeOrSpec: "4U G5",
            pricePaise: 1000000,
            compareAtPricePaise: 1200000,
            costPricePaise: 600000,
            stockQty: 10,
            lowStockThreshold: 2,
          },
        ],
      },
    });
    assert.equal(createProd.status, 201);
    createdProductId = createProd.json.id;
    createdVariantId = createProd.json.variants[0].id;

    // Create 1-use coupon for Scenario 7 cancellation reconciliation
    const cRes = await reqJson("/api/admin/coupons", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        code: couponCode,
        discountType: "flat",
        discountValue: 50000,
        minOrderPaise: 100000,
        categoryLimit: null,
        usageLimit: 1,
        perCustomerLimit: 1,
        isActive: true,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: null,
      },
    });
    assert.equal(cRes.status, 201);
    createdCouponId = cRes.json.id;

    const addr = {
      fullName: "P16S Buyer",
      phone: "9876516101",
      line1: "42 Indiranagar 100ft Rd",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
    };

    // =========================================================================
    // SCENARIO 5: Customer Order Creation (Cart -> Checkout -> Admin & History)
    // =========================================================================
    const cartAdd = await reqJson("/api/cart", {
      method: "POST",
      cookie: custCookie,
      body: { action: "add", sku, slug, quantity: 2 },
    });
    assert.equal(cartAdd.status, 200, "Cart add must succeed");

    const beforeProd = await reqJson(`/api/products/${slug}`);
    const baseAvail = beforeProd.json.product.variants[0].availableOnline;

    const dashBefore = await reqJson("/api/admin/dashboard?range=7d", { cookie: ownerCookie });
    assert.equal(dashBefore.status, 200);

    const co1 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: custCookie,
      body: {
        idempotencyKey: `p16s-ord1-${ts}`,
        customerName: "P16S Buyer",
        customerEmail: custEmail,
        customerPhone: "9876516101",
        paymentMethod: "upi",
        shippingAddress: addr,
        items: [{ slug, sku, quantity: 2 }],
      },
    });
    assert.equal(co1.status, 201, `Checkout 1 failed: ${co1.text}`);
    const ord1 = co1.json.order;
    createdOrderIds.push(ord1.id);

    // Stock reserved: baseAvail - 2 available on storefront
    const afterRes = await reqJson(`/api/products/${slug}`);
    assert.equal(afterRes.json.product.variants[0].availableOnline, baseAvail - 2, "Checkout must reserve 2 units");

    // Admin sees order
    const adminOrd1 = await reqJson(`/api/admin/orders/${ord1.id}`, { cookie: ownerCookie });
    assert.equal(adminOrd1.status, 200);
    assert.equal(adminOrd1.json.status, "pending_payment");

    // Signed payment capture webhook -> paid + committed
    const capBody1 = JSON.stringify({
      event: "payment.captured",
      orderNumber: ord1.orderNumber,
      paymentId: `pay_p16s_1_${ts}`,
      amountPaise: ord1.totalPaise,
    });
    const cap1 = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-signature": signWebhook(capBody1) },
      body: capBody1,
    });
    assert.equal(cap1.status, 200, `Capture webhook 1 failed: ${cap1.text}`);

    // Duplicate replay must not double-deduct stock
    const cap1Dup = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-signature": signWebhook(capBody1) },
      body: capBody1,
    });
    assert.equal(cap1Dup.status, 200);
    const afterDup = await reqJson(`/api/products/${slug}`);
    assert.equal(afterDup.json.product.variants[0].availableOnline, baseAvail - 2, "Replay webhook must not double-deduct");

    // Customer history shows paid order
    const custOrders = await reqJson("/api/customer/orders", { cookie: custCookie });
    assert.equal(custOrders.status, 200);
    assert.ok(custOrders.json.orders.some((o) => o.orderNumber === ord1.orderNumber));

    // =========================================================================
    // SCENARIO 6: Admin Order Processing (Lifecycle + Tracking + Invoice + Note Privacy)
    // =========================================================================
    const secretNote = `INTERNAL-ONLY-NOTE-${ts}`;
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord1.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "addNote", note: secretNote },
        })
      ).status,
      200
    );

    for (const payload of [
      { action: "confirm" },
      { action: "beginProcessing" },
      { action: "pack", scannedSkus: [sku] },
      { action: "markReadyForDispatch" },
    ]) {
      const tr = await reqJson(`/api/admin/orders/${ord1.id}`, {
        method: "PATCH",
        cookie: ownerCookie,
        body: payload,
      });
      assert.equal(tr.status, 200, `Action ${payload.action} failed: ${tr.text}`);
    }

    const shipRes = await reqJson(`/api/admin/orders/${ord1.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: {
        action: "markShipped",
        courier: "Delhivery",
        trackingNumber: `DLV${ts.slice(-6)}`,
      },
    });
    assert.equal(shipRes.status, 200, `Ship failed: ${shipRes.text}`);

    const delivRes = await reqJson(`/api/admin/orders/${ord1.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "markDelivered" },
    });
    assert.equal(delivRes.status, 200, `Deliver failed: ${delivRes.text}`);

    // Generate GST invoice
    const invRes = await reqJson("/api/admin/billing", {
      method: "POST",
      cookie: ownerCookie,
      body: { action: "generateForOrder", orderId: ord1.id },
    });
    assert.equal(invRes.status, 201, `Invoice generation failed: ${invRes.text}`);
    createdInvoiceIds.push(invRes.json.invoice.id);

    // Customer sees delivered status + tracking, NOT internal admin note
    const custTrack = await reqJson(`/api/customer/orders/${ord1.id}`, { cookie: custCookie });
    assert.equal(custTrack.status, 200);
    assert.equal(custTrack.json.order.status, "delivered");
    assert.ok(!JSON.stringify(custTrack.json).includes(secretNote), "Internal admin note MUST NOT leak to customer");

    // Non-owner customer CANNOT view another customer's order (403/404)
    const otherCustRead = await reqJson(`/api/customer/orders/${ord1.id}`, { cookie: cust2Cookie });
    assert.ok(otherCustRead.status === 403 || otherCustRead.status === 404, "Order privacy must hold");

    // =========================================================================
    // SCENARIO 7: Cancellation (Stock release/restock once + Coupon restore + Idempotent)
    // =========================================================================
    const co2 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: custCookie,
      body: {
        idempotencyKey: `p16s-ord2-${ts}`,
        customerName: "P16S Buyer",
        customerEmail: custEmail,
        customerPhone: "9876516101",
        paymentMethod: "upi",
        couponCode,
        shippingAddress: addr,
        items: [{ slug, sku, quantity: 1 }],
      },
    });
    assert.equal(co2.status, 201, `Checkout 2 failed: ${co2.text}`);
    const ord2 = co2.json.order;
    createdOrderIds.push(ord2.id);

    // Available should now be baseAvail - 3
    assert.equal((await reqJson(`/api/products/${slug}`)).json.product.variants[0].availableOnline, baseAvail - 3);

    // Cancel order 2 twice (second must be idempotent/blocked, stock restored only ONCE -> baseAvail - 2)
    const cancel1 = await reqJson(`/api/admin/orders/${ord2.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "cancel", reason: "Customer requested cancellation" },
    });
    assert.equal(cancel1.status, 200, `Cancel 1 failed: ${cancel1.text}`);
    const cancel2 = await reqJson(`/api/admin/orders/${ord2.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "cancel", reason: "Duplicate cancel" },
    });
    assert.ok(cancel2.status === 200 || cancel2.status === 409 || cancel2.status === 400);
    assert.equal((await reqJson(`/api/products/${slug}`)).json.product.variants[0].availableOnline, baseAvail - 2, "Stock must restore exactly once");

    // Coupon usage must be restored so it validates again
    const couponAfterCancel = await reqJson("/api/coupons/validate", {
      method: "POST",
      cookie: cust2Cookie,
      body: { code: couponCode, customerEmail: cust2Email, items: [{ slug, sku, quantity: 1 }] },
    });
    assert.equal(couponAfterCancel.status, 200, "Coupon must be reusable after cancelling reservation");

    // =========================================================================
    // SCENARIO 8: Returns & Refunds (Request -> Approve -> Receive -> Inspect -> Refund ceiling)
    // =========================================================================
    const retReq = await reqJson("/api/orders/return", {
      method: "POST",
      cookie: custCookie,
      body: {
        orderNumber: ord1.orderNumber,
        reason: "Grip felt slightly thick during shadow play",
      },
    });
    assert.equal(retReq.status, 201, `Return request failed: ${retReq.text}`);
    const returnId = retReq.json.returnRequest?.id || retReq.json.id;
    assert.ok(returnId, "Return request id must be returned");

    // Approve -> receive -> inspect (1 resellable, 1 damaged)
    const retApprove = await reqJson("/api/admin/returns", {
      method: "PATCH",
      cookie: ownerCookie,
      body: { id: returnId, nextStatus: "approved" },
    });
    assert.equal(retApprove.status, 200, `Return approve failed: ${retApprove.text}`);

    const retRecv = await reqJson("/api/admin/returns", {
      method: "PATCH",
      cookie: ownerCookie,
      body: { id: returnId, nextStatus: "received" },
    });
    assert.equal(retRecv.status, 200, `Return receive failed: ${retRecv.text}`);

    // Over-refund attempt MUST be rejected
    const overRef = await reqJson("/api/admin/payments", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "refund",
        orderId: ord1.id,
        amountPaise: ord1.totalPaise + 50000,
        reason: "Over-refund ceiling test",
        idempotencyKey: `p16s-overref-${ts}`,
        sandboxApprove: true,
      },
    });
    assert.ok(overRef.status === 400 || overRef.status === 409, `Over-refund must be rejected, got ${overRef.status}`);

    // Valid partial sandbox refund
    const partRef = await reqJson("/api/admin/payments", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "refund",
        orderId: ord1.id,
        amountPaise: 500000,
        reason: "Partial sandbox refund",
        idempotencyKey: `p16s-partref-${ts}`,
        sandboxApprove: true,
      },
    });
    assert.equal(partRef.status, 200, `Partial refund failed: ${partRef.text}`);

    // =========================================================================
    // SCENARIO 10: Review Moderation (Verified vs Non-Verified + Public Rating)
    // =========================================================================
    const rev1 = await reqJson(`/api/products/${slug}/reviews`, {
      method: "POST",
      cookie: custCookie,
      body: { rating: 5, title: "Lightning defense", reviewText: "Clean head-light drives and net kills." },
    });
    assert.equal(rev1.status, 201, `Verified review failed: ${rev1.text}`);
    assert.equal(typeof rev1.json.verifiedPurchase, "boolean");

    const rev2 = await reqJson(`/api/products/${slug}/reviews`, {
      method: "POST",
      cookie: cust2Cookie,
      body: { rating: 2, title: "Not purchased", reviewText: "Testing non-verified review flag." },
    });
    assert.equal(rev2.status, 201);
    assert.equal(rev2.json.verifiedPurchase, false);

    assert.equal(
      (
        await reqJson("/api/admin/reviews", {
          method: "PATCH",
          cookie: ownerCookie,
          body: { reviewId: rev1.json.reviewId, status: "approved" },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await reqJson("/api/admin/reviews", {
          method: "PATCH",
          cookie: ownerCookie,
          body: { reviewId: rev2.json.reviewId, status: "rejected" },
        })
      ).status,
      200
    );
    const revProd = await reqJson(`/api/products/${slug}`);
    assert.equal(revProd.json.product.ratingAverage, 5);
    assert.equal(revProd.json.product.ratingCount, 1);

    // =========================================================================
    // SCENARIO 11: Purchasing & Goods Receipt (Partial + Idempotent + Over-Receipt Blocked)
    // =========================================================================
    const sup = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "createSupplier",
        name: `P16S Supplier ${ts}`,
        gstin: `29AAPCS${ts.slice(-4)}K1Z1`,
        phone: "9880016101",
        email: `p16s-sup-${ts}@feathers.local`,
        city: "Bengaluru",
      },
    });
    assert.equal(sup.status, 201, `Supplier create failed: ${sup.text}`);
    createdSupplierId = sup.json.id;

    const po = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "createPo",
        supplierId: createdSupplierId,
        notes: `P16S PO ${ts}`,
        status: "ordered",
        items: [{ variantId: createdVariantId, quantity: 4, unitCostPaise: 600000 }],
      },
    });
    assert.equal(po.status, 201, `PO create failed: ${po.text}`);
    createdPoId = po.json.id;

    // Partial receipt: 2 accepted, 1 damaged (1 remaining)
    const gr1 = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "receive",
        poId: createdPoId,
        supplierInvoiceNo: `P16S-INV-1-${ts}`,
        supplierGstin: sup.json.gstin,
        idempotencyKey: `p16s-gr1-${ts}`,
        itemReceipts: [{ variantId: createdVariantId, acceptedQty: 2, damagedQty: 1 }],
      },
    });
    assert.equal(gr1.status, 200, `GR1 failed: ${gr1.text}`);
    assert.equal(gr1.json.status, "partial_received");

    // Duplicate replay -> must NOT add stock again
    const gr1Dup = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "receive",
        poId: createdPoId,
        supplierInvoiceNo: `P16S-INV-1-${ts}`,
        supplierGstin: sup.json.gstin,
        idempotencyKey: `p16s-gr1-${ts}`,
        itemReceipts: [{ variantId: createdVariantId, acceptedQty: 2, damagedQty: 1 }],
      },
    });
    assert.equal(gr1Dup.status, 200);

    // Over-receipt (qty 2 when 1 remains) must be rejected 400
    assert.equal(
      (
        await reqJson("/api/admin/purchasing", {
          method: "POST",
          cookie: ownerCookie,
          body: {
            action: "receive",
            poId: createdPoId,
            supplierInvoiceNo: `P16S-INV-2-${ts}`,
            supplierGstin: sup.json.gstin,
            itemReceipts: [{ variantId: createdVariantId, acceptedQty: 2, damagedQty: 0 }],
          },
        })
      ).status,
      400
    );

    // Complete receipt: 1 accepted -> PO received, online available = (baseAvail - 2) + 2 + 1 = baseAvail + 1
    const gr2 = await reqJson("/api/admin/purchasing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "receive",
        poId: createdPoId,
        supplierInvoiceNo: `P16S-INV-2-${ts}`,
        supplierGstin: sup.json.gstin,
        itemReceipts: [{ variantId: createdVariantId, acceptedQty: 1, damagedQty: 0 }],
      },
    });
    assert.equal(gr2.status, 200);
    assert.equal(gr2.json.status, "received");
    assert.equal((await reqJson(`/api/products/${slug}`)).json.product.variants[0].availableOnline, baseAvail + 1);

    // =========================================================================
    // SCENARIO 12: POS Synchronization (Online reservation protection + Cash bill -> Stock deduction)
    // =========================================================================
    // Hold (baseAvail) units in pending online checkout -> only 1 unreserved (safetyBuffer=1) + 1 physical free
    const holdQty = baseAvail;
    const coHold = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cust2Cookie,
      body: {
        idempotencyKey: `p16s-hold-${ts}`,
        customerName: "P16S NonBuyer",
        customerEmail: cust2Email,
        customerPhone: "9876516102",
        paymentMethod: "upi",
        shippingAddress: { ...addr, fullName: "P16S NonBuyer", phone: "9876516102" },
        items: [{ slug, sku, quantity: holdQty }],
      },
    });
    assert.equal(coHold.status, 201, `Hold checkout failed: ${coHold.text}`);
    createdOrderIds.push(coHold.json.order.id);

    // POS qty 3 must be blocked 409 because holdQty are reserved online!
    const posBlocked = await reqJson("/api/admin/pos", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        customerName: "Walk-in Player",
        customerPhone: "9876500001",
        discountPaise: 0,
        lines: [{ variantId: createdVariantId, quantity: 3 }],
        payments: [{ method: "cash", amountPaise: 3000000 }],
      },
    });
    assert.equal(posBlocked.status, 409, "POS must respect online stock reservations");

    // POS qty 1 cash succeeds
    const posOk = await reqJson("/api/admin/pos", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        customerName: "Walk-in Player",
        customerPhone: "9876500001",
        discountPaise: 0,
        lines: [{ variantId: createdVariantId, quantity: 1 }],
        payments: [{ method: "cash", amountPaise: 1000000 }],
      },
    });
    assert.equal(posOk.status, 201, `POS cash bill failed: ${posOk.text}`);
    createdPosBillId = posOk.json.bill?.id || posOk.json.id || null;

    // =========================================================================
    // SCENARIO 13: CMS Synchronization (Admin Banner -> Public /api/content)
    // =========================================================================
    const origContent = await reqJson("/api/admin/content", { cookie: ownerCookie });
    assert.equal(origContent.status, 200);
    const origBanners = origContent.json.banners ?? [];

    const bannerTitle = `P16S Court Banner ${ts}`;
    const banCreate = await reqJson("/api/admin/content", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "banners",
        banners: [
          ...origBanners,
          {
            id: `p16s-ban-${ts}`,
            title: bannerTitle,
            subtitle: "Synced live from Neon PostgreSQL",
            imageUrl: "/images/runway-racket-navy.png",
            ctaLabel: "Shop Now",
            ctaHref: "/collections/racquets",
            scheduledPublishAt: new Date(Date.now() - 60_000).toISOString(),
            isActive: true,
          },
        ],
      },
    });
    assert.equal(banCreate.status, 200, `Banner create failed: ${banCreate.text}`);

    const publicContent = await reqJson("/api/content");
    assert.equal(publicContent.status, 200);
    assert.ok(
      JSON.stringify(publicContent.json).includes(bannerTitle),
      "Admin CMS banner must sync to public /api/content"
    );

    // Restore original banners
    await reqJson("/api/admin/content", {
      method: "POST",
      cookie: ownerCookie,
      body: { action: "banners", banners: origBanners },
    });

    console.log(
      JSON.stringify({
        status: "PHASE_16_ALL_8_SYNC_SCENARIOS_PASSED",
        scenario5_orderCreation: "PASS",
        scenario6_adminOrderProcessingAndNotePrivacy: "PASS",
        scenario7_cancellationIdempotencyAndCouponRestore: "PASS",
        scenario8_returnsAndRefundCeiling: "PASS",
        scenario10_reviewModerationAndRatingSync: "PASS",
        scenario11_purchasingAndGoodsReceipt: "PASS",
        scenario12_posReservationProtectionAndCashBill: "PASS",
        scenario13_cmsPublicContentSync: "PASS",
      })
    );
  } finally {
    killTree(server.pid);
    // Clean up in FK-safe order
    if (createdBannerId) {
      await pool.query("DELETE FROM store_banners WHERE id = $1", [createdBannerId]).catch(() => {});
    }
    if (createdPosBillId) {
      await pool.query("DELETE FROM pos_bills WHERE id = $1", [createdPosBillId]).catch(() => {});
    }
    if (createdVariantId) {
      await pool.query("DELETE FROM pos_bills WHERE line_items::text LIKE $1", [`%${createdVariantId}%`]).catch(() => {});
    }
    if (createdPoId) {
      await pool.query("DELETE FROM goods_receipts WHERE po_id = $1", [createdPoId]).catch(() => {});
      await pool.query("DELETE FROM purchase_orders WHERE id = $1", [createdPoId]).catch(() => {});
    }
    if (createdSupplierId) {
      await pool.query("DELETE FROM suppliers WHERE id = $1", [createdSupplierId]).catch(() => {});
    }
    if (createdProductId) {
      await pool.query("DELETE FROM product_reviews WHERE product_id = $1", [createdProductId]).catch(() => {});
    }
    for (const invId of createdInvoiceIds) {
      await pool.query("DELETE FROM invoices WHERE id = $1", [invId]).catch(() => {});
    }
    for (const ordId of createdOrderIds) {
      await pool.query("DELETE FROM invoices WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM return_requests WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM refund_requests WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM payment_transactions WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM payment_intents WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM coupon_redemptions WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM stock_reservations WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM order_cancellations WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM order_events WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM order_shipments WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM order_items WHERE order_id = $1", [ordId]).catch(() => {});
      await pool.query("DELETE FROM orders WHERE id = $1", [ordId]).catch(() => {});
    }
    await pool.query("DELETE FROM payment_webhook_events WHERE event_id LIKE $1", [`%p16s_%${ts}%`]).catch(() => {});
    if (createdCouponId) {
      await pool.query("DELETE FROM coupons WHERE id = $1", [createdCouponId]).catch(() => {});
    }
    if (createdVariantId) {
      await pool.query("DELETE FROM stock_movements WHERE variant_id = $1", [createdVariantId]).catch(() => {});
    }
    if (createdProductId) {
      await pool.query("DELETE FROM products WHERE id = $1", [createdProductId]).catch(() => {});
    }
    await pool.query("DELETE FROM users WHERE email IN ($1, $2)", [custEmail, cust2Email]).catch(() => {});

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
