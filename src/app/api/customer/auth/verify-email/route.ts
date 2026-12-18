import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import {
  issueCustomerEmailVerification,
  verifyCustomerEmailToken,
} from "@/lib/server/auth-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const VerifySchema = z.union([
  z.object({ action: z.literal("resend") }),
  z.object({ token: z.string().trim().min(32, "Invalid verification token.") }),
]);

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const rl = await getRateLimiter().checkLimit(
    `customer-verify:${ip}`,
    AUTH_RATE_LIMITS.emailVerificationRequest.limit,
    AUTH_RATE_LIMITS.emailVerificationRequest.windowMs
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification requests. Try again in 1 minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email verification request." },
      { status: 400 }
    );
  }

  if ("action" in parsed.data) {
    const user = await requireCustomerUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (user.emailVerifiedAt) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }
    await issueCustomerEmailVerification({
      userId: user.id,
      email: user.email,
      baseUrl: request.nextUrl.origin,
    });
    return NextResponse.json({
      ok: true,
      message: "Verification instructions issued for your account email.",
    });
  }

  const result = await verifyCustomerEmailToken(parsed.data.token);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    message: "Email verified successfully.",
  });
}
