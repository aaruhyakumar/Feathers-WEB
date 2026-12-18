import { NextResponse, type NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  clearCustomerSessionCookie,
  requireCustomerUser,
} from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const existing = await requireCustomerUser();
  const response = NextResponse.json({ ok: true });
  await clearCustomerSessionCookie(response, request);

  if (existing) {
    await recordAuditLog({
      actor: { id: existing.id, email: existing.email, role: "customer" },
      action: "customer.logout",
      entityType: "session",
      entityId: existing.id,
      afterData: { ip: getClientIp(request) },
    });
  }

  return response;
}
