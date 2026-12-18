import type { AddressSnapshot, InvoiceLineItemSnapshotJson } from "@/db/schema";

function escapePdfText(input: string): string {
  return input
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .replace(/[^\x20-\x7e]/g, " ");
}

function formatInrAscii(paise: number): string {
  const rs = (paise / 100).toFixed(2);
  return `INR ${rs}`;
}

/**
 * Generates a valid, self-contained single-page PDF 1.4 binary buffer using standard Type1 Helvetica fonts.
 * Works across all servers/runtimes without native Chromium or canvas dependencies.
 */
export function buildSimpleTextPdfBuffer(lines: string[]): Buffer {
  const clamped = lines.slice(0, 56);
  const contentOps: string[] = ["BT", "/F1 10 Tf", "48 760 Td", "13 TL"];

  clamped.forEach((rawLine, idx) => {
    const safe = escapePdfText(rawLine).slice(0, 96);
    if (idx === 0) {
      contentOps.push("/F2 13 Tf");
      contentOps.push(`(${safe}) Tj`);
      contentOps.push("/F1 9.5 Tf");
    } else {
      contentOps.push(`T* (${safe}) Tj`);
    }
  });
  contentOps.push("ET");

  const streamBody = contentOps.join("\n");
  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamBody, "utf8")} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
  ];

  let output = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(output, "utf8"));
    output += obj;
  }

  const xrefOffset = Buffer.byteLength(output, "utf8");
  output += `xref\n0 ${objects.length + 1}\n`;
  output += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    output += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(output, "utf8");
}

export function generateTaxInvoicePdf(params: {
  invoiceNumber: string;
  financialYear: string;
  orderNumber: string;
  issuedAt: Date;
  sellerName: string;
  sellerGstin: string;
  sellerState: string;
  sellerAddress: string;
  customerName: string;
  customerEmail: string;
  customerGstin: string | null;
  billingAddress: AddressSnapshot;
  shippingAddress: AddressSnapshot;
  lineItems: InvoiceLineItemSnapshotJson[];
  taxablePaise: number;
  discountPaise: number;
  shippingPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  status: string;
}): Buffer {
  const lines: string[] = [
    `TAX INVOICE ${params.invoiceNumber} (${params.status.toUpperCase()})`,
    `Seller: ${params.sellerName} | GSTIN: ${params.sellerGstin}`,
    `Address: ${params.sellerAddress} (${params.sellerState})`,
    `Order: ${params.orderNumber} | FY: ${params.financialYear} | Date: ${params.issuedAt.toISOString().slice(0, 10)}`,
    `Bill To: ${params.customerName} (${params.customerEmail}) | Customer GSTIN: ${params.customerGstin || "B2C Consumer"}`,
    `Billing: ${params.billingAddress.line1}, ${params.billingAddress.city}, ${params.billingAddress.state} - ${params.billingAddress.pincode}`,
    `Ship To: ${params.shippingAddress.line1}, ${params.shippingAddress.city}, ${params.shippingAddress.state} - ${params.shippingAddress.pincode}`,
    "--------------------------------------------------------------------------------",
    "SKU | Item | HSN | Qty | Taxable | GST | Total",
    "--------------------------------------------------------------------------------",
  ];

  for (const item of params.lineItems.slice(0, 28)) {
    const gstSum = item.cgstPaise + item.sgstPaise + item.igstPaise;
    lines.push(
      `${item.sku} | ${item.productName.slice(0, 24)} | ${item.hsnCode} | x${item.quantity} | ${formatInrAscii(item.taxablePaise)} | ${formatInrAscii(gstSum)} | ${formatInrAscii(item.totalPaise)}`
    );
  }

  lines.push("--------------------------------------------------------------------------------");
  lines.push(`Taxable Subtotal: ${formatInrAscii(params.taxablePaise)}`);
  if (params.igstPaise > 0) {
    lines.push(`IGST: ${formatInrAscii(params.igstPaise)}`);
  } else {
    lines.push(
      `CGST: ${formatInrAscii(params.cgstPaise)} | SGST: ${formatInrAscii(params.sgstPaise)}`
    );
  }
  lines.push(`Shipping: ${params.shippingPaise === 0 ? "FREE" : formatInrAscii(params.shippingPaise)}`);
  if (params.discountPaise > 0) {
    lines.push(`Discount: -${formatInrAscii(params.discountPaise)}`);
  }
  lines.push(`GRAND TOTAL: ${formatInrAscii(params.totalPaise)}`);
  lines.push("Immutable statutory GST tax invoice generated by FEATHERS.");

  return buildSimpleTextPdfBuffer(lines);
}
