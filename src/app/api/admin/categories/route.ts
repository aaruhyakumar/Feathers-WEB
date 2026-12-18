import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  deleteCatalogCategory,
  listCatalogCategories,
  TaxonomyServiceError,
  upsertCatalogCategory,
} from "@/lib/server/catalog-taxonomy-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const categories = await listCatalogCategories();
  return NextResponse.json({ categories }, { headers: NO_STORE_HEADERS });
}

const CategoryUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(80).optional(),
  parentSlug: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(400).optional(),
  imageUrl: z.string().trim().max(400).optional(),
  displayOrder: z.number().int().optional(),
  isVisible: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = CategoryUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const category = await upsertCatalogCategory(auth.user, parsed.data);
    return NextResponse.json(
      { category },
      { status: parsed.data.id ? 200 : 201, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof TaxonomyServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { error: "Category id query parameter is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    await deleteCatalogCategory(auth.user, id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof TaxonomyServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
