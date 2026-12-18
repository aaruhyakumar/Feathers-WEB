import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  createPosBillSale,
  listPosBills,
  PosServiceError,
} from "@/lib/server/pos-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageInvoices");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const bills = await listPosBills(50);
  return NextResponse.json({ bills }, { headers: NO_STORE_HEADERS });
}

const PosSaleSchema = z.object({
  customerId: z.string().uuid().optional(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(8).max(20),
  customerGstin: z.string().trim().max(20).nullable().optional(),
  customerState: z.string().trim().max(80).optional(),
  discountPaise: z.number().int().min(0).default(0),
  paymentEvidence: z.string().trim().max(200).optional(),
  lines: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
  payments: z
    .array(
      z.object({
        method: z.enum(["cash", "upi", "card", "pending"]),
        amountPaise: z.number().int().positive(),
        reference: z.string().trim().max(120).optional(),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageInvoices");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = PosSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid POS sale payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const bill = await createPosBillSale(auth.user, parsed.data);
    return NextResponse.json({ bill }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof PosServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
