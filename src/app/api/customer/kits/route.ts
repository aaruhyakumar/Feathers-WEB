import { and, desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const KitItemSchema = z.object({
  slot: z.string().trim().min(1).max(32),
  slug: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(80).optional(),
  colour: z.string().trim().min(1).max(60),
  size: z.string().trim().min(1).max(60),
  quantity: z.number().int().min(1).max(10),
});

const CreateKitSchema = z.object({
  name: z.string().trim().min(2, "Enter a kit name").max(64),
  mode: z.enum(["beginner", "tournament", "custom"]).default("custom"),
  items: z.array(KitItemSchema).max(20),
  couponCode: z.string().trim().max(32).optional().nullable(),
});

const UpdateKitSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(64).optional(),
  mode: z.enum(["beginner", "tournament", "custom"]).optional(),
  items: z.array(KitItemSchema).max(20).optional(),
  couponCode: z.string().trim().max(32).optional().nullable(),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const kits = await db
    .select()
    .from(schema.customerKits)
    .where(eq(schema.customerKits.userId, user.id))
    .orderBy(desc(schema.customerKits.updatedAt));

  return NextResponse.json({
    kits: kits.map((k) => ({
      id: k.id,
      name: k.name,
      mode: k.mode,
      items: k.items,
      couponCode: k.couponCode,
      createdAt: k.createdAt.toISOString(),
      updatedAt: k.updatedAt.toISOString(),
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
  const parsed = CreateKitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid kit details." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const existing = await db
    .select({ id: schema.customerKits.id })
    .from(schema.customerKits)
    .where(eq(schema.customerKits.userId, user.id));

  if (existing.length >= 20) {
    return NextResponse.json(
      { error: "Maximum of 20 saved court kits reached." },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(schema.customerKits)
    .values({
      userId: user.id,
      name: parsed.data.name,
      mode: parsed.data.mode,
      items: parsed.data.items,
      couponCode: parsed.data.couponCode?.trim().toUpperCase() || null,
    })
    .returning();

  return NextResponse.json(
    {
      kit: {
        id: created.id,
        name: created.name,
        mode: created.mode,
        items: created.items,
        couponCode: created.couponCode,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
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
  const parsed = UpdateKitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid kit update." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [owned] = await db
    .select({ id: schema.customerKits.id })
    .from(schema.customerKits)
    .where(
      and(
        eq(schema.customerKits.id, parsed.data.id),
        eq(schema.customerKits.userId, user.id)
      )
    )
    .limit(1);

  if (!owned) {
    return NextResponse.json({ error: "Saved kit not found." }, { status: 404 });
  }

  const [updated] = await db
    .update(schema.customerKits)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.mode !== undefined ? { mode: parsed.data.mode } : {}),
      ...(parsed.data.items !== undefined ? { items: parsed.data.items } : {}),
      ...(parsed.data.couponCode !== undefined
        ? { couponCode: parsed.data.couponCode?.trim().toUpperCase() || null }
        : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.customerKits.id, parsed.data.id),
        eq(schema.customerKits.userId, user.id)
      )
    )
    .returning();

  return NextResponse.json({
    kit: {
      id: updated.id,
      name: updated.name,
      mode: updated.mode,
      items: updated.items,
      couponCode: updated.couponCode,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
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
    return NextResponse.json({ error: "Kit id is required." }, { status: 400 });
  }

  await ensureDbReady();
  const db = getDb();

  const deleted = await db
    .delete(schema.customerKits)
    .where(
      and(
        eq(schema.customerKits.id, id),
        eq(schema.customerKits.userId, user.id)
      )
    )
    .returning({ id: schema.customerKits.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Saved kit not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
