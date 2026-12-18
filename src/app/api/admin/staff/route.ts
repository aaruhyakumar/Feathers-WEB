import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { type AdminRole } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { revokeUserSessions } from "@/lib/auth";
import { RoleSchema, type User } from "@/lib/api/types";
import { hashPassword } from "@/lib/password";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { requestPasswordResetForScope } from "@/lib/server/auth-service";

const ADMIN_ROLE_LIST = ["owner", "manager", "staff", "viewer"] as const;

function toPublicStaff(row: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  twoFactorEnabled: boolean;
  isActive: boolean;
  lastLoginAt: Date | null;
}): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? "",
    role: row.role as AdminRole,
    twoFactorEnabled: row.twoFactorEnabled,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageStaff");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const db = getDb();

  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      role: schema.users.role,
      twoFactorEnabled: schema.users.twoFactorEnabled,
      isActive: schema.users.isActive,
      lastLoginAt: schema.users.lastLoginAt,
    })
    .from(schema.users)
    .where(inArray(schema.users.role, [...ADMIN_ROLE_LIST]))
    .orderBy(asc(schema.users.createdAt));

  return NextResponse.json(rows.map(toPublicStaff));
}

const StaffUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().min(5).max(20),
  role: RoleSchema,
  isActive: z.boolean(),
  twoFactorEnabled: z.boolean(),
  initialPassword: z.string().min(8).max(128).optional(),
  revokeSessions: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageStaff");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = StaffUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid staff payload." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  // Only an existing Owner may assign the Owner role.
  if (parsed.data.role === "owner" && auth.user.role !== "owner") {
    return NextResponse.json(
      { error: "Forbidden: only an Owner can create or assign Owner privileges." },
      { status: 403 }
    );
  }

  const [emailOwner] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, normalizedEmail))
    .limit(1);

  if (emailOwner && emailOwner.id !== parsed.data.id) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  if (parsed.data.id) {
    const [existing] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, parsed.data.id))
      .limit(1);

    if (!existing || existing.role === "customer") {
      return NextResponse.json({ error: "Staff account not found." }, { status: 404 });
    }

    if (existing.role === "owner" && auth.user.role !== "owner") {
      return NextResponse.json(
        { error: "Forbidden: cannot modify an Owner account." },
        { status: 403 }
      );
    }

    // Users cannot modify their own role or deactivate themselves.
    if (existing.id === auth.user.id) {
      if (parsed.data.role !== existing.role) {
        return NextResponse.json(
          { error: "Forbidden: you cannot modify your own role." },
          { status: 403 }
        );
      }
      if (!parsed.data.isActive) {
        return NextResponse.json(
          { error: "Forbidden: you cannot deactivate your own account." },
          { status: 403 }
        );
      }
    }

    if (parsed.data.twoFactorEnabled && !existing.twoFactorSecret) {
      return NextResponse.json(
        { error: "2FA must be enrolled by verifying an authenticator code first." },
        { status: 400 }
      );
    }

    const roleChanged = parsed.data.role !== existing.role;
    const deactivated = existing.isActive && !parsed.data.isActive;
    const disabled2fa = existing.twoFactorEnabled && !parsed.data.twoFactorEnabled;

    if (
      existing.role === "owner" &&
      existing.isActive &&
      (parsed.data.role !== "owner" || !parsed.data.isActive)
    ) {
      const remainingOwners = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(
          and(
            eq(schema.users.role, "owner"),
            eq(schema.users.isActive, true),
            ne(schema.users.id, existing.id)
          )
        )
        .limit(1);
      if (remainingOwners.length === 0) {
        return NextResponse.json(
          { error: "Cannot demote or deactivate the last remaining active Owner account." },
          { status: 409 }
        );
      }
    }

    const [updated] = await db
      .update(schema.users)
      .set({
        name: parsed.data.name,
        email: normalizedEmail,
        phone: parsed.data.phone,
        role: parsed.data.role,
        isActive: parsed.data.isActive,
        twoFactorEnabled: parsed.data.twoFactorEnabled,
        twoFactorSecret: disabled2fa ? null : existing.twoFactorSecret,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, existing.id))
      .returning({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        role: schema.users.role,
        twoFactorEnabled: schema.users.twoFactorEnabled,
        isActive: schema.users.isActive,
        lastLoginAt: schema.users.lastLoginAt,
      });

    if (roleChanged || deactivated || disabled2fa || parsed.data.revokeSessions) {
      await revokeUserSessions(updated.id);
    }

    await recordAuditLog({
      actor: auth.user,
      action: roleChanged
        ? "admin.role_changed"
        : deactivated
        ? "admin.staff_deactivated"
        : "admin.staff_updated",
      entityType: "user",
      entityId: updated.id,
      beforeData: {
        role: existing.role,
        isActive: existing.isActive,
        twoFactorEnabled: existing.twoFactorEnabled,
      },
      afterData: {
        role: updated.role,
        isActive: updated.isActive,
        twoFactorEnabled: updated.twoFactorEnabled,
        sessionsRevoked: roleChanged || deactivated || disabled2fa || Boolean(parsed.data.revokeSessions),
      },
    });

    return NextResponse.json(toPublicStaff(updated));
  }

  if (parsed.data.twoFactorEnabled) {
    return NextResponse.json(
      { error: "New staff accounts must enroll 2FA after initial sign-in." },
      { status: 400 }
    );
  }

  // Generate unpredictable initial hash when creating without an explicit password, plus onboarding reset token.
  const initialSecret =
    parsed.data.initialPassword || randomBytes(24).toString("hex");

  const [created] = await db
    .insert(schema.users)
    .values({
      name: parsed.data.name,
      email: normalizedEmail,
      phone: parsed.data.phone,
      passwordHash: hashPassword(initialSecret),
      role: parsed.data.role,
      isActive: parsed.data.isActive,
      twoFactorEnabled: false,
      emailVerifiedAt: new Date(),
    })
    .returning({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      role: schema.users.role,
      twoFactorEnabled: schema.users.twoFactorEnabled,
      isActive: schema.users.isActive,
      lastLoginAt: schema.users.lastLoginAt,
    });

  if (!parsed.data.initialPassword && created.isActive) {
    await requestPasswordResetForScope({
      email: created.email,
      scope: "admin",
      baseUrl: request.nextUrl.origin,
    });
  }

  await recordAuditLog({
    actor: auth.user,
    action: "admin.staff_created",
    entityType: "user",
    entityId: created.id,
    afterData: { role: created.role, isActive: created.isActive },
  });

  return NextResponse.json(toPublicStaff(created), { status: 201 });
}
