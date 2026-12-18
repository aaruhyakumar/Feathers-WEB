import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { isSafeUrl } from "@/lib/security/sanitize";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  getAdminContentState,
  OpsContentError,
  saveAdminBanners,
  saveAdminRails,
} from "@/lib/server/cms-tournaments-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageContent");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const res = await getAdminContentState();
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const ContentPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("banners"),
    banners: z.array(
      z.object({
        id: z.string(),
        title: z.string().max(160),
        subtitle: z.string().max(320),
        ctaLabel: z.string().max(60),
        ctaHref: z.string().refine(isSafeUrl, "Unsafe CTA link URL."),
        imageUrl: z.string().refine(isSafeUrl, "Unsafe banner image URL."),
        scheduledPublishAt: z.string(),
        isActive: z.boolean(),
      })
    ),
  }),
  z.object({
    action: z.literal("rails"),
    rails: z.array(
      z.object({
        id: z.string(),
        key: z.enum(["new_arrivals", "best_sellers"]),
        title: z.string().max(120),
        scheduledPublishAt: z.string(),
        productIds: z.array(z.string()),
      })
    ),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageContent");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = ContentPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid content payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const res =
      parsed.data.action === "banners"
        ? await saveAdminBanners(auth.user, parsed.data.banners)
        : await saveAdminRails(auth.user, parsed.data.rails);
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof OpsContentError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
