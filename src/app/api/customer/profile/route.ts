import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { revokeUserSessions } from "@/lib/auth";
import {
  requireCustomerUser,
  setCustomerSessionCookie,
} from "@/lib/customerAuth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  currentPassword: z.string().min(1).optional(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128)
    .optional(),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PUT(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const sessionUser = await requireCustomerUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile update." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, sessionUser.id))
    .limit(1);

  if (!dbUser || dbUser.role !== "customer") {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const updateValues: Partial<typeof schema.users.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.name !== undefined) {
    updateValues.name = parsed.data.name;
  }
  if (parsed.data.phone !== undefined) {
    updateValues.phone = parsed.data.phone?.trim() || null;
  }

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { error: "Enter your current password to set a new password." },
        { status: 400 }
      );
    }
    if (!verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
    updateValues.passwordHash = hashPassword(parsed.data.newPassword);
  }

  const [updated] = await db
    .update(schema.users)
    .set(updateValues)
    .where(eq(schema.users.id, sessionUser.id))
    .returning({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      createdAt: schema.users.createdAt,
    });

  const passwordUpdated = Boolean(parsed.data.newPassword);
  if (passwordUpdated) {
    await revokeUserSessions(sessionUser.id);
    await recordAuditLog({
      actor: { id: updated.id, email: updated.email, role: "customer" },
      action: "customer.password_changed",
      entityType: "user",
      entityId: updated.id,
    });
  }

  const response = NextResponse.json({
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      role: "customer",
      emailVerifiedAt: updated.emailVerifiedAt
        ? updated.emailVerifiedAt.toISOString()
        : null,
      createdAt: updated.createdAt.toISOString(),
    },
    passwordUpdated,
  });

  if (passwordUpdated) {
    await setCustomerSessionCookie(response, request, updated);
  }

  return response;
}
