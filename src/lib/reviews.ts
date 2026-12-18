import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

export type ReviewSortOption = "recent" | "highest" | "lowest" | "helpful";

export interface ReviewDistribution {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
}

export interface ProductReviewSummary {
  averageRating: number | null;
  totalReviews: number;
  distribution: ReviewDistribution;
}

export interface PublicProductReview {
  id: string;
  productId: string;
  rating: number;
  title: string;
  reviewText: string;
  status: "pending" | "approved" | "rejected" | "hidden";
  verifiedPurchase: boolean;
  reviewerName: string;
  images: string[];
  helpfulCount: number;
  viewerHasVoted: boolean;
  isOwnReview: boolean;
  moderationNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

const MAX_REVIEW_IMAGES = 3;
const MAX_DATA_URL_LENGTH = 700_000; // ~500 KB binary base64
const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function formatPublicReviewerName(fullName: string | null | undefined): string {
  const cleaned = (fullName ?? "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "Feathers Player";
  const parts = cleaned.split(" ");
  if (parts.length === 1) {
    return parts[0].slice(0, 24);
  }
  const first = parts[0].slice(0, 20);
  const lastInitial = parts[parts.length - 1]?.[0]?.toUpperCase();
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

export function validateReviewImagesInput(raw: unknown): {
  valid: boolean;
  images: string[];
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return { valid: true, images: [] };
  }
  if (!Array.isArray(raw)) {
    return { valid: false, images: [], error: "Images must be a list." };
  }
  if (raw.length > MAX_REVIEW_IMAGES) {
    return {
      valid: false,
      images: [],
      error: `Maximum ${MAX_REVIEW_IMAGES} images allowed per review.`,
    };
  }
  const images: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") {
      return { valid: false, images: [], error: "Invalid image format." };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;
    const isDataUrl = DATA_IMAGE_RE.test(trimmed);
    const isSafeRelative = trimmed.startsWith("/images/");
    if (!isDataUrl && !isSafeRelative) {
      return {
        valid: false,
        images: [],
        error: "Only JPEG, PNG, or WebP images are supported.",
      };
    }
    if (isDataUrl && trimmed.length > MAX_DATA_URL_LENGTH) {
      return {
        valid: false,
        images: [],
        error: "Each uploaded image must be under 500 KB.",
      };
    }
    images.push(trimmed);
  }
  return { valid: true, images };
}

/**
 * Verifies against real PostgreSQL orders + order_items + product_variants
 * whether the customer actually purchased this product.
 */
export async function hasCustomerPurchasedProduct(
  customerId: string,
  productId: string
): Promise<boolean> {
  const db = getDb();
  const rows = await db
    .select({ orderId: schema.orders.id })
    .from(schema.orderItems)
    .innerJoin(schema.orders, eq(schema.orderItems.orderId, schema.orders.id))
    .innerJoin(
      schema.productVariants,
      eq(schema.orderItems.variantId, schema.productVariants.id)
    )
    .where(
      and(
        eq(schema.orders.customerId, customerId),
        eq(schema.productVariants.productId, productId),
        or(
          inArray(schema.orders.status, [
            "paid",
            "invoiced",
            "packed",
            "shipped",
            "delivered",
          ]),
          and(
            eq(schema.orders.paymentStatus, "paid"),
            ne(schema.orders.status, "cancelled"),
            ne(schema.orders.status, "payment_failed")
          )
        )
      )
    )
    .limit(1);

  return rows.length > 0;
}

export async function getProductRatingSummaryMap(): Promise<
  Map<string, { ratingAverage: number; ratingCount: number }>
> {
  const db = getDb();
  const rows = await db
    .select({
      productId: schema.productReviews.productId,
      ratingCount: sql<number>`count(*)::int`,
      ratingSum: sql<number>`coalesce(sum(${schema.productReviews.rating}), 0)::int`,
    })
    .from(schema.productReviews)
    .where(eq(schema.productReviews.status, "approved"))
    .groupBy(schema.productReviews.productId);

  const map = new Map<string, { ratingAverage: number; ratingCount: number }>();
  for (const r of rows) {
    const cnt = Number(r.ratingCount ?? 0);
    const sum = Number(r.ratingSum ?? 0);
    if (cnt > 0) {
      map.set(r.productId, {
        ratingAverage: Math.round((sum / cnt) * 10) / 10,
        ratingCount: cnt,
      });
    }
  }
  return map;
}

export async function getProductReviewsPayload(params: {
  productId: string;
  viewerId: string | null;
  sort: ReviewSortOption;
  ratingFilter: number | null;
  page?: number;
  pageSize?: number;
}) {
  const db = getDb();
  const { productId, viewerId, sort, ratingFilter } = params;

  const approvedRows = await db
    .select({
      id: schema.productReviews.id,
      productId: schema.productReviews.productId,
      customerId: schema.productReviews.customerId,
      rating: schema.productReviews.rating,
      title: schema.productReviews.title,
      reviewText: schema.productReviews.reviewText,
      status: schema.productReviews.status,
      verifiedPurchase: schema.productReviews.verifiedPurchase,
      createdAt: schema.productReviews.createdAt,
      updatedAt: schema.productReviews.updatedAt,
      customerName: schema.users.name,
    })
    .from(schema.productReviews)
    .innerJoin(schema.users, eq(schema.productReviews.customerId, schema.users.id))
    .where(
      and(
        eq(schema.productReviews.productId, productId),
        eq(schema.productReviews.status, "approved")
      )
    )
    .orderBy(desc(schema.productReviews.createdAt));

  // Build overall summary across all approved reviews for this product
  const distribution: ReviewDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let ratingSum = 0;
  for (const row of approvedRows) {
    const r = Math.max(1, Math.min(5, row.rating)) as 1 | 2 | 3 | 4 | 5;
    distribution[r] += 1;
    ratingSum += r;
  }

  const totalReviews = approvedRows.length;
  const summary: ProductReviewSummary = {
    averageRating:
      totalReviews > 0 ? Math.round((ratingSum / totalReviews) * 10) / 10 : null,
    totalReviews,
    distribution,
  };

  // Fetch customer's own review (any status) if logged in
  let myReview: PublicProductReview | null = null;
  let viewerVerifiedPurchase = false;

  if (viewerId) {
    const [verified, ownRows] = await Promise.all([
      hasCustomerPurchasedProduct(viewerId, productId),
      db
        .select({
          id: schema.productReviews.id,
          productId: schema.productReviews.productId,
          customerId: schema.productReviews.customerId,
          rating: schema.productReviews.rating,
          title: schema.productReviews.title,
          reviewText: schema.productReviews.reviewText,
          status: schema.productReviews.status,
          verifiedPurchase: schema.productReviews.verifiedPurchase,
          moderationNote: schema.productReviews.moderationNote,
          createdAt: schema.productReviews.createdAt,
          updatedAt: schema.productReviews.updatedAt,
          customerName: schema.users.name,
        })
        .from(schema.productReviews)
        .innerJoin(
          schema.users,
          eq(schema.productReviews.customerId, schema.users.id)
        )
        .where(
          and(
            eq(schema.productReviews.productId, productId),
            eq(schema.productReviews.customerId, viewerId)
          )
        )
        .limit(1),
    ]);

    viewerVerifiedPurchase = verified;
    const own = ownRows[0];
    if (own) {
      const ownImgs = await db
        .select({ imageUrl: schema.reviewImages.imageUrl })
        .from(schema.reviewImages)
        .where(eq(schema.reviewImages.reviewId, own.id));

      myReview = {
        id: own.id,
        productId: own.productId,
        rating: own.rating,
        title: own.title,
        reviewText: own.reviewText,
        status: own.status,
        verifiedPurchase: own.verifiedPurchase,
        reviewerName: formatPublicReviewerName(own.customerName),
        images: ownImgs.map((i) => i.imageUrl),
        helpfulCount: 0,
        viewerHasVoted: false,
        isOwnReview: true,
        moderationNote: own.moderationNote,
        createdAt: own.createdAt.toISOString(),
        updatedAt: own.updatedAt.toISOString(),
      };
    }
  }

  const filteredRows =
    ratingFilter && ratingFilter >= 1 && ratingFilter <= 5
      ? approvedRows.filter((r) => r.rating === ratingFilter)
      : approvedRows;

  const reviewIds = filteredRows.map((r) => r.id);

  const imagesByReview = new Map<string, string[]>();
  const voteCountByReview = new Map<string, number>();
  const viewerVotedSet = new Set<string>();

  if (reviewIds.length > 0) {
    const [imgRows, voteRows] = await Promise.all([
      db
        .select({
          reviewId: schema.reviewImages.reviewId,
          imageUrl: schema.reviewImages.imageUrl,
        })
        .from(schema.reviewImages)
        .where(inArray(schema.reviewImages.reviewId, reviewIds)),
      db
        .select({
          reviewId: schema.reviewVotes.reviewId,
          customerId: schema.reviewVotes.customerId,
        })
        .from(schema.reviewVotes)
        .where(inArray(schema.reviewVotes.reviewId, reviewIds)),
    ]);

    for (const img of imgRows) {
      const arr = imagesByReview.get(img.reviewId) ?? [];
      arr.push(img.imageUrl);
      imagesByReview.set(img.reviewId, arr);
    }

    for (const v of voteRows) {
      voteCountByReview.set(v.reviewId, (voteCountByReview.get(v.reviewId) ?? 0) + 1);
      if (viewerId && v.customerId === viewerId) {
        viewerVotedSet.add(v.reviewId);
      }
    }
  }

  const publicReviews: PublicProductReview[] = filteredRows.map((r) => ({
    id: r.id,
    productId: r.productId,
    rating: r.rating,
    title: r.title,
    reviewText: r.reviewText,
    status: r.status,
    verifiedPurchase: r.verifiedPurchase,
    reviewerName: formatPublicReviewerName(r.customerName),
    images: imagesByReview.get(r.id) ?? [],
    helpfulCount: voteCountByReview.get(r.id) ?? 0,
    viewerHasVoted: viewerVotedSet.has(r.id),
    isOwnReview: Boolean(viewerId && r.customerId === viewerId),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  if (sort === "highest") {
    publicReviews.sort(
      (a, b) =>
        b.rating - a.rating ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } else if (sort === "lowest") {
    publicReviews.sort(
      (a, b) =>
        a.rating - b.rating ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } else if (sort === "helpful") {
    publicReviews.sort(
      (a, b) =>
        b.helpfulCount - a.helpfulCount ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  if (myReview) {
    const matchedApproved = publicReviews.find((r) => r.id === myReview?.id);
    if (matchedApproved) {
      myReview.helpfulCount = matchedApproved.helpfulCount;
    }
  }

  const totalMatching = publicReviews.length;
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 50));
  const offset = (page - 1) * pageSize;

  return {
    summary,
    reviews: publicReviews.slice(offset, offset + pageSize),
    totalMatching,
    page,
    pageSize,
    myReview,
    viewerVerifiedPurchase,
  };
}
