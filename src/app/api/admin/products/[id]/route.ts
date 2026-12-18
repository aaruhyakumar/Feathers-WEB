import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import { adminDb } from "@/lib/server/admin-db";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";
import {
  ProductAdminError,
  deleteAdminProductSafely,
  mutateAdminProduct,
} from "@/lib/server/product-admin-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const { id } = await context.params;
  const canViewCost = ROLE_PERMISSIONS[auth.user.role].canViewCostAndProfit;
  const prod = await runWithServerActor(auth.user, () =>
    adminDb.products.getById(id, { canViewCost })
  );
  if (!prod) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json(prod);
}

const ProductPatchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("duplicate") }),
  z.object({ action: z.literal("archive"), reason: z.string().trim().min(2) }),
  z.object({ action: z.literal("restore") }),
  z.object({ action: z.literal("publish") }),
  z.object({ action: z.literal("unpublish") }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = ProductPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product action." }, { status: 400 });
  }

  await ensureDbReady();
  const { id } = await context.params;
  try {
    const res = await mutateAdminProduct(
      auth.user,
      id,
      parsed.data.action,
      parsed.data.action === "archive" ? parsed.data.reason : undefined
    );
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof ProductAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Product update failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const { id } = await context.params;
  try {
    const res = await deleteAdminProductSafely(auth.user, id);
    return NextResponse.json(res);
  } catch (err) {
    if (err instanceof ProductAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Product delete failed." },
      { status: 400 }
    );
  }
}
