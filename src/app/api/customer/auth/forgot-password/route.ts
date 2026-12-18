import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import { requestPasswordResetForScope } from "@/lib/server/auth-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const ForgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rl = await getRateLimiter().checkLimit(
    `customer-forgot:${ip}`,
    AUTH_RATE_LIMITS.passwordResetRequest.limit,
    AUTH_RATE_LIMITS.passwordResetRequest.windowMs
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many password reset requests. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter a valid email address." },
      { status: 400 }
    );
  }

  await requestPasswordResetForScope({
    email: parsed.data.email,
    scope: "customer",
    baseUrl: request.nextUrl.origin,
  });

  // Strict anti-enumeration: identical response regardless of account presence.
  return NextResponse.json({
    ok: true,
    message:
      "If an account with this email exists, password reset instructions have been issued.",
  });
}
