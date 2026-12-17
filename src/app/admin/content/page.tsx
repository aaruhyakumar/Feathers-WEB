"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { CuratedRail, HomepageBanner } from "@/lib/api/types";
import { formatAdminDate, formatInrWhole } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminContentPage() {
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);
  const bannerSeqRef = useRef(1);

  const [section, setSection] = useState<"banners" | "rails">("banners");
  const [selectedBannerIdx, setSelectedBannerIdx] = useState(0);
  const [draftBanners, setDraftBanners] = useState<HomepageBanner[] | null>(null);
  const [draftRails, setDraftRails] = useState<CuratedRail[] | null>(null);
  const [addProdQuery, setAddProdQuery] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-content"],
    queryFn: () => api.content.get(),
    enabled: Boolean(user && permissions?.canManageContent),
  });

  const { data: productLookup } = useQuery({
    queryKey: ["admin-content-products", addProdQuery],
    queryFn: () =>
      api.products.list({ page: 1, pageSize: 24, search: addProdQuery }),
    enabled: Boolean(user && permissions?.canManageContent),
  });

  const banners = draftBanners ?? data?.banners ?? [];
  const rails = draftRails ?? data?.rails ?? [];
  const previewBanner = banners[selectedBannerIdx] ?? banners[0] ?? null;

  const saveBannersMutation = useMutation({
    mutationFn: (b: HomepageBanner[]) => api.content.saveBanners(b),
    onSuccess: () => {
      setDraftBanners(null);
      pushToast({
        tone: "success",
        title: "Banners saved to content draft store",
        description:
          "Editor preview updated. Live storefront hydration requires a CMS backend endpoint.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Failed to save banners",
        description: err.message,
      });
    },
  });

  const saveRailsMutation = useMutation({
    mutationFn: (r: CuratedRail[]) => api.content.saveRails(r),
    onSuccess: () => {
      setDraftRails(null);
      pushToast({
        tone: "success",
        title: "Curated rails saved to draft store",
        description:
          "Rail sequences saved in admin store (not yet published to live storefront).",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Failed to save curated rails",
        description: err.message,
      });
    },
  });

  const moveBanner = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= banners.length) return;
    const copy = [...banners];
    const [picked] = copy.splice(idx, 1);
    copy.splice(target, 0, picked);
    setDraftBanners(copy);
    setSelectedBannerIdx(target);
  };

  const moveRailProduct = (railIdx: number, prodIdx: number, dir: -1 | 1) => {
    const rail = rails[railIdx];
    const target = prodIdx + dir;
    if (!rail || target < 0 || target >= rail.productIds.length) return;
    const ids = [...rail.productIds];
    const [picked] = ids.splice(prodIdx, 1);
    ids.splice(target, 0, picked);
    setDraftRails(
      rails.map((r, i) => (i === railIdx ? { ...r, productIds: ids } : r))
    );
  };

  if (user && !permissions?.canManageContent) {
    return (
      <AdminShell title="Storefront Content" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Manager or Owner access is required to manage storefront content drafts."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Storefront Content"
      subtitle="Configure homepage banner artwork, scheduling dates, and curated merchandise rails."
      actions={
        <SegmentedControl
          ariaLabel="Storefront content section"
          value={section}
          onChange={setSection}
          options={[
            {
              value: "banners",
              label: `Hero Banners (${banners.length})`,
            },
            {
              value: "rails",
              label: `Curated Rails (${rails.length})`,
            },
          ]}
        />
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* Honest Integration Boundary Banner */}
        <div className="rounded-xl border border-[var(--admin-surface-apricot-border)] bg-[var(--admin-surface-apricot-bg)] text-[var(--admin-surface-apricot-fg)] px-4 py-3 flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">
              Editor Draft vs. Live Storefront Notice:
            </span>{" "}
            Edits below save to the mock admin CMS store (`mockAdminApi.content`) and
            power the editor preview only. Live storefront pages do not currently hydrate
            from a CMS database table yet.
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="periwinkle"
            label="Configured Banners"
            value={banners.length.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<ImageIcon className="w-4 h-4" strokeWidth={1.75} />}
            meta={`${banners.filter((b) => b.isActive).length} toggled active`}
          />
          <KpiCard
            surface="citrus"
            label="Curated Rails"
            value={rails.length.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Layers className="w-4 h-4" strokeWidth={1.75} />}
            meta="Storefront product collections"
          />
          <KpiCard
            surface="seafoam"
            label="Pinned Products"
            value={rails
              .reduce((sum, r) => sum + r.productIds.length, 0)
              .toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Sparkles className="w-4 h-4" strokeWidth={1.75} />}
            meta="Across curated rails"
          />
          <KpiCard
            surface="white"
            label="Live Sync State"
            value="Draft Only"
            icon={<Eye className="w-4 h-4" strokeWidth={1.75} />}
            meta="Storefront CMS endpoint pending"
          />
        </div>

        {isLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : error ? (
          <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
        ) : section === "banners" ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left Banner Editor List */}
            <div className="xl:col-span-7 admin-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="admin-h3">Homepage Banners ({banners.length})</h2>
                  <p className="text-xs text-[var(--admin-secondary)]">
                    Select any banner to preview it on the right.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const seq = bannerSeqRef.current;
                      bannerSeqRef.current += 1;
                      const next = [
                        ...banners,
                        {
                          id: `ban-new-${seq}`,
                          title: "NEW TOURNAMENT DROP",
                          subtitle: "Limited edition Yonex pro frames",
                          ctaLabel: "Explore",
                          ctaHref: "/collections/racquets",
                          imageUrl: "/hero/scene-3.jpg",
                          scheduledPublishAt: "2026-12-20T00:00:00.000Z",
                          isActive: true,
                        },
                      ];
                      setDraftBanners(next);
                      setSelectedBannerIdx(next.length - 1);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Banner
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    disabled={saveBannersMutation.isPending}
                    onClick={() => saveBannersMutation.mutate(banners)}
                  >
                    {saveBannersMutation.isPending ? "Saving..." : "Save Draft"}
                  </Button>
                </div>
              </div>

              {banners.length === 0 ? (
                <EmptyState
                  title="No banners configured"
                  description="Add a hero banner to design your campaign draft."
                />
              ) : (
                <div className="space-y-3">
                  {banners.map((ban, idx) => {
                    const selected = idx === selectedBannerIdx;
                    return (
                      <div
                        key={ban.id}
                        onClick={() => setSelectedBannerIdx(idx)}
                        className={`rounded-xl border p-3.5 space-y-3 text-xs cursor-pointer transition-colors ${
                          selected
                            ? "border-[var(--admin-surface-citrus-border)] bg-[var(--admin-surface-citrus-bg)]"
                            : "border-[var(--admin-border)] bg-[var(--admin-card-subtle)] hover:bg-[var(--admin-hover)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] font-semibold tabular-nums">
                              Slide #{idx + 1}
                            </span>
                            <StatusBadge
                              status={ban.isActive ? "published" : "draft"}
                              labelOverride={ban.isActive ? "Active" : "Inactive"}
                            />
                          </div>
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <label className="inline-flex items-center gap-1.5 mr-2 cursor-pointer font-medium">
                              <input
                                type="checkbox"
                                checked={ban.isActive}
                                onChange={(e) =>
                                  setDraftBanners(
                                    banners.map((b, i) =>
                                      i === idx
                                        ? { ...b, isActive: e.target.checked }
                                        : b
                                    )
                                  )
                                }
                                className="accent-[#161B19]"
                              />
                              Active
                            </label>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-8 w-8"
                              aria-label={`Move ${ban.title} banner up`}
                              onClick={() => moveBanner(idx, -1)}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-8 w-8"
                              aria-label={`Move ${ban.title} banner down`}
                              onClick={() => moveBanner(idx, 1)}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              aria-label={`Remove ${ban.title} banner`}
                              onClick={() =>
                                setDraftBanners(banners.filter((_, i) => i !== idx))
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[var(--admin-red)]" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-[var(--admin-secondary)] mb-1">
                              Headline
                            </label>
                            <Input
                              aria-label="Banner title"
                              value={ban.title}
                              onChange={(e) =>
                                setDraftBanners(
                                  banners.map((b, i) =>
                                    i === idx ? { ...b, title: e.target.value } : b
                                  )
                                )
                              }
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[var(--admin-secondary)] mb-1">
                              Subtitle
                            </label>
                            <Input
                              aria-label="Banner subtitle"
                              value={ban.subtitle}
                              onChange={(e) =>
                                setDraftBanners(
                                  banners.map((b, i) =>
                                    i === idx ? { ...b, subtitle: e.target.value } : b
                                  )
                                )
                              }
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[var(--admin-secondary)] mb-1">
                              CTA Label
                            </label>
                            <Input
                              aria-label="CTA label"
                              value={ban.ctaLabel}
                              onChange={(e) =>
                                setDraftBanners(
                                  banners.map((b, i) =>
                                    i === idx ? { ...b, ctaLabel: e.target.value } : b
                                  )
                                )
                              }
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[var(--admin-secondary)] mb-1">
                              Scheduled Date
                            </label>
                            <Input
                              type="date"
                              aria-label="Scheduled publish date"
                              value={ban.scheduledPublishAt.slice(0, 10)}
                              onChange={(e) =>
                                setDraftBanners(
                                  banners.map((b, i) =>
                                    i === idx
                                      ? {
                                          ...b,
                                          scheduledPublishAt: new Date(
                                            e.target.value
                                          ).toISOString(),
                                        }
                                      : b
                                  )
                                )
                              }
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-[var(--admin-secondary)] mb-1">
                            Image URL
                          </label>
                          <Input
                            aria-label="Banner image URL"
                            value={ban.imageUrl}
                            onChange={(e) =>
                              setDraftBanners(
                                banners.map((b, i) =>
                                  i === idx ? { ...b, imageUrl: e.target.value } : b
                                )
                              )
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Sticky Editor Visual Preview */}
            <div className="xl:col-span-5 xl:sticky xl:top-24 admin-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="admin-h3">Editor Banner Preview</h3>
                <span className="px-2 py-0.5 rounded-lg bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] text-[11px] font-medium">
                  Draft Preview (Not Live)
                </span>
              </div>

              {previewBanner ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden border border-[var(--admin-border)] bg-[#161B19] aspect-[16/9]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewBanner.imageUrl}
                      alt={previewBanner.title}
                      className="w-full h-full object-cover opacity-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#161B19]/90 via-[#161B19]/35 to-transparent p-5 flex flex-col justify-end text-white">
                      <div className="text-base font-bold tracking-tight">
                        {previewBanner.title || "UNTITLED BANNER"}
                      </div>
                      <p className="text-xs text-white/80 mt-1 line-clamp-2">
                        {previewBanner.subtitle}
                      </p>
                      <div className="mt-3">
                        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#D4ED91] text-[#161B19] text-xs font-semibold">
                          {previewBanner.ctaLabel || "Explore"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-[var(--admin-secondary)] flex items-center justify-between">
                    <span>Target route: {previewBanner.ctaHref}</span>
                    <span>
                      Scheduled: {formatAdminDate(previewBanner.scheduledPublishAt)}
                    </span>
                  </div>
                </div>
              ) : (
                <EmptyState title="Select or add a banner to preview" />
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="admin-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchInput
                value={addProdQuery}
                onChange={setAddProdQuery}
                placeholder="Search catalogue products to pin to a rail..."
                className="sm:w-96"
              />
              <Button
                type="button"
                size="sm"
                variant="accent"
                disabled={saveRailsMutation.isPending}
                onClick={() => saveRailsMutation.mutate(rails)}
              >
                {saveRailsMutation.isPending ? "Saving..." : "Save Curated Rails Draft"}
              </Button>
            </div>

            {rails.length === 0 ? (
              <EmptyState title="No curated product rails found" />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {rails.map((rail, railIdx) => (
                  <div
                    key={rail.id}
                    className="admin-card p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="admin-h3">{rail.title}</h3>
                        <p className="text-[11px] text-[var(--admin-muted)] mt-0.5 tabular-nums">
                          {rail.productIds.length} product(s) pinned
                        </p>
                      </div>
                      <Input
                        type="date"
                        aria-label={`${rail.title} publish date`}
                        value={rail.scheduledPublishAt.slice(0, 10)}
                        onChange={(e) =>
                          setDraftRails(
                            rails.map((r, i) =>
                              i === railIdx
                                ? {
                                    ...r,
                                    scheduledPublishAt: new Date(
                                      e.target.value
                                    ).toISOString(),
                                  }
                                : r
                            )
                          )
                        }
                        className="w-40"
                      />
                    </div>

                    <div className="space-y-2">
                      {rail.productIds.map((pid, pIdx) => {
                        const matched = productLookup?.items.find((p) => p.id === pid);
                        return (
                          <div
                            key={pid}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[var(--admin-text)]">
                                #{pIdx + 1} · {matched?.name ?? pid}
                              </div>
                              {matched && (
                                <div className="text-[11px] text-[var(--admin-secondary)] tabular-nums">
                                  {matched.brand} · {formatInrWhole(matched.pricePaise)}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-8 w-8"
                                aria-label={`Move ${matched?.name ?? pid} up`}
                                onClick={() => moveRailProduct(railIdx, pIdx, -1)}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-8 w-8"
                                aria-label={`Move ${matched?.name ?? pid} down`}
                                onClick={() => moveRailProduct(railIdx, pIdx, 1)}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                aria-label={`Remove ${matched?.name ?? pid} from rail`}
                                onClick={() =>
                                  setDraftRails(
                                    rails.map((r, i) =>
                                      i === railIdx
                                        ? {
                                            ...r,
                                            productIds: r.productIds.filter(
                                              (_, j) => j !== pIdx
                                            ),
                                          }
                                        : r
                                    )
                                  )
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5 text-[var(--admin-red)]" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-3 border-t border-[var(--admin-border)] space-y-2">
                      <div className="text-[11px] font-medium text-[var(--admin-secondary)]">
                        Quick-add from catalogue search:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(productLookup?.items ?? [])
                          .filter((p) => !rail.productIds.includes(p.id))
                          .slice(0, 4)
                          .map((p) => (
                            <Button
                              key={p.id}
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setDraftRails(
                                  rails.map((r, i) =>
                                    i === railIdx
                                      ? { ...r, productIds: [...r.productIds, p.id] }
                                      : r
                                  )
                                )
                              }
                            >
                              + {p.name}
                            </Button>
                          ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
