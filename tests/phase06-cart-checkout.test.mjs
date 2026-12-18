import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";

const PORT = 3106;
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
    ["/c", "npx", "tsx", "tests/helpers/phase06-db-fixture.ts", mode, ...args],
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
        process.env.AUTH_SECRET || "feathers-phase06-test-secret-key-min32",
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
  return { status: res.status, json, nextCookie: mergeCookies(cookie, res), headers: res.headers };
}

async function main() {
  const ts = String(Date.now());
  const fixture = JSON.parse(runFixture("setup", ts));
  let server = null;

  try {
    server = startServer();
    await waitForServer();

    // 1. Guest cart operations & forged cookie isolation
    const gAdd1 = await reqJson("/api/cart", {
      method: "POST",
      body: { action: "add", sku: fixture.skuLive1, quantity: 1 },
    });
    assert.equal(gAdd1.status, 200);
    assert.ok(gAdd1.nextCookie.includes("feathers_guest_cart="));
    assert.equal(gAdd1.json.cart.itemCount, 1);
    assert.equal(gAdd1.json.cart.subtotalPaise, 1000000);
    assert.equal(gAdd1.json.cart.mrpSavingsPaise, 200000);
    assert.equal(gAdd1.json.cart.shippingPaise, 0); // > 4999 INR threshold
    const guestCookie = gAdd1.nextCookie;

    // Tampered cookie cannot see guest cart
    const forgedCart = await reqJson("/api/cart", {
      cookie: "feathers_guest_cart=forgedtoken.forgedsig",
    });
    assert.equal(forgedCart.status, 200);
    assert.equal(forgedCart.json.cart.items.length, 0);

    // Duplicate item add sums cleanly
    const gAddDup = await reqJson("/api/cart", {
      method: "POST",
      cookie: guestCookie,
      body: { action: "add", sku: fixture.skuLive1, quantity: 2 },
    });
    assert.equal(gAddDup.status, 200);
    assert.equal(gAddDup.json.cart.items.length, 1);
    assert.equal(gAddDup.json.cart.items[0].quantity, 3);

    // Adding cart items must NOT reserve inventory (availableOnline stays 10 = 11 - 1 buffer)
    const prodBeforeCheckout = await reqJson(`/api/products/${fixture.prodLiveSlug}`);
    assert.equal(prodBeforeCheckout.status, 200);
    const v1Public = prodBeforeCheckout.json.product.variants.find(
      (v) => v.sku === fixture.skuLive1
    );
    assert.equal(v1Public.availableOnline, 10, "Cart add must not reserve stock");

    // Reject invalid quantity (0 / 25), archived variant, unpublished draft, excess stock, custom stringing
    assert.equal(
      (
        await reqJson("/api/cart", {
          method: "POST",
          cookie: guestCookie,
          body: { action: "add", sku: fixture.skuLive1, quantity: 0 },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await reqJson("/api/cart", {
          method: "POST",
          cookie: guestCookie,
          body: { action: "add", sku: fixture.skuArch, quantity: 1 },
        })
      ).status,
      409
    );
    assert.equal(
      (
        await reqJson("/api/cart", {
          method: "POST",
          cookie: guestCookie,
          body: { action: "add", sku: fixture.skuDraft, quantity: 1 },
        })
      ).status,
      409
    );
    assert.equal(
      (
        await reqJson("/api/cart", {
          method: "POST",
          cookie: guestCookie,
          body: { action: "add", sku: fixture.skuLive2, quantity: 5 }, // avail = 2
        })
      ).status,
      409
    );
    assert.equal(
      (
        await reqJson("/api/cart", {
          method: "POST",
          cookie: guestCookie,
          body: {
            action: "add",
            sku: fixture.skuLive1,
            quantity: 1,
            stringing: { mode: "custom", stringSlug: "bg65", tensionLbs: 24 },
          },
        })
      ).status,
      400
    );

    // 2. Guest-to-customer registration auto-merges guest DB cart + Customer B isolation
    const custAEmail = `p06-custa-${ts}@test.local`;
    const custBEmail = `p06-custb-${ts}@test.local`;

    const regA = await reqJson("/api/customer/auth/register", {
      method: "POST",
      cookie: guestCookie,
      body: {
        name: "P06 Customer A",
        email: custAEmail,
        phone: "9876500010",
        password: "P06Password!1",
      },
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.nextCookie;

    const regB = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: {
        name: "P06 Customer B",
        email: custBEmail,
        phone: "9876500020",
        password: "P06Password!2",
      },
    });
    assert.equal(regB.status, 201);
    const cookieB = regB.nextCookie;

    const cartA = await reqJson("/api/cart", { cookie: cookieA });
    assert.equal(cartA.status, 200);
    assert.equal(cartA.json.cart.items.length, 1);
    assert.equal(cartA.json.cart.items[0].quantity, 3);
    assert.equal(cartA.json.cart.items[0].sku, fixture.skuLive1);

    const cartB = await reqJson("/api/cart", { cookie: cookieB });
    assert.equal(cartB.json.cart.items.length, 0, "Customer B must not see Customer A cart");

    // Restart Next.js server and verify Customer A cart persists in PostgreSQL!
    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    server = startServer();
    await waitForServer();

    const persistedCartA = await reqJson("/api/cart", { cookie: cookieA });
    assert.equal(persistedCartA.status, 200);
    assert.equal(persistedCartA.json.cart.items[0].quantity, 3);

    // 3. Address validation (PIN & phone), separate shipping/billing defaults, & ownership isolation
    assert.equal(
      (
        await reqJson("/api/customer/addresses", {
          method: "POST",
          cookie: cookieA,
          body: {
            label: "Bad Pin",
            fullName: "P06 Customer A",
            phone: "9876500010",
            line1: "12 Court Street",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "000000",
          },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await reqJson("/api/customer/addresses", {
          method: "POST",
          cookie: cookieA,
          body: {
            label: "Bad Phone",
            fullName: "P06 Customer A",
            phone: "123",
            line1: "12 Court Street",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560001",
          },
        })
      ).status,
      400
    );

    const shipAddrRes = await reqJson("/api/customer/addresses", {
      method: "POST",
      cookie: cookieA,
      body: {
        label: "Court Address",
        fullName: "P06 Shipping Name",
        phone: "9876500010",
        line1: "100 Indiranagar Main",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560038",
        isDefault: true,
        isDefaultBilling: false,
      },
    });
    assert.equal(shipAddrRes.status, 201);
    const shipAddrId = shipAddrRes.json.address.id;

    const billAddrRes = await reqJson("/api/customer/addresses", {
      method: "POST",
      cookie: cookieA,
      body: {
        label: "Billing HQ",
        fullName: "P06 Billing Corp",
        phone: "9876500011",
        line1: "45 MG Road",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400001",
        gstin: "27AAACF1234K1Z5",
        isDefault: false,
        isDefaultBilling: true,
      },
    });
    assert.equal(billAddrRes.status, 201);
    const billAddrId = billAddrRes.json.address.id;

    // Customer B cannot delete or checkout with Customer A's address
    assert.equal(
      (
        await reqJson(`/api/customer/addresses?id=${shipAddrId}`, {
          method: "DELETE",
          cookie: cookieB,
        })
      ).status,
      404
    );
    assert.equal(
      (
        await reqJson("/api/checkout", {
          method: "POST",
          cookie: cookieB,
          body: {
            customerName: "P06 Customer B",
            customerEmail: custBEmail,
            customerPhone: "9876500020",
            paymentMethod: "upi",
            shippingAddressId: shipAddrId,
            items: [{ sku: fixture.skuLive1, quantity: 1 }],
          },
        })
      ).status,
      404
    );

    // 4. Authoritative pricing, price-change confirmation, tax & client price-tamper rejection
    // Bump DB price of skuLive1 from 1000000 to 1050000 while still in cartA (snapshot 1000000)
    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    runFixture("bump-price", fixture.skuLive1, "1050000");
    server = startServer();
    await waitForServer();

    const driftedCartA = await reqJson("/api/cart", { cookie: cookieA });
    assert.equal(driftedCartA.json.cart.priceChanges.length, 1);
    assert.equal(driftedCartA.json.cart.items[0].unitPricePaise, 1050000);

    // Tampered expectedTotalPaise rejected (409 PRICE_CHANGED)
    const tamperedCheckout = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p06-tamper-${ts}`,
        customerName: "P06 Customer A",
        customerEmail: custAEmail,
        customerPhone: "9876500010",
        paymentMethod: "upi",
        shippingAddressId: shipAddrId,
        expectedTotalPaise: 100, // manipulated!
        items: [{ sku: fixture.skuLive1, quantity: 1, unitPriceSnapshotPaise: 1000000 }],
      },
    });
    assert.equal(tamperedCheckout.status, 409);
    assert.equal(tamperedCheckout.json.code, "PRICE_CHANGED");

    // 5. Coupon concurrency limit (maxUsageCount = 1 across 3 parallel checkouts)
    const couponConcResults = await Promise.all(
      [0, 1, 2].map((i) =>
        reqJson("/api/checkout", {
          method: "POST",
          cookie: cookieA,
          body: {
            idempotencyKey: `p06-cpn-${ts}-${i}`,
            customerName: "P06 Customer A",
            customerEmail: custAEmail,
            customerPhone: "9876500010",
            paymentMethod: "upi",
            couponCode: fixture.couponCode,
            shippingAddressId: shipAddrId,
            billingSameAsShipping: false,
            billingAddressId: billAddrId,
            items: [{ sku: fixture.skuLive1, quantity: 1 }],
          },
        })
      )
    );
    const cpnWinners = couponConcResults.filter((r) => r.status === 201);
    const cpnRejected = couponConcResults.filter(
      (r) => r.status === 400 || r.status === 409
    );
    assert.equal(
      cpnWinners.length,
      1,
      `Strictly 1 checkout may consume maxUsageCount=1 coupon; got statuses ${JSON.stringify(
        couponConcResults.map((r) => ({ status: r.status, err: r.json?.error }))
      )}`
    );
    assert.equal(
      cpnRejected.length,
      2,
      `Expected 2 rejections, got ${JSON.stringify(
        couponConcResults.map((r) => ({ status: r.status, err: r.json?.error }))
      )}`
    );

    const wonOrder = cpnWinners[0].json.order;
    assert.equal(wonOrder.status, "pending_payment");
    assert.equal(wonOrder.paymentStatus, "pending");
    assert.ok(wonOrder.checkoutRef);
    assert.equal(wonOrder.billingAddress.pincode, "400001");
    assert.equal(wonOrder.shippingAddress.pincode, "560038");

    // Cancel pending checkout -> releases stock reservation AND coupon usage, keeps cart intact!
    const cancelRes = await reqJson("/api/checkout/cancel", {
      method: "POST",
      cookie: cookieA,
      body: {
        orderNumber: wonOrder.orderNumber,
        checkoutRef: wonOrder.checkoutRef,
      },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.json.order.status, "cancelled");

    // Cart of Customer A must STILL hold items after pending online checkout cancellation
    const cartAfterCancel = await reqJson("/api/cart", { cookie: cookieA });
    assert.equal(cartAfterCancel.json.cart.items.length, 1);

    // 6. Atomic multi-item rollback when 1 item is unavailable
    const rollbackRes = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p06-rb-${ts}`,
        customerName: "P06 Customer A",
        customerEmail: custAEmail,
        customerPhone: "9876500010",
        paymentMethod: "upi",
        shippingAddressId: shipAddrId,
        items: [
          { sku: fixture.skuLive1, quantity: 1 },
          { sku: fixture.skuLive2, quantity: 5 }, // only 2 available -> must rollback skuLive1!
        ],
      },
    });
    assert.equal(rollbackRes.status, 409);

    // 7. Duplicate idempotent checkout retry & cross-session conflict
    const idemKey = `p06-idem-${ts}`;
    const validMulti = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: idemKey,
        customerName: "P06 Customer A",
        customerEmail: custAEmail,
        customerPhone: "9876500010",
        paymentMethod: "upi",
        couponCode: fixture.couponCode, // released by cancel above!
        shippingAddressId: shipAddrId,
        items: [
          { sku: fixture.skuLive1, quantity: 1 },
          { sku: fixture.skuLive2, quantity: 1 },
        ],
      },
    });
    assert.equal(validMulti.status, 201);
    const multiOrder = validMulti.json.order;

    // Duplicate retry returns exact order idempotently
    const retryMulti = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: idemKey,
        customerName: "P06 Customer A",
        customerEmail: custAEmail,
        customerPhone: "9876500010",
        paymentMethod: "upi",
        couponCode: fixture.couponCode,
        shippingAddressId: shipAddrId,
        items: [
          { sku: fixture.skuLive1, quantity: 1 },
          { sku: fixture.skuLive2, quantity: 1 },
        ],
      },
    });
    assert.equal(retryMulti.status, 200);
    assert.equal(retryMulti.json.idempotent, true);
    assert.equal(retryMulti.json.order.orderNumber, multiOrder.orderNumber);

    // Cross-user reuse of same idempotencyKey blocked (409)
    const crossIdem = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieB,
      body: {
        idempotencyKey: idemKey,
        customerName: "P06 Customer B",
        customerEmail: custBEmail,
        customerPhone: "9876500020",
        paymentMethod: "upi",
        shippingAddress: {
          fullName: "P06 Customer B",
          phone: "9876500020",
          line1: "99 Court Rd",
          city: "Delhi",
          state: "Delhi",
          pincode: "110001",
        },
        items: [{ sku: fixture.skuLive1, quantity: 1 }],
      },
    });
    assert.equal(crossIdem.status, 409);

    // 8. Payment failed webhook releases stock AND coupon usage
    const failWh = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-sandbox": "1" },
      body: {
        event: "payment.failed",
        orderNumber: multiOrder.orderNumber,
        paymentId: `pay_fail_${ts}`,
      },
    });
    assert.equal(failWh.status, 200);
    assert.equal(failWh.json.order.status, "payment_failed");

    // 9. Expiration sweep releases reservation & coupon, then check clean final state
    const expOrderRes = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p06-exp-${ts}`,
        customerName: "P06 Customer A",
        customerEmail: custAEmail,
        customerPhone: "9876500010",
        paymentMethod: "upi",
        couponCode: fixture.couponCode,
        shippingAddressId: shipAddrId,
        items: [{ sku: fixture.skuLive1, quantity: 1 }],
      },
    });
    assert.equal(expOrderRes.status, 201);
    const expOrderNum = expOrderRes.json.order.orderNumber;

    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    runFixture("expire-order", expOrderNum);
    server = startServer();
    await waitForServer();

    const ownerLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: {
        email: "owner@feathersbadminton.in",
        password: "FeathersOwner!2026",
      },
    });
    assert.equal(ownerLogin.status, 200);

    const sweepRes = await reqJson("/api/admin/jobs/sweep", {
      method: "POST",
      cookie: ownerLogin.nextCookie,
    });
    assert.equal(sweepRes.status, 200);
    assert.ok(sweepRes.json.expiredOrdersReleased.includes(expOrderNum));

    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));

    const dbStateAfter = JSON.parse(runFixture("inspect-state", fixture.skuLive1, fixture.couponCode));
    assert.equal(dbStateAfter.variant.reservedStock, 0, "All reservations released cleanly");
    assert.equal(dbStateAfter.coupon.usageCount, 0, "Coupon usage released after cancel, fail, and expiry");

    console.log("PHASE_06_REGRESSION_TESTS_PASSED", {
      mergedAndPersisted: true,
      priceDriftGuarded: true,
      couponConcurrencyWinner: 1,
      atomicRollbackVerified: true,
      idempotentRetryVerified: true,
      cancelFailExpireCouponReleaseVerified: true,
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
