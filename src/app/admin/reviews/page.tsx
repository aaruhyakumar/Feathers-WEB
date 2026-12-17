"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ExternalLink,
  EyeOff,
  Flag,
  MessageSquareText,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { formatAdminDate } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminReviewReport {
  id: string;
  reason: string;
  resolved: boolean;
  createdAt: string;
}

interface AdminReviewRow {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  productBrand: string;
  customerName: string;
  customerEmail: string;
  rating: number;
  title: string;
  reviewText: string;
  status: "pending" | "approved" | "rejected" | "hidden";
  verifiedPurchase: boolean;
  moderationNote?: string | null;
  images: string[];
  helpfulCount: number;
  reports: AdminReviewReport[];
  unresolvedReportCount: number;
  createdAt: string;
  updatedAt: string;
}

interface ReviewCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
  hidden: number;
  reported: number;
}

export default function AdminReviewsPage() {
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();

  const [statusTab, setStatusTab] = useState<
    "all" | "pending" | "reported" | "approved" | "rejected" | "hidden"
  >("pending");
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [productFilter, setProductFilter] = useState<string>("all");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminReviewRow | null>(null);
  const [notesByReview, setNotesByReview] = useState<Record<string, string>>({});

  const {
    data: reviewsPayload,
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["admin-reviews", statusTab, search.trim()],
    queryFn: async () => {
      const qs = new URLSearchParams({ status: statusTab });
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/admin/reviews?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load reviews.");
      }
      return data as {
        reviews?: AdminReviewRow[];
        counts?: ReviewCounts;
      };
    },
    enabled: Boolean(user && permissions?.canManageProducts),
  });

  const reviews = useMemo(() => reviewsPayload?.reviews ?? [], [reviewsPayload?.reviews]);
  const counts: ReviewCounts = reviewsPayload?.counts ?? {
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    hidden: 0,
    reported: 0,
  };
  const error = queryError ? (queryError as Error).message : null;
  const loadReviews = () => refetch();

  const productOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of reviews) {
      map.set(r.productId, `${r.productBrand} ${r.productName}`.trim());
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (ratingFilter !== "all" && r.rating !== Number(ratingFilter)) return false;
      if (productFilter !== "all" && r.productId !== productFilter) return false;
      return true;
    });
  }, [reviews, ratingFilter, productFilter]);

  const selectedReview = useMemo(() => {
    if (filteredReviews.length === 0) return null;
    return (
      filteredReviews.find((r) => r.id === selectedId) ?? filteredReviews[0] ?? null
    );
  }, [filteredReviews, selectedId]);

  const handleModerate = async (
    reviewId: string,
    status: "approved" | "rejected" | "hidden",
    resolveReports = false
  ) => {
    setBusyId(reviewId);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewId,
          status,
          moderationNote: notesByReview[reviewId] ?? undefined,
          resolveReports,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Moderation update failed",
          description: data?.error || "Unable to update review status.",
        });
        return;
      }
      pushToast({
        tone: "success",
        title: `Review ${status}`,
        description: resolveReports
          ? "Review status updated and open reports resolved."
          : "Moderation status saved.",
      });
      await loadReviews();
    } catch {
      pushToast({
        tone: "error",
        title: "Network error",
        description: "Unable to connect while moderating review.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setBusyId(targetId);
    try {
      const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Delete failed",
          description: data?.error || "Unable to remove review.",
        });
        return;
      }
      setDeleteTarget(null);
      pushToast({
        tone: "success",
        title: "Review permanently removed",
      });
      await loadReviews();
    } catch {
      pushToast({
        tone: "error",
        title: "Network error",
        description: "Unable to connect while deleting review.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{
    key: "pending" | "reported" | "approved" | "rejected" | "hidden" | "all";
    label: string;
    count: number;
  }> = [
    { key: "pending", label: "Pending", count: counts.pending },
    { key: "reported", label: "Reported", count: counts.reported },
    { key: "approved", label: "Approved", count: counts.approved },
    { key: "rejected", label: "Rejected", count: counts.rejected },
    { key: "hidden", label: "Hidden", count: counts.hidden },
    { key: "all", label: "All", count: counts.all },
  ];

  if (user && !permissions?.canManageProducts) {
    return (
      <AdminShell title="Reviews Moderation" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Your role does not have permission to moderate customer product reviews."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Reviews Moderation"
      subtitle="Split-pane moderation inbox for verified player reviews, customer flags, and spam removal."
    >
      <div className="space-y-5 admin-fade-in">
        {/* Summary Strip */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="apricot"
            label="Pending Moderation"
            value={counts.pending.toLocaleString("en-IN")}
            loading={loading}
            icon={<MessageSquareText className="w-4 h-4" strokeWidth={1.75} />}
            meta="Awaiting approval or rejection"
          />
          <KpiCard
            surface={counts.reported > 0 ? "coral" : "white"}
            label="Reported / Flagged"
            value={counts.reported.toLocaleString("en-IN")}
            loading={loading}
            icon={<Flag className="w-4 h-4" strokeWidth={1.75} />}
            meta="Open customer reports"
          />
          <KpiCard
            surface="seafoam"
            label="Published Reviews"
            value={counts.approved.toLocaleString("en-IN")}
            loading={loading}
            icon={<ShieldCheck className="w-4 h-4" strokeWidth={1.75} />}
            meta="Visible on product pages"
          />
          <KpiCard
            surface="periwinkle"
            label="Total Submissions"
            value={counts.all.toLocaleString("en-IN")}
            loading={loading}
            icon={<Star className="w-4 h-4" strokeWidth={1.75} />}
            meta="Across all moderation states"
          />
        </div>

        {/* Status Tabs + Search + Rating / Product Filters */}
        <div className="admin-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.key);
                    setSelectedId(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91] ${
                    active
                      ? "bg-[#D4ED91] text-[#161B19] border-[#BBD86F]"
                      : "bg-[var(--admin-card-subtle)] text-[var(--admin-secondary)] border-[var(--admin-border)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                      active
                        ? "bg-[#161B19]/12 text-[#161B19]"
                        : "bg-[var(--admin-card)] text-[var(--admin-text)]"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-6">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search product, customer, review title..."
              />
            </div>
            <div className="md:col-span-3">
              <Select
                aria-label="Filter by rating"
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value)}
              >
                <option value="all">All Ratings</option>
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
                <option value="2">2 Stars</option>
                <option value="1">1 Star</option>
              </Select>
            </div>
            <div className="md:col-span-3">
              <Select
                aria-label="Filter by product"
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
              >
                <option value="all">All Products</option>
                {productOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {/* Split-Pane Moderation Inbox */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Skeleton className="h-[460px] lg:col-span-5" />
            <Skeleton className="h-[460px] lg:col-span-7" />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadReviews()} />
        ) : filteredReviews.length === 0 ? (
          <EmptyState
            title="No reviews match these filters"
            description="Switch moderation status tabs or clear rating and product filters."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Queue */}
            <div className="lg:col-span-5 admin-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--admin-text)]">
                  Review Queue
                </span>
                <span className="text-[var(--admin-muted)] tabular-nums">
                  {filteredReviews.length} item(s)
                </span>
              </div>
              <div className="divide-y divide-[var(--admin-border)] max-h-[640px] overflow-y-auto">
                {filteredReviews.map((rev) => {
                  const isSelected = selectedReview?.id === rev.id;
                  return (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() => setSelectedId(rev.id)}
                      className={`w-full text-left p-4 space-y-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4ED91] ${
                        isSelected
                          ? "bg-[var(--admin-surface-citrus-bg)]"
                          : "hover:bg-[var(--admin-hover)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--admin-text)] truncate">
                          {rev.productBrand} {rev.productName}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3 h-3 ${
                                star <= rev.rating
                                  ? "fill-[var(--admin-text)] text-[var(--admin-text)]"
                                  : "text-[var(--admin-border)]"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="text-xs font-medium text-[var(--admin-text)] line-clamp-1">
                        {rev.title}
                      </div>
                      <p className="text-[11px] text-[var(--admin-secondary)] line-clamp-2">
                        {rev.reviewText}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={rev.status} />
                          {rev.unresolvedReportCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--admin-red-bg)] text-[var(--admin-red)] border border-[var(--admin-red-border)]">
                              <Flag className="w-2.5 h-2.5" />
                              {rev.unresolvedReportCount}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[var(--admin-muted)]">
                          {rev.customerName} · {formatAdminDate(rev.createdAt)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Inspector */}
            {selectedReview && (
              <div className="lg:col-span-7 admin-card p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--admin-border)]">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/products/${selectedReview.productSlug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--admin-text)] hover:underline"
                      >
                        <span>
                          {selectedReview.productBrand} {selectedReview.productName}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-[var(--admin-muted)]" />
                      </Link>
                      <StatusBadge status={selectedReview.status} />
                      {selectedReview.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-[var(--admin-green-bg)] text-[var(--admin-green)] border border-[var(--admin-green-border)]">
                          <ShieldCheck className="w-3 h-3" />
                          Verified Purchase
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--admin-secondary)]">
                      Submitted by{" "}
                      <span className="font-semibold text-[var(--admin-text)]">
                        {selectedReview.customerName}
                      </span>{" "}
                      ({selectedReview.customerEmail}) ·{" "}
                      {formatAdminDate(selectedReview.createdAt)}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`Rated ${selectedReview.rating} out of 5`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= selectedReview.rating
                              ? "fill-[var(--admin-text)] text-[var(--admin-text)]"
                              : "text-[var(--admin-border)]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--admin-muted)] tabular-nums">
                      <ThumbsUp className="w-3 h-3" />
                      {selectedReview.helpfulCount} helpful
                    </span>
                  </div>
                </div>

                {/* Review Content */}
                <div className="rounded-xl bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] p-4 space-y-2">
                  <div className="text-sm font-semibold text-[var(--admin-text)]">
                    {selectedReview.title}
                  </div>
                  <p className="text-[13px] text-[var(--admin-secondary)] leading-relaxed whitespace-pre-line">
                    {selectedReview.reviewText}
                  </p>

                  {selectedReview.images.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      {selectedReview.images.map((img, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={i}
                          src={img}
                          alt={`Customer upload ${i + 1}`}
                          className="w-16 h-16 object-cover rounded-lg border border-[var(--admin-border)]"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Customer Reports */}
                {selectedReview.reports.length > 0 && (
                  <div className="rounded-xl border border-[var(--admin-surface-coral-border)] bg-[var(--admin-surface-coral-bg)] text-[var(--admin-surface-coral-fg)] p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5" />
                      Customer Reports ({selectedReview.reports.length})
                    </div>
                    {selectedReview.reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="text-xs flex items-center justify-between gap-2 opacity-90"
                      >
                        <span>• {rep.reason}</span>
                        <span className="text-[11px] shrink-0">
                          {rep.resolved ? "Resolved" : "Open"} ·{" "}
                          {formatAdminDate(rep.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Moderation Controls */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-[var(--admin-text)]">
                      Moderation Note
                    </label>
                    <Input
                      value={
                        notesByReview[selectedReview.id] ??
                        selectedReview.moderationNote ??
                        ""
                      }
                      onChange={(e) =>
                        setNotesByReview((prev) => ({
                          ...prev,
                          [selectedReview.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional internal or customer moderation note..."
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedReview.status !== "approved" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="accent"
                          disabled={busyId === selectedReview.id}
                          onClick={() =>
                            handleModerate(
                              selectedReview.id,
                              "approved",
                              selectedReview.unresolvedReportCount > 0
                            )
                          }
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve Review
                        </Button>
                      )}
                      {selectedReview.status !== "hidden" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === selectedReview.id}
                          onClick={() =>
                            handleModerate(selectedReview.id, "hidden", true)
                          }
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          Hide
                        </Button>
                      )}
                      {selectedReview.status !== "rejected" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === selectedReview.id}
                          onClick={() =>
                            handleModerate(selectedReview.id, "rejected", true)
                          }
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </Button>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyId === selectedReview.id}
                      onClick={() => setDeleteTarget(selectedReview)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Permanent Review Deletion Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title="Delete Review Permanently"
        description={
          deleteTarget
            ? `Permanently delete the review "${deleteTarget.title}" by ${deleteTarget.customerName}? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Review"
        tone="danger"
        isPending={Boolean(deleteTarget && busyId === deleteTarget.id)}
      />
    </AdminShell>
  );
}
