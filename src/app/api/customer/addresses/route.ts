import { and, desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  isValidIndianPhone,
  isValidIndianPincode,
} from "@/lib/server/shipping-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const AddressInputSchema = z.object({
  label: z.string().trim().min(1).max(32).default("Home"),
  fullName: z.string().trim().min(2, "Enter recipient name").max(80),
  phone: z
    .string()
    .trim()
    .refine(isValidIndianPhone, "Enter a valid 10-digit Indian phone number"),
  line1: z.string().trim().min(4, "Enter street/building address").max(160),
  line2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().min(2, "Enter city").max(60),
  state: z.string().trim().min(2, "Enter state").max(60),
  pincode: z
    .string()
    .trim()
    .refine(isValidIndianPincode, "Enter a valid 6-digit Indian PIN code"),
  gstin: z.string().trim().max(20).optional().default(""),
  isDefault: z.boolean().optional().default(false),
  isDefaultBilling: z.boolean().optional().default(false),
});

const AddressPatchSchema = AddressInputSchema.partial().extend({
  id: z.string().uuid(),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const addresses = await db
    .select()
    .from(schema.customerAddresses)
    .where(eq(schema.customerAddresses.userId, user.id))
    .orderBy(
      desc(schema.customerAddresses.isDefault),
      desc(schema.customerAddresses.isDefaultBilling),
      desc(schema.customerAddresses.createdAt)
    );

  return NextResponse.json({ addresses }, { headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = AddressInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid address details." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const existing = await db
    .select({ id: schema.customerAddresses.id })
    .from(schema.customerAddresses)
    .where(eq(schema.customerAddresses.userId, user.id));

  const shouldBeDefault = parsed.data.isDefault || existing.length === 0;
  const shouldBeDefaultBilling =
    parsed.data.isDefaultBilling || existing.length === 0;

  const created = await db.transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx
        .update(schema.customerAddresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(schema.customerAddresses.userId, user.id));
    }
    if (shouldBeDefaultBilling) {
      await tx
        .update(schema.customerAddresses)
        .set({ isDefaultBilling: false, updatedAt: new Date() })
        .where(eq(schema.customerAddresses.userId, user.id));
    }

    const [row] = await tx
      .insert(schema.customerAddresses)
      .values({
        userId: user.id,
        label: parsed.data.label,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        line1: parsed.data.line1,
        line2: parsed.data.line2,
        city: parsed.data.city,
        state: parsed.data.state,
        pincode: parsed.data.pincode,
        gstin: parsed.data.gstin.toUpperCase(),
        isDefault: shouldBeDefault,
        isDefaultBilling: shouldBeDefaultBilling,
      })
      .returning();

    return row;
  });

  return NextResponse.json(
    { address: created },
    { status: 201, headers: NO_STORE_HEADERS }
  );
}

export async function PATCH(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = AddressPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid address update." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [owned] = await db
    .select()
    .from(schema.customerAddresses)
    .where(
      and(
        eq(schema.customerAddresses.id, parsed.data.id),
        eq(schema.customerAddresses.userId, user.id)
      )
    )
    .limit(1);

  if (!owned) {
    return NextResponse.json(
      { error: "Address not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const updated = await db.transaction(async (tx) => {
    if (parsed.data.isDefault) {
      await tx
        .update(schema.customerAddresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(schema.customerAddresses.userId, user.id));
    }
    if (parsed.data.isDefaultBilling) {
      await tx
        .update(schema.customerAddresses)
        .set({ isDefaultBilling: false, updatedAt: new Date() })
        .where(eq(schema.customerAddresses.userId, user.id));
    }

    const [row] = await tx
      .update(schema.customerAddresses)
      .set({
        ...(parsed.data.label !== undefined ? { label: parsed.data.label } : {}),
        ...(parsed.data.fullName !== undefined
          ? { fullName: parsed.data.fullName }
          : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.line1 !== undefined ? { line1: parsed.data.line1 } : {}),
        ...(parsed.data.line2 !== undefined ? { line2: parsed.data.line2 } : {}),
        ...(parsed.data.city !== undefined ? { city: parsed.data.city } : {}),
        ...(parsed.data.state !== undefined ? { state: parsed.data.state } : {}),
        ...(parsed.data.pincode !== undefined
          ? { pincode: parsed.data.pincode }
          : {}),
        ...(parsed.data.gstin !== undefined
          ? { gstin: parsed.data.gstin.toUpperCase() }
          : {}),
        ...(parsed.data.isDefault !== undefined
          ? { isDefault: parsed.data.isDefault }
          : {}),
        ...(parsed.data.isDefaultBilling !== undefined
          ? { isDefaultBilling: parsed.data.isDefaultBilling }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.customerAddresses.id, parsed.data.id),
          eq(schema.customerAddresses.userId, user.id)
        )
      )
      .returning();

    return row;
  });

  return NextResponse.json({ address: updated }, { headers: NO_STORE_HEADERS });
}

export async function DELETE(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Address id is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const deleted = await db
    .delete(schema.customerAddresses)
    .where(
      and(
        eq(schema.customerAddresses.id, id),
        eq(schema.customerAddresses.userId, user.id)
      )
    )
    .returning({ id: schema.customerAddresses.id });

  if (deleted.length === 0) {
    return NextResponse.json(
      { error: "Address not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
