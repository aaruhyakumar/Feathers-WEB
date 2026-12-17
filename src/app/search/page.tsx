"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronDown,
  GitCompareArrows,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { PRODUCTS, Product, formatINR } from "@/data/products";
import type { CollectionFacets, FilterableProduct, SortOption } from "@/lib/collectionFilter";
import { SEARCH_CATEGORIES } from "@/lib/search";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { CollectionProductCard } from "@/components/CollectionProductCard";
import { QuickViewDrawer } from "@/components/QuickViewDrawer";
import { CollectionCompareModal } from "@/components/CollectionCompareModal";

const COMPARE_STORAGE_KEY = "feathers_compare_v1";

const CATEGORY_LABELS: Record<string, string> = {
  racquets: "Rackets",
  shoes: "Court shoes",
  bags: "Kit bags",
  apparel: "Apparel",
  accessories: "Accessories",
};

const VALID_SORTS = new Set<string>([
  "featured",
  "price_asc",
  "price_desc",
  "newest",
  "rating_desc",
  "discount_desc",
]);

function formatCategoryName(raw: string): string {
  return CATEGORY_LABELS[raw.toLowerCase()] ?? raw;
}

function formatTechnicalLabel(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (key === "head heavy") return "Head-heavy";
  if (key === "head light") return "Head-light";
  if (key === "even balance") return "Even balance";
  if (key === "extra stiff") return "Extra stiff";
  return raw;
}

interface SearchUrlState {
  q: string;
  category: string;
  brand: string;
  level: string;
  minPrice?: number;
  maxPrice?: number;
  weight: string;
  balance: string;
  size: string;
  group: string;
  inStockOnly: boolean;
  sort: SortOption;
}

function parseSearchUrlState(params: URLSearchParams): SearchUrlState {
  const minRaw = params.get("minPrice");
  const maxRaw = params.get("maxPrice");
  const minPrice =
    minRaw && !Number.isNaN(Number(minRaw)) && Number(minRaw) > 0
      ? Math.round(Number(minRaw))
      : undefined;
  const maxPrice =
    maxRaw && !Number.isNaN(Number(maxRaw)) && Number(maxRaw) > 0
      ? Math.round(Number(maxRaw))
      : undefined;
  const rawSort = params.get("sort") ?? "featured";
  const sort: SortOption = VALID_SORTS.has(rawSort)
    ? (rawSort as SortOption)
    : "featured";

  return {
    q: (params.get("q") ?? "").trim(),
    category: (params.get("category") ?? "all").trim().toLowerCase() || "all",
    brand: (params.get("brand") ?? "all").trim() || "all",
    level: (params.get("level") ?? "all").trim() || "all",
    minPrice,
    maxPrice,
    weight: (params.get("weight") ?? "all").trim().toUpperCase() || "all",
    balance: (params.get("balance") ?? "all").trim() || "all",
    size: (params.get("size") ?? "all").trim() || "all",
    group: (params.get("group") ?? "all").trim() || "all",
    inStockOnly:
      params.get("inStock") === "true" || params.get("inStock") === "1",
    sort,
  };
}

function buildSearchPageUrl(state: SearchUrlState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.category && state.category !== "all") {
    params.set("category", state.category);
  }
  if (state.brand && state.brand !== "all") params.set("brand", state.brand);
  if (state.level && state.level !== "all") params.set("level", state.level);
  if (state.minPrice !== undefined) {
    params.set("minPrice", String(state.minPrice));
  }
  if (state.maxPrice !== undefined) {
    params.set("maxPrice", String(state.maxPrice));
  }
  if (state.category === "racquets") {
    if (state.weight && state.weight !== "all") {
      params.set("weight", state.weight);
    }
    if (state.balance && state.balance !== "all") {
      params.set("balance", state.balance);
    }
  }
  if (
    (state.category === "shoes" || state.category === "bags") &&
    state.size &&
    state.size !== "all"
  ) {
    params.set("size", state.size);
  }
  if (
    state.category === "accessories" &&
    state.group &&
    state.group !== "all"
  ) {
    params.set("group", state.group);
  }
  if (state.inStockOnly) params.set("inStock", "true");
  if (state.sort && state.sort !== "featured") params.set("sort", state.sort);

  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}

function SearchResultsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const urlState = useMemo(
    () => parseSearchUrlState(new URLSearchParams(searchParamsKey)),
    [searchParamsKey]
  );

  const { reducedMotion, wishlistSlugs, toggleWishlist } = useMotionContext();

  const [products, setProducts] = useState<FilterableProduct[]>([]);
  const [facets, setFacets] = useState<CollectionFacets | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [fetchState, setFetchState] = useState<{
    key: string;
    error: boolean;
  }>({ key: "", error: false });
  const requestKey = `${searchParamsKey}#${retryTick}`;
  const loading = fetchState.key !== requestKey;
  const fetchError = fetchState.key === requestKey && fetchState.error;

  // Price popover state
  const [priceOpen, setPriceOpen] = useState(false);
  const [minDraft, setMinDraft] = useState("");
  const [maxDraft, setMaxDraft] = useState("");
  const [priceError, setPriceError] = useState<string | null>(null);
  const pricePopoverRef = useRef<HTMLDivElement>(null);

  // Quick view & Compare state matching CollectionClient
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const compareLoadedRef = useRef(false);

  const latestFetchSeqRef = useRef(0);

  // Hydrate persisted compare items
  useEffect(() => {
    let rafId = 0;
    try {
      const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter((s): s is string => typeof s === "string")
            .slice(0, 4);
          rafId = window.requestAnimationFrame(() => setCompareSlugs(valid));
        }
      }
    } catch {
      // Ignore storage failures
    } finally {
      compareLoadedRef.current = true;
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!compareLoadedRef.current) return;
    try {
      window.localStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(compareSlugs)
      );
    } catch {
      // Ignore storage failures
    }
  }, [compareSlugs]);

  // Close price popover on outside pointer down or Escape
  useEffect(() => {
    if (!priceOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        pricePopoverRef.current &&
        !pricePopoverRef.current.contains(e.target as Node)
      ) {
        setPriceOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPriceOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [priceOpen]);

  const updateUrlState = useCallback(
    (patch: Partial<SearchUrlState>) => {
      const next: SearchUrlState = { ...urlState, ...patch };
      if (patch.category && patch.category !== urlState.category) {
        next.weight = "all";
        next.balance = "all";
        next.size = "all";
        next.group = "all";
      }
      router.replace(buildSearchPageUrl(next), { scroll: false });
    },
    [router, urlState]
  );

  // Fetch matching products from /api/products with stale-response protection
  useEffect(() => {
    const seq = ++latestFetchSeqRef.current;
    const controller = new AbortController();

    const params = new URLSearchParams();
    if (urlState.q) params.set("q", urlState.q);
    if (urlState.category !== "all") params.set("category", urlState.category);
    if (urlState.brand !== "all") params.set("brand", urlState.brand);
    if (urlState.level !== "all") params.set("level", urlState.level);
    if (urlState.minPrice !== undefined) {
      params.set("minPrice", String(urlState.minPrice));
    }
    if (urlState.maxPrice !== undefined) {
      params.set("maxPrice", String(urlState.maxPrice));
    }
    if (urlState.category === "racquets") {
      if (urlState.weight !== "all") params.set("weight", urlState.weight);
      if (urlState.balance !== "all") params.set("balance", urlState.balance);
    }
    if (
      (urlState.category === "shoes" || urlState.category === "bags") &&
      urlState.size !== "all"
    ) {
      params.set("size", urlState.size);
    }
    if (urlState.category === "accessories" && urlState.group !== "all") {
      params.set("group", urlState.group);
    }
    if (urlState.inStockOnly) params.set("inStock", "true");
    if (urlState.sort !== "featured") params.set("sort", urlState.sort);

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (seq !== latestFetchSeqRef.current) return;
        setProducts(Array.isArray(json.products) ? json.products : []);
        setFacets(json.facets ?? null);
        setFetchState({ key: requestKey, error: false });
      })
      .catch((err) => {
        if ((err as Error).name === "AbortError") return;
        if (seq !== latestFetchSeqRef.current) return;
        setFetchState({ key: requestKey, error: true });
      });

    return () => controller.abort();
  }, [requestKey, urlState]);

  const categoryEntries = useMemo(
    () =>
      Object.entries(facets?.categories ?? {}).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
      ),
    [facets]
  );

  const totalCategoryProducts = useMemo(() => {
    if (!facets?.categories) return facets?.totalMatched ?? products.length;
    return Object.values(facets.categories).reduce((sum, n) => sum + n, 0);
  }, [facets, products.length]);

  const brandEntries = useMemo(
    () =>
      Object.entries(facets?.brands ?? {}).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
      ),
    [facets]
  );

  const levelEntries = useMemo(() => {
    const order = ["Intermediate", "Advanced", "Pro"];
    return Object.entries(facets?.levels ?? {}).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a[0].localeCompare(b[0]);
    });
  }, [facets]);

  const weightEntries = useMemo(
    () =>
      Object.entries(facets?.weights ?? {}).sort((a, b) =>
        a[0].localeCompare(b[0])
      ),
    [facets]
  );

  const balanceEntries = useMemo(
    () =>
      Object.entries(facets?.balances ?? {}).sort((a, b) =>
        a[0].localeCompare(b[0])
      ),
    [facets]
  );

  const sizeEntries = useMemo(
    () => Object.entries(facets?.sizes ?? {}),
    [facets]
  );

  const groupEntries = useMemo(
    () =>
      Object.entries(facets?.groups ?? {}).sort((a, b) =>
        a[0].localeCompare(b[0])
      ),
    [facets]
  );

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> =
      [];

    if (urlState.category !== "all") {
      chips.push({
        key: "category",
        label: `Category: ${formatCategoryName(urlState.category)}`,
        onRemove: () =>
          updateUrlState({
            category: "all",
            weight: "all",
            balance: "all",
            size: "all",
            group: "all",
          }),
      });
    }
    if (urlState.brand !== "all") {
      chips.push({
        key: "brand",
        label: `Brand: ${urlState.brand}`,
        onRemove: () => updateUrlState({ brand: "all" }),
      });
    }
    if (urlState.minPrice !== undefined || urlState.maxPrice !== undefined) {
      const priceLabel =
        urlState.minPrice !== undefined && urlState.maxPrice !== undefined
          ? `${formatINR(urlState.minPrice)} – ${formatINR(urlState.maxPrice)}`
          : urlState.minPrice !== undefined
          ? `${formatINR(urlState.minPrice)}+`
          : `Under ${formatINR(urlState.maxPrice!)}`;
      chips.push({
        key: "price",
        label: `Price: ${priceLabel}`,
        onRemove: () =>
          updateUrlState({ minPrice: undefined, maxPrice: undefined }),
      });
    }
    if (urlState.level !== "all") {
      chips.push({
        key: "level",
        label: `Playing level: ${urlState.level}`,
        onRemove: () => updateUrlState({ level: "all" }),
      });
    }
    if (urlState.category === "racquets" && urlState.weight !== "all") {
      chips.push({
        key: "weight",
        label: `Weight: ${urlState.weight}`,
        onRemove: () => updateUrlState({ weight: "all" }),
      });
    }
    if (urlState.category === "racquets" && urlState.balance !== "all") {
      chips.push({
        key: "balance",
        label: `Balance: ${formatTechnicalLabel(urlState.balance)}`,
        onRemove: () => updateUrlState({ balance: "all" }),
      });
    }
    if (
      (urlState.category === "shoes" || urlState.category === "bags") &&
      urlState.size !== "all"
    ) {
      chips.push({
        key: "size",
        label: `${urlState.category === "bags" ? "Capacity" : "Size"}: ${urlState.size}`,
        onRemove: () => updateUrlState({ size: "all" }),
      });
    }
    if (urlState.category === "accessories" && urlState.group !== "all") {
      chips.push({
        key: "group",
        label: `Type: ${urlState.group}`,
        onRemove: () => updateUrlState({ group: "all" }),
      });
    }
    if (urlState.inStockOnly) {
      chips.push({
        key: "inStock",
        label: "In stock only",
        onRemove: () => updateUrlState({ inStockOnly: false }),
      });
    }

    return chips;
  }, [updateUrlState, urlState]);

  const clearAllFilters = useCallback(() => {
    updateUrlState({
      category: "all",
      brand: "all",
      level: "all",
      minPrice: undefined,
      maxPrice: undefined,
      weight: "all",
      balance: "all",
      size: "all",
      group: "all",
      inStockOnly: false,
    });
  }, [updateUrlState]);

  const openPricePopover = () => {
    setMinDraft(urlState.minPrice !== undefined ? String(urlState.minPrice) : "");
    setMaxDraft(urlState.maxPrice !== undefined ? String(urlState.maxPrice) : "");
    setPriceError(null);
    setPriceOpen((prev) => !prev);
  };

  const applyPriceFilter = (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = minDraft.trim() ? Math.round(Number(minDraft.trim())) : undefined;
    const maxVal = maxDraft.trim() ? Math.round(Number(maxDraft.trim())) : undefined;
    if (
      (minVal !== undefined && (!Number.isFinite(minVal) || minVal < 0)) ||
      (maxVal !== undefined && (!Number.isFinite(maxVal) || maxVal < 0))
    ) {
      setPriceError("Enter valid positive amounts.");
      return;
    }
    if (minVal !== undefined && maxVal !== undefined && minVal > maxVal) {
      setPriceError("Minimum price cannot exceed maximum price.");
      return;
    }
    setPriceError(null);
    setPriceOpen(false);
    updateUrlState({
      minPrice: minVal && minVal > 0 ? minVal : undefined,
      maxPrice: maxVal && maxVal > 0 ? maxVal : undefined,
    });
  };

  const handleToggleCompare = (slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const compareProducts = useMemo(
    () =>
      compareSlugs
        .map((slug) => products.find((p) => p.slug === slug))
        .filter((p): p is FilterableProduct => Boolean(p)),
    [compareSlugs, products]
  );

  const selectClasses =
    "h-9 rounded-full border border-[#111C28]/15 bg-white hover:border-[#111C28] px-3.5 pr-8 text-[12.5px] font-medium text-[#111C28] appearance-none cursor-pointer transition-colors focus:outline-none focus:border-[#162332]";

  const activePriceButtonLabel =
    urlState.minPrice !== undefined && urlState.maxPrice !== undefined
      ? `${formatINR(urlState.minPrice)} – ${formatINR(urlState.maxPrice)}`
      : urlState.minPrice !== undefined
      ? `${formatINR(urlState.minPrice)}+`
      : urlState.maxPrice !== undefined
      ? `Under ${formatINR(urlState.maxPrice)}`
      : "Price";

  return (
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-[56px] sm:pt-[52px] md:pt-[44px] lg:pt-[48px] space-y-6">
      {/* Breadcrumb + Search Heading */}
      <div className="border-b border-[#111C28]/10 pb-6">
        <nav
          aria-label="Breadcrumb"
          className="text-[12px] text-[#475569] mb-2 flex items-center gap-1.5"
        >
          <TransitionLink
            href="/"
            className="hover:text-[#111C28] transition-colors"
          >
            Home
          </TransitionLink>
          <span aria-hidden="true">/</span>
          <span className="text-[#111C28] font-medium">Search</span>
        </nav>

        <h1
          className="text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-[1.08] text-[#111C28] break-words"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          {urlState.q
            ? `Search results for “${urlState.q}”`
            : "Browse products"}
        </h1>

        <p className="text-[13.5px] sm:text-[14.5px] text-[#475569] mt-2 leading-relaxed">
          {loading
            ? "Searching products..."
            : fetchError
            ? "We could not load search results right now."
            : `${products.length} ${products.length === 1 ? "product" : "products"} found`}
        </p>
      </div>

      {/* Horizontal Filter & Sort Bar */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-4 border-b border-[#111C28]/10">
          {/* Horizontal Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#475569] mr-1">
              <SlidersHorizontal size={13} strokeWidth={1.9} aria-hidden="true" />
              <span>Filters</span>
            </span>

            {/* Category Filter */}
            <div className="relative">
              <select
                aria-label="Filter by category"
                value={urlState.category}
                onChange={(e) => updateUrlState({ category: e.target.value })}
                className={selectClasses}
              >
                <option value="all">
                  All categories ({totalCategoryProducts})
                </option>
                {categoryEntries.map(([cat, count]) => (
                  <option key={cat} value={cat}>
                    {formatCategoryName(cat)} ({count})
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
              />
            </div>

            {/* Brand Filter */}
            {brandEntries.length > 0 && (
              <div className="relative">
                <select
                  aria-label="Filter by brand"
                  value={urlState.brand}
                  onChange={(e) => updateUrlState({ brand: e.target.value })}
                  className={selectClasses}
                >
                  <option value="all">All brands</option>
                  {brandEntries.map(([brand, count]) => (
                    <option key={brand} value={brand}>
                      {brand} ({count})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
                />
              </div>
            )}

            {/* Price Filter Popover */}
            <div ref={pricePopoverRef} className="relative">
              <button
                type="button"
                aria-expanded={priceOpen}
                onClick={openPricePopover}
                className={`h-9 rounded-full border px-3.5 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  urlState.minPrice !== undefined ||
                  urlState.maxPrice !== undefined
                    ? "border-[#162332] bg-[#162332] text-white"
                    : "border-[#111C28]/15 bg-white text-[#111C28] hover:border-[#111C28]"
                }`}
              >
                <span>{activePriceButtonLabel}</span>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${
                    priceOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {priceOpen && (
                <form
                  onSubmit={applyPriceFilter}
                  className="absolute left-0 top-[calc(100%+8px)] z-40 w-[264px] rounded-2xl border border-[#111C28]/12 bg-white shadow-[0_16px_40px_rgba(17,28,40,0.14)] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[#111C28]">
                      Price (₹)
                    </span>
                    {facets?.priceRange &&
                      Number.isFinite(facets.priceRange.max) &&
                      facets.priceRange.max > 0 && (
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {formatINR(facets.priceRange.min)} –{" "}
                          {formatINR(facets.priceRange.max)}
                        </span>
                      )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="search-min-price"
                        className="text-[11px] font-medium text-[#475569] block mb-1"
                      >
                        Min
                      </label>
                      <input
                        id="search-min-price"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        placeholder={
                          facets?.priceRange
                            ? String(facets.priceRange.min)
                            : "0"
                        }
                        value={minDraft}
                        onChange={(e) => {
                          setMinDraft(e.target.value);
                          setPriceError(null);
                        }}
                        className="w-full h-9 rounded-lg border border-[#111C28]/15 px-2.5 text-[12.5px] text-[#111C28] tabular-nums focus:outline-none focus:border-[#162332]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="search-max-price"
                        className="text-[11px] font-medium text-[#475569] block mb-1"
                      >
                        Max
                      </label>
                      <input
                        id="search-max-price"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        placeholder={
                          facets?.priceRange &&
                          Number.isFinite(facets.priceRange.max)
                            ? String(facets.priceRange.max)
                            : ""
                        }
                        value={maxDraft}
                        onChange={(e) => {
                          setMaxDraft(e.target.value);
                          setPriceError(null);
                        }}
                        className="w-full h-9 rounded-lg border border-[#111C28]/15 px-2.5 text-[12.5px] text-[#111C28] tabular-nums focus:outline-none focus:border-[#162332]"
                      />
                    </div>
                  </div>

                  {priceError && (
                    <p className="text-[11.5px] text-red-600">{priceError}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMinDraft("");
                        setMaxDraft("");
                        setPriceError(null);
                        setPriceOpen(false);
                        updateUrlState({
                          minPrice: undefined,
                          maxPrice: undefined,
                        });
                      }}
                      className="text-[12px] font-medium text-[#475569] hover:text-[#111C28] cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="submit"
                      className="h-8 px-4 rounded-full bg-[#162332] text-white hover:bg-[#0B131C] text-[12px] font-semibold cursor-pointer transition-colors"
                    >
                      Apply
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Playing Level Filter (when relevant options exist) */}
            {levelEntries.length > 0 && (
              <div className="relative">
                <select
                  aria-label="Filter by playing level"
                  value={urlState.level}
                  onChange={(e) => updateUrlState({ level: e.target.value })}
                  className={selectClasses}
                >
                  <option value="all">Playing level</option>
                  {levelEntries.map(([lvl, count]) => (
                    <option key={lvl} value={lvl}>
                      {lvl} ({count})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
                />
              </div>
            )}

            {/* Category-Specific Conditional Filters */}
            {urlState.category === "racquets" && weightEntries.length > 0 && (
              <div className="relative">
                <select
                  aria-label="Filter by racket weight"
                  value={urlState.weight}
                  onChange={(e) => updateUrlState({ weight: e.target.value })}
                  className={selectClasses}
                >
                  <option value="all">Racket weight</option>
                  {weightEntries.map(([w, count]) => (
                    <option key={w} value={w}>
                      {w} ({count})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
                />
              </div>
            )}

            {urlState.category === "racquets" && balanceEntries.length > 0 && (
              <div className="relative">
                <select
                  aria-label="Filter by balance type"
                  value={urlState.balance}
                  onChange={(e) => updateUrlState({ balance: e.target.value })}
                  className={selectClasses}
                >
                  <option value="all">Balance type</option>
                  {balanceEntries.map(([bal, count]) => (
                    <option key={bal} value={bal}>
                      {formatTechnicalLabel(bal)} ({count})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
                />
              </div>
            )}

            {(urlState.category === "shoes" || urlState.category === "bags") &&
              sizeEntries.length > 0 && (
                <div className="relative">
                  <select
                    aria-label={
                      urlState.category === "bags"
                        ? "Filter by racket capacity"
                        : "Filter by shoe size"
                    }
                    value={urlState.size}
                    onChange={(e) => updateUrlState({ size: e.target.value })}
                    className={selectClasses}
                  >
                    <option value="all">
                      {urlState.category === "bags" ? "Capacity" : "Shoe size"}
                    </option>
                    {sizeEntries.map(([sz, count]) => (
                      <option key={sz} value={sz}>
                        {sz} ({count})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
                  />
                </div>
              )}

            {urlState.category === "accessories" &&
              groupEntries.length > 0 && (
                <div className="relative">
                  <select
                    aria-label="Filter by accessory type"
                    value={urlState.group}
                    onChange={(e) => updateUrlState({ group: e.target.value })}
                    className={selectClasses}
                  >
                    <option value="all">Accessory type</option>
                    {groupEntries.map(([grp, count]) => (
                      <option key={grp} value={grp}>
                        {grp} ({count})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
                  />
                </div>
              )}

            {/* In Stock Only Toggle */}
            <button
              type="button"
              aria-pressed={urlState.inStockOnly}
              onClick={() =>
                updateUrlState({ inStockOnly: !urlState.inStockOnly })
              }
              className={`h-9 rounded-full border px-3.5 text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                urlState.inStockOnly
                  ? "border-[#162332] bg-[#162332] text-white"
                  : "border-[#111C28]/15 bg-white text-[#111C28] hover:border-[#111C28]"
              }`}
            >
              <span>In stock only</span>
              {facets && (
                <span
                  className={`tabular-nums text-[11.5px] ${
                    urlState.inStockOnly ? "text-white/75" : "text-[#64748B]"
                  }`}
                >
                  ({facets.inStockCount})
                </span>
              )}
            </button>
          </div>

          {/* Sort By Control */}
          <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
            <label
              htmlFor="search-sort-select"
              className="text-[12.5px] font-medium text-[#475569] shrink-0"
            >
              Sort by:
            </label>
            <div className="relative">
              <select
                id="search-sort-select"
                aria-label="Sort search results"
                value={urlState.sort}
                onChange={(e) =>
                  updateUrlState({ sort: e.target.value as SortOption })
                }
                className={selectClasses}
              >
                <option value="featured">Relevance</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
                <option value="newest">Newest arrivals</option>
                {facets?.hasRatings && (
                  <option value="rating_desc">Highest rated</option>
                )}
                {facets?.hasDiscounts && (
                  <option value="discount_desc">Biggest discount</option>
                )}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]"
              />
            </div>
          </div>
        </div>

        {/* Active Filter Chips Row + Conditional Clear All */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="h-8 rounded-full bg-[#F2F4F7] border border-[#111C28]/10 hover:border-[#111C28]/35 px-3 text-[12px] font-medium text-[#111C28] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{chip.label}</span>
                <X size={12} strokeWidth={2} aria-hidden="true" />
              </button>
            ))}

            <button
              type="button"
              onClick={clearAllFilters}
              className="h-8 px-2.5 text-[12px] font-semibold text-[#111C28] hover:underline underline-offset-4 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Results Area */}
      {loading ? (
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] h-[420px] animate-pulse"
            />
          ))}
        </div>
      ) : fetchError ? (
        <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-8 sm:p-12 text-center space-y-3">
          <AlertCircle
            size={24}
            className="mx-auto text-[#475569]"
            aria-hidden="true"
          />
          <h2 className="text-[18px] font-semibold text-[#111C28]">
            Unable to load products
          </h2>
          <p className="text-[13.5px] text-[#475569] max-w-md mx-auto">
            Something interrupted the catalogue request. Please try again.
          </p>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="h-10 px-5 rounded-full bg-[#162332] text-white hover:bg-[#0B131C] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-8 sm:p-12 text-center space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#111C28]">
              No matching products found
            </h2>
            <p className="text-[13.5px] text-[#475569] max-w-lg mx-auto leading-relaxed">
              {urlState.q
                ? `We could not find equipment matching “${urlState.q}” with your current selection.`
                : "No equipment matches the selected filters."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="h-10 px-5 rounded-full bg-[#162332] text-white hover:bg-[#0B131C] text-[13px] font-semibold cursor-pointer transition-colors"
              >
                Clear filters
              </button>
            )}
            {urlState.q && (
              <button
                type="button"
                onClick={() => router.push("/search")}
                className="h-10 px-5 rounded-full border border-[#111C28]/18 bg-white text-[#111C28] hover:border-[#111C28] text-[13px] font-semibold cursor-pointer transition-colors"
              >
                Browse all products
              </button>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {SEARCH_CATEGORIES.slice(0, 4).map((cat) => (
              <TransitionLink
                key={cat.id}
                href={cat.href}
                className="h-8 px-3.5 rounded-full border border-[#111C28]/12 bg-white text-[12px] font-medium text-[#111C28] hover:border-[#111C28] inline-flex items-center transition-colors"
              >
                {cat.label}
              </TransitionLink>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
          {products.map((product) => (
            <CollectionProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistSlugs.includes(product.slug)}
              isCompared={compareSlugs.includes(product.slug)}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={handleToggleCompare}
              onQuickView={(staticMatch) => setQuickViewProduct(staticMatch)}
            />
          ))}
        </div>
      )}

      {/* Quick View & Compare Modals matching Collection pages */}
      <QuickViewDrawer
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />

      {compareProducts.length > 0 && !quickViewProduct && !compareOpen && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-24px)] max-w-[780px] rounded-full bg-[#162332] text-white border border-white/20 px-4 sm:px-6 py-3 shadow-2xl flex items-center justify-between gap-3 ${
            reducedMotion ? "" : "transition-all duration-200"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[12px] font-semibold shrink-0 inline-flex items-center gap-1.5">
              <GitCompareArrows size={14} aria-hidden="true" />
              <span>Compare ({compareProducts.length}/4)</span>
            </span>
            <div className="hidden sm:flex items-center gap-2 truncate">
              {compareProducts.map((it) => (
                <span
                  key={it.slug}
                  className="px-2.5 py-1 rounded-full bg-white/12 text-[11px] truncate max-w-[140px]"
                >
                  {it.name}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareSlugs([])}
              className="px-3 py-1.5 rounded-full border border-white/25 text-[11.5px] font-medium hover:border-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-4 py-1.5 rounded-full bg-white text-[#162332] text-[11.5px] font-semibold hover:bg-white/90 cursor-pointer"
            >
              Compare now
            </button>
          </div>
        </div>
      )}

      <CollectionCompareModal
        open={compareOpen}
        items={compareProducts}
        catalogProducts={PRODUCTS}
        onClose={() => setCompareOpen(false)}
        onRemove={(slug) =>
          setCompareSlugs((prev) => prev.filter((s) => s !== slug))
        }
        onClear={() => {
          setCompareSlugs([]);
          setCompareOpen(false);
        }}
      />
    </div>
  );
}

function SearchLoadingShell() {
  return (
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-[56px] sm:pt-[52px] md:pt-[44px] lg:pt-[48px] space-y-6">
      <div className="border-b border-[#111C28]/10 pb-6 space-y-2">
        <div className="h-3.5 w-24 rounded bg-[#F2F4F7] animate-pulse" />
        <div className="h-9 w-64 rounded bg-[#F2F4F7] animate-pulse" />
        <div className="h-4 w-36 rounded bg-[#F2F4F7] animate-pulse" />
      </div>
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] h-[420px] animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[96px] pb-10 lg:pb-12"
    >
      <Suspense fallback={<SearchLoadingShell />}>
        <SearchResultsInner />
      </Suspense>
    </div>
  );
}
