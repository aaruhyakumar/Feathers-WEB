import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import {
  createUserSession,
  revokeUserSessions,
  setAuthSessionCookie,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getClientIp, requireAdminApi } from "@/lib/server/admin-gateway";

const AdminPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = AdminPasswordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid password payload." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, auth.user.id))
    .limit(1);

  if (!dbUser || !verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  await db
    .update(schema.users)
    .set({
      passwordHash: hashPassword(parsed.data.newPassword),
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, auth.user.id));

  // Revoke all active sessions (including old token) and rotate to a fresh session for caller.
  await revokeUserSessions(auth.user.id);
  const { cookieValue, expiresAt } = await createUserSession(
    {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      isActive: dbUser.isActive,
    },
    {
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? null,
    }
  );

  await recordAuditLog({
    actor: auth.user,
    action: "admin.password_changed",
    entityType: "user",
    entityId: auth.user.id,
  });

  const response = NextResponse.json({
    ok: true,
    expiresAt: expiresAt.toISOString(),
  });
  setAuthSessionCookie(response, request, cookieValue, expiresAt);
  return response;
}
