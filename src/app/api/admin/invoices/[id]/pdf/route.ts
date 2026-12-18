import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { formatAdminDate, formatRs } from "@/lib/format";
import { escapeHtml } from "@/lib/security/sanitize";
import {
  requireAdminApi,
  verifyInvoicePdfSignature,
} from "@/lib/server/admin-gateway";
import { getInvoicePdfBytes } from "@/lib/server/invoice-service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const exp = request.nextUrl.searchParams.get("exp");
  const sig = request.nextUrl.searchParams.get("sig");

  const hasValidSig = verifyInvoicePdfSignature(id, exp, sig);
  if (!hasValidSig) {
    const auth = await requireAdminApi(request, "canManageInvoices");
    if ("errorResponse" in auth) {
      return NextResponse.json(
        { error: "Invalid or expired signed invoice link." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  await ensureDbReady();
  const doc = await getInvoicePdfBytes(id);
  if (!doc) {
    return NextResponse.json(
      { error: "Invoice not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const format = request.nextUrl.searchParams.get("format");
  if (format === "html") {
    const inv = doc.invoice;
    const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(inv.invoiceNumber)}</title></head>
<body style="font-family:Inter,sans-serif;max-width:720px;margin:32px auto;padding:24px;border:1px solid #111;">
  <h1>TAX INVOICE · ${escapeHtml(inv.invoiceNumber)}</h1>
  <p>${escapeHtml(inv.sellerName)} · GSTIN ${escapeHtml(inv.sellerGstin)} · ${escapeHtml(inv.sellerAddress)}</p>
  <hr />
  <p><strong>Customer:</strong> ${escapeHtml(inv.customerName)} (${escapeHtml(inv.customerGstin || "Consumer")})</p>
  <p><strong>Order:</strong> ${escapeHtml(inv.orderNumber)} · <strong>Issued:</strong> ${escapeHtml(formatAdminDate(inv.issuedAt.toISOString()))}</p>
  <p><strong>Taxable:</strong> ${escapeHtml(formatRs(inv.taxablePaise))} | <strong>CGST:</strong> ${escapeHtml(formatRs(inv.cgstPaise))} | <strong>SGST:</strong> ${escapeHtml(formatRs(inv.sgstPaise))} | <strong>IGST:</strong> ${escapeHtml(formatRs(inv.igstPaise))}</p>
  <h2>Grand Total: ${escapeHtml(formatRs(inv.totalPaise))}</h2>
</body>
</html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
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
      "Content-Disposition": `inline; filename="${doc.invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
