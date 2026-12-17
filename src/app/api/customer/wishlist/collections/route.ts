import { randomBytes } from "crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import {
  ensureDefaultWishlistCollection,
  requireCustomerUser,
} from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const CreateCollectionSchema = z.object({
  name: z.string().trim().min(1, "Collection name is required").max(48),
});

const PatchCollectionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("rename"),
    collectionId: z.string().uuid(),
    name: z.string().trim().min(1).max(48),
  }),
  z.object({
    action: z.literal("share_generate"),
    collectionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("share_toggle"),
    collectionId: z.string().uuid(),
    isPublic: z.boolean(),
  }),
  z.object({
    action: z.literal("share_revoke"),
    collectionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("move_item"),
    productSlug: z.string().trim().min(1).max(120),
    targetCollectionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("item_alerts"),
    productSlug: z.string().trim().min(1).max(120),
    alertBackInStock: z.boolean().optional(),
    alertPriceDrop: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("update_variant"),
    productSlug: z.string().trim().min(1).max(120),
    preferredColour: z.string().trim().max(80).nullable().optional(),
    preferredSize: z.string().trim().max(80).nullable().optional(),
  }),
]);

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDefaultWishlistCollection(user.id);
  const db = getDb();

  const [collections, items] = await Promise.all([
    db
      .select()
      .from(schema.wishlistCollections)
      .where(eq(schema.wishlistCollections.userId, user.id))
      .orderBy(asc(schema.wishlistCollections.createdAt)),
    db
      .select()
      .from(schema.customerWishlists)
      .where(eq(schema.customerWishlists.userId, user.id))
      .orderBy(desc(schema.customerWishlists.createdAt)),
  ]);

  return NextResponse.json({
    collections: collections.map((c) => ({
      id: c.id,
      name: c.name,
      isPublic: c.isPublic,
      shareToken: c.shareToken,
      createdAt: c.createdAt.toISOString(),
    })),
    entries: items.map((i) => ({
      slug: i.productSlug,
      collectionId: i.collectionId ?? collections[0]?.id ?? null,
      savedPricePaise: i.savedPricePaise ?? null,
      preferredColour: i.preferredColour ?? null,
      preferredSize: i.preferredSize ?? null,
      alertBackInStock: i.alertBackInStock,
      alertPriceDrop: i.alertPriceDrop,
      createdAt: i.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateCollectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid collection name." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const existing = await db
    .select()
    .from(schema.wishlistCollections)
    .where(eq(schema.wishlistCollections.userId, user.id));

  if (existing.length >= 12) {
    return NextResponse.json(
      { error: "Maximum of 12 wishlist collections reached." },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(schema.wishlistCollections)
    .values({
      userId: user.id,
      name: parsed.data.name,
    })
    .returning();

  return NextResponse.json(
    {
      collection: {
        id: created.id,
        name: created.name,
        isPublic: created.isPublic,
        shareToken: created.shareToken,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PatchCollectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid collection update payload." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const payload = parsed.data;

  if (payload.action === "move_item") {
    const [targetCol] = await db
      .select({ id: schema.wishlistCollections.id })
      .from(schema.wishlistCollections)
      .where(
        and(
          eq(schema.wishlistCollections.id, payload.targetCollectionId),
          eq(schema.wishlistCollections.userId, user.id)
        )
      )
      .limit(1);

    if (!targetCol) {
      return NextResponse.json({ error: "Collection not found." }, { status: 404 });
    }

    await db
      .update(schema.customerWishlists)
      .set({ collectionId: targetCol.id })
      .where(
        and(
          eq(schema.customerWishlists.userId, user.id),
          eq(schema.customerWishlists.productSlug, payload.productSlug)
        )
      );

    return NextResponse.json({ ok: true });
  }

  if (payload.action === "update_variant") {
    await db
      .update(schema.customerWishlists)
      .set({
        preferredColour: payload.preferredColour ?? null,
        preferredSize: payload.preferredSize ?? null,
      })
      .where(
        and(
          eq(schema.customerWishlists.userId, user.id),
          eq(schema.customerWishlists.productSlug, payload.productSlug)
        )
      );
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "item_alerts") {
    await db
      .update(schema.customerWishlists)
      .set({
        ...(payload.alertBackInStock !== undefined
          ? { alertBackInStock: payload.alertBackInStock }
          : {}),
        ...(payload.alertPriceDrop !== undefined
          ? { alertPriceDrop: payload.alertPriceDrop }
          : {}),
      })
      .where(
        and(
          eq(schema.customerWishlists.userId, user.id),
          eq(schema.customerWishlists.productSlug, payload.productSlug)
        )
      );
    return NextResponse.json({ ok: true });
  }

  const [owned] = await db
    .select()
    .from(schema.wishlistCollections)
    .where(
      and(
        eq(schema.wishlistCollections.id, payload.collectionId),
        eq(schema.wishlistCollections.userId, user.id)
      )
    )
    .limit(1);

  if (!owned) {
    return NextResponse.json({ error: "Collection not found." }, { status: 404 });
  }

  const updateFields: Partial<typeof schema.wishlistCollections.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (payload.action === "rename") {
    updateFields.name = payload.name;
  } else if (payload.action === "share_generate") {
    updateFields.shareToken = owned.shareToken ?? randomBytes(18).toString("base64url");
    updateFields.isPublic = true;
  } else if (payload.action === "share_toggle") {
    updateFields.isPublic = payload.isPublic;
    if (payload.isPublic && !owned.shareToken) {
      updateFields.shareToken = randomBytes(18).toString("base64url");
    }
  } else if (payload.action === "share_revoke") {
    updateFields.shareToken = null;
    updateFields.isPublic = false;
  }

  const [updated] = await db
    .update(schema.wishlistCollections)
    .set(updateFields)
    .where(
      and(
        eq(schema.wishlistCollections.id, payload.collectionId),
        eq(schema.wishlistCollections.userId, user.id)
      )
    )
    .returning();

  return NextResponse.json({
    collection: {
      id: updated.id,
      name: updated.name,
      isPublic: updated.isPublic,
      shareToken: updated.shareToken,
      createdAt: updated.createdAt.toISOString(),
    },
  });
}

export async function DELETE(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json({ error: "Collection id required." }, { status: 400 });
  }

  await ensureDbReady();
  const db = getDb();

  const userCollections = await db
    .select()
    .from(schema.wishlistCollections)
    .where(eq(schema.wishlistCollections.userId, user.id))
    .orderBy(asc(schema.wishlistCollections.createdAt));

  if (userCollections.length <= 1) {
    return NextResponse.json(
      { error: "At least one wishlist collection must remain." },
      { status: 400 }
    );
  }

  const target = userCollections.find((c) => c.id === id);
  if (!target) {
    return NextResponse.json({ error: "Collection not found." }, { status: 404 });
  }

  const fallback = userCollections.find((c) => c.id !== id)!;

  await db.transaction(async (tx) => {
    await tx
      .update(schema.customerWishlists)
      .set({ collectionId: fallback.id })
      .where(
        and(
          eq(schema.customerWishlists.userId, user.id),
          eq(schema.customerWishlists.collectionId, id)
        )
      );
    await tx
      .delete(schema.wishlistCollections)
      .where(
        and(
          eq(schema.wishlistCollections.id, id),
          eq(schema.wishlistCollections.userId, user.id)
        )
      );
  });

  return NextResponse.json({ ok: true, movedToCollectionId: fallback.id });
}
