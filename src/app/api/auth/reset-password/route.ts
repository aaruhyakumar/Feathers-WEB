import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import { completePasswordResetForScope } from "@/lib/server/auth-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const AdminResetSchema = z.object({
  token: z.string().trim().min(32, "Invalid reset token."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rl = await getRateLimiter().checkLimit(
    `admin-reset:${ip}`,
    AUTH_RATE_LIMITS.passwordResetRequest.limit,
    AUTH_RATE_LIMITS.passwordResetRequest.windowMs
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reset attempts. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = AdminResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reset request." },
      { status: 400 }
    );
  }

  const result = await completePasswordResetForScope({
    token: parsed.data.token,
    newPassword: parsed.data.newPassword,
    scope: "admin",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, message: "Password updated. Sign in with your new password." });
}
