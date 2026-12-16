"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  Copy,
  Edit3,
  FolderPlus,
  GitCompareArrows,
  Globe,
  Heart,
  Link2Off,
  Lock,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useMotionContext } from "@/providers/MotionProvider";
import { PRODUCTS, Product, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { RecentlyViewedSection } from "@/components/RecentlyViewedSection";
import { CollectionCompareModal } from "@/components/CollectionCompareModal";
import {
  FilterableProduct,
  mapStaticProductToFilterable,
} from "@/lib/collectionFilter";

interface WishlistCollection {
  id: string;
  name: string;
  isPublic: boolean;
  shareToken: string | null;
}

interface WishlistEntryMeta {
  slug: string;
  collectionId: string | null;
  alertBackInStock: boolean;
  alertPriceDrop: boolean;
}

const GUEST_COLLECTIONS_KEY = "feathers_guest_wishlist_collections_v1";
const COMPARE_STORAGE_KEY = "feathers_compare_v1";

const SUGGESTED_COLLECTION_NAMES = [
  "My Next Racket",
  "Tournament Essentials",
  "Shoes to Buy",
  "Dream Gear",
];

export default function WishlistPage() {
  const {
    wishlistSlugs,
    toggleWishlist,
    addToBag,
    customerUser,
    customerAuthLoaded,
  } = useMotionContext();

  const [liveProductsMap, setLiveProductsMap] = useState<
    Record<string, FilterableProduct>
  >({});

  // Collections & per-item collection assignment
  const [collections, setCollections] = useState<WishlistCollection[]>([
    { id: "default", name: "Saved Gear", isPublic: false, shareToken: null },
  ]);
  const [itemCollections, setItemCollections] = useState<
    Record<string, WishlistEntryMeta>
  >({});
  const [activeCollectionId, setActiveCollectionId] = useState<string>("all");

  // Collection create/rename/share UI
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [copiedTokenUrl, setCopiedTokenUrl] = useState(false);

  // Variant selector per card & Compare sync
  const [chosenVariants, setChosenVariants] = useState<
    Record<string, { colour: string; size: string }>
  >({});
  const [movedSlug, setMovedSlug] = useState<string | null>(null);
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Hydrate Compare state
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCompareSlugs(parsed.slice(0, 4));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(compareSlugs)
      );
    } catch {
      // ignore
    }
  }, [compareSlugs]);

  // Fetch live inventory for prices & variants
  useEffect(() => {
    let active = true;
    fetch("/api/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.products)) return;
        const map: Record<string, FilterableProduct> = {};
        for (const p of json.products as FilterableProduct[]) {
          map[p.slug] = p;
        }
        setLiveProductsMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load collections (from DB when authenticated, localStorage when guest)
  const loadCollectionsState = useCallback(async () => {
    if (customerUser) {
      const res = await fetch("/api/customer/wishlist/collections");
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.collections) && json.collections.length > 0) {
          setCollections(json.collections);
        }
        const entryMap: Record<string, WishlistEntryMeta> = {};
        for (const entry of json.entries ?? []) {
          entryMap[entry.slug] = entry;
        }
        setItemCollections(entryMap);
      }
      return;
    }

    try {
      const raw = window.localStorage.getItem(GUEST_COLLECTIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          collections?: WishlistCollection[];
          itemMap?: Record<string, WishlistEntryMeta>;
        };
        if (parsed.collections && parsed.collections.length > 0) {
          setCollections(parsed.collections);
        }
        if (parsed.itemMap) {
          setItemCollections(parsed.itemMap);
        }
      }
    } catch {
      // ignore
    }
  }, [customerUser]);

  useEffect(() => {
    if (!customerAuthLoaded) return;
    loadCollectionsState().catch(() => {});
  }, [customerAuthLoaded, loadCollectionsState]);

  const persistGuestCollections = (
    nextCols: WishlistCollection[],
    nextMap: Record<string, WishlistEntryMeta>
  ) => {
    if (customerUser) return;
    try {
      window.localStorage.setItem(
        GUEST_COLLECTIONS_KEY,
        JSON.stringify({ collections: nextCols, itemMap: nextMap })
      );
    } catch {
      // ignore
    }
  };

  const handleCreateCollection = async (nameInput: string) => {
    const clean = nameInput.trim();
    if (!clean) return;
    if (customerUser) {
      const res = await fetch("/api/customer/wishlist/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      if (res.ok) {
        const j = await res.json();
        setCollections((prev) => [...prev, j.collection]);
        setActiveCollectionId(j.collection.id);
      }
    } else {
      const created: WishlistCollection = {
        id: `guest_${Date.now()}`,
        name: clean,
        isPublic: false,
        shareToken: null,
      };
      const nextCols = [...collections, created];
      setCollections(nextCols);
      persistGuestCollections(nextCols, itemCollections);
      setActiveCollectionId(created.id);
    }
    setNewCollectionName("");
    setCreatingCollection(false);
  };

  const handleRenameCollection = async (id: string) => {
    const clean = renameValue.trim();
    if (!clean) return;
    if (customerUser) {
      const res = await fetch("/api/customer/wishlist/collections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rename",
          collectionId: id,
          name: clean,
        }),
      });
      if (res.ok) {
        const j = await res.json();
        setCollections((prev) =>
          prev.map((c) => (c.id === id ? j.collection : c))
        );
      }
    } else {
      const nextCols = collections.map((c) =>
        c.id === id ? { ...c, name: clean } : c
      );
      setCollections(nextCols);
      persistGuestCollections(nextCols, itemCollections);
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const handleDeleteCollection = async (id: string) => {
    if (collections.length <= 1) return;
    const fallbackId = collections.find((c) => c.id !== id)?.id ?? "default";
    if (customerUser) {
      const res = await fetch(
        `/api/customer/wishlist/collections?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await loadCollectionsState();
        if (activeCollectionId === id) setActiveCollectionId("all");
      }
    } else {
      const nextCols = collections.filter((c) => c.id !== id);
      const nextMap: Record<string, WishlistEntryMeta> = { ...itemCollections };
      for (const slug of Object.keys(nextMap)) {
        if (nextMap[slug].collectionId === id) {
          nextMap[slug] = { ...nextMap[slug], collectionId: fallbackId };
        }
      }
      setCollections(nextCols);
      setItemCollections(nextMap);
      persistGuestCollections(nextCols, nextMap);
      if (activeCollectionId === id) setActiveCollectionId("all");
    }
  };

  const handleMoveItem = async (slug: string, targetCollectionId: string) => {
    const existing = itemCollections[slug] ?? {
      slug,
      collectionId: collections[0]?.id ?? "default",
      alertBackInStock: false,
      alertPriceDrop: false,
    };
    const nextMap = {
      ...itemCollections,
      [slug]: { ...existing, collectionId: targetCollectionId },
    };
    setItemCollections(nextMap);

    if (customerUser) {
      await fetch("/api/customer/wishlist/collections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "move_item",
          productSlug: slug,
          targetCollectionId,
        }),
      });
    } else {
      persistGuestCollections(collections, nextMap);
    }
  };

  const handleToggleItemAlert = async (
    slug: string,
    field: "alertBackInStock" | "alertPriceDrop"
  ) => {
    if (!customerUser) return;
    const prev = itemCollections[slug] ?? {
      slug,
      collectionId: collections[0]?.id ?? null,
      alertBackInStock: false,
      alertPriceDrop: false,
    };
    const nextVal = !prev[field];
    setItemCollections((m) => ({
      ...m,
      [slug]: { ...prev, [field]: nextVal },
    }));

    await fetch("/api/customer/wishlist/collections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "item_alerts",
        productSlug: slug,
        [field]: nextVal,
      }),
    });
  };

  const handleShareAction = async (
    collectionId: string,
    action: "share_generate" | "share_toggle" | "share_revoke",
    isPublic?: boolean
  ) => {
    if (!customerUser) return;
    const res = await fetch("/api/customer/wishlist/collections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        action === "share_toggle"
          ? { action, collectionId, isPublic: Boolean(isPublic) }
          : { action, collectionId }
      ),
    });
    if (res.ok) {
      const j = await res.json();
      setCollections((prev) =>
        prev.map((c) => (c.id === collectionId ? j.collection : c))
      );
    }
  };

  const activeCollectionObj =
    activeCollectionId === "all"
      ? null
      : collections.find((c) => c.id === activeCollectionId) ?? null;

  const savedEntries = useMemo(() => {
    const defaultColId = collections[0]?.id ?? "default";
    const uniqueSlugs = Array.from(new Set(wishlistSlugs));

    return uniqueSlugs
      .map((slug) => {
        const meta = itemCollections[slug] ?? {
          slug,
          collectionId: defaultColId,
          alertBackInStock: false,
          alertPriceDrop: false,
        };
        const resolvedColId = meta.collectionId ?? defaultColId;
        if (
          activeCollectionId !== "all" &&
          resolvedColId !== activeCollectionId
        ) {
          return null;
        }

        const staticProd = PRODUCTS.find((p) => p.slug === slug);
        const live = liveProductsMap[slug];
        if (!staticProd && !live) return null;

        const baseProduct: Product = staticProd ?? {
          slug: live!.slug,
          name: live!.name,
          brand: live!.brand,
          series: live!.series,
          category:
            live!.category === "racquets" ||
            live!.category === "shoes" ||
            live!.category === "bags" ||
            live!.category === "apparel"
              ? live!.category
              : "accessories",
          price: Math.round(live!.pricePaise / 100),
          front: live!.images[0] ?? "",
          back: live!.images[1] ?? live!.images[0] ?? "",
          gallery: live!.images,
          colours: [{ name: "Standard", hex: "#111111" }],
          sizes: live!.variants.map((v) => ({
            label: v.sizeLabel,
            inStock: v.inStock,
          })),
          specs: {
            weight: live!.specs.weight || "Standard",
            balance: live!.specs.balance || "Standard",
            flex: live!.specs.flex || "Standard",
            level:
              live!.specs.level === "Beginner" ||
              live!.specs.level === "Intermediate" ||
              live!.specs.level === "Advanced" ||
              live!.specs.level === "Pro"
                ? live!.specs.level
                : "Intermediate",
            playStyle:
              live!.specs.playStyle === "Attacking" ||
              live!.specs.playStyle === "Speed" ||
              live!.specs.playStyle === "Balanced"
                ? live!.specs.playStyle
                : undefined,
          },
          theme: "light",
          badges: live!.badges,
          inStock: live!.inStock,
        };

        const livePriceInr = live
          ? Math.round(live.pricePaise / 100)
          : baseProduct.price;

        const compareCandidate = live?.compareAtPricePaise
          ? Math.round(live.compareAtPricePaise / 100)
          : baseProduct.compareAtPrice ?? null;
        const compareAtInr =
          compareCandidate && compareCandidate > livePriceInr
            ? compareCandidate
            : null;
        const discountPct = compareAtInr
          ? Math.round(((compareAtInr - livePriceInr) / compareAtInr) * 100)
          : 0;

        const variants = live?.variants ?? [];
        const availableVariants = variants.filter(
          (v) => v.inStock && v.availableOnline > 0
        );

        return {
          slug,
          product: baseProduct,
          live,
          meta: { ...meta, collectionId: resolvedColId },
          livePriceInr,
          compareAtInr,
          discountPct,
          inStock: live
            ? live.inStock && live.totalAvailable > 0
            : baseProduct.inStock,
          totalAvailable: live ? live.totalAvailable : null,
          variants,
          availableVariants,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [
    wishlistSlugs,
    itemCollections,
    collections,
    activeCollectionId,
    liveProductsMap,
  ]);

  const compareItems = useMemo(() => {
    const staticPool = PRODUCTS.map(mapStaticProductToFilterable);
    return compareSlugs
      .map(
        (slug) =>
          liveProductsMap[slug] ?? staticPool.find((p) => p.slug === slug)
      )
      .filter((x): x is FilterableProduct => Boolean(x));
  }, [compareSlugs, liveProductsMap]);

  const toggleCompare = (slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const handleQuickAdd = (entry: (typeof savedEntries)[number]) => {
    if (!entry.inStock) return;
    const chosen = chosenVariants[entry.slug];
    const matchedVar =
      (chosen
        ? entry.variants.find(
            (v) =>
              v.colourName === chosen.colour && v.sizeLabel === chosen.size
          )
        : undefined) ??
      entry.availableVariants[0] ??
      entry.variants[0];

    addToBag({
      slug: entry.slug,
      sku: matchedVar?.sku,
      name: entry.product.name,
      brand: entry.product.brand,
      price: matchedVar
        ? Math.round(matchedVar.pricePaise / 100)
        : entry.livePriceInr,
      image: entry.product.front,
      size:
        matchedVar?.sizeLabel ??
        entry.product.sizes.find((s) => s.inStock)?.label ??
        entry.product.sizes[0]?.label ??
        "Standard",
      colour:
        matchedVar?.colourName ??
        entry.product.colours[0]?.name ??
        "Standard",
      quantity: 1,
    });
    setMovedSlug(entry.slug);
    window.setTimeout(() => {
      setMovedSlug((curr) => (curr === entry.slug ? null : curr));
    }, 2000);
  };

  const shareOrigin =
    typeof window !== "undefined" ? window.location.origin : "";
  const activeShareUrl =
    activeCollectionObj?.isPublic && activeCollectionObj.shareToken
      ? `${shareOrigin}/wishlist/shared/${activeCollectionObj.shareToken}`
      : null;

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <div className="site-container space-y-10">
        {/* Top Editorial Header */}
        <div className="border-b border-black pb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="type-label block mb-2">
              SMART WISHLIST · {wishlistSlugs.length}{" "}
              {wishlistSlugs.length === 1 ? "ITEM" : "ITEMS"} ACROSS{" "}
              {collections.length}{" "}
              {collections.length === 1 ? "COLLECTION" : "COLLECTIONS"}
            </span>
            <h1 className="type-display uppercase">WISHLIST</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {compareItems.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="px-4 py-2.5 rounded-full border border-black bg-white hover:bg-black hover:text-white transition-colors type-label inline-flex items-center gap-2"
              >
                <GitCompareArrows size={14} />
                <span>Compare ({compareItems.length})</span>
              </button>
            )}

            {customerAuthLoaded && customerUser ? (
              <TransitionLink
                href="/account"
                className="px-4 py-2.5 rounded-full border border-black/25 bg-black/[0.03] type-label inline-flex items-center gap-2 hover:border-black"
              >
                <UserCheck size={14} />
                <span>Gear Hub · {customerUser.name}</span>
              </TransitionLink>
            ) : (
              <TransitionLink
                href="/account"
                className="px-4 py-2.5 rounded-full border border-black/25 hover:border-black type-label inline-flex items-center gap-2"
              >
                <UserPlus size={14} />
                <span>Sign In to Sync &amp; Share</span>
              </TransitionLink>
            )}
          </div>
        </div>

        {/* Collections Bar + Share Panel */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveCollectionId("all")}
                className={`px-4 py-2 rounded-full border text-xs font-mono uppercase tracking-[0.06em] transition-colors ${
                  activeCollectionId === "all"
                    ? "bg-black text-white border-black"
                    : "border-black/25 hover:border-black"
                }`}
              >
                All Saved ({wishlistSlugs.length})
              </button>

              {collections.map((col) => {
                const count = wishlistSlugs.filter((s) => {
                  const colId =
                    itemCollections[s]?.collectionId ?? collections[0]?.id;
                  return colId === col.id;
                }).length;
                const active = activeCollectionId === col.id;

                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setActiveCollectionId(col.id)}
                    className={`px-4 py-2 rounded-full border text-xs font-mono uppercase tracking-[0.06em] inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? "bg-black text-white border-black"
                        : "border-black/25 hover:border-black"
                    }`}
                  >
                    <span>
                      {col.name} ({count})
                    </span>
                    {col.isPublic && <Globe size={11} />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCreatingCollection((v) => !v)}
                className="px-3.5 py-2 rounded-full border border-dashed border-black/40 text-xs font-mono uppercase hover:border-black inline-flex items-center gap-1.5"
              >
                <FolderPlus size={13} />
                <span>New Collection</span>
              </button>
            </div>
          </div>

          {/* Create Collection Inline Drawer */}
          {creatingCollection && (
            <div className="rounded-2xl border border-black/20 bg-black/[0.02] p-4 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCreateCollection(newCollectionName);
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  required
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="Collection name (e.g. My Next Racket)"
                  className="flex-1 min-w-[220px] border border-black/30 rounded-full px-4 py-2 text-sm bg-white focus:outline-none focus:border-black"
                />
                <button type="submit" className="btn-solid-black px-5 py-2 type-label">
                  Create
                </button>
              </form>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                <span className="text-black/50 mr-1">Quick create:</span>
                {SUGGESTED_COLLECTION_NAMES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleCreateCollection(preset)}
                    className="px-2.5 py-1 rounded-full border border-black/20 hover:border-black bg-white"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Collection Rename / Delete / Read-Only Sharing Controls */}
          {activeCollectionObj && (
            <div className="rounded-2xl border border-black/15 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-black/[0.015]">
              <div className="flex flex-wrap items-center gap-3">
                {renamingId === activeCollectionObj.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleRenameCollection(activeCollectionObj.id);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="border border-black rounded-full px-3.5 py-1.5 text-xs font-mono bg-white"
                    />
                    <button
                      type="submit"
                      className="btn-solid-black px-4 py-1.5 text-[11px] font-mono uppercase"
                    >
                      Save
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="font-semibold text-sm">
                      Collection: {activeCollectionObj.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(activeCollectionObj.id);
                        setRenameValue(activeCollectionObj.name);
                      }}
                      className="text-[11px] font-mono uppercase text-black/60 hover:text-black inline-flex items-center gap-1"
                    >
                      <Edit3 size={12} />
                      <span>Rename</span>
                    </button>
                    {collections.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCollection(activeCollectionObj.id)
                        }
                        className="text-[11px] font-mono uppercase text-red-700 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Secure Read-Only Sharing Controls */}
              <div className="flex flex-wrap items-center gap-2">
                {!customerUser ? (
                  <TransitionLink
                    href="/account"
                    className="text-[11px] font-mono text-black/60 hover:text-black inline-flex items-center gap-1.5"
                  >
                    <Lock size={12} />
                    <span>Sign in to generate a shareable link</span>
                  </TransitionLink>
                ) : activeShareUrl ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeShareUrl);
                        setCopiedTokenUrl(true);
                        window.setTimeout(() => setCopiedTokenUrl(false), 1800);
                      }}
                      className="px-3.5 py-1.5 rounded-full border border-black bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1.5"
                    >
                      {copiedTokenUrl ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedTokenUrl ? "Copied Link" : "Copy Link"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleShareAction(
                          activeCollectionObj.id,
                          "share_toggle",
                          false
                        )
                      }
                      className="px-3.5 py-1.5 rounded-full border border-black/25 text-[11px] font-mono uppercase hover:border-black"
                    >
                      Make Private
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleShareAction(
                          activeCollectionObj.id,
                          "share_revoke"
                        )
                      }
                      className="px-3.5 py-1.5 rounded-full border border-black/25 text-[11px] font-mono uppercase text-red-700 hover:border-red-700 inline-flex items-center gap-1"
                    >
                      <Link2Off size={12} />
                      <span>Revoke</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      handleShareAction(
                        activeCollectionObj.id,
                        "share_generate"
                      )
                    }
                    className="px-4 py-1.5 rounded-full border border-black text-[11px] font-mono uppercase hover:bg-black hover:text-white transition-colors inline-flex items-center gap-1.5"
                  >
                    <Share2 size={12} />
                    <span>Generate Read-Only Share Link</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Toast on Quick Add */}
        {movedSlug && (
          <div className="border border-black bg-black text-white px-5 py-3 flex items-center justify-between gap-4 text-xs font-mono">
            <span className="inline-flex items-center gap-2">
              <Check size={14} />
              <span>Added selected item to your shopping bag.</span>
            </span>
            <TransitionLink href="/cart" className="underline underline-offset-4">
              View Bag →
            </TransitionLink>
          </div>
        )}

        {/* Saved Items Grid */}
        {savedEntries.length === 0 ? (
          <div className="border border-black rounded-[28px] p-10 sm:p-14 text-center space-y-4">
            <div className="w-12 h-12 rounded-full border border-black/20 flex items-center justify-center mx-auto">
              <Heart size={18} className="text-black/60" />
            </div>
            <p className="type-heading text-[26px]">
              {activeCollectionObj
                ? `No items in "${activeCollectionObj.name}" yet`
                : "NO SAVED ITEMS YET"}
            </p>
            <p className="type-body text-black/70 max-w-md mx-auto">
              Tap Save on any product card or product detail page, or move saved
              items into this collection.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <TransitionLink
                href="/collections/racquets"
                className="btn-solid-black px-7 py-3.5 type-label inline-flex"
              >
                Explore Racquets
              </TransitionLink>
              <TransitionLink
                href="/racket-finder"
                className="px-7 py-3.5 rounded-full border border-black type-label inline-flex hover:bg-black hover:text-white transition-colors"
              >
                Smart Racket Finder
              </TransitionLink>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {savedEntries.map((entry) => {
              const { product } = entry;
              const isCompared = compareSlugs.includes(entry.slug);
              const selectedVar = chosenVariants[entry.slug] ?? {
                colour:
                  entry.availableVariants[0]?.colourName ??
                  product.colours[0]?.name ??
                  "Standard",
                size:
                  entry.availableVariants[0]?.sizeLabel ??
                  product.sizes.find((s) => s.inStock)?.label ??
                  product.sizes[0]?.label ??
                  "Standard",
              };

              const similarHref =
                product.category === "racquets" && product.specs.playStyle
                  ? `/collections/racquets?playStyle=${encodeURIComponent(
                      product.specs.playStyle
                    )}`
                  : `/collections/${product.category}`;

              return (
                <div
                  key={entry.slug}
                  className="border border-black/15 rounded-2xl p-4 flex flex-col justify-between bg-white space-y-3 hover:border-black/35 transition-colors"
                >
                  {/* Top Bar: Stock, Discount Badge, Compare & Remove */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[10px] font-mono uppercase px-2.5 py-1 rounded-full border ${
                            entry.inStock
                              ? "border-black/20 text-black"
                              : "border-black/15 bg-black/[0.04] text-black/50"
                          }`}
                        >
                          {entry.inStock
                            ? entry.totalAvailable !== null
                              ? `In Stock · ${entry.totalAvailable} Online`
                              : "In Stock"
                            : "Out of Stock"}
                        </span>
                        {entry.discountPct > 0 && (
                          <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full bg-black text-white">
                            -{entry.discountPct}% Price Drop
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Compare ${product.name}`}
                          onClick={() => toggleCompare(entry.slug)}
                          className={`p-2 rounded-full border transition-colors ${
                            isCompared
                              ? "bg-black text-white border-black"
                              : "border-black/20 hover:border-black"
                          }`}
                        >
                          <GitCompareArrows size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${product.name}`}
                          onClick={() => toggleWishlist(entry.slug)}
                          className="p-2 rounded-full border border-black/20 hover:border-black transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Product Thumbnail */}
                    <TransitionLink
                      href={`/products/${product.slug}`}
                      className="h-[130px] sm:h-[145px] my-2.5 rounded-xl bg-[#F5F6F8] p-2.5 flex items-center justify-center group overflow-hidden"
                    >
                      <AccessoryArtwork
                        product={product}
                        className="max-h-[82%] max-w-[80%] object-contain group-hover:scale-105 transition-transform duration-300"
                      />
                    </TransitionLink>

                    {/* Title & Pricing */}
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-black/50 block truncate">
                        {product.brand} · {product.series}
                      </span>
                      <h2 className="text-[15px] sm:text-[16px] font-semibold leading-snug text-black mt-0.5 line-clamp-2">
                        <TransitionLink
                          href={`/products/${product.slug}`}
                          className="hover:underline underline-offset-4"
                        >
                          {product.name}
                        </TransitionLink>
                      </h2>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-mono font-semibold text-sm text-black tabular-nums">
                          {formatINR(entry.livePriceInr)}
                        </span>
                        {entry.compareAtInr && (
                          <span className="font-mono text-[11px] text-black/45 line-through tabular-nums">
                            {formatINR(entry.compareAtInr)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Collection Move + Alert Controls + Quick Variant Picker */}
                  <div className="space-y-3 border-t border-black/10 pt-3">
                    {entry.availableVariants.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-mono uppercase text-black/55 block">
                          Available Variants
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {entry.availableVariants.slice(0, 4).map((v) => {
                            const active =
                              selectedVar.colour === v.colourName &&
                              selectedVar.size === v.sizeLabel;
                            return (
                              <button
                                key={v.sku}
                                type="button"
                                onClick={() =>
                                  setChosenVariants((prev) => ({
                                    ...prev,
                                    [entry.slug]: {
                                      colour: v.colourName,
                                      size: v.sizeLabel,
                                    },
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-full border text-[10px] font-mono ${
                                  active
                                    ? "bg-black text-white border-black"
                                    : "border-black/20 hover:border-black"
                                }`}
                              >
                                {v.sizeLabel} · {v.colourName}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Move between collections */}
                    {collections.length > 1 && (
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-black/55">Collection:</span>
                        <select
                          aria-label={`Move ${product.name} to collection`}
                          value={entry.meta.collectionId ?? collections[0]?.id}
                          onChange={(e) =>
                            handleMoveItem(entry.slug, e.target.value)
                          }
                          className="border border-black/25 rounded-full px-3 py-1 bg-white text-black"
                        >
                          {collections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Alert Toggles (for logged-in account holders) */}
                    {customerUser && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleItemAlert(
                              entry.slug,
                              "alertBackInStock"
                            )
                          }
                          className={`px-2.5 py-1 rounded-full border text-[10px] font-mono inline-flex items-center gap-1 ${
                            entry.meta.alertBackInStock
                              ? "bg-black text-white border-black"
                              : "border-black/20 text-black/65 hover:border-black"
                          }`}
                        >
                          <Bell size={10} />
                          <span>Stock Alert</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleItemAlert(entry.slug, "alertPriceDrop")
                          }
                          className={`px-2.5 py-1 rounded-full border text-[10px] font-mono inline-flex items-center gap-1 ${
                            entry.meta.alertPriceDrop
                              ? "bg-black text-white border-black"
                              : "border-black/20 text-black/65 hover:border-black"
                          }`}
                        >
                          <Sparkles size={10} />
                          <span>Price-Drop Alert</span>
                        </button>
                      </div>
                    )}

                    {/* Primary Card Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={!entry.inStock}
                        onClick={() => handleQuickAdd(entry)}
                        className="btn-solid-black py-2.5 px-3 type-label inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <ShoppingBag size={12} />
                        <span>
                          {entry.inStock ? "Quick Add" : "Sold Out"}
                        </span>
                      </button>

                      <TransitionLink
                        href={similarHref}
                        className="py-2.5 px-3 rounded-full border border-black/30 text-center type-label hover:border-black transition-colors inline-flex items-center justify-center gap-1"
                      >
                        <Plus size={12} />
                        <span>Find Similar</span>
                      </TransitionLink>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recently Viewed Products */}
        <RecentlyViewedSection />
      </div>

      {/* Integrated Product Comparison Modal */}
      <CollectionCompareModal
        open={compareOpen}
        items={compareItems}
        catalogProducts={PRODUCTS}
        onClose={() => setCompareOpen(false)}
        onRemove={(slug) =>
          setCompareSlugs((prev) => prev.filter((s) => s !== slug))
        }
        onClear={() => setCompareSlugs([])}
      />
    </div>
  );
}
