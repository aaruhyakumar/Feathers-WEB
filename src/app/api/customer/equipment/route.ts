import { and, desc, eq, or, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const EquipmentCreateSchema = z.object({
  category: z.enum(["racquets", "shoes", "bags", "accessories"]),
  productSlug: z.string().trim().max(120).optional().nullable(),
  orderNumber: z.string().trim().max(40).optional().nullable(),
  modelName: z.string().trim().min(2, "Enter equipment model name").max(120),
  variantLabel: z.string().trim().max(80).optional().default("Standard"),
  purchaseDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD purchase date"),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const items = await db
    .select()
    .from(schema.customerEquipment)
    .where(eq(schema.customerEquipment.userId, user.id))
    .orderBy(desc(schema.customerEquipment.createdAt));

  return NextResponse.json({
    equipment: items.map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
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
  const parsed = EquipmentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid equipment details." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  // Only claim Feathers purchase + brand warranty eligibility when verified
  // against an actual non-cancelled order owned by this customer.
  let purchasedFromFeathers = false;
  let verifiedOrderNumber: string | null = null;
  let warrantyNote =
    "Externally purchased equipment — Feathers invoice warranty does not apply.";

  if (parsed.data.orderNumber?.trim()) {
    const cleanNum = parsed.data.orderNumber.trim().toUpperCase();
    const [order] = await db
      .select()
      .from(schema.orders)
      .where(
        and(
          eq(schema.orders.orderNumber, cleanNum),
          or(
            eq(schema.orders.customerId, user.id),
            sql`lower(${schema.orders.customerEmail}) = ${user.email.toLowerCase()}`
          )
        )
      )
      .limit(1);

    if (!order || order.status === "cancelled" || order.status === "payment_failed") {
      return NextResponse.json(
        {
          error: `Order ${cleanNum} could not be verified under your account.`,
        },
        { status: 400 }
      );
    }

    purchasedFromFeathers = true;
    verifiedOrderNumber = order.orderNumber;
    warrantyNote =
      parsed.data.category === "racquets"
        ? `Verified Feathers purchase (${order.orderNumber}). Eligible for manufacturer warranty inspection via GST invoice (excludes string breaks or clash damage).`
        : `Verified Feathers purchase (${order.orderNumber}). Covered by manufacturer inspection & 7-day return terms via GST invoice.`;
  }

  const [created] = await db
    .insert(schema.customerEquipment)
    .values({
      userId: user.id,
      category: parsed.data.category,
      productSlug: parsed.data.productSlug?.trim() || null,
      orderNumber: verifiedOrderNumber,
      modelName: parsed.data.modelName,
      variantLabel: parsed.data.variantLabel || "Standard",
      purchaseDate: parsed.data.purchaseDate,
      purchasedFromFeathers,
      warrantyNote,
    })
    .returning();

  return NextResponse.json(
    {
      item: {
        ...created,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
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
    return NextResponse.json({ error: "Equipment id required." }, { status: 400 });
  }

  await ensureDbReady();
  const db = getDb();

  const deleted = await db
    .delete(schema.customerEquipment)
    .where(
      and(
        eq(schema.customerEquipment.id, id),
        eq(schema.customerEquipment.userId, user.id)
      )
    )
    .returning({ id: schema.customerEquipment.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Equipment not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
