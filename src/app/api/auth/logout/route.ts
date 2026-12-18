import { NextResponse, type NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { clearAuthSessionCookie } from "@/lib/auth";
import {
  assertSameOrigin,
  getClientIp,
  getServerSessionUser,
  revokeServerSession,
} from "@/lib/server/admin-gateway";

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const existing = await getServerSessionUser();
  await revokeServerSession();

  if (existing) {
    await recordAuditLog({
      actor: existing.user,
      action: "admin.logout",
      entityType: "session",
      entityId: existing.user.id,
      afterData: { ip: getClientIp(request) },
    });
  }

  const response = NextResponse.json({ ok: true });
  clearAuthSessionCookie(response, request);
  return response;
}
