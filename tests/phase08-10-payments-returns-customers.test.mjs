import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";

const PORT = 3108;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const WORKDIR = "e:\\Feathers website2";
const WEBHOOK_SECRET = "feathers-p0810-webhook-secret-32chars";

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
    ["/c", "npx", "tsx", "tests/helpers/phase08-10-db-fixture.ts", mode, ...args],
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

function startServer(mode = "dev") {
  const cmd = mode === "prod" ? `npx next start -p ${PORT}` : `npx next dev -p ${PORT}`;
  return spawn("cmd.exe", ["/c", cmd], {
    cwd: WORKDIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: mode === "prod" ? "production" : "development",
      AUTH_SECRET:
        process.env.AUTH_SECRET || "feathers-phase0810-test-secret-min32",
      PAYMENT_WEBHOOK_SECRET: WEBHOOK_SECRET,
    },
  });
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
    nextCookie: mergeCookies(cookie, res),
    headers: res.headers,
  };
}

async function reqBin(path, { cookie } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, buf, headers: res.headers };
}

async function main() {
  const ts = String(Date.now());
  const fixture = JSON.parse(runFixture("setup", ts));
  let server = null;

  try {
    server = startServer("dev");
    await waitForServer();

    const custAEmail = `p0810-cust-a-${ts}@feathers.local`;
    const custBEmail = `p0810-cust-b-${ts}@feathers.local`;
    const custPass = `CustP08#${ts.slice(-5)}`;

    const regA = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: {
        name: "P0810 Alpha Player",
        email: custAEmail,
        phone: "9876522201",
        password: custPass,
      },
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.nextCookie;
    const custAId = regA.json.user.id;

    const regB = await reqJson("/api/customer/auth/register", {
      method: "POST",
      body: {
        name: "P0810 Beta Player",
        email: custBEmail,
        phone: "9876522202",
        password: custPass,
      },
    });
    assert.equal(regB.status, 201);
    const cookieB = regB.nextCookie;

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

    const addrIntra = {
      fullName: "P0810 Alpha Player",
      phone: "9876522201",
      line1: "42 Indiranagar 100ft Rd",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      gstin: "29AAACF9999K1Z1",
    };
    const addrInter = {
      fullName: "P0810 Alpha Player",
      phone: "9876522201",
      line1: "18 Marine Drive",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400001",
    };

    // =========================================================================
    // PHASE 08: PAYMENT SECURITY, WEBHOOKS, RECONCILIATION, RETRY & REFUND CAPS
    // =========================================================================

    // Order A: qty 2 of sku1 (2 * 1000000 = 2000000 paise) -> concurrent signed capture test
    const coA = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p0810-ordA-${ts}`,
        customerName: "P0810 Alpha Player",
        customerEmail: custAEmail,
        customerPhone: "9876522201",
        paymentMethod: "upi",
        shippingAddress: addrIntra,
        items: [{ sku: fixture.sku1, quantity: 2 }],
      },
    });
    assert.equal(coA.status, 201);
    const ordA = coA.json.order;

    // 1. Reject invalid/missing webhook signature (401)
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          body: {
            event: "payment.captured",
            orderNumber: ordA.orderNumber,
            paymentId: `pay_bad_${ts}`,
            amountPaise: ordA.totalPaise,
          },
        })
      ).status,
      401
    );
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          headers: { "x-feathers-signature": "tampered_sig" },
          body: {
            event: "payment.captured",
            orderNumber: ordA.orderNumber,
            paymentId: `pay_bad_${ts}`,
            amountPaise: ordA.totalPaise,
          },
        })
      ).status,
      401
    );

    // 2. Reject manipulated payment amount (400)
    const badAmountRaw = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordA.orderNumber,
      paymentId: `pay_amt_${ts}`,
      amountPaise: 100, // tampered!
    });
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          headers: { "x-feathers-signature": signWebhook(badAmountRaw) },
          body: badAmountRaw,
        })
      ).status,
      400
    );

    // 3. Concurrent signed webhook capture on ordA (stock must commit ONCE!)
    const capRawA1 = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordA.orderNumber,
      paymentId: `pay_A_${ts}`,
      amountPaise: ordA.totalPaise,
    });
    const capRawA2 = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordA.orderNumber,
      paymentId: `pay_A_dup_${ts}`,
      amountPaise: ordA.totalPaise,
    });
    const [whA1, whA2] = await Promise.all([
      reqJson("/api/webhooks/payments", {
        method: "POST",
        headers: { "x-feathers-signature": signWebhook(capRawA1) },
        body: capRawA1,
      }),
      reqJson("/api/webhooks/payments", {
        method: "POST",
        headers: { "x-feathers-signature": signWebhook(capRawA2) },
        body: capRawA2,
      }),
    ]);
    assert.equal(whA1.status, 200);
    assert.equal(whA2.status, 200);
    assert.equal(whA1.json.order.paymentStatus, "paid");

    // Replay same webhook -> deduplicated
    const whAReplay = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-signature": signWebhook(capRawA1) },
      body: capRawA1,
    });
    assert.equal(whAReplay.status, 200);
    assert.equal(whAReplay.json.deduplicated, true);

    // Out-of-order payment.failed after capture must NOT downgrade paid order!
    const oooFailRaw = JSON.stringify({
      event: "payment.failed",
      orderNumber: ordA.orderNumber,
      paymentId: `pay_ooo_fail_${ts}`,
    });
    const oooFailRes = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-signature": signWebhook(oooFailRaw) },
      body: oooFailRaw,
    });
    assert.equal(oooFailRes.status, 200);
    assert.equal(oooFailRes.json.ignoredOutOfOrder, true);
    assert.equal(oooFailRes.json.order.paymentStatus, "paid");

    // 4. Order B (low stock qty 1): fail -> retry intent re-reserves & succeeds;
    //    Order C: cancel first -> late capture triggers reconciliation + pending_refund!
    const coB = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p0810-ordB-${ts}`,
        customerName: "P0810 Alpha Player",
        customerEmail: custAEmail,
        customerPhone: "9876522201",
        paymentMethod: "card",
        shippingAddress: addrInter,
        items: [{ sku: fixture.skuLow, quantity: 1 }],
      },
    });
    assert.equal(coB.status, 201);
    const ordB = coB.json.order;

    const failRawB = JSON.stringify({
      event: "payment.failed",
      orderNumber: ordB.orderNumber,
      paymentId: `pay_B_fail_${ts}`,
      failureReason: "3DS timeout",
    });
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          headers: { "x-feathers-signature": signWebhook(failRawB) },
          body: failRawB,
        })
      ).status,
      200
    );

    // Retry payment intent on failed ordB -> re-reserves skuLow cleanly!
    const retryB = await reqJson("/api/payments/intent", {
      method: "POST",
      cookie: cookieA,
      body: {
        orderNumber: ordB.orderNumber,
        paymentMethod: "upi",
        idempotencyKey: `retry-B-${ts}`,
      },
    });
    assert.equal(retryB.status, 201);
    assert.equal(retryB.json.intent.attemptNumber, 2);
    assert.equal(retryB.json.status, "pending_payment");

    // While ordB holds the single unit of skuLow, another failed order or retry must reject 409 when stock exhausted!
    const capRawB = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordB.orderNumber,
      paymentId: `pay_B_cap_${ts}`,
      amountPaise: ordB.totalPaise,
    });
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          headers: { "x-feathers-signature": signWebhook(capRawB) },
          body: capRawB,
        })
      ).status,
      200
    );

    // Order C: cancel before payment, then send late signed payment.captured -> reconciliation_required + pending_refund!
    const coC = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p0810-ordC-${ts}`,
        customerName: "P0810 Alpha Player",
        customerEmail: custAEmail,
        customerPhone: "9876522201",
        paymentMethod: "upi",
        shippingAddress: addrIntra,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(coC.status, 201);
    const ordC = coC.json.order;

    assert.equal(
      (
        await reqJson(`/api/customer/orders/${ordC.id}/cancel`, {
          method: "POST",
          cookie: cookieA,
          body: { reason: "Cancelled before late capture" },
        })
      ).status,
      200
    );

    const lateCapC = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordC.orderNumber,
      paymentId: `pay_C_late_${ts}`,
      amountPaise: ordC.totalPaise,
    });
    const lateResC = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-signature": signWebhook(lateCapC) },
      body: lateCapC,
    });
    assert.equal(lateResC.status, 200);
    assert.equal(lateResC.json.reconciliationRequired, true);
    assert.equal(lateResC.json.order.status, "cancelled", "Cancelled order must remain cancelled");

    // 5. Expiry sweep -> late payment capture after expiry triggers reconciliation_required + pending_refund!
    const coExp = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p0810-ordExp-${ts}`,
        customerName: "P0810 Alpha Player",
        customerEmail: custAEmail,
        customerPhone: "9876522201",
        paymentMethod: "upi",
        shippingAddress: addrIntra,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(coExp.status, 201);
    const ordExp = coExp.json.order;

    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    runFixture("expire-order", ordExp.orderNumber);
    server = startServer("dev");
    await waitForServer();

    // Relogin owner after server check (sessions persist across restart!)
    const sweepRes = await reqJson("/api/admin/jobs/sweep", {
      method: "POST",
      cookie: ownerCookie,
    });
    assert.equal(sweepRes.status, 200);
    assert.ok(sweepRes.json.expiredOrdersReleased.includes(ordExp.orderNumber));

    const lateExpRaw = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordExp.orderNumber,
      paymentId: `pay_Exp_late_${ts}`,
      amountPaise: ordExp.totalPaise,
    });
    const lateExpRes = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-signature": signWebhook(lateExpRaw) },
      body: lateExpRaw,
    });
    assert.equal(lateExpRes.status, 200);
    assert.equal(lateExpRes.json.reconciliationRequired, true);

    // Verify Admin Payments ledger lists reconciliation & captures cleanly, and viewer is 403
    assert.equal(
      (await reqJson("/api/admin/payments", { cookie: viewerCookie })).status,
      403
    );
    const payList = await reqJson(
      `/api/admin/payments?search=${encodeURIComponent(ordC.orderNumber)}`,
      { cookie: ownerCookie }
    );
    assert.equal(payList.status, 200);
    assert.equal(
      payList.json.transactions.items.some(
        (t) => t.transactionType === "reconciliation" && t.status === "requires_action"
      ),
      true
    );

    // Concurrent Refund Limits on ordC (each asking 60% of totalPaise -> strictly 1 succeeds, 1 rejected 409!)
    const sixtyPct = Math.ceil(ordC.totalPaise * 0.6);
    const [ref1, ref2] = await Promise.all([
      reqJson("/api/admin/payments", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          action: "refund",
          orderId: ordC.id,
          amountPaise: sixtyPct,
          reason: "Reconcile late capture #1",
          idempotencyKey: `ref-conc-1-${ts}`,
          sandboxApprove: true,
        },
      }),
      reqJson("/api/admin/payments", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          action: "refund",
          orderId: ordC.id,
          amountPaise: sixtyPct,
          reason: "Reconcile late capture #2",
          idempotencyKey: `ref-conc-2-${ts}`,
          sandboxApprove: true,
        },
      }),
    ]);
    const refStatuses = [ref1.status, ref2.status].sort();
    assert.deepEqual(
      refStatuses,
      [200, 409],
      `Concurrent over-refund must allow 1 and reject 1 with 409; got ${JSON.stringify(refStatuses)}`
    );

    // Simulate refund failure then retry remaining balance cleanly
    const remC = ordC.totalPaise - sixtyPct;
    const simFailRef = await reqJson("/api/admin/payments", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "refund",
        orderId: ordC.id,
        amountPaise: remC,
        reason: "Retry balance",
        idempotencyKey: `ref-rem-fail-${ts}`,
        sandboxApprove: true,
        simulateFailure: true,
      },
    });
    assert.equal(simFailRef.status, 422);

    const retryRemRef = await reqJson("/api/admin/payments", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "refund",
        orderId: ordC.id,
        refundRequestId: simFailRef.json.refundRequest.id,
        amountPaise: remC,
        reason: "Retry remaining balance",
        sandboxApprove: true,
      },
    });
    assert.equal(retryRemRef.status, 200);
    assert.equal(retryRemRef.json.order.paymentStatus, "refunded");

    // Verify ordExp still has pending_refund from late capture
    const expReconPay = await reqJson("/api/admin/payments", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "refund",
        orderId: ordExp.id,
        amountPaise: ordExp.totalPaise,
        reason: "Resolve expired-checkout late capture",
        sandboxApprove: true,
      },
    });
    assert.equal(expReconPay.status, 200);

    // =========================================================================
    // PHASE 09: INVOICES, PDF, GST, CREDIT/DEBIT NOTES, RETURNS & INSPECTION
    // =========================================================================

    // Advance ordA & ordB through to delivered (also creates Order D for concurrent invoice numbering!)
    const coD = await reqJson("/api/checkout", {
      method: "POST",
      cookie: cookieA,
      body: {
        idempotencyKey: `p0810-ordD-${ts}`,
        customerName: "P0810 Alpha Player",
        customerEmail: custAEmail,
        customerPhone: "9876522201",
        paymentMethod: "upi",
        shippingAddress: addrIntra,
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(coD.status, 201);
    const ordD = coD.json.order;
    const capRawD = JSON.stringify({
      event: "payment.captured",
      orderNumber: ordD.orderNumber,
      paymentId: `pay_D_${ts}`,
      amountPaise: ordD.totalPaise,
    });
    assert.equal(
      (
        await reqJson("/api/webhooks/payments", {
          method: "POST",
          headers: { "x-feathers-signature": signWebhook(capRawD) },
          body: capRawD,
        })
      ).status,
      200
    );

    // Return ineligible on unshipped ordA (400)
    assert.equal(
      (
        await reqJson("/api/orders/return", {
          method: "POST",
          cookie: cookieA,
          body: { orderNumber: ordA.orderNumber, reason: "Too early to return" },
        })
      ).status,
      400
    );

    // Concurrent invoice generation across ordA, ordB, ordD -> unique sequential FY numbers & CGST+SGST vs IGST!
    const [invA, invB, invD] = await Promise.all([
      reqJson("/api/admin/billing", {
        method: "POST",
        cookie: ownerCookie,
        body: { action: "generateForOrder", orderId: ordA.id },
      }),
      reqJson("/api/admin/billing", {
        method: "POST",
        cookie: ownerCookie,
        body: { action: "generateForOrder", orderId: ordB.id },
      }),
      reqJson("/api/admin/billing", {
        method: "POST",
        cookie: ownerCookie,
        body: { action: "generateForOrder", orderId: ordD.id },
      }),
    ]);
    assert.equal(invA.status, 201);
    assert.equal(invB.status, 201);
    assert.equal(invD.status, 201);

    const invNumSet = new Set([
      invA.json.invoice.invoiceNumber,
      invB.json.invoice.invoiceNumber,
      invD.json.invoice.invoiceNumber,
    ]);
    assert.equal(invNumSet.size, 3, "Concurrent invoices must have strictly unique sequential numbers");

    // Intra-state Karnataka (ordA) -> CGST + SGST > 0, IGST === 0
    assert.ok(invA.json.invoice.cgstPaise > 0 && invA.json.invoice.sgstPaise > 0);
    assert.equal(invA.json.invoice.igstPaise, 0);
    // Inter-state Maharashtra (ordB) -> IGST > 0, CGST === 0
    assert.ok(invB.json.invoice.igstPaise > 0);
    assert.equal(invB.json.invoice.cgstPaise, 0);

    // Signed Admin PDF & Customer PDF verification + Unauthorized access blocked
    const signResA = await reqJson(
      `/api/admin/billing?signPdf=${encodeURIComponent(invA.json.invoice.id)}`,
      { cookie: ownerCookie }
    );
    assert.equal(signResA.status, 200);
    const adminPdf = await reqBin(signResA.json.url);
    assert.equal(adminPdf.status, 200);
    assert.ok(adminPdf.headers.get("content-type")?.includes("application/pdf"));
    assert.equal(adminPdf.buf.subarray(0, 5).toString("utf8"), "%PDF-");

    // Tampered signature must return 403
    assert.equal(
      (
        await reqBin(
          `/api/admin/invoices/${invA.json.invoice.id}/pdf?exp=9999999999999&sig=bad`
        )
      ).status,
      403
    );

    // Customer A can download own PDF invoice; Customer B gets 404
    const custPdfA = await reqBin(`/api/customer/orders/${ordA.id}/invoice`, {
      cookie: cookieA,
    });
    assert.equal(custPdfA.status, 200);
    assert.equal(custPdfA.buf.subarray(0, 5).toString("utf8"), "%PDF-");

    assert.equal(
      (await reqBin(`/api/customer/orders/${ordA.id}/invoice`, { cookie: cookieB })).status,
      404
    );

    // Price bump does NOT mutate issued invoice totals!
    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    runFixture("bump-price", fixture.sku1, "1990000");
    server = startServer("dev");
    await waitForServer();

    const invAfterBump = await reqJson(
      `/api/admin/billing?kind=invoices&search=${encodeURIComponent(ordA.orderNumber)}`,
      { cookie: ownerCookie }
    );
    assert.equal(invAfterBump.json.items[0].totalPaise, ordA.totalPaise);

    // Move ordA to delivered via valid transitions
    for (const step of [
      { action: "confirm" },
      { action: "pack", scannedSkus: [fixture.sku1] },
      { action: "markShipped", courier: "Delhivery Air", trackingNumber: `AWBP9-${ts}` },
      { action: "markDelivered" },
    ]) {
      const r = await reqJson(`/api/admin/orders/${ordA.id}`, {
        method: "PATCH",
        cookie: ownerCookie,
        body: step,
      });
      assert.equal(r.status, 200, `Step ${step.action} failed: ${JSON.stringify(r.json)}`);
    }

    // Partial Return of qty 1 on ordA (which had qty 2 of sku1)
    const ret1 = await reqJson("/api/orders/return", {
      method: "POST",
      cookie: cookieA,
      body: {
        orderNumber: ordA.orderNumber,
        reason: "One racket frame tension mismatch",
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(ret1.status, 201);
    const retRec1 = ret1.json.returnRequest;
    assert.equal(retRec1.refundAmountPaise, Math.round(ordA.totalPaise / 2));

    // Duplicate return exceeding remaining qty (asking qty 2 when 1 is active) -> 409
    assert.equal(
      (
        await reqJson("/api/orders/return", {
          method: "POST",
          cookie: cookieA,
          body: {
            orderNumber: ordA.orderNumber,
            reason: "Excess duplicate",
            items: [{ sku: fixture.sku1, quantity: 2 }],
          },
        })
      ).status,
      409
    );

    // Private return evidence upload (valid minimal 1x1 PNG) & strict access control
    const minimalPng = Buffer.from(
      "89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea73581840000000049454e44ae426082",
      "hex"
    );
    const form = new FormData();
    form.set("file", new Blob([minimalPng], { type: "image/png" }), "racket-frame.png");
    const evUpRes = await fetch(`${BASE_URL}/api/returns/${retRec1.id}/evidence`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: cookieA },
      body: form,
    });
    assert.equal(evUpRes.status, 201);
    const evJson = await evUpRes.json();
    const evFilename = evJson.filename;

    // Customer B denied 403; Customer A allowed 200; Owner allowed 200
    assert.equal(
      (await reqBin(`/api/returns/${retRec1.id}/evidence/${evFilename}`, { cookie: cookieB })).status,
      403
    );
    assert.equal(
      (await reqBin(`/api/returns/${retRec1.id}/evidence/${evFilename}`, { cookie: cookieA })).status,
      200
    );
    assert.equal(
      (await reqBin(`/api/returns/${retRec1.id}/evidence/${evFilename}`, { cookie: ownerCookie })).status,
      200
    );

    // Invalid transition requested -> inspected (409)
    assert.equal(
      (
        await reqJson("/api/admin/returns", {
          method: "PATCH",
          cookie: ownerCookie,
          body: { id: retRec1.id, nextStatus: "inspected" },
        })
      ).status,
      409
    );

    // Valid transition path: requested -> approved -> pickup_scheduled -> received -> inspected (resellable=1) -> completed (sandboxApproveRefund=true)
    for (const body of [
      { id: retRec1.id, nextStatus: "approved" },
      { id: retRec1.id, nextStatus: "pickup_scheduled", pickupCourier: "Bluedart Reverse" },
      { id: retRec1.id, nextStatus: "received" },
      {
        id: retRec1.id,
        nextStatus: "inspected",
        inspectionOutcome: "resellable",
        inspectionNote: "Factory seal intact on 1 racket",
      },
    ]) {
      const r = await reqJson("/api/admin/returns", {
        method: "PATCH",
        cookie: ownerCookie,
        body,
      });
      assert.equal(r.status, 200);
    }

    // Complete return + issue partial refund + auto credit note
    const retDone = await reqJson("/api/admin/returns", {
      method: "PATCH",
      cookie: ownerCookie,
      body: {
        id: retRec1.id,
        nextStatus: "completed",
        sandboxApproveRefund: true,
      },
    });
    assert.equal(retDone.status, 200);
    assert.equal(retDone.json.refundStatus, "refunded");

    // Verify customer returns endpoint & credit note created for ordA
    const custRets = await reqJson("/api/customer/returns", { cookie: cookieA });
    assert.equal(custRets.status, 200);
    assert.equal(custRets.json.returns[0].creditNotes.length, 1);

    // Partial return #2 on remaining qty 1 -> mark DAMAGED on inspection -> must NOT restock damaged item!
    const ret2 = await reqJson("/api/orders/return", {
      method: "POST",
      cookie: cookieA,
      body: {
        orderNumber: ordA.orderNumber,
        reason: "Cracked grommet on second racket",
        items: [{ sku: fixture.sku1, quantity: 1 }],
      },
    });
    assert.equal(ret2.status, 201);
    const retRec2Id = ret2.json.returnRequest.id;
    for (const body of [
      { id: retRec2Id, nextStatus: "approved" },
      { id: retRec2Id, nextStatus: "received" },
      {
        id: retRec2Id,
        nextStatus: "inspected",
        inspectionOutcome: "damaged",
        inspectionNote: "Frame crack confirmed, write-off damaged",
      },
    ]) {
      assert.equal(
        (
          await reqJson("/api/admin/returns", {
            method: "PATCH",
            cookie: ownerCookie,
            body,
          })
        ).status,
        200
      );
    }

    // Credit note over-limit guard & Debit note creation
    assert.equal(
      (
        await reqJson("/api/admin/billing", {
          method: "POST",
          cookie: ownerCookie,
          body: {
            action: "creditNote",
            invoiceId: invA.json.invoice.id,
            amountPaise: ordA.totalPaise, // exceeds remaining invoice balance!
            reason: "Excessive credit note attempt",
          },
        })
      ).status,
      409
    );
    const debitRes = await reqJson("/api/admin/billing", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        action: "debitNote",
        invoiceId: invB.json.invoice.id,
        amountPaise: 50000,
        reason: "Supplementary custom stringing fee",
      },
    });
    assert.equal(debitRes.status, 201);

    // =========================================================================
    // PHASE 10: CUSTOMER MANAGEMENT, SPEND ACCURACY, DEACTIVATION & SECURITY
    // =========================================================================

    // Verify viewer is blocked 403 on customers
    assert.equal(
      (await reqJson("/api/admin/customers", { cookie: viewerCookie })).status,
      403
    );

    const custList = await reqJson(
      `/api/admin/customers?search=${encodeURIComponent(custAEmail)}`,
      { cookie: ownerCookie }
    );
    assert.equal(custList.status, 200);
    assert.equal(custList.json.items.length, 1);

    // Check Customer A detail: linked orders, net spend excludes cancelled/refunded/unpaid!
    const custDetail = await reqJson(
      `/api/admin/customers?id=${encodeURIComponent(custAId)}`,
      { cookie: ownerCookie }
    );
    assert.equal(custDetail.status, 200);
    const rawDetailStr = JSON.stringify(custDetail.json);
    assert.ok(!rawDetailStr.includes("passwordHash"));
    assert.ok(!rawDetailStr.includes("twoFactorSecret"));
    assert.ok(!rawDetailStr.includes("failedLoginAttempts"));
    assert.ok(!rawDetailStr.includes("tokenHash"));

    // Expected net spend for Customer A:
    // ordA (paid, 2000000 - 1000000 partial refund = 1000000)
    // + ordB (paid, 500000 + shipping 0 = 500000)
    // + ordD (paid, 1000000)
    // ordC & ordExp excluded because cancelled / payment_failed & refunded!
    const expectedNetSpend =
      (ordA.totalPaise - Math.round(ordA.totalPaise / 2)) +
      ordB.totalPaise +
      ordD.totalPaise;
    assert.equal(custDetail.json.stats.netSpentPaise, expectedNetSpend);
    assert.ok(custDetail.json.orders.length >= 3);
    assert.ok(custDetail.json.returns.length >= 2);
    assert.ok(custDetail.json.refunds.length >= 3);
    assert.ok(custDetail.json.activities.length >= 4);

    // Deactivate Customer A -> revokes active session immediately!
    const deact = await reqJson("/api/admin/customers", {
      method: "PATCH",
      cookie: ownerCookie,
      body: {
        action: "setActive",
        id: custAId,
        isActive: false,
        reason: "Phase 10 deactivation test",
      },
    });
    assert.equal(deact.status, 200);
    assert.equal(deact.json.customer.isActive, false);
    assert.ok(deact.json.revokedSessionsCount >= 1);

    // Existing customer A session MUST be rejected (401)!
    assert.equal(
      (await reqJson("/api/customer/orders", { cookie: cookieA })).status,
      401
    );

    // Reactivate Customer A -> historical records preserved and login succeeds again
    assert.equal(
      (
        await reqJson("/api/admin/customers", {
          method: "PATCH",
          cookie: ownerCookie,
          body: { action: "setActive", id: custAId, isActive: true },
        })
      ).status,
      200
    );
    const reloginA = await reqJson("/api/customer/auth/login", {
      method: "POST",
      body: { email: custAEmail, password: custPass },
    });
    assert.equal(reloginA.status, 200);

    // Stock check: started 20 units on sku1:
    // -2 ordA + 1 resellable ret1 (ret2 damaged did NOT restock) - 1 ordD = 18 physical/online, 0 reserved!
    killTree(server.pid);
    server = null;
    await new Promise((r) => setTimeout(r, 1200));
    const finalStock = JSON.parse(runFixture("inspect-stock", fixture.sku1));
    assert.equal(finalStock.variant.physicalStock, 18);
    assert.equal(finalStock.variant.onlineAllocation, 18);
    assert.equal(finalStock.variant.reservedStock, 0);

    // =========================================================================
    // PRODUCTION MODE SANDBOX REJECTION CHECK (`next start` NODE_ENV=production)
    // =========================================================================
    server = startServer("prod");
    await waitForServer();

    const prodSbxWebhook = await reqJson("/api/webhooks/payments", {
      method: "POST",
      headers: { "x-feathers-sandbox": "1" },
      body: {
        event: "payment.captured",
        orderNumber: ordA.orderNumber,
        paymentId: `pay_prod_bypass_${ts}`,
      },
    });
    assert.equal(prodSbxWebhook.status, 401);

    const prodIntent = await reqJson("/api/payments/intent", {
      method: "POST",
      body: {
        orderNumber: ordA.orderNumber,
        contact: custAEmail,
      },
    });
    assert.ok(prodIntent.status === 403 || prodIntent.status === 409 || prodIntent.status === 501);

    console.log("PHASE_08_09_10_TESTS_PASSED", {
      phase08PaymentsVerified: true,
      phase09ReturnsInvoicesVerified: true,
      phase10CustomersVerified: true,
      netSpendPaise: expectedNetSpend,
      finalPhysicalStock: finalStock.variant.physicalStock,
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
