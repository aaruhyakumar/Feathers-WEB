import { and, desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const MaintenanceCreateSchema = z.object({
  equipmentId: z.string().uuid().optional().nullable(),
  racketName: z.string().trim().min(2, "Enter racket name").max(120),
  stringType: z.string().trim().min(2, "Enter string type").max(80),
  tensionLbs: z.number().int().min(16, "Min tension 16 lbs").max(35, "Max tension 35 lbs"),
  restringDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD restring date"),
  reminderIntervalDays: z.number().int().min(7).max(365).optional().nullable(),
  notes: z.string().trim().max(300).optional().default(""),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const logs = await db
    .select()
    .from(schema.racketMaintenanceLogs)
    .where(eq(schema.racketMaintenanceLogs.userId, user.id))
    .orderBy(desc(schema.racketMaintenanceLogs.restringDate), desc(schema.racketMaintenanceLogs.createdAt));

  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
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
  const parsed = MaintenanceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid maintenance log." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  let verifiedEquipmentId: string | null = null;
  if (parsed.data.equipmentId) {
    const [ownedEquip] = await db
      .select({ id: schema.customerEquipment.id })
      .from(schema.customerEquipment)
      .where(
        and(
          eq(schema.customerEquipment.id, parsed.data.equipmentId),
          eq(schema.customerEquipment.userId, user.id)
        )
      )
      .limit(1);
    if (!ownedEquip) {
      return NextResponse.json(
        { error: "Referenced equipment item not found in your locker." },
        { status: 404 }
      );
    }
    verifiedEquipmentId = ownedEquip.id;
  }

  const [created] = await db
    .insert(schema.racketMaintenanceLogs)
    .values({
      userId: user.id,
      equipmentId: verifiedEquipmentId,
      racketName: parsed.data.racketName,
      stringType: parsed.data.stringType,
      tensionLbs: parsed.data.tensionLbs,
      restringDate: parsed.data.restringDate,
      reminderIntervalDays: parsed.data.reminderIntervalDays ?? null,
      notes: parsed.data.notes,
    })
    .returning();

  return NextResponse.json(
    {
      log: {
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
    return NextResponse.json({ error: "Log id required." }, { status: 400 });
  }

  await ensureDbReady();
  const db = getDb();

  const deleted = await db
    .delete(schema.racketMaintenanceLogs)
    .where(
      and(
        eq(schema.racketMaintenanceLogs.id, id),
        eq(schema.racketMaintenanceLogs.userId, user.id)
      )
    )
    .returning({ id: schema.racketMaintenanceLogs.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Maintenance log not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
