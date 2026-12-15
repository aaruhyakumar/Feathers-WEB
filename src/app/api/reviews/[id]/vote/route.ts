import { and, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const voteBodySchema = z
  .object({
    action: z.enum(["vote", "remove"]).optional(),
  })
  .optional();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const viewer = await requireCustomerUser();
  if (!viewer) {
    return NextResponse.json(
      { error: "Please sign in to vote on reviews." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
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
      { error: "You cannot vote on your own review." },
      { status: 403 }
    );
  }

  const rawBody = await request.json().catch(() => ({}));
  const parsed = voteBodySchema.safeParse(rawBody);
  const action = parsed.success && parsed.data?.action === "remove" ? "remove" : "vote";

  const [existingVote] = await db
    .select({ id: schema.reviewVotes.id })
    .from(schema.reviewVotes)
    .where(
      and(
        eq(schema.reviewVotes.reviewId, id),
        eq(schema.reviewVotes.customerId, viewer.id)
      )
    )
    .limit(1);

  if (action === "remove") {
    if (existingVote) {
      await db
        .delete(schema.reviewVotes)
        .where(eq(schema.reviewVotes.id, existingVote.id));
    }
  } else {
    if (existingVote) {
      return NextResponse.json(
        { error: "You have already marked this review as helpful." },
        { status: 409 }
      );
    }
    await db.insert(schema.reviewVotes).values({
      reviewId: id,
      customerId: viewer.id,
    });
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.reviewVotes)
    .where(eq(schema.reviewVotes.reviewId, id));

  return NextResponse.json({
    ok: true,
    helpfulCount: Number(count ?? 0),
    viewerHasVoted: action === "vote",
  });
}
