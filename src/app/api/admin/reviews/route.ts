import { desc, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { revalidateStorefrontCatalogue } from "@/lib/server/storefront-revalidate";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const moderatePatchSchema = z.object({
  reviewId: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected", "hidden"]),
  moderationNote: z.string().trim().max(300).optional(),
  resolveReports: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const db = getDb();

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status") ?? "all";
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();

  const rows = await db
    .select({
      id: schema.productReviews.id,
      productId: schema.productReviews.productId,
      productSlug: schema.products.slug,
      productName: schema.products.name,
      productBrand: schema.products.brand,
      customerId: schema.productReviews.customerId,
      customerName: schema.users.name,
      customerEmail: schema.users.email,
      rating: schema.productReviews.rating,
      title: schema.productReviews.title,
      reviewText: schema.productReviews.reviewText,
      status: schema.productReviews.status,
      verifiedPurchase: schema.productReviews.verifiedPurchase,
      moderationNote: schema.productReviews.moderationNote,
      createdAt: schema.productReviews.createdAt,
      updatedAt: schema.productReviews.updatedAt,
    })
    .from(schema.productReviews)
    .innerJoin(
      schema.products,
      eq(schema.productReviews.productId, schema.products.id)
    )
    .innerJoin(schema.users, eq(schema.productReviews.customerId, schema.users.id))
    .orderBy(desc(schema.productReviews.createdAt));

  const reviewIds = rows.map((r) => r.id);
  const imagesByReview = new Map<string, string[]>();
  const reportsByReview = new Map<
    string,
    Array<{ id: string; reason: string; resolved: boolean; createdAt: string }>
  >();
  const votesByReview = new Map<string, number>();

  if (reviewIds.length > 0) {
    const [imgRows, reportRows, voteRows] = await Promise.all([
      db
        .select({
          reviewId: schema.reviewImages.reviewId,
          imageUrl: schema.reviewImages.imageUrl,
        })
        .from(schema.reviewImages)
        .where(inArray(schema.reviewImages.reviewId, reviewIds)),
      db
        .select({
          id: schema.reviewReports.id,
          reviewId: schema.reviewReports.reviewId,
          reason: schema.reviewReports.reason,
          resolved: schema.reviewReports.resolved,
          createdAt: schema.reviewReports.createdAt,
        })
        .from(schema.reviewReports)
        .where(inArray(schema.reviewReports.reviewId, reviewIds))
        .orderBy(desc(schema.reviewReports.createdAt)),
      db
        .select({
          reviewId: schema.reviewVotes.reviewId,
        })
        .from(schema.reviewVotes)
        .where(inArray(schema.reviewVotes.reviewId, reviewIds)),
    ]);

    for (const img of imgRows) {
      const arr = imagesByReview.get(img.reviewId) ?? [];
      arr.push(img.imageUrl);
      imagesByReview.set(img.reviewId, arr);
    }

    for (const rep of reportRows) {
      const arr = reportsByReview.get(rep.reviewId) ?? [];
      arr.push({
        id: rep.id,
        reason: rep.reason,
        resolved: rep.resolved,
        createdAt: rep.createdAt.toISOString(),
      });
      reportsByReview.set(rep.reviewId, arr);
    }

    for (const v of voteRows) {
      votesByReview.set(v.reviewId, (votesByReview.get(v.reviewId) ?? 0) + 1);
    }
  }

  const canSeeCustomerEmail = ROLE_PERMISSIONS[auth.user.role].canManageCustomers;

  const enriched = rows.map((r) => {
    const reports = reportsByReview.get(r.id) ?? [];
    const unresolvedReportCount = reports.filter((rep) => !rep.resolved).length;
    return {
      id: r.id,
      productId: r.productId,
      productSlug: r.productSlug,
      productName: r.productName,
      productBrand: r.productBrand,
      customerName: r.customerName,
      ...(canSeeCustomerEmail ? { customerEmail: r.customerEmail } : {}),
      rating: r.rating,
      title: r.title,
      reviewText: r.reviewText,
      status: r.status,
      verifiedPurchase: r.verifiedPurchase,
      moderationNote: r.moderationNote,
      images: imagesByReview.get(r.id) ?? [],
      helpfulCount: votesByReview.get(r.id) ?? 0,
      reports,
      unresolvedReportCount,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });

  const counts = {
    all: enriched.length,
    pending: enriched.filter((r) => r.status === "pending").length,
    approved: enriched.filter((r) => r.status === "approved").length,
    rejected: enriched.filter((r) => r.status === "rejected").length,
    hidden: enriched.filter((r) => r.status === "hidden").length,
    reported: enriched.filter((r) => r.unresolvedReportCount > 0).length,
  };

  const filtered = enriched.filter((r) => {
    if (statusFilter === "reported") {
      if (r.unresolvedReportCount === 0) return false;
    } else if (
      statusFilter === "pending" ||
      statusFilter === "approved" ||
      statusFilter === "rejected" ||
      statusFilter === "hidden"
    ) {
      if (r.status !== statusFilter) return false;
    }

    if (q) {
      const hay = [
        r.productName,
        r.productBrand,
        r.customerName,
        r.title,
        r.reviewText,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({
    reviews: filtered,
    counts,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const rawBody = await request.json().catch(() => null);
  const parsed = moderatePatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid moderation update." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [existing] = await db
    .select()
    .from(schema.productReviews)
    .where(eq(schema.productReviews.id, parsed.data.reviewId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  await db
    .update(schema.productReviews)
    .set({
      status: parsed.data.status,
      moderationNote:
        parsed.data.moderationNote !== undefined
          ? parsed.data.moderationNote || null
          : existing.moderationNote,
      updatedAt: new Date(),
    })
    .where(eq(schema.productReviews.id, existing.id));

  if (parsed.data.resolveReports) {
    await db
      .update(schema.reviewReports)
      .set({ resolved: true })
      .where(eq(schema.reviewReports.reviewId, existing.id));
  }

  await recordAuditLog({
    actor: auth.user,
    action: `review_${parsed.data.status}`,
    entityType: "product_review",
    entityId: existing.id,
    beforeData: {
      status: existing.status,
      moderationNote: existing.moderationNote,
    },
    afterData: {
      status: parsed.data.status,
      moderationNote: parsed.data.moderationNote ?? null,
    },
  });

  const [prod] = await db
    .select({ slug: schema.products.slug })
    .from(schema.products)
    .where(eq(schema.products.id, existing.productId))
    .limit(1);
  if (prod) {
    revalidateStorefrontCatalogue([prod.slug]);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const url = new URL(request.url);
  const idFromQuery = url.searchParams.get("id");
  const rawBody = idFromQuery
    ? null
    : await request.json().catch(() => null);
  const reviewId = idFromQuery || rawBody?.reviewId;

  if (!reviewId || typeof reviewId !== "string" || !UUID_RE.test(reviewId)) {
    return NextResponse.json({ error: "Valid reviewId is required." }, { status: 400 });
  }

  await ensureDbReady();
  const db = getDb();

  const [existing] = await db
    .select()
    .from(schema.productReviews)
    .where(eq(schema.productReviews.id, reviewId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  await db
    .delete(schema.productReviews)
    .where(eq(schema.productReviews.id, reviewId));

  await recordAuditLog({
    actor: auth.user,
    action: "review_deleted",
    entityType: "product_review",
    entityId: existing.id,
    beforeData: {
      productId: existing.productId,
      rating: existing.rating,
      title: existing.title,
      status: existing.status,
    },
    afterData: null,
  });

  const [prod] = await db
    .select({ slug: schema.products.slug })
    .from(schema.products)
    .where(eq(schema.products.id, existing.productId))
    .limit(1);
  if (prod) {
    revalidateStorefrontCatalogue([prod.slug]);
  }

  return NextResponse.json({ ok: true });
}
