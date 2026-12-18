"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Flag,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Star,
  ThumbsUp,
  X,
} from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";
import { useMotionContext } from "@/providers/MotionProvider";
import type {
  ProductReviewSummary,
  PublicProductReview,
  ReviewSortOption,
} from "@/lib/reviews";

interface ProductReviewsSectionProps {
  productSlug: string;
  productName: string;
  onSummaryChange?: (summary: ProductReviewSummary) => void;
}

const EMPTY_SUMMARY: ProductReviewSummary = {
  averageRating: null,
  totalReviews: 0,
  distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
};

function StarRow({
  rating,
  size = 14,
}: {
  rating: number;
  size?: number;
}) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          size={size}
          className={
            value <= Math.round(rating)
              ? "fill-black text-black"
              : "text-black/20"
          }
        />
      ))}
    </span>
  );
}

function readImageAsCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type.toLowerCase())) {
      reject(new Error("Only JPEG, PNG, or WebP images are supported."));
      return;
    }
    if (file.size > 450 * 1024) {
      reject(new Error("Please keep each image under 450 KB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

export function ProductReviewsSection({
  productSlug,
  productName,
  onSummaryChange,
}: ProductReviewsSectionProps) {
  const [summary, setSummary] = useState<ProductReviewSummary>(EMPTY_SUMMARY);
  const [reviews, setReviews] = useState<PublicProductReview[]>([]);
  const [myReview, setMyReview] = useState<PublicProductReview | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [viewerVerifiedPurchase, setViewerVerifiedPurchase] = useState(false);
  const [sort, setSort] = useState<ReviewSortOption>("recent");
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Write / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [formRating, setFormRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [formTitle, setFormTitle] = useState("");
  const [formText, setFormText] = useState("");
  const [formImages, setFormImages] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Voting & reporting UI states
  const [votingId, setVotingId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const { acquireScrollLock } = useMotionContext();

  const onSummaryChangeRef = useRef(onSummaryChange);
  useEffect(() => {
    onSummaryChangeRef.current = onSummaryChange;
  }, [onSummaryChange]);

  const loadReviews = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      setFetchError(null);
      try {
        const qs = new URLSearchParams({ sort });
        if (ratingFilter) {
          qs.set("rating", String(ratingFilter));
        }
        const res = await fetch(
          `/api/products/${encodeURIComponent(productSlug)}/reviews?${qs.toString()}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setFetchError(data?.error || "Could not load reviews.");
          return;
        }
        const nextSummary = data.summary ?? EMPTY_SUMMARY;
        setSummary(nextSummary);
        onSummaryChangeRef.current?.(nextSummary);
        setReviews(data.reviews ?? []);
        setMyReview(data.myReview ?? null);
        setIsAuthenticated(Boolean(data.isAuthenticated));
        setViewerVerifiedPurchase(Boolean(data.viewerVerifiedPurchase));
      } catch {
        setFetchError("Unable to load customer reviews right now.");
      } finally {
        setLoading(false);
      }
    },
    [productSlug, sort, ratingFilter]
  );

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ sort });
    if (ratingFilter) {
      qs.set("rating", String(ratingFilter));
    }
    fetch(
      `/api/products/${encodeURIComponent(productSlug)}/reviews?${qs.toString()}`,
      { cache: "no-store" }
    )
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setFetchError(data?.error || "Could not load reviews.");
          return;
        }
        setFetchError(null);
        const nextSummary = data.summary ?? EMPTY_SUMMARY;
        setSummary(nextSummary);
        onSummaryChangeRef.current?.(nextSummary);
        setReviews(data.reviews ?? []);
        setMyReview(data.myReview ?? null);
        setIsAuthenticated(Boolean(data.isAuthenticated));
        setViewerVerifiedPurchase(Boolean(data.viewerVerifiedPurchase));
      })
      .catch(() => {
        if (active) setFetchError("Unable to load customer reviews right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productSlug, sort, ratingFilter]);

  const openWriteForm = () => {
    setFormError(null);
    setFormSuccess(null);
    if (myReview) {
      setFormRating(myReview.rating);
      setFormTitle(myReview.title);
      setFormText(myReview.reviewText);
      setFormImages(myReview.images ?? []);
    } else {
      setFormRating(0);
      setFormTitle("");
      setFormText("");
      setFormImages([]);
    }
    setFormOpen(true);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    if (formImages.length + files.length > 3) {
      setFormError("You can attach up to 3 photos per review.");
      return;
    }
    try {
      const urls = await Promise.all(
        files.map((file) => readImageAsCompressedDataUrl(file))
      );
      setFormImages((prev) => [...prev, ...urls].slice(0, 3));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not attach image."
      );
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (formRating < 1 || formRating > 5) {
      setFormError("Please select a star rating from 1 to 5.");
      return;
    }
    const cleanTitle = formTitle.trim();
    if (cleanTitle.length < 3) {
      setFormError("Please enter a concise headline (at least 3 characters).");
      return;
    }
    const cleanText = formText.trim();
    if (cleanText.length < 15) {
      setFormError(
        "Please write at least 15 characters describing your experience."
      );
      return;
    }

    setSubmitting(true);
    try {
      const method = myReview ? "PATCH" : "POST";
      const res = await fetch(
        `/api/products/${encodeURIComponent(productSlug)}/reviews`,
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating: formRating,
            title: cleanTitle,
            reviewText: cleanText,
            images: formImages,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error || "Could not submit your review.");
        return;
      }
      setFormSuccess(
        data?.message ||
          "Review submitted and queued for moderation approval."
      );
      setFormOpen(false);
      await loadReviews();
    } catch {
      setFormError("Network error while submitting review.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoteHelpful = async (review: PublicProductReview) => {
    setActionToast(null);
    if (!isAuthenticated) {
      setActionToast("Please sign in to mark reviews as helpful.");
      return;
    }
    if (review.isOwnReview) {
      setActionToast("You cannot vote on your own review.");
      return;
    }

    setVotingId(review.id);
    try {
      const res = await fetch(`/api/reviews/${review.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: review.viewerHasVoted ? "remove" : "vote",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionToast(data?.error || "Could not update helpful vote.");
        return;
      }
      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? {
                ...item,
                helpfulCount: data.helpfulCount,
                viewerHasVoted: data.viewerHasVoted,
              }
            : item
        )
      );
    } catch {
      setActionToast("Network error while updating vote.");
    } finally {
      setVotingId(null);
    }
  };

  const handleReportSubmit = async (reviewId: string) => {
    setActionToast(null);
    const trimmed = reportReason.trim();
    if (trimmed.length < 5) {
      setActionToast("Please enter at least 5 characters for your report reason.");
      return;
    }
    setReportSubmitting(true);
    try {
      const res = await fetch(`/api/reviews/${reviewId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionToast(data?.error || "Could not report review.");
        return;
      }
      setActionToast(
        data?.message || "Review flagged for moderation."
      );
      setReportingId(null);
      setReportReason("");
    } catch {
      setActionToast("Network error while reporting review.");
    } finally {
      setReportSubmitting(false);
    }
  };

  useEffect(() => {
    if (!lightboxImage) return;
    const release = acquireScrollLock();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxImage(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      release();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxImage, acquireScrollLock]);

  const hasPublishedReviews = summary.totalReviews > 0;

  return (
    <section
      id="customer-reviews"
      aria-label="Customer Reviews"
      className="pt-8 border-t border-[#111C28]/10 space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <h2
          className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#111C28]"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          Customer Reviews
        </h2>

        {hasPublishedReviews && (
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={openWriteForm}
                className="h-10 px-4 rounded-xl bg-[#162332] text-white text-[12.5px] font-semibold hover:bg-[#0B131C] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                {myReview ? <Edit3 size={13} /> : <Star size={13} />}
                <span>{myReview ? "Edit your review" : "Write a Review"}</span>
              </button>
            ) : (
              <TransitionLink
                href={`/account?next=${encodeURIComponent(`/products/${productSlug}`)}`}
                className="h-10 px-4 rounded-xl border border-[#111C28]/25 text-[#111C28] text-[12.5px] font-semibold hover:border-[#111C28] hover:bg-[#F7F8FA] transition-colors inline-flex items-center gap-1.5"
              >
                <Star size={13} />
                <span>Write a Review</span>
              </TransitionLink>
            )}
          </div>
        )}
      </div>

      {/* Rating Summary + Distribution Grid (Shown ONLY when genuine reviews exist) */}
      {hasPublishedReviews && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-5 sm:p-6">
          <div className="md:col-span-4 flex flex-col justify-center gap-2 md:border-r md:border-[#111C28]/10 md:pr-6">
            {summary.averageRating !== null && (
              <>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[40px] leading-none font-bold tracking-[-0.03em] text-[#111C28] tabular-nums">
                    {summary.averageRating.toFixed(1)}
                  </span>
                  <span className="text-[13px] text-[#475569] font-medium">
                    / 5.0
                  </span>
                </div>
                <StarRow rating={summary.averageRating} size={16} />
                <p className="text-[12.5px] text-[#475569] pt-0.5">
                  Based on {summary.totalReviews} verified review
                  {summary.totalReviews === 1 ? "" : "s"}
                </p>
              </>
            )}
          </div>

          <div className="md:col-span-8 flex flex-col justify-center gap-2">
            {([5, 4, 3, 2, 1] as const).map((star) => {
              const count = summary.distribution[star];
              const pct =
                summary.totalReviews > 0
                  ? Math.round((count / summary.totalReviews) * 100)
                  : 0;
              const active = ratingFilter === star;
              return (
                <button
                  key={star}
                  type="button"
                  disabled={count === 0 && !active}
                  onClick={() =>
                    setRatingFilter((prev) => (prev === star ? null : star))
                  }
                  className={`w-full flex items-center gap-3 text-left rounded-lg px-2 py-1 transition-colors ${
                    active
                      ? "bg-[#162332]/8 ring-1 ring-[#162332]/25"
                      : count > 0
                      ? "hover:bg-[#111C28]/[0.04]"
                      : "opacity-45 cursor-default"
                  }`}
                >
                  <span className="w-11 text-[12px] font-semibold text-[#111C28] tabular-nums shrink-0">
                    {star} ★
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-[#111C28]/10 overflow-hidden">
                    <div
                      className="h-full bg-[#162332] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-[11px] text-[#475569] tabular-nums shrink-0">
                    {count} ({pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Submission Notice or Auth Status */}
      {formSuccess && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{formSuccess}</span>
        </div>
      )}

      {/* Own Pending / Rejected / Hidden Review Banner */}
      {myReview && myReview.status !== "approved" && (
        <div className="rounded-xl border border-black/15 bg-[#FAFAFB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-black text-white">
                Your Review · {myReview.status}
              </span>
              <StarRow rating={myReview.rating} size={13} />
              {myReview.verifiedPurchase && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck size={12} /> Verified Purchase
                </span>
              )}
            </div>
            <p className="text-[13px] font-semibold text-black">
              {myReview.title}
            </p>
            <p className="text-[12px] text-black/65">{myReview.reviewText}</p>
            {myReview.status === "pending" && (
              <p className="text-[11px] text-black/50">
                Awaiting admin moderation before appearing publicly.
              </p>
            )}
            {myReview.moderationNote && (
              <p className="text-[11px] text-red-700">
                Moderation note: {myReview.moderationNote}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={openWriteForm}
            className="h-9 px-3.5 rounded-lg border border-black/20 text-[12px] font-semibold text-black hover:border-black shrink-0 self-start sm:self-center"
          >
            Edit Review
          </button>
        </div>
      )}

      {/* Interactive Write / Edit Review Panel */}
      {formOpen && isAuthenticated && (
        <form
          onSubmit={handleSubmitReview}
          className="rounded-2xl border border-black/15 bg-white p-5 sm:p-6 space-y-4 shadow-[0_6px_24px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-[16px] font-bold text-black">
                {myReview ? "Edit Your Review" : `Review ${productName}`}
              </h3>
              <p className="text-[12px] text-black/55 mt-0.5">
                {viewerVerifiedPurchase
                  ? "Verified Purchase detected on your Feathers order history."
                  : "Reviews go through moderation before public listing."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close review form"
              className="w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-black/60 hover:text-black"
            >
              <X size={15} />
            </button>
          </div>

          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-700 flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Compulsory Star Rating Selector */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-semibold text-black">
              Overall Rating <span className="text-red-600">*</span>
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= (hoverRating || formRating);
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} stars`}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setFormRating(star)}
                    className="p-1 rounded-md hover:bg-black/5 transition-colors"
                  >
                    <Star
                      size={22}
                      className={
                        filled
                          ? "fill-black text-black"
                          : "text-black/25"
                      }
                    />
                  </button>
                );
              })}
              {formRating > 0 && (
                <span className="ml-2 text-[12px] font-medium text-black/70">
                  {formRating} / 5
                </span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="review-title-input"
              className="block text-[12px] font-semibold text-black"
            >
              Review Headline <span className="text-red-600">*</span>
            </label>
            <input
              id="review-title-input"
              type="text"
              maxLength={120}
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Summarize your experience (e.g. Crisp repulsion & stable head balance)"
              className="w-full h-10 px-3.5 rounded-xl border border-black/20 text-[13px] text-black focus:outline-none focus:border-black"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="review-body-input"
              className="block text-[12px] font-semibold text-black"
            >
              Written Review <span className="text-red-600">*</span>
            </label>
            <textarea
              id="review-body-input"
              rows={4}
              maxLength={2000}
              value={formText}
              onChange={(e) => setFormText(e.target.value)}
              placeholder="How did it feel on court? Mention maneuverability, build quality, grip, or durability (minimum 15 characters)..."
              className="w-full p-3.5 rounded-xl border border-black/20 text-[13px] text-black focus:outline-none focus:border-black"
            />
          </div>

          {/* Optional Product Photo Upload */}
          <div className="space-y-2">
            <span className="block text-[12px] font-semibold text-black">
              Photos (Optional · up to 3, max 450 KB each)
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {formImages.map((img, idx) => (
                <div key={idx} className="relative w-16 h-16">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img}
                    alt={`Upload preview ${idx + 1}`}
                    className="w-full h-full object-cover rounded-lg border border-black/15"
                  />
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() =>
                      setFormImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black text-white flex items-center justify-center text-[10px]"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}

              {formImages.length < 3 && (
                <label className="w-16 h-16 rounded-lg border border-dashed border-black/25 hover:border-black flex flex-col items-center justify-center gap-1 text-[10px] text-black/60 cursor-pointer transition-colors">
                  <ImagePlus size={16} />
                  <span>Add</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleImagePick}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="h-10 px-4 rounded-xl border border-black/15 text-[12px] font-semibold text-black/70 hover:text-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-black text-white text-[12px] font-semibold tracking-[0.04em] hover:bg-black/85 disabled:opacity-50 inline-flex items-center gap-2"
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              <span>{myReview ? "Update Review" : "Submit Review"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Sort & Star Filter Controls (Only shown when genuine reviews exist) */}
      {hasPublishedReviews && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRatingFilter(null)}
              className={`h-8 px-3 rounded-full text-[11.5px] font-medium border transition-colors ${
                ratingFilter === null
                  ? "bg-[#162332] text-white border-[#162332]"
                  : "bg-white text-[#475569] border-[#111C28]/15 hover:border-[#111C28]"
              }`}
            >
              All ratings ({summary.totalReviews})
            </button>
            {([5, 4, 3, 2, 1] as const).map((star) => (
              <button
                key={star}
                type="button"
                onClick={() =>
                  setRatingFilter((prev) => (prev === star ? null : star))
                }
                className={`h-8 px-3 rounded-full text-[11.5px] font-medium border transition-colors ${
                  ratingFilter === star
                    ? "bg-[#162332] text-white border-[#162332]"
                    : "bg-white text-[#475569] border-[#111C28]/15 hover:border-[#111C28]"
                }`}
              >
                {star} ★ ({summary.distribution[star]})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="review-sort-select"
              className="text-[12px] font-medium text-[#475569]"
            >
              Sort by:
            </label>
            <select
              id="review-sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as ReviewSortOption)}
              className="h-8 px-2.5 rounded-lg border border-[#111C28]/20 bg-white text-[12px] font-medium text-[#111C28] focus:outline-none focus:border-[#111C28]"
            >
              <option value="recent">Most recent</option>
              <option value="highest">Highest rated</option>
              <option value="lowest">Lowest rated</option>
              <option value="helpful">Most helpful</option>
            </select>
          </div>
        </div>
      )}

      {actionToast && (
        <div className="rounded-lg border border-[#111C28]/15 bg-[#F7F8FA] px-3.5 py-2 text-[12px] text-[#111C28] flex items-center justify-between gap-2">
          <span>{actionToast}</span>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            className="text-[#475569] hover:text-[#111C28]"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Compact Empty State or Reviews List */}
      {loading ? (
        <div className="py-5 text-[13px] text-[#475569] flex items-center gap-2">
          <Loader2 size={15} className="animate-spin" />
          <span>Loading customer reviews...</span>
        </div>
      ) : fetchError ? (
        <div className="py-4 text-[13px] text-red-700">{fetchError}</div>
      ) : !hasPublishedReviews && !formOpen ? (
        <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[15px] font-semibold text-[#111C28]">
              No reviews yet
            </p>
            <p className="text-[13px] text-[#475569]">
              Be the first to share your experience with this product.
            </p>
          </div>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={openWriteForm}
              className="h-10 px-5 rounded-full bg-[#162332] hover:bg-[#0B131C] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer self-start sm:self-center"
            >
              {myReview ? <Edit3 size={13} /> : <Star size={13} />}
              <span>{myReview ? "Edit your review" : "Write a Review"}</span>
            </button>
          ) : (
            <TransitionLink
              href={`/account?next=${encodeURIComponent(`/products/${productSlug}`)}`}
              className="h-10 px-5 rounded-full border border-[#111C28]/25 bg-white hover:border-[#111C28] text-[#111C28] text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors self-start sm:self-center"
            >
              <Star size={13} />
              <span>Write a Review</span>
            </TransitionLink>
          )}
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-5 flex items-center justify-between gap-4">
          <p className="text-[13.5px] font-medium text-[#111C28]">
            {ratingFilter
              ? `No ${ratingFilter}-star reviews yet.`
              : "No reviews match this filter."}
          </p>
          {ratingFilter && (
            <button
              type="button"
              onClick={() => setRatingFilter(null)}
              className="text-[12.5px] font-semibold text-[#111C28] underline underline-offset-4 cursor-pointer"
            >
              Show all ratings
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-black/10 border-t border-black/10">
          {reviews.map((rev) => {
            const formattedDate = new Date(rev.createdAt).toLocaleDateString(
              "en-IN",
              { year: "numeric", month: "short", day: "numeric" }
            );
            return (
              <article key={rev.id} className="py-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StarRow rating={rev.rating} size={14} />
                    <span className="text-[13px] font-semibold text-black">
                      {rev.reviewerName}
                    </span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                        <ShieldCheck size={11} />
                        Verified Purchase
                      </span>
                    )}
                    {rev.isOwnReview && (
                      <span className="px-2 py-0.5 rounded-full bg-black/5 text-black/70 text-[10px] font-semibold">
                        You
                      </span>
                    )}
                  </div>
                  <time className="text-[11px] text-black/45">
                    {formattedDate}
                  </time>
                </div>

                <h3 className="text-[14px] font-bold text-black">
                  {rev.title}
                </h3>
                <p className="text-[13px] text-black/75 leading-relaxed whitespace-pre-line max-w-3xl">
                  {rev.reviewText}
                </p>

                {rev.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {rev.images.map((imgUrl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLightboxImage(imgUrl)}
                        className="w-16 h-16 rounded-lg overflow-hidden border border-black/12 hover:border-black transition-colors"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={`Customer review photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    disabled={votingId === rev.id}
                    onClick={() => handleVoteHelpful(rev)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-[11px] font-semibold transition-colors ${
                      rev.viewerHasVoted
                        ? "bg-black text-white border-black"
                        : "bg-white text-black/70 border-black/15 hover:border-black hover:text-black"
                    }`}
                  >
                    <ThumbsUp size={12} />
                    <span>Helpful ({rev.helpfulCount})</span>
                  </button>

                  {isAuthenticated && !rev.isOwnReview && (
                    <button
                      type="button"
                      onClick={() =>
                        setReportingId((prev) =>
                          prev === rev.id ? null : rev.id
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-black/50 hover:text-black transition-colors"
                    >
                      <Flag size={11} />
                      <span>Report</span>
                    </button>
                  )}
                </div>

                {reportingId === rev.id && (
                  <div className="mt-2 flex flex-col sm:flex-row gap-2 max-w-lg">
                    <input
                      type="text"
                      maxLength={300}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Reason for reporting (e.g. spam, unrelated product)..."
                      className="flex-1 h-9 px-3 rounded-lg border border-black/20 text-[12px] text-black focus:outline-none focus:border-black"
                    />
                    <button
                      type="button"
                      disabled={reportSubmitting}
                      onClick={() => handleReportSubmit(rev.id)}
                      className="h-9 px-3.5 rounded-lg bg-black text-white text-[11px] font-semibold hover:bg-black/85 disabled:opacity-50"
                    >
                      {reportSubmitting ? "Submitting..." : "Submit Report"}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl max-h-[85vh] bg-white rounded-2xl p-2 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black text-white flex items-center justify-center"
            >
              <X size={15} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage}
              alt="Customer review photo enlarged"
              className="max-h-[80vh] w-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </section>
  );
}
