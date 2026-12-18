import { and, eq, or, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { escapeHtml } from "@/lib/security/sanitize";
import {
  ensureOrderInvoice,
  getInvoicePdfBytes,
  InvoiceServiceError,
} from "@/lib/server/invoice-service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function formatRsPaise(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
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
    return NextResponse.json(
      { error: "Order not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const invoiceEligible =
    Boolean(order.billingInvoiceNumber) ||
    order.paymentStatus === "paid" ||
    order.paymentStatus === "partially_refunded" ||
    order.paymentStatus === "refunded" ||
    order.status === "invoiced" ||
    order.status === "delivered";

  if (!invoiceEligible || order.status === "pending_payment" || order.status === "payment_failed") {
    return NextResponse.json(
      { error: "Tax invoice is available once payment or invoicing is completed." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  let invResult;
  try {
    invResult = await ensureOrderInvoice(order.id, user.id);
  } catch (err) {
    if (err instanceof InvoiceServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }

  const doc = await getInvoicePdfBytes(invResult.invoice.id);
  if (!doc) {
    return NextResponse.json(
      { error: "Invoice document unavailable." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (request.nextUrl.searchParams.get("format") === "html") {
    const inv = doc.invoice;
    const itemRowsHtml = inv.lineItems
      .map(
        (i) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #ddd;">${escapeHtml(i.productName)}<br><small style="color:#555;">${escapeHtml(i.variantLabel)} · SKU ${escapeHtml(i.sku)}</small></td>
        <td style="padding:10px;border-bottom:1px solid #ddd;font-family:monospace;">${escapeHtml(i.hsnCode)}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;">${i.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;">${escapeHtml(formatRsPaise(i.cgstPaise + i.sgstPaise + i.igstPaise))}</td>
        <td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;font-weight:600;">${escapeHtml(formatRsPaise(i.totalPaise))}</td>
      </tr>`
      )
      .join("");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escapeHtml(inv.invoiceNumber)}</title>
</head>
<body style="font-family:Inter,sans-serif;max-width:760px;margin:32px auto;padding:28px;border:1px solid #000;color:#111;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #000;padding-bottom:16px;">
    <div>
      <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#555;">TAX INVOICE / BILL OF SUPPLY</div>
      <h1 style="margin:6px 0 0;font-size:22px;">${escapeHtml(inv.sellerName)}</h1>
      <div style="font-size:12px;color:#444;margin-top:4px;">GSTIN: ${escapeHtml(inv.sellerGstin)} · ${escapeHtml(inv.sellerAddress)}</div>
    </div>
    <div style="text-align:right;font-family:monospace;font-size:12px;">
      <div><strong>Invoice No:</strong> ${escapeHtml(inv.invoiceNumber)}</div>
      <div><strong>Order No:</strong> ${escapeHtml(inv.orderNumber)}</div>
      <div><strong>Date:</strong> ${escapeHtml(inv.issuedAt.toISOString().slice(0, 10))}</div>
    </div>
  </div>
  <div style="margin:18px 0;font-size:13px;line-height:1.5;">
    <strong>Billed To:</strong> ${escapeHtml(inv.customerName)} (${escapeHtml(inv.customerEmail)})<br/>
    ${escapeHtml(inv.billingAddress.line1)}, ${escapeHtml(inv.billingAddress.city)}, ${escapeHtml(inv.billingAddress.state)} - ${escapeHtml(inv.billingAddress.pincode)}
    ${inv.customerGstin ? `<br/>Buyer GSTIN: ${escapeHtml(inv.customerGstin)}` : ""}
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
    <div>Taxable Subtotal: ${escapeHtml(formatRsPaise(inv.taxablePaise))}</div>
    ${
      inv.igstPaise > 0
        ? `<div>IGST: ${escapeHtml(formatRsPaise(inv.igstPaise))}</div>`
        : `<div>CGST: ${escapeHtml(formatRsPaise(inv.cgstPaise))} · SGST: ${escapeHtml(formatRsPaise(inv.sgstPaise))}</div>`
    }
    <div>Shipping: ${inv.shippingPaise === 0 ? "FREE" : escapeHtml(formatRsPaise(inv.shippingPaise))}</div>
    ${inv.discountPaise > 0 ? `<div>Discount: -${escapeHtml(formatRsPaise(inv.discountPaise))}</div>` : ""}
    <div style="font-size:16px;font-weight:700;border-top:1px solid #000;padding-top:8px;margin-top:6px;">Grand Total: ${escapeHtml(formatRsPaise(inv.totalPaise))}</div>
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

  return new NextResponse(new Uint8Array(doc.buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Feathers-Invoice-${order.orderNumber}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
