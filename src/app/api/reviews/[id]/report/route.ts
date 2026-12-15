import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Please briefly describe why you are reporting this review.")
    .max(300, "Report reason must be under 300 characters."),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const viewer = await requireCustomerUser();
  if (!viewer) {
    return NextResponse.json(
      { error: "Please sign in to report a review." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report reason." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [review] = await db
    .select({
      id: schema.productReviews.id,
      customerId: schema.productReviews.customerId,
      status: schema.productReviews.status,
    })
    .from(schema.productReviews)
    .where(eq(schema.productReviews.id, id))
    .limit(1);

  if (!review || review.status !== "approved") {
    return NextResponse.json({ error: "Review not found." }, { status: 404 });
  }

  if (review.customerId === viewer.id) {
    return NextResponse.json(
      { error: "You cannot report your own review." },
      { status: 403 }
    );
  }

  const [existing] = await db
    .select({ id: schema.reviewReports.id })
    .from(schema.reviewReports)
    .where(
      and(
        eq(schema.reviewReports.reviewId, id),
        eq(schema.reviewReports.reporterId, viewer.id)
      )
    )
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: "You have already reported this review for moderation." },
      { status: 409 }
    );
  }

  await db.insert(schema.reviewReports).values({
    reviewId: id,
    reporterId: viewer.id,
    reason: parsed.data.reason,
  });

  return NextResponse.json(
    {
      ok: true,
      message: "Thank you. This review has been flagged for admin moderation.",
    },
    { status: 201 }
  );
}
