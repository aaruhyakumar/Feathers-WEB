import { and, eq, or, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { escapeHtml } from "@/lib/security/sanitize";

function formatRsPaise(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  await ensureDbReady();
  const db = getDb();

  // Strictly scope invoice download to the authenticated owner
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.id, id),
        or(
          eq(schema.orders.customerId, user.id),
          sql`lower(${schema.orders.customerEmail}) = ${user.email.toLowerCase()}`
        )
      )
    )
    .limit(1);

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const [items, settingsRows] = await Promise.all([
    db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id)),
    db
      .select()
      .from(schema.storeSettings)
      .where(eq(schema.storeSettings.id, 1))
      .limit(1),
  ]);

  const seller = settingsRows[0];
  const sellerName = seller?.sellerName ?? "Feathers Badminton Pvt. Ltd.";
  const sellerGstin = seller?.sellerGstin ?? "29AAACF1234K1Z9";
  const sellerAddress =
    seller?.sellerAddress ?? "100ft Road, Indiranagar, Bengaluru 560038";
  const invoiceNumber = order.billingInvoiceNumber ?? order.orderNumber;

  const itemRowsHtml = items
    .map((i) => {
      const customNote = i.customizationJson
        ? `<br><small style="color:#334155;">Custom stringing: ${escapeHtml(
            i.customizationJson.stringName
          )} · ${i.customizationJson.tensionLbs} lbs (Service ${
            i.customizationJson.stringingChargePaise === 0
              ? "Free"
              : escapeHtml(formatRsPaise(i.customizationJson.stringingChargePaise))
          })</small>`
        : "";
      return `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #ddd;">${escapeHtml(i.productName)}<br><small style="color:#555;">${escapeHtml(i.variantLabel)} · SKU ${escapeHtml(i.sku)}</small>${customNote}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;font-family:monospace;">${escapeHtml(i.hsnCode)}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;">${i.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;">${escapeHtml(formatRsPaise(i.gstPaise))}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;font-weight:600;">${escapeHtml(formatRsPaise(i.totalPaise))}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escapeHtml(invoiceNumber)}</title>
</head>
<body style="font-family:Inter,sans-serif;max-width:760px;margin:32px auto;padding:28px;border:1px solid #000;color:#111;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #000;padding-bottom:16px;">
    <div>
      <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#555;">TAX INVOICE / BILL OF SUPPLY</div>
      <h1 style="margin:6px 0 0;font-size:22px;">${escapeHtml(sellerName)}</h1>
      <div style="font-size:12px;color:#444;margin-top:4px;">GSTIN: ${escapeHtml(sellerGstin)} · ${escapeHtml(sellerAddress)}</div>
    </div>
    <div style="text-align:right;font-family:monospace;font-size:12px;">
      <div><strong>Invoice No:</strong> ${escapeHtml(invoiceNumber)}</div>
      <div><strong>Order No:</strong> ${escapeHtml(order.orderNumber)}</div>
      <div><strong>Date:</strong> ${escapeHtml(order.createdAt.toISOString().slice(0, 10))}</div>
    </div>
  </div>

  <div style="margin:18px 0;font-size:13px;line-height:1.5;">
    <strong>Billed / Shipped To:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.customerEmail)})<br/>
    ${escapeHtml(order.shippingAddress.line1)}, ${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(order.shippingAddress.state)} - ${escapeHtml(order.shippingAddress.pincode)}
    ${order.shippingAddress.gstin ? `<br/>Buyer GSTIN: ${escapeHtml(order.shippingAddress.gstin)}` : ""}
  </div>

  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:14px;">
    <thead>
      <tr style="background:#f5f5f5;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">
        <th style="padding:10px;border-bottom:1px solid #000;">Item</th>
        <th style="padding:10px;border-bottom:1px solid #000;">HSN</th>
        <th style="padding:10px;border-bottom:1px solid #000;text-align:right;">Qty</th>
        <th style="padding:10px;border-bottom:1px solid #000;text-align:right;">GST</th>
        <th style="padding:10px;border-bottom:1px solid #000;text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>${itemRowsHtml}</tbody>
  </table>

  <div style="margin-top:18px;text-align:right;font-family:monospace;font-size:13px;line-height:1.8;">
    <div>Taxable Subtotal: ${escapeHtml(formatRsPaise(order.subtotalPaise))}</div>
    <div>Included GST: ${escapeHtml(formatRsPaise(order.gstPaise))}</div>
    <div>Shipping: ${order.shippingPaise === 0 ? "FREE" : escapeHtml(formatRsPaise(order.shippingPaise))}</div>
    ${order.discountPaise > 0 ? `<div>Discount: -${escapeHtml(formatRsPaise(order.discountPaise))}</div>` : ""}
    <div style="font-size:16px;font-weight:700;border-top:1px solid #000;padding-top:8px;margin-top:6px;">Grand Total: ${escapeHtml(formatRsPaise(order.totalPaise))}</div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="Feathers-Invoice-${order.orderNumber}.html"`,
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
