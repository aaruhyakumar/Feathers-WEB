import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { CatalogBrandRecord, CatalogCategoryRecord } from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import { isSafeUrl } from "@/lib/security/sanitize";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

export class TaxonomyServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "TaxonomyServiceError";
    this.status = status;
    this.code = code;
  }
}

function toSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function listCatalogCategories(): Promise<CatalogCategoryRecord[]> {
  const db = getDb();
  const [cats, prods] = await Promise.all([
    db
      .select()
      .from(schema.catalogCategories)
      .orderBy(asc(schema.catalogCategories.displayOrder), asc(schema.catalogCategories.name)),
    db.select({ category: schema.products.category }).from(schema.products),
  ]);

  const counts = new Map<string, number>();
  for (const p of prods) {
    counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  }

  return cats.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    parentSlug: c.parentSlug ?? null,
    description: c.description,
    imageUrl: c.imageUrl,
    displayOrder: c.displayOrder,
    isVisible: c.isVisible,
    isArchived: c.isArchived,
    productCount: counts.get(c.slug) ?? 0,
  }));
}

export async function upsertCatalogCategory(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    id?: string;
    name: string;
    slug?: string;
    parentSlug?: string | null;
    description?: string;
    imageUrl?: string;
    displayOrder?: number;
    isVisible?: boolean;
    isArchived?: boolean;
  }
): Promise<CatalogCategoryRecord> {
  const db = getDb();
  const slug = toSlug(input.slug || input.name);
  if (slug.length < 2) {
    throw new TaxonomyServiceError(400, "INVALID_SLUG", "Category slug must be at least 2 characters.");
  }
  if (input.imageUrl && !isSafeUrl(input.imageUrl)) {
    throw new TaxonomyServiceError(400, "INVALID_URL", "Invalid category image URL.");
  }

  const [dup] = await db
    .select({ id: schema.catalogCategories.id })
    .from(schema.catalogCategories)
    .where(eq(schema.catalogCategories.slug, slug))
    .limit(1);
  if (dup && dup.id !== input.id) {
    throw new TaxonomyServiceError(409, "DUPLICATE_SLUG", `Category slug "${slug}" already exists.`);
  }

  const values = {
    slug,
    name: input.name.trim(),
    parentSlug: input.parentSlug?.trim() || null,
    description: (input.description ?? "").trim(),
    imageUrl: (input.imageUrl ?? "").trim(),
    displayOrder: input.displayOrder ?? 0,
    isVisible: input.isVisible ?? true,
    isArchived: input.isArchived ?? false,
    updatedAt: new Date(),
  };

  let row: typeof schema.catalogCategories.$inferSelect;
  if (input.id) {
    const [u] = await db
      .update(schema.catalogCategories)
      .set(values)
      .where(eq(schema.catalogCategories.id, input.id))
      .returning();
    if (!u) throw new TaxonomyServiceError(404, "CATEGORY_NOT_FOUND", "Category not found.");
    row = u;
  } else {
    const [c] = await db.insert(schema.catalogCategories).values(values).returning();
    row = c;
  }

  await recordAuditLog({
    actor,
    action: input.id ? "category.updated" : "category.created",
    entityType: "catalog_category",
    entityId: row.id,
    afterData: { slug: row.slug, name: row.name, isArchived: row.isArchived },
  });
  revalidateStorefrontCatalogue();

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    parentSlug: row.parentSlug ?? null,
    description: row.description,
    imageUrl: row.imageUrl,
    displayOrder: row.displayOrder,
    isVisible: row.isVisible,
    isArchived: row.isArchived,
  };
}

export async function deleteCatalogCategory(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  id: string
): Promise<void> {
  const db = getDb();
  const [cat] = await db
    .select()
    .from(schema.catalogCategories)
    .where(eq(schema.catalogCategories.id, id))
    .limit(1);
  if (!cat) throw new TaxonomyServiceError(404, "CATEGORY_NOT_FOUND", "Category not found.");

  const refs = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(eq(schema.products.category, cat.slug))
    .limit(1);
  if (refs.length > 0) {
    throw new TaxonomyServiceError(
      409,
      "CATEGORY_IN_USE",
      "Cannot delete a category referenced by existing products. Archive it instead."
    );
  }

  await db.delete(schema.catalogCategories).where(eq(schema.catalogCategories.id, id));
  await recordAuditLog({
    actor,
    action: "category.deleted",
    entityType: "catalog_category",
    entityId: id,
    beforeData: { slug: cat.slug },
  });
  revalidateStorefrontCatalogue();
}

export async function listCatalogBrands(): Promise<CatalogBrandRecord[]> {
  const db = getDb();
  const [brands, prods] = await Promise.all([
    db
      .select()
      .from(schema.catalogBrands)
      .orderBy(asc(schema.catalogBrands.displayOrder), asc(schema.catalogBrands.name)),
    db.select({ brand: schema.products.brand }).from(schema.products),
  ]);

  const counts = new Map<string, number>();
  for (const p of prods) {
    counts.set(p.brand.toLowerCase(), (counts.get(p.brand.toLowerCase()) ?? 0) + 1);
  }

  return brands.map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    description: b.description,
    logoUrl: b.logoUrl,
    displayOrder: b.displayOrder,
    isVisible: b.isVisible,
    isArchived: b.isArchived,
    productCount: counts.get(b.name.toLowerCase()) ?? 0,
  }));
}

export async function upsertCatalogBrand(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    id?: string;
    name: string;
    slug?: string;
    description?: string;
    logoUrl?: string;
    displayOrder?: number;
    isVisible?: boolean;
    isArchived?: boolean;
  }
): Promise<CatalogBrandRecord> {
  const db = getDb();
  const slug = toSlug(input.slug || input.name);
  if (slug.length < 2) {
    throw new TaxonomyServiceError(400, "INVALID_SLUG", "Brand slug must be at least 2 characters.");
  }
  if (input.logoUrl && !isSafeUrl(input.logoUrl)) {
    throw new TaxonomyServiceError(400, "INVALID_URL", "Invalid brand logo URL.");
  }

  const [dupSlug] = await db
    .select({ id: schema.catalogBrands.id })
    .from(schema.catalogBrands)
    .where(eq(schema.catalogBrands.slug, slug))
    .limit(1);
  if (dupSlug && dupSlug.id !== input.id) {
    throw new TaxonomyServiceError(409, "DUPLICATE_SLUG", `Brand slug "${slug}" already exists.`);
  }

  const values = {
    slug,
    name: input.name.trim(),
    description: (input.description ?? "").trim(),
    logoUrl: (input.logoUrl ?? "").trim(),
    displayOrder: input.displayOrder ?? 0,
    isVisible: input.isVisible ?? true,
    isArchived: input.isArchived ?? false,
    updatedAt: new Date(),
  };

  let row: typeof schema.catalogBrands.$inferSelect;
  if (input.id) {
    const [u] = await db
      .update(schema.catalogBrands)
      .set(values)
      .where(eq(schema.catalogBrands.id, input.id))
      .returning();
    if (!u) throw new TaxonomyServiceError(404, "BRAND_NOT_FOUND", "Brand not found.");
    row = u;
  } else {
    const [c] = await db.insert(schema.catalogBrands).values(values).returning();
    row = c;
  }

  await recordAuditLog({
    actor,
    action: input.id ? "brand.updated" : "brand.created",
    entityType: "catalog_brand",
    entityId: row.id,
    afterData: { slug: row.slug, name: row.name, isArchived: row.isArchived },
  });
  revalidateStorefrontCatalogue();

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    logoUrl: row.logoUrl,
    displayOrder: row.displayOrder,
    isVisible: row.isVisible,
    isArchived: row.isArchived,
  };
}

export async function deleteCatalogBrand(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  id: string
): Promise<void> {
  const db = getDb();
  const [brand] = await db
    .select()
    .from(schema.catalogBrands)
    .where(eq(schema.catalogBrands.id, id))
    .limit(1);
  if (!brand) throw new TaxonomyServiceError(404, "BRAND_NOT_FOUND", "Brand not found.");

  const refs = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(eq(schema.products.brand, brand.name))
    .limit(1);
  if (refs.length > 0) {
    throw new TaxonomyServiceError(
      409,
      "BRAND_IN_USE",
      "Cannot delete a brand referenced by existing products. Archive it instead."
    );
  }

  await db.delete(schema.catalogBrands).where(eq(schema.catalogBrands.id, id));
  await recordAuditLog({
    actor,
    action: "brand.deleted",
    entityType: "catalog_brand",
    entityId: id,
    beforeData: { slug: brand.slug, name: brand.name },
  });
  revalidateStorefrontCatalogue();
}
