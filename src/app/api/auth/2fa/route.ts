import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { revokeUserSessions } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { generateBase32Secret, verifyTotpCode } from "@/lib/totp";

const TwoFactorActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("begin") }),
  z.object({
    action: z.literal("enable"),
    secret: z.string().trim().min(16).max(64),
    code: z.string().trim().min(6).max(8),
  }),
  z.object({
    action: z.literal("disable"),
    currentPassword: z.string().min(1),
    code: z.string().trim().min(6).max(8),
  }),
]);

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const db = getDb();
  const [user] = await db
    .select({
      twoFactorEnabled: schema.users.twoFactorEnabled,
      twoFactorSecret: schema.users.twoFactorSecret,
    })
    .from(schema.users)
    .where(eq(schema.users.id, auth.user.id))
    .limit(1);

  return NextResponse.json({
    twoFactorEnabled: Boolean(user?.twoFactorEnabled),
    hasSecret: Boolean(user?.twoFactorSecret),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = TwoFactorActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid two-factor authentication request." },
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

  if (!dbUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (parsed.data.action === "begin") {
    const secret = generateBase32Secret(20);
    const label = encodeURIComponent(`FEATHERS:${dbUser.email}`);
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=FEATHERS`;
    return NextResponse.json({ secret, otpauthUrl });
  }

  if (parsed.data.action === "enable") {
    if (!verifyTotpCode(parsed.data.secret, parsed.data.code)) {
      return NextResponse.json(
        { error: "Invalid verification code for this authenticator secret." },
        { status: 400 }
      );
    }

    await db
      .update(schema.users)
      .set({
        twoFactorEnabled: true,
        twoFactorSecret: parsed.data.secret,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, auth.user.id));

    await revokeUserSessions(auth.user.id, auth.sessionTokenHash);
    await recordAuditLog({
      actor: auth.user,
      action: "admin.2fa_enabled",
      entityType: "user",
      entityId: auth.user.id,
    });
    return NextResponse.json({ ok: true, twoFactorEnabled: true });
  }

  if (!verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }

  const secret =
    dbUser.twoFactorSecret?.trim() ||
    (dbUser.role === "owner" ? process.env.OWNER_TOTP_SECRET?.trim() : undefined);
  if (!secret || !verifyTotpCode(secret, parsed.data.code)) {
    return NextResponse.json({ error: "Invalid authenticator code." }, { status: 400 });
  }

  await db
    .update(schema.users)
    .set({
      twoFactorEnabled: false,
      twoFactorSecret: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, auth.user.id));

  await revokeUserSessions(auth.user.id, auth.sessionTokenHash);
  await recordAuditLog({
    actor: auth.user,
    action: "admin.2fa_disabled",
    entityType: "user",
    entityId: auth.user.id,
  });

  return NextResponse.json({ ok: true, twoFactorEnabled: false });
}
