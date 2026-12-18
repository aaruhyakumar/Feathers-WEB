import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { ImportRowSchema } from "@/lib/domain/import-csv";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  ProductAdminError,
  bulkUpdateAdminProducts,
  importAdminProductRows,
} from "@/lib/server/product-admin-service";

const BulkSchema = z.object({
  productIds: z.array(z.string()).min(1),
  action: z.enum([
    "publish",
    "draft",
    "archive",
    "price_percent",
    "stock_delta",
    "category",
  ]),
  value: z.union([z.string(), z.number()]).optional(),
  reason: z.string().trim().min(1),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = BulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bulk update." }, { status: 400 });
  }

  await ensureDbReady();
  try {
    const res = await bulkUpdateAdminProducts(auth.user, parsed.data);
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof ProductAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Bulk update failed." },
      { status: 400 }
    );
  }
}

const ImportBodySchema = z.object({
  rows: z.array(ImportRowSchema).min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = ImportBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid import rows." }, { status: 400 });
  }

  await ensureDbReady();
  try {
    const res = await importAdminProductRows(auth.user, parsed.data.rows);
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof ProductAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CSV import failed." },
      { status: 400 }
    );
  }
}
