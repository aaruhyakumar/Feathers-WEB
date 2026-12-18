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

function runFixture(mode, ...args) {
  const out = execFileSync(
    "cmd.exe",
    ["/c", "npx", "tsx", "tests/helpers/phase07-db-fixture.ts", mode, ...args],
    { cwd: WORKDIR, encoding: "utf8" }
  );
  return out.trim().split("\n").pop()?.trim() || "";
}

async function waitForServer(timeoutMs = 90_000) {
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
  throw new Error("Timed out waiting for Next.js server on " + BASE_URL);
}

function startServer() {
  return spawn("cmd.exe", ["/c", `npx next dev -p ${PORT}`], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "development",
      AUTH_SECRET:
        process.env.AUTH_SECRET || "feathers-phase07-test-secret-key-min32",
    },
  });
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
    body: body !== undefined ? JSON.stringify(body) : undefined,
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
    nextCookie: mergeCookies(cookie, res),
    headers: res.headers,
  };
}

async function main() {
  const ts = String(Date.now());
  const fixture = JSON.parse(runFixture("setup", ts));
  let server = null;

  try {
    server = startServer();
    await waitForServer();

    // Register two isolated customers A & B
    const custAEmail = `p07-cust-a-${ts}@feathers.local`;
    const custBEmail = `p07-cust-b-${ts}@feathers.local`;
    const custPass = `CustPass#${ts.slice(-6)}`;

    const regA = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: {
        name: "P07 Customer Alpha",
        email: custAEmail,
        phone: "9876511101",
        password: custPass,
      },
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.nextCookie;

    const regB = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: {
        name: "P07 Customer Beta",
        email: custBEmail,
        phone: "9876511102",
        password: custPass,
      },
    });
    assert.equal(regB.status, 201);
    const cookieB = regB.nextCookie;

    // Login owner & viewer
    const ownerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.ownerEmail, password: fixture.adminPassword },
    });
    assert.equal(ownerLogin.status, 200);
    const ownerCookie = ownerLogin.nextCookie;

    const viewerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.viewerEmail, password: fixture.adminPassword },
    });
    assert.equal(viewerLogin.status, 200);
    const viewerCookie = viewerLogin.nextCookie;

    const addrPayload = {
      fullName: "P07 Customer Alpha",
      phone: "9876511101",
      line1: "14 Court Avenue",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
    };

    // 1. Place Order 1 (Online UPI -> stays pending_payment, cannot fulfil while unpaid)
    const co1 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p07-ord1-${ts}`,
        customerName: "P07 Customer Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876511101",
        paymentMethod: "upi",
        shippingAddress: addrPayload,
        items: [{ sku: fixture.sku1, quantity: 2 }],
      },
    });
    assert.equal(co1.status, 201);
    const ord1 = co1.json.order;
    assert.equal(ord1.status, "pending_payment");

    // 2. Place Order 2 (Online UPI -> captured via webhook -> full lifecycle -> delivered)
    const co2 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p07-ord2-${ts}`,
        customerName: "P07 Customer Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876511101",
        paymentMethod: "upi",
        couponCode: fixture.couponCode,
        shippingAddress: addrPayload,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(co2.status, 201);
    const ord2 = co2.json.order;

    // Capture payment for ord2 via sandbox webhook
    const wh2 = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-sandbox": "1" },
      body: {
        event: "payment.captured",
        orderNumber: ord2.orderNumber,
        paymentId: `pay_p07_2_${ts}`,
      },
    });
    assert.equal(wh2.status, 200);
    assert.equal(wh2.json.order.status, "paid");

    // 3. Place Order 3 (COD -> initial status is "placed", cancel reservation release test)
    const co3 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p07-ord3-${ts}`,
        customerName: "P07 Customer Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876511101",
        paymentMethod: "cod",
        couponCode: fixture.couponCode,
        shippingAddress: addrPayload,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(co3.status, 201);
    const ord3 = co3.json.order;
    assert.equal(ord3.status, "placed");

    // 4. Place Order 4 (Online UPI -> payment_failed via webhook -> accurate mapping check)
    const co4 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p07-ord4-${ts}`,
        customerName: "P07 Customer Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876511101",
        paymentMethod: "upi",
        shippingAddress: addrPayload,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(co4.status, 201);
    const ord4 = co4.json.order;
    const wh4Fail = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-sandbox": "1" },
      body: {
        event: "payment.failed",
        orderNumber: ord4.orderNumber,
        paymentId: `pay_p07_4_${ts}`,
      },
    });
    assert.equal(wh4Fail.status, 200);

    // 5. Place Order 5 (Online UPI -> captured + confirmed -> admin cancel restores committed stock + sets pending_refund)
    const co5 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p07-ord5-${ts}`,
        customerName: "P07 Customer Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876511101",
        paymentMethod: "upi",
        couponCode: fixture.couponCode,
        shippingAddress: addrPayload,
        items: [{ sku: fixture.sku1, quantity: 2 }],
      },
    });
    assert.equal(co5.status, 201);
    const ord5 = co5.json.order;
    const wh5 = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-sandbox": "1" },
      body: {
        event: "payment.captured",
        orderNumber: ord5.orderNumber,
        paymentId: `pay_p07_5_${ts}`,
      },
    });
    assert.equal(wh5.status, 200);

    // === RBAC & Unauthorized checks ===
    assert.equal(
      (await reqJson("/api/admin/orders")).status,
      401,
      "Unauthenticated access to admin orders must return 401"
    );
    assert.equal(
      (await reqJson("/api/admin/orders", { cookie: cookieA })).status,
      401,
      "Customer cookie must not access admin orders"
    );
    assert.equal(
      (await reqJson("/api/admin/orders", { cookie: viewerCookie })).status,
      403,
      "Viewer without canManageOrders must get 403"
    );
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: viewerCookie,
          body: { action: "confirm" },
        })
      ).status,
      403,
      "Viewer cannot mutate order state"
    );

    // === Admin Listing, Filtering, Sorting & Pagination + Accurate Status Mapping ===
    const listAll = await reqJson(
      `/api/admin/orders?page=1&pageSize=10&sort=createdAt:desc&search=${encodeURIComponent(
        custAEmail
      )}`,
      { cookie: ownerCookie }
    );
    assert.equal(listAll.status, 200);
    assert.equal(listAll.json.items.length, 5);
    assert.equal(
      listAll.json.items.find((o) => o.id === ord1.id).status,
      "pending_payment",
      "pending_payment must NOT be remapped to placed"
    );
    assert.equal(
      listAll.json.items.find((o) => o.id === ord4.id).status,
      "payment_failed",
      "payment_failed must NOT be remapped to cancelled"
    );

    const filterPaid = await reqJson(
      `/api/admin/orders?page=1&pageSize=10&status=paid&search=${encodeURIComponent(
        custAEmail
      )}`,
      { cookie: ownerCookie }
    );
    assert.equal(filterPaid.status, 200);
    assert.equal(filterPaid.json.total, 2);

    const pagedList = await reqJson(
      `/api/admin/orders?page=1&pageSize=2&sort=orderNumber:asc&search=${encodeURIComponent(
        custAEmail
      )}`,
      { cookie: ownerCookie }
    );
    assert.equal(pagedList.status, 200);
    assert.equal(pagedList.json.items.length, 2);
    assert.equal(pagedList.json.total, 5);
    assert.equal(pagedList.json.nextCursor, 2);

    // === Unpaid Prepaid Fulfilment Block ===
    const unpaidConfirm = await reqJson(`/api/admin/orders/${ord1.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "confirm" },
    });
    assert.equal(
      unpaidConfirm.status,
      409,
      "Unpaid prepaid pending_payment order must be blocked from confirmation"
    );
    const unpaidPack = await reqJson(`/api/admin/orders/${ord1.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "pack", scannedSkus: [fixture.sku1] },
    });
    assert.equal(unpaidPack.status, 409);

    // === Concurrent Admin Confirm Protection (only 1 succeeds, other 409) ===
    const [c1, c2] = await Promise.all([
      reqJson(`/api/admin/orders/${ord2.id}`, {
        method: "PATCH",
        cookie: ownerCookie,
        body: { action: "confirm" },
      }),
      reqJson(`/api/admin/orders/${ord2.id}`, {
        method: "PATCH",
        cookie: ownerCookie,
        body: { action: "confirm" },
      }),
    ]);
    const cStatuses = [c1.status, c2.status].sort();
    assert.deepEqual(
      cStatuses,
      [200, 409],
      `Concurrent confirms must produce one 200 and one 409; got ${JSON.stringify(
        cStatuses
      )}`
    );

    // === Full Valid Lifecycle Transitions for ord2 + Tracking URL Validation ===
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "beginProcessing" },
        })
      ).status,
      200
    );
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "markInvoiced" },
        })
      ).status,
      200
    );
    // Reject missing SKU scan when packing
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "pack", scannedSkus: ["WRONG-SKU"] },
        })
      ).status,
      400
    );
    const pack2 = await reqJson(`/api/admin/orders/${ord2.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "pack", scannedSkus: [fixture.sku1] },
    });
    assert.equal(pack2.status, 200);
    assert.equal(pack2.json.status, "packed");

    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "createLabel", courier: "Delhivery Air" },
        })
      ).status,
      200
    );

    // Reject unsafe javascript: trackingUrl
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: {
            action: "markShipped",
            courier: "Delhivery Air",
            trackingNumber: `AWB${ts}`,
            trackingUrl: "javascript:alert(1)",
          },
        })
      ).status,
      400
    );

    const ship2 = await reqJson(`/api/admin/orders/${ord2.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: {
        action: "markShipped",
        courier: "Delhivery Air",
        trackingNumber: `AWB${ts}`,
        trackingUrl: `https://track.delhivery.example/${ts}`,
      },
    });
    assert.equal(ship2.status, 200);
    assert.equal(ship2.json.status, "shipped");
    assert.equal(ship2.json.shipment.trackingNumber, `AWB${ts}`);

    // Update tracking while in transit
    const updTrack = await reqJson(`/api/admin/orders/${ord2.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: {
        action: "updateTracking",
        note: "Arrived at Bengaluru Hub",
      },
    });
    assert.equal(updTrack.status, 200);

    // Out for delivery -> Delivered
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "markOutForDelivery" },
        })
      ).status,
      200
    );
    const del2 = await reqJson(`/api/admin/orders/${ord2.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "markDelivered" },
    });
    assert.equal(del2.status, 200);
    assert.equal(del2.json.status, "delivered");

    // Delivered order cannot be cancelled or moved backward
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "cancel", reason: "Cannot cancel delivered" },
        })
      ).status,
      409
    );
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "beginProcessing" },
        })
      ).status,
      409
    );

    // Refund returns 501 Phase 08/09 deferred boundary (never fake refund)
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "refund", amountPaise: 1000, reason: "Deferred test" },
        })
      ).status,
      501
    );

    // Internal admin note added to ord2 must NOT leak to customer API or guest track
    const secretNote = `INTERNAL_COST_MARGIN_700_${ts}`;
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord2.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "addNote", note: secretNote },
        })
      ).status,
      200
    );

    // === Return request preserves return_requested ===
    const retReq = await reqJson("/api/orders/return", {
      method: "POST",
      body: {
        orderNumber: ord2.orderNumber,
        contact: custAEmail,
        reason: "Grip thickness exchange",
      },
    });
    assert.equal(retReq.status, 201);

    const adminOrd2AfterRet = await reqJson(`/api/admin/orders/${ord2.id}`, {
      cookie: ownerCookie,
    });
    assert.equal(adminOrd2AfterRet.status, 200);
    assert.equal(
      adminOrd2AfterRet.json.status,
      "return_requested",
      "return_requested must NOT be mapped to returned"
    );

    // === Customer Ownership & Guest Verification Security ===
    assert.equal((await reqJson("/api/customer/orders")).status, 401);
    assert.equal(
      (await reqJson(`/api/customer/orders/${ord2.id}`, { cookie: cookieB })).status,
      404,
      "Customer B must NOT access Customer A's order"
    );
    const custAOrd2 = await reqJson(`/api/customer/orders/${ord2.id}`, {
      cookie: cookieA,
    });
    assert.equal(custAOrd2.status, 200);
    assert.ok(
      !JSON.stringify(custAOrd2.json.order).includes(secretNote),
      "Internal admin note must NEVER appear in customer order payload"
    );

    // Guest track requires contact verification and strips PII
    assert.equal(
      (await reqJson(`/api/orders/track?orderNumber=${ord2.orderNumber}`)).status,
      400
    );
    assert.equal(
      (
        await reqJson(
          `/api/orders/track?orderNumber=${ord2.orderNumber}&contact=wrong@example.com`
        )
      ).status,
      404
    );
    const guestTrack = await reqJson(
      `/api/orders/track?orderNumber=${ord2.orderNumber}&contact=${encodeURIComponent(
        custAEmail
      )}`
    );
    assert.equal(guestTrack.status, 200);
    assert.equal(guestTrack.json.order.customerEmail, undefined);
    assert.equal(guestTrack.json.order.customerPhone, undefined);
    assert.ok(!JSON.stringify(guestTrack.json.order).includes(secretNote));

    // === Cancellation: Reservation release (ord3 COD) & Committed stock restoration + pending_refund (ord5 Paid) ===
    // 1. Customer immediately cancels unconfirmed COD ord3 -> releases reservation & coupon
    const custCancel3 = await reqJson(`/api/customer/orders/${ord3.id}/cancel`, {
      method: "POST",
      cookie: cookieA,
      body: { reason: "Ordered wrong grip" },
    });
    assert.equal(custCancel3.status, 200);
    assert.equal(custCancel3.json.mode, "cancelled");
    assert.equal(custCancel3.json.status, "cancelled");

    // Duplicate cancel rejected (409)
    const dupCancel3 = await reqJson(`/api/customer/orders/${ord3.id}/cancel`, {
      method: "POST",
      cookie: cookieA,
      body: { reason: "Duplicate try" },
    });
    assert.equal(dupCancel3.status, 409);

    // 2. Confirm ord5 (paid -> confirmed), then Admin cancels -> committed stock restored ONCE & refundStatus="pending_refund", paymentStatus stays "paid"
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord5.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "confirm" },
        })
      ).status,
      200
    );

    const cancel5 = await reqJson(`/api/admin/orders/${ord5.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "cancel", reason: "Customer requested pre-dispatch cancel" },
    });
    assert.equal(cancel5.status, 200);
    assert.equal(cancel5.json.status, "cancelled");
    assert.equal(cancel5.json.paymentStatus, "paid", "Paid status must NOT become refunded without Phase 08 refund");
    assert.equal(cancel5.json.cancellation.refundRequired, true);
    assert.equal(cancel5.json.cancellation.refundStatus, "pending_refund");

    // Duplicate admin cancel -> 409
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord5.id}`, {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "cancel", reason: "Second attempt" },
        })
      ).status,
      409
    );

    // Cancel pending_payment ord1 -> releases 2 reserved units cleanly
    assert.equal(
      (
        await reqJson(`/api/customer/orders/${ord1.id}/cancel`, {
          method: "POST",
          cookie: cookieA,
          body: { reason: "Cancelling pending UPI" },
        })
      ).status,
      200
    );

    // === Restart server: verify DB persistence across restarts + price bump for Reorder & Notification Dedupe ===
    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));

    // Check stock after cancellations:
    // Start was 10 physical, 10 online, 0 reserved.
    // ord1 (-2 reserved -> +2 released)
    // ord2 (-1 committed & delivered -> net 9 physical/online)
    // ord3 (-1 reserved -> +1 released)
    // ord4 (-1 reserved -> failed -> +1 released)
    // ord5 (-2 committed -> +2 restocked -> net unchanged)
    const stockSnap = JSON.parse(
      runFixture("inspect-stock", fixture.sku1, fixture.couponCode)
    );
    assert.equal(stockSnap.variant.physicalStock, 9);
    assert.equal(stockSnap.variant.onlineAllocation, 9);
    assert.equal(stockSnap.variant.reservedStock, 0);
    assert.equal(
      stockSnap.coupon.usageCount,
      1,
      "Only ord2 keeps coupon usage; ord3 and ord5 released coupon"
    );

    // Verify notification dedupeKey idempotency
    const dedupeRes = JSON.parse(runFixture("test-notif-dedupe", ord2.id));
    assert.equal(dedupeRes.count, 1, "Duplicate dedupeKey notifications must be ignored");

    // Bump sku1 live price to 1350000 (Rs 13,500) -> historical ord2 must remain 1200000 while reorder uses 1350000
    runFixture("bump-price", fixture.sku1, "1350000");

    // Restart Next.js server & confirm DB persistence + reorder live pricing
    server = startServer();
    await waitForServer();

    const ownerLogin2 = await reqJson("/api/auth/login", {
      method: "POST",
      body: { email: fixture.ownerEmail, password: fixture.adminPassword },
    });
    assert.equal(ownerLogin2.status, 200);
    const ownerCookie2 = ownerLogin2.nextCookie;

    const persistedOrd2 = await reqJson(`/api/admin/orders/${ord2.id}`, {
      cookie: ownerCookie2,
    });
    assert.equal(persistedOrd2.status, 200);
    assert.equal(persistedOrd2.json.status, "return_requested");
    assert.equal(persistedOrd2.json.shipment.trackingNumber, `AWB${ts}`);
    assert.equal(
      persistedOrd2.json.items[0].unitPricePaise,
      1200000,
      "Historical order snapshot price must NOT mutate when catalogue price changes"
    );
    assert.ok(persistedOrd2.json.timeline.length >= 7);

    // Customer reorder uses current live price (1350000) & reports priceChange
    const custLoginA2 = await reqJson("/api/customer/auth/login", {
      method: "POST",
      body: { email: custAEmail, password: custPass },
    });
    assert.equal(custLoginA2.status, 200);
    const cookieA2 = custLoginA2.nextCookie;

    const reorderRes = await reqJson(
      `/api/customer/orders/${ord2.id}/reorder`,
      { method: "POST", cookie: cookieA2 }
    );
    assert.equal(reorderRes.status, 200);
    assert.equal(reorderRes.json.addedCount, 1);
    assert.equal(reorderRes.json.priceChanges.length, 1);
    assert.equal(reorderRes.json.priceChanges[0].historicalUnitPricePaise, 1200000);
    assert.equal(reorderRes.json.priceChanges[0].currentUnitPricePaise, 1350000);
    assert.equal(reorderRes.json.cart.items[0].unitPricePaise, 1350000);

    // Bulk actions strictly reject ineligible/cancelled orders (409) and succeed atomically on valid orders
    const bulkInvalid = await reqJson("/api/admin/orders", {
      method: "PATCH",
      cookie: ownerCookie2,
      body: { action: "bulkMarkPacked", ids: [ord1.id] },
    });
    assert.equal(bulkInvalid.status, 409);

    const co6 = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA2,
      body: {
        idempotencyKey: `p07-ord6-${ts}`,
        customerName: "P07 Customer Alpha",
        customerEmail: custAEmail,
        customerPhone: "9876511101",
        paymentMethod: "cod",
        shippingAddress: addrPayload,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(co6.status, 201);
    const ord6Id = co6.json.order.id;

    const bulkConfirmRes = await reqJson("/api/admin/orders", {
      method: "PATCH",
      cookie: ownerCookie2,
      body: { action: "bulkConfirm", ids: [ord6Id] },
    });
    assert.equal(bulkConfirmRes.status, 200);
    assert.equal(bulkConfirmRes.json.updatedCount, 1);

    const bulkPackRes = await reqJson("/api/admin/orders", {
      method: "PATCH",
      cookie: ownerCookie2,
      body: { action: "bulkMarkPacked", ids: [ord6Id] },
    });
    assert.equal(bulkPackRes.status, 200);
    assert.equal(bulkPackRes.json.updatedCount, 1);

    const bulkReadyRes = await reqJson("/api/admin/orders", {
      method: "PATCH",
      cookie: ownerCookie2,
      body: { action: "bulkMarkReadyForDispatch", ids: [ord6Id], courier: "Delhivery Surface" },
    });
    assert.equal(bulkReadyRes.status, 200);
    assert.equal(bulkReadyRes.json.updatedCount, 1);

    // Cancel ord6 cleanly before cleanup verification
    assert.equal(
      (
        await reqJson(`/api/admin/orders/${ord6Id}`, {
          method: "PATCH",
          cookie: ownerCookie2,
          body: { action: "cancel", reason: "Cleanup bulk test order" },
        })
      ).status,
      200
    );

    console.log("PHASE_07_REGRESSION_TESTS_PASSED", {
      rbAcProtected: true,
      accurateStatusMapping: true,
      unpaidPrepaidBlocked: true,
      concurrentConfirmGuarded: true,
      fullLifecycleAndTrackingVerified: true,
      cancellationReservationAndRestockVerified: true,
      paidCancelPendingRefundPreserved: true,
      snapshotImmutableAndReorderLivePriced: true,
      bulkActionsVerified: true,
      notifDedupeCount: 1,
      serverRestartPersisted: true,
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
