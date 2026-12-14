import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const GearPrefsSchema = z.object({
  enabled: z.boolean(),
  playingLevel: z.string().trim().max(32).nullable().optional(),
  playingStyle: z.string().trim().max(32).nullable().optional(),
  preferredBrand: z.string().trim().max(48).nullable().optional(),
  budgetMaxInr: z.number().int().min(1000).max(100000).nullable().optional(),
  shoeSizeUk: z.string().trim().max(16).nullable().optional(),
  racketBalance: z.string().trim().max(32).nullable().optional(),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const [row] = await db
    .select()
    .from(schema.customerGearPreferences)
    .where(eq(schema.customerGearPreferences.userId, user.id))
    .limit(1);

  return NextResponse.json({
    preferences: row
      ? {
          enabled: row.enabled,
          playingLevel: row.playingLevel,
          playingStyle: row.playingStyle,
          preferredBrand: row.preferredBrand,
          budgetMaxInr: row.budgetMaxInr,
          shoeSizeUk: row.shoeSizeUk,
          racketBalance: row.racketBalance,
        }
      : {
          enabled: true,
          playingLevel: null,
          playingStyle: null,
          preferredBrand: null,
          budgetMaxInr: null,
          shoeSizeUk: null,
          racketBalance: null,
        },
  });
}

export async function PUT(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = GearPrefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid gear preferences payload." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const values = {
    userId: user.id,
    enabled: parsed.data.enabled,
    playingLevel: parsed.data.playingLevel ?? null,
    playingStyle: parsed.data.playingStyle ?? null,
    preferredBrand: parsed.data.preferredBrand ?? null,
    budgetMaxInr: parsed.data.budgetMaxInr ?? null,
    shoeSizeUk: parsed.data.shoeSizeUk ?? null,
    racketBalance: parsed.data.racketBalance ?? null,
    updatedAt: new Date(),
  };

  await db
    .insert(schema.customerGearPreferences)
    .values(values)
    .onConflictDoUpdate({
      target: schema.customerGearPreferences.userId,
      set: values,
    });

  return NextResponse.json({ preferences: values });
}
