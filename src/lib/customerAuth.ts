import { NextResponse, type NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import {
  SESSION_COOKIE_NAME,
  createUserSession,
  getCurrentSessionUser,
  revokeCurrentSession,
} from "@/lib/auth";
import { PRODUCTS } from "@/data/products";

export interface CustomerPublicUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "customer";
  createdAt: string;
}

const VALID_STATIC_SLUGS = new Set(PRODUCTS.map((p) => p.slug));

export async function requireCustomerUser(): Promise<CustomerPublicUser | null> {
  const sessionUser = await getCurrentSessionUser();
  if (!sessionUser || sessionUser.role !== "customer" || !sessionUser.isActive) {
    return null;
  }

  await ensureDbReady();
  const db = getDb();
  const [row] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      role: schema.users.role,
      isActive: schema.users.isActive,
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .where(eq(schema.users.id, sessionUser.id))
    .limit(1);

  if (!row || row.role !== "customer" || !row.isActive) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: "customer",
    createdAt: row.createdAt.toISOString(),
  };
}

export async function setCustomerSessionCookie(
  response: NextResponse,
  request: NextRequest,
  user: { id: string; name: string; email: string }
): Promise<void> {
  const { cookieValue, expiresAt } = await createUserSession(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: "customer",
      isActive: true,
    },
    {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent") ?? null,
    }
  );

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";

  response.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    expires: expiresAt,
  });
}

export async function clearCustomerSessionCookie(
  response: NextResponse,
  request: NextRequest
): Promise<void> {
  await revokeCurrentSession();
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
}

export async function ensureDefaultWishlistCollection(
  userId: string
): Promise<string> {
  await ensureDbReady();
  const db = getDb();

  const existing = await db
    .select({ id: schema.wishlistCollections.id })
    .from(schema.wishlistCollections)
    .where(eq(schema.wishlistCollections.userId, userId))
    .orderBy(asc(schema.wishlistCollections.createdAt))
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  const [created] = await db
    .insert(schema.wishlistCollections)
    .values({
      userId,
      name: "Saved Gear",
    })
    .returning({ id: schema.wishlistCollections.id });

  return created.id;
}

/**
 * Merges guest wishlist slugs cleanly into customer_wishlists with zero duplicates,
 * verifying each slug exists in published products or the static catalogue.
 */
export async function mergeCustomerWishlistSlugs(
  userId: string,
  candidateSlugs: string[],
  collectionId?: string
): Promise<string[]> {
  await ensureDbReady();
  const db = getDb();
  const defaultCollectionId =
    collectionId ?? (await ensureDefaultWishlistCollection(userId));

  const deduped = Array.from(
    new Set(
      candidateSlugs
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 100);

  if (deduped.length > 0) {
    const dbProducts = await db
      .select({
        slug: schema.products.slug,
        pricePaise: schema.products.pricePaise,
      })
      .from(schema.products)
      .where(eq(schema.products.status, "published"));
    const dbPriceMap = new Map(dbProducts.map((p) => [p.slug, p.pricePaise]));
    const staticPriceMap = new Map(
      PRODUCTS.map((p) => [p.slug, Math.round(p.price * 100)])
    );
    const validSet = new Set([
      ...VALID_STATIC_SLUGS,
      ...dbProducts.map((p) => p.slug),
    ]);

    const existingRows = await db
      .select({ productSlug: schema.customerWishlists.productSlug })
      .from(schema.customerWishlists)
      .where(eq(schema.customerWishlists.userId, userId));
    const existingSet = new Set(existingRows.map((r) => r.productSlug));

    const toInsert = deduped.filter(
      (slug) => validSet.has(slug) && !existingSet.has(slug)
    );
    if (toInsert.length > 0) {
      await db
        .insert(schema.customerWishlists)
        .values(
          toInsert.map((productSlug) => ({
            userId,
            collectionId: defaultCollectionId,
            productSlug,
            savedPricePaise:
              dbPriceMap.get(productSlug) ??
              staticPriceMap.get(productSlug) ??
              null,
          }))
        )
        .onConflictDoNothing();
    }
  }

  const finalRows = await db
    .select({
      productSlug: schema.customerWishlists.productSlug,
      createdAt: schema.customerWishlists.createdAt,
    })
    .from(schema.customerWishlists)
    .where(eq(schema.customerWishlists.userId, userId));

  return finalRows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((r) => r.productSlug);
}
