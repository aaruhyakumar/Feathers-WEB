import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import {
  parsePaginationQuery,
  requireAdminApi,
  signInvoicePdfUrl,
} from "@/lib/server/admin-gateway";
import {
  ensureOrderInvoice,
  InvoiceServiceError,
  issueCreditNoteAction,
  issueDebitNoteAction,
  listAdminCreditNotes,
  listAdminDebitNotes,
  listAdminInvoices,
  resendInvoiceEmailAction,
} from "@/lib/server/invoice-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageInvoices");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();

  const signPdf = request.nextUrl.searchParams.get("signPdf");
  if (signPdf) {
    return NextResponse.json(
      { url: signInvoicePdfUrl(signPdf) },
      { headers: NO_STORE_HEADERS }
    );
  }

  const kind = request.nextUrl.searchParams.get("kind") || "invoices";
  const query = parsePaginationQuery(request);

  if (kind === "creditNotes") {
    const res = await listAdminCreditNotes(query);
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  }
  if (kind === "debitNotes") {
    const res = await listAdminDebitNotes();
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  }
  const res = await listAdminInvoices(query);
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const BillingPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generateForOrder"),
    orderId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("creditNote"),
    invoiceId: z.string().uuid(),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(2).max(500),
  }),
  z.object({
    action: z.literal("debitNote"),
    invoiceId: z.string().uuid(),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(2).max(500),
  }),
  z.object({
    action: z.literal("resendEmail"),
    invoiceId: z.string().uuid(),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageInvoices");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = BillingPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid billing request." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const a = parsed.data;
    switch (a.action) {
      case "generateForOrder": {
        const res = await ensureOrderInvoice(a.orderId, auth.user.id);
        return NextResponse.json(res, {
          status: res.newlyIssued ? 201 : 200,
          headers: NO_STORE_HEADERS,
        });
      }
      case "creditNote": {
        const res = await issueCreditNoteAction({
          actor: auth.user,
          invoiceId: a.invoiceId,
          amountPaise: a.amountPaise,
          reason: a.reason,
        });
        return NextResponse.json(res, { status: 201, headers: NO_STORE_HEADERS });
      }
      case "debitNote": {
        const res = await issueDebitNoteAction({
          actor: auth.user,
          invoiceId: a.invoiceId,
          amountPaise: a.amountPaise,
          reason: a.reason,
        });
        return NextResponse.json(res, { status: 201, headers: NO_STORE_HEADERS });
      }
      case "resendEmail": {
        const res = await resendInvoiceEmailAction({
          actor: auth.user,
          invoiceId: a.invoiceId,
        });
        return NextResponse.json(res, { headers: NO_STORE_HEADERS });
      }
    }
  } catch (err) {
    if (err instanceof InvoiceServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
