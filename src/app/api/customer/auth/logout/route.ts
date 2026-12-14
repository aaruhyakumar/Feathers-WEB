import { NextResponse, type NextRequest } from "next/server";
import { clearCustomerSessionCookie } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const response = NextResponse.json({ ok: true });
  await clearCustomerSessionCookie(response, request);
  return response;
}
