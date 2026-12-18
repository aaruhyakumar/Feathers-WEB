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
  GitCompareArrows,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MOTION } from "@/config/site";
import { PRODUCTS, Product, formatINR } from "@/data/products";
import { CATEGORY_SEO, normalizeCategorySlug } from "@/lib/seo";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { CompactProductCard } from "@/components/CompactProductCard";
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
    eyebrow: "BUY BADMINTON RACKETS ONLINE · INDIA",
    subtitle:
      "Compare 3U, 4U, and 5U badminton rackets by Head Heavy, Even Balance, or Head Light frame balance, shaft flex, and playing style.",
  },
  shoes: {
    eyebrow: "BADMINTON COURT SHOES · INDIA",
    subtitle:
      "Non-marking indoor badminton footwear filtered by UK shoe size, CM foot length, colourway, and cushioning chassis.",
  },
  bags: {
    eyebrow: "BADMINTON KIT BAGS · TOURNAMENT CARRY",
    subtitle:
      "Shop 4-racket match duffels, 6-racket thermo-lined bags, and 9-racket hard-shell kit bags with ventilated shoe pockets.",
  },
  accessories: {
    eyebrow: "BADMINTON ACCESSORIES · SHUTTLES · STRINGS · GRIPS",
    subtitle:
      "BWF-approved feather shuttlecocks, high-repulsion strings, Super Grap overgrips, wristbands, towels, and insulated court bottles.",
  },
  apparel: {
    eyebrow: "BADMINTON APPAREL · JERSEY & COURT SOCKS",
    subtitle:
      "Breathable quick-dry badminton crew tees and cushioned 3D-ergo court socks built for high-humidity match rallies.",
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
    <div className="border-b border-black/10 py-2.5">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full flex items-center justify-between text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-black/85"
      >
        <span>
          {title}
          {selected.length > 0 ? ` (${selected.length})` : ""}
        </span>
        <ChevronDown
          size={14}
          className={`text-black/50 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="mt-2 flex flex-col gap-1.5">
          {options.map(([val, count]) => {
            const active = selected.some(
              (s) => s.toLowerCase() === val.toLowerCase()
            );
            return (
              <label
                key={val}
                className="flex items-center justify-between gap-2 text-xs cursor-pointer group select-none py-0.5"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => onToggle(val)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? "bg-black border-black text-white"
                        : "bg-white border-black/30 group-hover:border-black text-transparent"
                    }`}
                  >
                    <Check size={10} strokeWidth={2.5} />
                  </span>
                  <span className="truncate text-[12px] font-medium text-black/85">
                    {val}
                  </span>
                </span>
                <span className="text-[11px] text-black/45 tabular-nums shrink-0">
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

export function CollectionClient({
  slug,
  initialPool,
}: {
  slug: string;
  initialPool?: FilterableProduct[];
}) {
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

  const effectivePool =
    initialPool && initialPool.length > 0 ? initialPool : STATIC_POOL;
  const initialStatic = useMemo(
    () => filterAndSortProducts(effectivePool, filterState),
    [effectivePool, filterState]
  );

  const [products, setProducts] = useState<FilterableProduct[]>(
    initialStatic.products
  );
  const [facets, setFacets] = useState<CollectionFacets>(initialStatic.facets);
  const [loading, setLoading] = useState(false);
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
    const fallback = filterAndSortProducts(effectivePool, filterState);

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
                className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center transition-colors ${
                  targetState.inStockOnly
                    ? "bg-black border-black text-white"
                    : "bg-white border-black/30 text-transparent"
                }`}
              >
                <Check size={10} strokeWidth={2.5} />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-black/85">
                In Stock Only
              </span>
            </span>
            <span className="text-[11px] text-black/45 tabular-nums">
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
        <div className="border-b border-black/10 py-2.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-black/85">
              Price (INR)
            </span>
            <span className="text-[10px] text-black/50 tabular-nums">
              {formatINR(facets.priceRange.min)}–{formatINR(facets.priceRange.max)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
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
              className="w-full border border-black/20 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-black"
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
              className="w-full border border-black/20 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-black"
            />
          </div>
          {!isMobile && (
            <button
              type="button"
              onClick={() => applyPriceDraft(targetState, onChangeState)}
              className="mt-2 w-full h-8 rounded-lg border border-black/20 bg-white text-[11px] font-semibold uppercase tracking-[0.08em] hover:bg-black hover:text-white hover:border-black transition-colors"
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
      {/* Compact Collection Header */}
      <div className="border-b border-black/10 pb-5 mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/50 block mb-1.5">
            {copy.eyebrow}
          </span>
          <h1
            className="text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-none uppercase"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            {(() => {
              const cat = normalizeCategorySlug(slug);
              return cat ? CATEGORY_SEO[cat].displayHeading : slug;
            })()}
          </h1>
          <p className="text-[13px] sm:text-[14px] text-black/65 mt-2">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {category === "racquets" && (
            <TransitionLink
              href="/racket-finder"
              className="h-9 px-4 rounded-full border border-black/20 bg-white text-black hover:border-black text-[11px] font-semibold uppercase tracking-[0.06em] inline-flex items-center transition-colors"
            >
              Find Your Racket
            </TransitionLink>
          )}
          <TransitionLink
            href="/court-kit-builder"
            className="h-9 px-4 rounded-full border border-black/20 bg-white text-black hover:border-black text-[11px] font-semibold uppercase tracking-[0.06em] inline-flex items-center transition-colors"
          >
            Court Kit Builder
          </TransitionLink>
          {compareItems.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="h-9 px-4 rounded-full border border-black bg-white text-black hover:bg-black hover:text-white text-[11px] font-semibold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 transition-colors"
            >
              <GitCompareArrows size={13} />
              <span>Compare ({compareItems.length})</span>
            </button>
          )}
          <TransitionLink
            href="/search"
            className="h-9 px-5 rounded-full bg-black text-white hover:bg-black/85 text-[11px] font-semibold uppercase tracking-[0.06em] inline-flex items-center transition-colors"
          >
            Search All
          </TransitionLink>
        </div>
      </div>

      {/* Top Toolbar: Count + Mobile Filter Trigger + Active Chips + Sort */}
      <div className="flex flex-col gap-3 pb-4 mb-5 border-b border-black/10">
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

      {/* Main Layout: Compact Filter Sidebar + Responsive Product Grid */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          aria-label="Collection filters"
          className="hidden lg:block w-[235px] shrink-0 sticky top-[88px] border border-black/10 rounded-xl p-4 bg-[#F8F9FA]"
        >
          <div className="flex items-center justify-between pb-2.5 border-b border-black/12">
            <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-black">
              Filter Gear
            </span>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[11px] font-semibold uppercase tracking-[0.06em] underline underline-offset-4 text-black/75 hover:text-black"
              >
                Clear All
              </button>
            )}
          </div>

          {renderFilterSections(filterState, applyFilterState, false)}
        </aside>

        {/* Product Grid: 5 wide / 4 desktop / 3 tablet / 2 mobile */}
        <div className="flex-1 w-full min-w-0">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="border border-black/10 rounded-xl h-[310px] animate-pulse bg-black/[0.03]"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-black/15 rounded-xl p-10 sm:p-14 text-center flex flex-col items-center gap-4 bg-[#F8F9FA]">
              <span className="type-label text-black/55">0 MATCHING RESULTS</span>
              <h2 className="type-heading text-[24px] sm:text-[30px]">
                No gear matches these filters.
              </h2>
              <p className="text-[14px] text-black/65 max-w-md">
                Try removing one or more badminton specification filters or reset
                to view the complete {slug} lineup.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="btn-solid-black px-7 py-3 type-label mt-1"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <h2 className="sr-only">
                {(normalizeCategorySlug(slug)
                  ? CATEGORY_SEO[normalizeCategorySlug(slug)!].displayHeading
                  : "Badminton Gear")}{" "}
                Lineup ({products.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
              {products.map((product) => (
                <CompactProductCard
                  key={product.slug}
                  product={product}
                  isWishlisted={wishlistSlugs.includes(product.slug)}
                  isCompared={compareSlugs.includes(product.slug)}
                  onToggleWishlist={toggleWishlist}
                  onToggleCompare={toggleCompare}
                  onQuickView={(fallback) =>
                    fallback
                      ? setQuickViewProduct(fallback)
                      : router.push(`/products/${product.slug}`)
                  }
                />
              ))}
              </div>
            </>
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
