"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  EyeOff,
  Flag,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { formatAdminDate } from "@/lib/format";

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
  const [statusTab, setStatusTab] = useState<
    "all" | "pending" | "reported" | "approved" | "rejected" | "hidden"
  >("pending");
  const [search, setSearch] = useState("");
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [counts, setCounts] = useState<ReviewCounts>({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    hidden: 0,
    reported: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notesByReview, setNotesByReview] = useState<Record<string, string>>(
    {}
  );

  const loadReviews = useCallback(async () => {
    if (!user || !permissions?.canManageProducts) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ status: statusTab });
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/admin/reviews?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to load reviews.");
        return;
      }
      setReviews(data.reviews ?? []);
      setCounts(
        data.counts ?? {
          all: 0,
          pending: 0,
          approved: 0,
          rejected: 0,
          hidden: 0,
          reported: 0,
        }
      );
    } catch {
      setError("Network error while loading reviews.");
    } finally {
      setLoading(false);
    }
  }, [user, permissions?.canManageProducts, statusTab, search]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const handleModerate = async (
    reviewId: string,
    status: "approved" | "rejected" | "hidden",
    resolveReports = false
  ) => {
    setBusyId(reviewId);
    setNotice(null);
    setError(null);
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
        setError(data?.error || "Moderation update failed.");
        return;
      }
      setNotice(`Review marked as "${status}".`);
      await loadReviews();
    } catch {
      setError("Network error while moderating review.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Permanently remove this spam or abusive review?")
    ) {
      return;
    }
    setBusyId(reviewId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(reviewId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to delete review.");
        return;
      }
      setNotice("Review permanently removed.");
      await loadReviews();
    } catch {
      setError("Network error while deleting review.");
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

  return (
    <AdminShell
      title="Customer Reviews Moderation"
      subtitle="Approve verified player reviews, inspect flagged reports, and remove spam or abusive submissions."
    >
      {!permissions?.canManageProducts ? (
        <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-6 text-sm text-[var(--admin-muted)]">
          You do not have permission to moderate customer reviews.
        </div>
      ) : (
        <div className="space-y-4">
          {notice && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 font-medium">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Filter Tabs + Search */}
          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {tabs.map((tab) => {
                const active = statusTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusTab(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 border ${
                      active
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-white text-[#5B6068] border-[#E6E8EC] hover:border-[#111111] hover:text-[#111111]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                        active ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#111111]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-[#5B6068] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, customer, title..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E6E8EC] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          {/* Review Queue List */}
          {loading ? (
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-8 text-center text-sm text-[var(--admin-muted)]">
              Loading customer reviews...
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-8 text-center text-sm text-[var(--admin-muted)]">
              No reviews match the selected moderation filter.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => {
                const isBusy = busyId === rev.id;
                return (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/products/${rev.productSlug}`}
                            target="_blank"
                            className="text-sm font-bold text-[#111111] hover:underline"
                          >
                            {rev.productBrand} {rev.productName}
                          </Link>
                          <StatusBadge status={rev.status} />
                          {rev.verifiedPurchase && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                              <ShieldCheck className="w-3 h-3" />
                              Verified Purchase
                            </span>
                          )}
                          {rev.unresolvedReportCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                              <Flag className="w-3 h-3" />
                              {rev.unresolvedReportCount} Flag
                              {rev.unresolvedReportCount === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#5B6068]">
                          Submitted by <strong className="text-[#111111]">{rev.customerName}</strong> ({rev.customerEmail}) ·{" "}
                          {formatAdminDate(rev.createdAt)} · {rev.helpfulCount} helpful votes
                        </div>
                      </div>

                      <div className="flex items-center gap-1" aria-label={`Rated ${rev.rating} out of 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= rev.rating
                                ? "fill-[#111111] text-[#111111]"
                                : "text-[#D1D5DB]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg bg-[#F9FAFB] border border-[#E6E8EC] p-3.5 space-y-1.5">
                      <div className="text-sm font-semibold text-[#111111]">
                        {rev.title}
                      </div>
                      <p className="text-sm text-[#374151] leading-relaxed whitespace-pre-line">
                        {rev.reviewText}
                      </p>

                      {rev.images.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          {rev.images.map((img, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={i}
                              src={img}
                              alt={`Customer upload ${i + 1}`}
                              className="w-16 h-16 object-cover rounded-lg border border-[#E6E8EC]"
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {rev.reports.length > 0 && (
                      <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 space-y-1">
                        <div className="text-xs font-bold uppercase tracking-wider text-red-800">
                          Customer Reports ({rev.reports.length})
                        </div>
                        {rev.reports.map((rep) => (
                          <div key={rep.id} className="text-xs text-red-900 flex items-center justify-between gap-2">
                            <span>• {rep.reason}</span>
                            <span className="text-[11px] text-red-700/80 shrink-0">
                              {rep.resolved ? "Resolved" : "Open"} · {formatAdminDate(rep.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <input
                        type="text"
                        value={notesByReview[rev.id] ?? rev.moderationNote ?? ""}
                        onChange={(e) =>
                          setNotesByReview((prev) => ({
                            ...prev,
                            [rev.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional internal / customer moderation note..."
                        className="flex-1 h-9 px-3 rounded-lg border border-[#E6E8EC] text-xs text-[#111111] focus:outline-none focus:border-[#111111]"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        {rev.status !== "approved" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleModerate(rev.id, "approved", rev.unresolvedReportCount > 0)
                            }
                            className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {rev.status !== "rejected" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleModerate(rev.id, "rejected", true)}
                            className="h-8 px-3 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                        {rev.status !== "hidden" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleModerate(rev.id, "hidden", true)}
                            className="h-8 px-3 rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F4F5F7] text-[#374151] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            Hide
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(rev.id)}
                          className="h-8 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
