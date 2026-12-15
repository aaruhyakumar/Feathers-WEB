"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Eye,
  GitCompareArrows,
  Heart,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { MOTION } from "@/config/site";
import { PRODUCTS, Product, formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { QuickViewDrawer } from "@/components/QuickViewDrawer";
import { CollectionCompareModal } from "@/components/CollectionCompareModal";
import {
  CollectionFacets,
  CollectionFilterState,
  createEmptyFilterState,
  FilterableProduct,
  filterAndSortProducts,
  mapStaticProductToFilterable,
  parseCollectionFilterParams,
  serializeCollectionFilterParams,
  SortOption,
} from "@/lib/collectionFilter";

const STATIC_POOL: FilterableProduct[] = PRODUCTS.map(
  mapStaticProductToFilterable
);

const COMPARE_STORAGE_KEY = "feathers_compare_v1";

type FilterGroupKey =
  | "brands"
  | "series"
  | "weights"
  | "balances"
  | "flexes"
  | "levels"
  | "playStyles"
  | "sizes"
  | "cms"
  | "colours"
  | "groups"
  | "features";

interface FilterChip {
  key: FilterGroupKey | "price" | "inStockOnly";
  value?: string;
  label: string;
}

const CATEGORY_COPY: Record<
  string,
  { eyebrow: string; subtitle: string }
> = {
  racquets: {
    eyebrow: "BADMINTON RACQUETS · SPECIALIST SPEC FILTER",
    subtitle:
      "Filter by frame weight (3U–5U), balance point, shaft flex, playing style, and player level.",
  },
  shoes: {
    eyebrow: "COURT FOOTWEAR · CM & CHASSIS FILTER",
    subtitle:
      "Filter by UK size, foot length in centimetres, colourway, and court cushioning profile.",
  },
  bags: {
    eyebrow: "TOURNAMENT CARRY · CAPACITY & SHELL FILTER",
    subtitle:
      "Filter by bag format, racquet capacity, thermo lining, and compartment layout.",
  },
  accessories: {
    eyebrow: "COURT ESSENTIALS · SHUTTLES · GRIPS · STRINGS",
    subtitle:
      "Filter by equipment type, brand, budget, and live stock availability.",
  },
  apparel: {
    eyebrow: "COURT APPAREL · TOURNAMENT WEAR",
    subtitle:
      "Moisture-wicking jerseys and 3D-ergo court socks calibrated for long matches.",
  },
};

function sortEntries(
  record: Record<string, number>,
  preferredOrder?: string[]
): Array<[string, number]> {
  const entries = Object.entries(record).filter(([, c]) => c > 0);
  if (preferredOrder?.length) {
    const orderMap = new Map(preferredOrder.map((v, i) => [v.toLowerCase(), i]));
    return entries.sort(([a], [b]) => {
      const ia = orderMap.get(a.toLowerCase()) ?? 999;
      const ib = orderMap.get(b.toLowerCase()) ?? 999;
      if (ia !== ib) return ia - ib;
      return a.localeCompare(b);
    });
  }
  return entries.sort(([a], [b]) => a.localeCompare(b));
}

function FilterSection({
  title,
  options,
  selected,
  onToggle,
  defaultOpen = true,
}: {
  title: string;
  options: Array<[string, number]>;
  selected: string[];
  onToggle: (value: string) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (!options.length) return null;

  return (
    <div className="border-b border-black/15 py-4">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full flex items-center justify-between text-left type-label"
      >
        <span>
          {title}
          {selected.length > 0 ? ` (${selected.length})` : ""}
        </span>
        <ChevronDown
          size={15}
          className={`transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-2">
          {options.map(([val, count]) => {
            const active = selected.some(
              (s) => s.toLowerCase() === val.toLowerCase()
            );
            return (
              <label
                key={val}
                className="flex items-center justify-between gap-2 text-sm cursor-pointer group select-none"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => onToggle(val)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? "bg-black border-black text-white"
                        : "bg-white border-black/35 group-hover:border-black text-transparent"
                    }`}
                  >
                    <Check size={11} strokeWidth={2.5} />
                  </span>
                  <span className="truncate text-[13px] font-medium">
                    {val}
                  </span>
                </span>
                <span className="font-mono text-[11px] text-black/45 shrink-0">
                  {count}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CollectionClient({ slug }: { slug: string }) {
  const category = slug.toLowerCase();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { reducedMotion, wishlistSlugs, toggleWishlist } = useMotionContext();

  const storageKey = `feathers_collection_filters_${category}`;
  const searchParamsString = searchParams.toString();
  const hydratedRef = useRef(false);

  const [filterState, setFilterState] = useState<CollectionFilterState>(() => {
    const parsed = parseCollectionFilterParams(
      new URLSearchParams(searchParamsString),
      category
    );
    return parsed;
  });

  // Restore saved filters from sessionStorage when landing on bare collection URL
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    if (searchParamsString) return;
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const restored = parseCollectionFilterParams(
          new URLSearchParams(saved),
          category
        );
        setFilterState(restored);
        const qs = serializeCollectionFilterParams(restored, false).toString();
        if (qs) {
          router.replace(`${pathname}?${qs}`, { scroll: false });
        }
      }
    } catch {
      // Ignore storage failures
    }
  }, [category, pathname, router, searchParamsString, storageKey]);

  // Keep filterState synchronized if user clicks a mega-menu link while already on /collections/[slug]
  useEffect(() => {
    if (!searchParamsString) return;
    const parsed = parseCollectionFilterParams(
      new URLSearchParams(searchParamsString),
      category
    );
    setFilterState(parsed);
  }, [category, searchParamsString]);

  const initialStatic = useMemo(
    () => filterAndSortProducts(STATIC_POOL, filterState),
    [filterState]
  );

  const [products, setProducts] = useState<FilterableProduct[]>(
    initialStatic.products
  );
  const [facets, setFacets] = useState<CollectionFacets>(initialStatic.facets);
  const [loading, setLoading] = useState(true);
  const [apiNotice, setApiNotice] = useState(false);

  // Price input state synced to filterState
  const [minPriceDraft, setMinPriceDraft] = useState(
    filterState.minPrice !== undefined ? String(filterState.minPrice) : ""
  );
  const [maxPriceDraft, setMaxPriceDraft] = useState(
    filterState.maxPrice !== undefined ? String(filterState.maxPrice) : ""
  );

  useEffect(() => {
    setMinPriceDraft(
      filterState.minPrice !== undefined ? String(filterState.minPrice) : ""
    );
    setMaxPriceDraft(
      filterState.maxPrice !== undefined ? String(filterState.maxPrice) : ""
    );
  }, [filterState.minPrice, filterState.maxPrice]);

  // Mobile drawer + Quick View + Compare state
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileDraft, setMobileDraft] =
    useState<CollectionFilterState>(filterState);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) setCompareSlugs(parsed.slice(0, 4));
      }
    } catch {
      // Ignore invalid localStorage payload
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(compareSlugs)
      );
    } catch {
      // Ignore storage failures
    }
  }, [compareSlugs]);

  const applyFilterState = useCallback(
    (next: CollectionFilterState) => {
      setFilterState(next);
      const qs = serializeCollectionFilterParams(next, false).toString();
      try {
        if (qs) window.sessionStorage.setItem(storageKey, qs);
        else window.sessionStorage.removeItem(storageKey);
      } catch {
        // Ignore storage failures
      }
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, storageKey]
  );

  // Fetch filtered results from /api/products (with clean static fallback if API unavailable)
  useEffect(() => {
    let active = true;
    setLoading(true);
    const apiParams = serializeCollectionFilterParams(filterState, true);
    const fallback = filterAndSortProducts(STATIC_POOL, filterState);

    fetch(`/api/products?${apiParams.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        if (json && Array.isArray(json.products) && json.facets) {
          setProducts(json.products);
          setFacets(json.facets);
          setApiNotice(false);
        } else {
          setProducts(fallback.products);
          setFacets(fallback.facets);
          setApiNotice(true);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setProducts(fallback.products);
        setFacets(fallback.facets);
        setApiNotice(true);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filterState]);

  const toggleGroupValue = useCallback(
    (
      state: CollectionFilterState,
      key: FilterGroupKey,
      value: string
    ): CollectionFilterState => {
      const curr = state[key];
      const exists = curr.some((v) => v.toLowerCase() === value.toLowerCase());
      const nextList = exists
        ? curr.filter((v) => v.toLowerCase() !== value.toLowerCase())
        : [...curr, value];
      return { ...state, [key]: nextList };
    },
    []
  );

  const clearAllFilters = useCallback(() => {
    const empty = createEmptyFilterState(category);
    empty.sort = filterState.sort;
    applyFilterState(empty);
  }, [applyFilterState, category, filterState.sort]);

  const activeChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = [];
    const pushList = (
      key: FilterGroupKey,
      prefix: string,
      list: string[]
    ) => {
      list.forEach((value) =>
        chips.push({ key, value, label: `${prefix}: ${value}` })
      );
    };

    pushList("brands", "Brand", filterState.brands);
    pushList("series", "Series", filterState.series);
    pushList("weights", "Weight", filterState.weights);
    pushList("balances", "Balance", filterState.balances);
    pushList("flexes", "Flex", filterState.flexes);
    pushList("levels", "Level", filterState.levels);
    pushList("playStyles", "Style", filterState.playStyles);
    pushList("groups", category === "bags" ? "Bag Type" : "Type", filterState.groups);
    pushList("sizes", category === "bags" ? "Capacity" : "Size", filterState.sizes);
    pushList("cms", "Foot Length", filterState.cms);
    pushList("colours", "Colour", filterState.colours);
    pushList("features", "Feature", filterState.features);

    if (
      filterState.minPrice !== undefined ||
      filterState.maxPrice !== undefined
    ) {
      const minStr =
        filterState.minPrice !== undefined
          ? formatINR(filterState.minPrice)
          : formatINR(facets.priceRange.min);
      const maxStr =
        filterState.maxPrice !== undefined
          ? formatINR(filterState.maxPrice)
          : formatINR(facets.priceRange.max);
      chips.push({ key: "price", label: `Price: ${minStr} – ${maxStr}` });
    }
    if (filterState.inStockOnly) {
      chips.push({ key: "inStockOnly", label: "In Stock Only" });
    }
    return chips;
  }, [category, facets.priceRange.max, facets.priceRange.min, filterState]);

  const removeChip = (chip: FilterChip) => {
    if (chip.key === "price") {
      applyFilterState({
        ...filterState,
        minPrice: undefined,
        maxPrice: undefined,
      });
    } else if (chip.key === "inStockOnly") {
      applyFilterState({ ...filterState, inStockOnly: false });
    } else if (chip.value) {
      applyFilterState(toggleGroupValue(filterState, chip.key, chip.value));
    }
  };

  const toggleCompare = (slugToToggle: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slugToToggle)) {
        return prev.filter((s) => s !== slugToToggle);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), slugToToggle];
      }
      return [...prev, slugToToggle];
    });
  };

  const compareItems = useMemo(() => {
    return compareSlugs
      .map(
        (s) =>
          products.find((p) => p.slug === s) ??
          STATIC_POOL.find((p) => p.slug === s)
      )
      .filter((p): p is FilterableProduct => Boolean(p));
  }, [compareSlugs, products]);

  const applyPriceDraft = (targetState: CollectionFilterState, onApply: (s: CollectionFilterState) => void) => {
    const minVal = minPriceDraft.trim() ? Number(minPriceDraft) : undefined;
    const maxVal = maxPriceDraft.trim() ? Number(maxPriceDraft) : undefined;
    onApply({
      ...targetState,
      minPrice:
        minVal !== undefined && !Number.isNaN(minVal) && minVal > 0
          ? minVal
          : undefined,
      maxPrice:
        maxVal !== undefined && !Number.isNaN(maxVal) && maxVal > 0
          ? maxVal
          : undefined,
    });
  };

  const renderFilterSections = (
    targetState: CollectionFilterState,
    onChangeState: (next: CollectionFilterState) => void,
    isMobile = false
  ) => {
    const toggle = (key: FilterGroupKey, val: string) =>
      onChangeState(toggleGroupValue(targetState, key, val));

    return (
      <div className="flex flex-col">
        {/* Availability */}
        <div className="border-b border-black/15 py-4">
          <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
            <span className="inline-flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={targetState.inStockOnly}
                onChange={(e) =>
                  onChangeState({
                    ...targetState,
                    inStockOnly: e.target.checked,
                  })
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors ${
                  targetState.inStockOnly
                    ? "bg-black border-black text-white"
                    : "bg-white border-black/35 text-transparent"
                }`}
              >
                <Check size={11} strokeWidth={2.5} />
              </span>
              <span className="type-label">In Stock Only</span>
            </span>
            <span className="font-mono text-[11px] text-black/45">
              {facets.inStockCount}
            </span>
          </label>
        </div>

        {/* Brand */}
        <FilterSection
          title="Brand"
          options={sortEntries(facets.brands)}
          selected={targetState.brands}
          onToggle={(v) => toggle("brands", v)}
        />

        {/* Price Range */}
        <div className="border-b border-black/15 py-4">
          <div className="flex items-center justify-between mb-3">
            <span className="type-label">Price Range (INR)</span>
            <span className="font-mono text-[11px] text-black/50">
              {formatINR(facets.priceRange.min)}–{formatINR(facets.priceRange.max)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              aria-label="Minimum price"
              placeholder={String(facets.priceRange.min || 0)}
              value={
                isMobile
                  ? targetState.minPrice !== undefined
                    ? String(targetState.minPrice)
                    : ""
                  : minPriceDraft
              }
              onChange={(e) => {
                if (isMobile) {
                  const v = e.target.value ? Number(e.target.value) : undefined;
                  onChangeState({
                    ...targetState,
                    minPrice: v && v > 0 ? v : undefined,
                  });
                } else {
                  setMinPriceDraft(e.target.value);
                }
              }}
              className="w-full border border-black/30 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:border-black"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              aria-label="Maximum price"
              placeholder={String(facets.priceRange.max || "")}
              value={
                isMobile
                  ? targetState.maxPrice !== undefined
                    ? String(targetState.maxPrice)
                    : ""
                  : maxPriceDraft
              }
              onChange={(e) => {
                if (isMobile) {
                  const v = e.target.value ? Number(e.target.value) : undefined;
                  onChangeState({
                    ...targetState,
                    maxPrice: v && v > 0 ? v : undefined,
                  });
                } else {
                  setMaxPriceDraft(e.target.value);
                }
              }}
              className="w-full border border-black/30 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:border-black"
            />
          </div>
          {!isMobile && (
            <button
              type="button"
              onClick={() => applyPriceDraft(targetState, onChangeState)}
              className="mt-2.5 w-full py-2 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
            >
              Apply Price
            </button>
          )}
        </div>

        {/* Category-Specific Badminton Filters */}
        {category === "racquets" && (
          <>
            <FilterSection
              title="Weight"
              options={sortEntries(facets.weights, [
                "2U",
                "3U",
                "4U",
                "5U",
                "6U",
              ])}
              selected={targetState.weights}
              onToggle={(v) => toggle("weights", v)}
            />
            <FilterSection
              title="Balance"
              options={sortEntries(facets.balances, [
                "Head Heavy",
                "Even Balance",
                "Head Light",
              ])}
              selected={targetState.balances}
              onToggle={(v) => toggle("balances", v)}
            />
            <FilterSection
              title="Flexibility"
              options={sortEntries(facets.flexes, [
                "Flexible",
                "Medium",
                "Stiff",
                "Extra Stiff",
              ])}
              selected={targetState.flexes}
              onToggle={(v) => toggle("flexes", v)}
            />
            <FilterSection
              title="Player Level"
              options={sortEntries(facets.levels, [
                "Beginner",
                "Intermediate",
                "Advanced",
                "Pro",
              ])}
              selected={targetState.levels}
              onToggle={(v) => toggle("levels", v)}
            />
            <FilterSection
              title="Playing Style"
              options={sortEntries(facets.playStyles, [
                "Attacking",
                "Speed",
                "Balanced",
                "Defensive",
              ])}
              selected={targetState.playStyles}
              onToggle={(v) => toggle("playStyles", v)}
            />
            <FilterSection
              title="Series"
              options={sortEntries(facets.series)}
              selected={targetState.series}
              onToggle={(v) => toggle("series", v)}
              defaultOpen={false}
            />
          </>
        )}

        {category === "shoes" && (
          <>
            <FilterSection
              title="Shoe Size"
              options={sortEntries(facets.sizes, [
                "UK 6",
                "UK 7",
                "UK 8",
                "UK 9",
                "UK 10",
                "UK 11",
              ])}
              selected={targetState.sizes}
              onToggle={(v) => toggle("sizes", v)}
            />
            <FilterSection
              title="Foot Length (cm)"
              options={sortEntries(facets.cms)}
              selected={targetState.cms}
              onToggle={(v) => toggle("cms", v)}
            />
            <FilterSection
              title="Court Grip & Cushioning"
              options={sortEntries(facets.features)}
              selected={targetState.features}
              onToggle={(v) => toggle("features", v)}
            />
            <FilterSection
              title="Colour"
              options={sortEntries(facets.colours)}
              selected={targetState.colours}
              onToggle={(v) => toggle("colours", v)}
              defaultOpen={false}
            />
            <FilterSection
              title="Player Level"
              options={sortEntries(facets.levels, [
                "Intermediate",
                "Advanced",
                "Pro",
              ])}
              selected={targetState.levels}
              onToggle={(v) => toggle("levels", v)}
              defaultOpen={false}
            />
          </>
        )}

        {category === "bags" && (
          <>
            <FilterSection
              title="Bag Type"
              options={sortEntries(facets.groups)}
              selected={targetState.groups}
              onToggle={(v) => toggle("groups", v)}
            />
            <FilterSection
              title="Racket Capacity"
              options={sortEntries(facets.sizes, [
                "4-Racquet",
                "6-Racquet",
                "9-Racquet",
              ])}
              selected={targetState.sizes}
              onToggle={(v) => toggle("sizes", v)}
            />
            <FilterSection
              title="Compartments & Build"
              options={sortEntries(facets.features)}
              selected={targetState.features}
              onToggle={(v) => toggle("features", v)}
            />
          </>
        )}

        {category === "accessories" && (
          <FilterSection
            title="Product Type"
            options={sortEntries(facets.groups, [
              "Shuttles",
              "Grips",
              "Strings",
              "Bands",
              "Bottles",
            ])}
            selected={targetState.groups}
            onToggle={(v) => toggle("groups", v)}
          />
        )}

        {category === "apparel" && (
          <>
            <FilterSection
              title="Size"
              options={sortEntries(facets.sizes)}
              selected={targetState.sizes}
              onToggle={(v) => toggle("sizes", v)}
            />
            <FilterSection
              title="Colour"
              options={sortEntries(facets.colours)}
              selected={targetState.colours}
              onToggle={(v) => toggle("colours", v)}
            />
            <FilterSection
              title="Player Level"
              options={sortEntries(facets.levels)}
              selected={targetState.levels}
              onToggle={(v) => toggle("levels", v)}
            />
          </>
        )}
      </div>
    );
  };

  const copy = CATEGORY_COPY[category] ?? {
    eyebrow: "LIVE COLLECTION · POSTGRESQL INVENTORY",
    subtitle: "Tournament-spec badminton equipment curated by discipline.",
  };

  return (
    <div className="site-container">
      {/* Header */}
      <div className="border-b border-black pb-8 mb-8 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <span className="type-label block mb-3">{copy.eyebrow}</span>
          <h1 className="type-display uppercase">{slug}</h1>
          <p className="type-body text-black/70 mt-3">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {category === "racquets" && (
            <TransitionLink
              href="/racket-finder"
              className="px-6 py-3.5 rounded-full border border-black bg-white text-black hover:bg-black hover:text-white transition-colors type-label"
            >
              Find Your Perfect Racket
            </TransitionLink>
          )}
          <TransitionLink
            href="/court-kit-builder"
            className="px-6 py-3.5 rounded-full border border-black bg-white text-black hover:bg-black hover:text-white transition-colors type-label"
          >
            Build Your Court Kit
          </TransitionLink>
          {compareItems.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-5 py-3.5 rounded-full border border-black bg-white text-black hover:bg-black hover:text-white transition-colors type-label inline-flex items-center gap-2"
            >
              <GitCompareArrows size={15} />
              <span>Compare ({compareItems.length})</span>
            </button>
          )}
          <TransitionLink
            href="/search"
            className="btn-solid-black px-7 py-3.5 type-label"
          >
            Search All Gear
          </TransitionLink>
        </div>
      </div>

      {/* Top Toolbar: Count + Mobile Filter Trigger + Active Chips + Sort */}
      <div className="flex flex-col gap-4 pb-6 mb-8 border-b border-black/15">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileDraft(filterState);
                setMobileFiltersOpen(true);
              }}
              className="lg:hidden inline-flex items-center gap-2 border border-black rounded-full px-4 py-2 type-label bg-white hover:bg-black hover:text-white transition-colors"
            >
              <SlidersHorizontal size={14} />
              <span>
                Filters
                {activeChips.length > 0 ? ` (${activeChips.length})` : ""}
              </span>
            </button>

            <span className="font-mono text-xs uppercase tracking-[0.12em] text-black/70">
              {loading
                ? "Updating inventory..."
                : `Showing ${products.length} of ${facets.totalMatched} ${
                    products.length === 1 ? "Product" : "Products"
                  }`}
            </span>

            {apiNotice && (
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-black/45 hidden sm:inline">
                · Catalog Sync Mode
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="collection-sort" className="type-label text-black/60 hidden sm:inline">
              Sort
            </label>
            <select
              id="collection-sort"
              aria-label="Sort collection"
              value={filterState.sort}
              onChange={(e) =>
                applyFilterState({
                  ...filterState,
                  sort: e.target.value as SortOption,
                })
              }
              className="border border-black rounded-full px-4 py-2 type-label bg-white cursor-pointer"
            >
              <option value="featured">Featured</option>
              <option value="newest">New Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              {facets.hasRatings && (
                <option value="rating_desc">Best Rated</option>
              )}
            </select>
          </div>
        </div>

        {/* Active Filter Chips + Clear All */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeChips.map((chip) => (
              <button
                key={`${chip.key}-${chip.value ?? "all"}`}
                type="button"
                onClick={() => removeChip(chip)}
                aria-label={`Remove filter ${chip.label}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-black bg-black text-white font-mono text-[11px] hover:bg-black/80 transition-colors"
              >
                <span>{chip.label}</span>
                <X size={12} />
              </button>
            ))}

            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3 py-1.5 rounded-full border border-black/30 hover:border-black type-label text-black transition-colors"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Main Layout: Desktop Filter Sidebar + Product Grid */}
      <div className="grid grid-cols-12 gap-8 items-start">
        <aside
          aria-label="Collection filters"
          className="hidden lg:block lg:col-span-3 sticky top-[92px] border border-black rounded-[28px] p-6 bg-white"
        >
          <div className="flex items-center justify-between pb-3 border-b border-black">
            <span className="type-label">Filter Gear</span>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-mono text-[11px] uppercase tracking-[0.12em] underline underline-offset-4"
              >
                Clear All
              </button>
            )}
          </div>

          {renderFilterSections(filterState, applyFilterState, false)}
        </aside>

        {/* Product Grid */}
        <div className="col-span-12 lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="border border-black/15 rounded-[28px] h-[420px] animate-pulse bg-black/[0.03]"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-black rounded-[28px] p-10 sm:p-14 text-center flex flex-col items-center gap-4 bg-white">
              <span className="type-label text-black/55">0 MATCHING RESULTS</span>
              <h2 className="type-heading text-[28px] sm:text-[34px]">
                No gear matches these filters.
              </h2>
              <p className="type-body text-black/70 max-w-md">
                Try removing one or more badminton specification filters or reset
                to view the complete {slug} lineup.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="btn-solid-black px-7 py-3.5 type-label mt-2"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {products.map((product) => {
                const fallback = PRODUCTS.find((p) => p.slug === product.slug);
                const priceInr = Math.round(product.pricePaise / 100);
                const compareInr =
                  product.compareAtPricePaise &&
                  product.compareAtPricePaise > product.pricePaise
                    ? Math.round(product.compareAtPricePaise / 100)
                    : null;
                const discountPct = compareInr
                  ? Math.round(((compareInr - priceInr) / compareInr) * 100)
                  : null;
                const isWishlisted = wishlistSlugs.includes(product.slug);
                const isCompared = compareSlugs.includes(product.slug);
                const hasRealRating =
                  (product.ratingCount ?? 0) > 0 &&
                  product.ratingAverage != null;

                const specPills = [
                  product.specs.weight,
                  product.specs.balance,
                  product.category === "racquets"
                    ? product.specs.flex
                    : product.specs.level,
                ].filter(Boolean);

                return (
                  <article
                    key={product.slug}
                    className="group border border-black rounded-[28px] p-6 flex flex-col justify-between bg-white text-black hover:bg-black hover:text-white transition-colors duration-300"
                  >
                    {/* Card Top Row: Series/Discount + Wishlist/Compare */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="type-label">{product.series}</span>
                        {discountPct && discountPct > 0 && (
                          <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black text-white group-hover:bg-white group-hover:text-black transition-colors">
                            -{discountPct}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleWishlist(product.slug)}
                          aria-label={
                            isWishlisted
                              ? `Remove ${product.name} from wishlist`
                              : `Save ${product.name} to wishlist`
                          }
                          aria-pressed={isWishlisted}
                          className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                            isWishlisted
                              ? "bg-black text-white border-black group-hover:bg-white group-hover:text-black group-hover:border-white"
                              : "border-black/25 text-black/75 group-hover:border-white/35 group-hover:text-white hover:border-black group-hover:hover:border-white"
                          }`}
                        >
                          <Heart
                            size={13}
                            fill={isWishlisted ? "currentColor" : "none"}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleCompare(product.slug)}
                          aria-label={
                            isCompared
                              ? `Remove ${product.name} from compare`
                              : `Add ${product.name} to compare`
                          }
                          aria-pressed={isCompared}
                          className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                            isCompared
                              ? "bg-black text-white border-black group-hover:bg-white group-hover:text-black group-hover:border-white"
                              : "border-black/25 text-black/75 group-hover:border-white/35 group-hover:text-white hover:border-black group-hover:hover:border-white"
                          }`}
                        >
                          <GitCompareArrows size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Product Image Link */}
                    <TransitionLink
                      href={`/products/${product.slug}`}
                      data-cursor="view"
                      className="h-[230px] my-5 flex items-center justify-center"
                    >
                      {fallback ? (
                        <AccessoryArtwork
                          product={fallback}
                          className="max-h-full max-w-full transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : product.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <span className="type-label opacity-50">
                          {product.brand}
                        </span>
                      )}
                    </TransitionLink>

                    {/* Details + Specs + Quick View */}
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="type-label text-black/60 group-hover:text-white/65">
                          {product.brand}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
                          {product.inStock
                            ? `${product.totalAvailable} IN STOCK`
                            : "SOLD OUT"}
                        </span>
                      </div>

                      <TransitionLink
                        href={`/products/${product.slug}`}
                        className="block"
                      >
                        <h2 className="type-heading text-[22px] leading-tight">
                          {product.name}
                        </h2>
                      </TransitionLink>

                      {/* Price & Real Rating (only if real ratings exist) */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-base font-semibold">
                            {formatINR(priceInr)}
                          </span>
                          {compareInr && (
                            <span className="font-mono text-xs opacity-50 line-through">
                              {formatINR(compareInr)}
                            </span>
                          )}
                        </div>

                        {hasRealRating && (
                          <span className="inline-flex items-center gap-1 font-mono text-xs">
                            <Star size={12} fill="currentColor" />
                            <span>
                              {product.ratingAverage?.toFixed(1)} (
                              {product.ratingCount})
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Short Real Spec Pills */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {specPills.slice(0, 3).map((spec) => (
                          <span
                            key={spec}
                            className="font-mono text-[10px] px-2.5 py-1 rounded-full border border-black/15 group-hover:border-white/20"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-3 mt-1 border-t border-black/15 group-hover:border-white/15 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (fallback) setQuickViewProduct(fallback);
                            else router.push(`/products/${product.slug}`);
                          }}
                          className="type-label inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-black/25 group-hover:border-white/35 hover:bg-black hover:text-white group-hover:hover:bg-white group-hover:hover:text-black transition-colors"
                        >
                          <Eye size={13} />
                          <span>Quick View</span>
                        </button>

                        <TransitionLink
                          href={`/products/${product.slug}`}
                          className="type-label link-underline py-1"
                        >
                          View Spec →
                        </TransitionLink>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Compare Bar */}
      <AnimatePresence>
        {compareItems.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: reducedMotion ? 0.05 : 0.25 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-24px)] max-w-[780px] rounded-full bg-black text-white border border-white/25 px-4 sm:px-6 py-3 shadow-2xl flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] shrink-0">
                Compare ({compareItems.length}/4)
              </span>
              <div className="hidden sm:flex items-center gap-2 truncate">
                {compareItems.map((it) => (
                  <span
                    key={it.slug}
                    className="px-2.5 py-1 rounded-full bg-white/10 font-mono text-[10px] truncate max-w-[140px]"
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
                className="px-3 py-1.5 rounded-full border border-white/25 font-mono text-[10px] uppercase tracking-[0.12em] hover:border-white"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="px-4 py-1.5 rounded-full bg-white text-black font-mono text-[10px] uppercase tracking-[0.12em] font-semibold hover:bg-white/90"
              >
                Compare Now
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Filter Drawer / Bottom Sheet */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter collection"
            className="fixed inset-0 z-[90] lg:hidden flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.72 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 bg-black"
            />

            <motion.aside
              initial={reducedMotion ? { opacity: 0 } : { x: "100%" }}
              animate={reducedMotion ? { opacity: 1 } : { x: "0%" }}
              exit={reducedMotion ? { opacity: 0 } : { x: "100%" }}
              transition={{
                duration: reducedMotion ? 0.05 : MOTION.durations.cartDrawer,
                ease: MOTION.easeMotion,
              }}
              className="relative z-10 w-full max-w-[390px] h-full bg-white text-black border-l border-black flex flex-col justify-between"
            >
              <div className="px-6 py-5 border-b border-black flex items-center justify-between">
                <div>
                  <span className="type-label text-black/55 block">
                    {slug.toUpperCase()}
                  </span>
                  <h3 className="type-heading text-[22px]">Filters</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-9 h-9 rounded-full border border-black flex items-center justify-center"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-2">
                {renderFilterSections(mobileDraft, setMobileDraft, true)}
              </div>

              <div className="p-5 border-t border-black flex items-center gap-3 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    const empty = createEmptyFilterState(category);
                    empty.sort = filterState.sort;
                    setMobileDraft(empty);
                    applyFilterState(empty);
                    setMobileFiltersOpen(false);
                  }}
                  className="px-5 py-3 rounded-full border border-black type-label"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    applyFilterState(mobileDraft);
                    setMobileFiltersOpen(false);
                  }}
                  className="flex-1 btn-solid-black py-3 px-6 type-label"
                >
                  Apply Filters (
                  {filterAndSortProducts(STATIC_POOL, mobileDraft).products.length}
                  )
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Quick View Drawer */}
      <QuickViewDrawer
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />

      {/* Side-by-Side Comparison Modal */}
      <CollectionCompareModal
        open={compareOpen}
        items={compareItems}
        catalogProducts={PRODUCTS}
        onClose={() => setCompareOpen(false)}
        onRemove={(s) =>
          setCompareSlugs((prev) => prev.filter((item) => item !== s))
        }
        onClear={() => setCompareSlugs([])}
      />
    </div>
  );
}
