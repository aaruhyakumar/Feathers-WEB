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
import { CollectionProductCard } from "@/components/CollectionProductCard";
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
  | "gripSizes"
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

function formatTechnicalLabel(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (key === "head heavy") return "Head-heavy";
  if (key === "head light") return "Head-light";
  if (key === "even balance") return "Even balance";
  if (key === "extra stiff") return "Extra stiff";
  return raw;
}

const CATEGORY_COPY: Record<
  string,
  { eyebrow: string; subtitle: string }
> = {
  racquets: {
    eyebrow: "",
    subtitle:
      "Discover the right racket for your playing style, skill level and budget.",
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

interface PriceRangeControlProps {
  boundMin: number;
  boundMax: number;
  activeMin?: number;
  activeMax?: number;
  onCommit: (minPrice: number | undefined, maxPrice: number | undefined) => void;
  debounceOnSlider?: boolean;
}

function PriceRangeControl({
  boundMin,
  boundMax,
  activeMin,
  activeMax,
  onCommit,
  debounceOnSlider = true,
}: PriceRangeControlProps) {
  const safeMin = Math.max(0, boundMin);
  const safeMax = Math.max(safeMin + 100, boundMax);
  const resolvedMin = activeMin !== undefined ? Math.max(safeMin, Math.min(activeMin, safeMax)) : safeMin;
  const resolvedMax = activeMax !== undefined ? Math.min(safeMax, Math.max(activeMax, safeMin)) : safeMax;

  const [sliderMin, setSliderMin] = useState(resolvedMin);
  const [sliderMax, setSliderMax] = useState(resolvedMax);
  const [minText, setMinText] = useState(activeMin !== undefined ? String(activeMin) : "");
  const [maxText, setMaxText] = useState(activeMax !== undefined ? String(activeMax) : "");
  const [validationError, setValidationError] = useState("");
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const scheduleCommit = (nextMin: number, nextMax: number, immediate = false) => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const cleanMin = nextMin > safeMin ? nextMin : undefined;
    const cleanMax = nextMax < safeMax ? nextMax : undefined;
    if (!debounceOnSlider || immediate) {
      onCommit(cleanMin, cleanMax);
      return;
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      onCommit(cleanMin, cleanMax);
    }, 240);
  };

  const applyTypedRange = () => {
    const rawMin = minText.trim() ? Number(minText) : undefined;
    const rawMax = maxText.trim() ? Number(maxText) : undefined;
    if (
      (rawMin !== undefined && (!Number.isFinite(rawMin) || rawMin < 0)) ||
      (rawMax !== undefined && (!Number.isFinite(rawMax) || rawMax < 0))
    ) {
      setValidationError("Enter valid positive amounts.");
      return;
    }
    if (rawMin !== undefined && rawMax !== undefined && rawMin > rawMax) {
      setValidationError("Minimum price cannot exceed maximum price.");
      return;
    }
    setValidationError("");
    const clampedMin = rawMin !== undefined ? Math.max(safeMin, Math.min(rawMin, safeMax)) : undefined;
    const clampedMax = rawMax !== undefined ? Math.min(safeMax, Math.max(rawMax, safeMin)) : undefined;
    setSliderMin(clampedMin ?? safeMin);
    setSliderMax(clampedMax ?? safeMax);
    setMinText(clampedMin !== undefined && clampedMin > safeMin ? String(clampedMin) : "");
    setMaxText(clampedMax !== undefined && clampedMax < safeMax ? String(clampedMax) : "");
    onCommit(
      clampedMin !== undefined && clampedMin > safeMin ? clampedMin : undefined,
      clampedMax !== undefined && clampedMax < safeMax ? clampedMax : undefined
    );
  };

  const span = Math.max(1, safeMax - safeMin);
  const leftPct = Math.max(0, Math.min(100, ((sliderMin - safeMin) / span) * 100));
  const rightPct = Math.max(leftPct, Math.min(100, ((sliderMax - safeMin) / span) * 100));
  const stepSize =
    span <= 5000
      ? 10
      : Math.max(50, Math.round(span / 40 / 50) * 50 || 100);

  return (
    <div className="border-b border-black/10 py-2.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12.5px] font-semibold text-[#111C28]">
          Price (₹)
        </span>
        <span className="text-[11px] text-[#475569] tabular-nums">
          {formatINR(sliderMin)}–{formatINR(sliderMax)}
        </span>
      </div>

      {/* Dual-Handle Slider */}
      <div className="relative h-6 flex items-center my-1.5 select-none">
        <div className="w-full h-1 bg-black/15 rounded-full relative">
          <div
            className="absolute top-0 bottom-0 bg-black rounded-full"
            style={{ left: `${leftPct}%`, right: `${100 - rightPct}%` }}
          />
        </div>
        <input
          type="range"
          min={safeMin}
          max={safeMax}
          step={stepSize}
          value={sliderMin}
          aria-label="Minimum price slider"
          onChange={(e) => {
            const v = Math.min(Number(e.target.value), sliderMax);
            setSliderMin(v);
            setMinText(v > safeMin ? String(v) : "");
            setValidationError("");
            scheduleCommit(v, sliderMax, false);
          }}
          onPointerUp={() => scheduleCommit(sliderMin, sliderMax, true)}
          onKeyUp={() => scheduleCommit(sliderMin, sliderMax, true)}
          className="feathers-dual-range absolute inset-0 w-full appearance-none bg-transparent pointer-events-none"
        />
        <input
          type="range"
          min={safeMin}
          max={safeMax}
          step={stepSize}
          value={sliderMax}
          aria-label="Maximum price slider"
          onChange={(e) => {
            const v = Math.max(Number(e.target.value), sliderMin);
            setSliderMax(v);
            setMaxText(v < safeMax ? String(v) : "");
            setValidationError("");
            scheduleCommit(sliderMin, v, false);
          }}
          onPointerUp={() => scheduleCommit(sliderMin, sliderMax, true)}
          onKeyUp={() => scheduleCommit(sliderMin, sliderMax, true)}
          className="feathers-dual-range absolute inset-0 w-full appearance-none bg-transparent pointer-events-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5 mt-1.5">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          aria-label="Minimum price"
          placeholder={String(safeMin)}
          value={minText}
          onChange={(e) => {
            setMinText(e.target.value);
            setValidationError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyTypedRange();
            }
          }}
          onBlur={() => {
            if (minText.trim() || maxText.trim()) applyTypedRange();
          }}
          className="w-full border border-black/20 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-black"
        />
        <input
          type="number"
          inputMode="numeric"
          min={0}
          aria-label="Maximum price"
          placeholder={String(safeMax)}
          value={maxText}
          onChange={(e) => {
            setMaxText(e.target.value);
            setValidationError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyTypedRange();
            }
          }}
          onBlur={() => {
            if (minText.trim() || maxText.trim()) applyTypedRange();
          }}
          className="w-full border border-black/20 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-black"
        />
      </div>

      {validationError && (
        <p className="text-[11px] text-red-600 mt-1.5 leading-snug" role="alert">
          {validationError}
        </p>
      )}

      {debounceOnSlider && (
        <button
          type="button"
          onClick={applyTypedRange}
          className="mt-2 w-full h-8 rounded-lg border border-[#111C28]/20 bg-white text-[12px] font-semibold text-[#111C28] hover:bg-[#162332] hover:text-white hover:border-[#162332] transition-colors cursor-pointer"
        >
          Apply
        </button>
      )}

      <style jsx>{`
        .feathers-dual-range::-webkit-slider-thumb {
          pointer-events: auto;
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 9999px;
          background: #000000;
          border: 2px solid #ffffff;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);
          cursor: pointer;
        }
        .feathers-dual-range::-moz-range-thumb {
          pointer-events: auto;
          width: 14px;
          height: 14px;
          border-radius: 9999px;
          background: #000000;
          border: 2px solid #ffffff;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}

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
        className="w-full flex items-center justify-between text-left text-[12.5px] font-semibold text-[#111C28]"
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
                        ? "bg-[#162332] border-[#162332] text-white"
                        : "bg-white border-black/30 group-hover:border-black text-transparent"
                    }`}
                  >
                    <Check size={10} strokeWidth={2.5} />
                  </span>
                  <span className="truncate text-[12.5px] font-medium text-[#111C28]/85">
                    {formatTechnicalLabel(val)}
                  </span>
                </span>
                <span className="text-[11px] text-[#475569] tabular-nums shrink-0">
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
  const hadUrlParamsRef = useRef(Boolean(searchParamsString));
  const [liveCatalog, setLiveCatalog] = useState<FilterableProduct[] | null>(null);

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
    let rafId = 0;
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const restored = parseCollectionFilterParams(
          new URLSearchParams(saved),
          category
        );
        const qs = serializeCollectionFilterParams(restored, false).toString();
        rafId = window.requestAnimationFrame(() => {
          setFilterState(restored);
          if (qs) {
            hadUrlParamsRef.current = true;
            router.replace(`${pathname}?${qs}`, { scroll: false });
          }
        });
      }
    } catch {
      // Ignore storage failures
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [category, pathname, router, searchParamsString, storageKey]);

  // Synchronize filterState on external URL changes including browser Back/Forward to empty params
  useEffect(() => {
    if (!searchParamsString && !hadUrlParamsRef.current) return;
    if (searchParamsString) {
      hadUrlParamsRef.current = true;
    } else {
      hadUrlParamsRef.current = false;
    }

    const parsed = parseCollectionFilterParams(
      new URLSearchParams(searchParamsString),
      category
    );
    const rafId = window.requestAnimationFrame(() => setFilterState(parsed));
    try {
      if (searchParamsString) {
        window.sessionStorage.setItem(storageKey, searchParamsString);
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage failures
    }
    return () => window.cancelAnimationFrame(rafId);
  }, [category, searchParamsString, storageKey]);

  const initialStatic = useMemo(
    () =>
      filterAndSortProducts(
        liveCatalog ?? STATIC_POOL,
        filterState
      ),
    [filterState, liveCatalog]
  );

  const [products, setProducts] = useState<FilterableProduct[]>(
    initialStatic.products
  );
  const [facets, setFacets] = useState<CollectionFacets>(initialStatic.facets);
  const [isUpdating, setIsUpdating] = useState(false);
  const [apiNotice, setApiNotice] = useState(false);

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
    let rafId = 0;
    try {
      const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) {
          rafId = window.requestAnimationFrame(() =>
            setCompareSlugs(parsed.slice(0, 4))
          );
        }
      }
    } catch {
      // Ignore invalid localStorage payload
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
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

  // Lock background page scroll and support Escape key when mobile filter drawer is open
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileFiltersOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileFiltersOpen]);

  const applyFilterState = useCallback(
    (next: CollectionFilterState) => {
      const optimistic = filterAndSortProducts(
        liveCatalog ?? STATIC_POOL,
        next
      );
      setProducts(optimistic.products);
      setFacets(optimistic.facets);
      setFilterState(next);
      const qs = serializeCollectionFilterParams(next, false).toString();
      try {
        if (qs) window.sessionStorage.setItem(storageKey, qs);
        else window.sessionStorage.removeItem(storageKey);
      } catch {
        // Ignore storage failures
      }
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [liveCatalog, pathname, router, storageKey]
  );

  // Sync filtered & sorted results from /api/products without wiping the existing grid
  useEffect(() => {
    const controller = new AbortController();
    let settled = false;
    const apiParams = serializeCollectionFilterParams(filterState, true);
    const fallback = filterAndSortProducts(STATIC_POOL, filterState);

    const loadingTimer = window.setTimeout(() => {
      if (!settled && !controller.signal.aborted) {
        setIsUpdating(true);
      }
    }, 120);

    fetch(`/api/products?${apiParams.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (controller.signal.aborted) return;
        settled = true;
        window.clearTimeout(loadingTimer);
        if (json && Array.isArray(json.products) && json.facets) {
          setProducts(json.products);
          setFacets(json.facets);
          setApiNotice(false);
          if (json.products.length === json.facets.totalMatched) {
            setLiveCatalog((prev) => prev ?? json.products);
          }
        } else {
          setProducts(fallback.products);
          setFacets(fallback.facets);
          setApiNotice(true);
        }
        setIsUpdating(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        settled = true;
        window.clearTimeout(loadingTimer);
        setProducts(fallback.products);
        setFacets(fallback.facets);
        setApiNotice(true);
        setIsUpdating(false);
      });

    return () => {
      settled = true;
      window.clearTimeout(loadingTimer);
      controller.abort();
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
        chips.push({
          key,
          value,
          label: `${prefix}: ${formatTechnicalLabel(value)}`,
        })
      );
    };

    pushList("brands", "Brand", filterState.brands);
    pushList("series", "Series", filterState.series);
    pushList("weights", "Weight", filterState.weights);
    pushList("balances", "Balance", filterState.balances);
    pushList("flexes", "Flex", filterState.flexes);
    pushList("levels", "Level", filterState.levels);
    pushList("playStyles", "Style", filterState.playStyles);
    pushList("gripSizes", "Grip", filterState.gripSizes);
    pushList("groups", category === "bags" ? "Bag type" : "Type", filterState.groups);
    pushList("sizes", category === "bags" ? "Capacity" : "Size", filterState.sizes);
    pushList("cms", "Foot length", filterState.cms);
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
      chips.push({ key: "inStockOnly", label: "In stock only" });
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
                    ? "bg-[#162332] border-[#162332] text-white"
                    : "bg-white border-black/30 text-transparent"
                }`}
              >
                <Check size={10} strokeWidth={2.5} />
              </span>
              <span className="text-[12.5px] font-semibold text-[#111C28]">
                In stock only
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

        {/* Price Range (Dual-Handle Slider across all categories with varying prices) */}
        {facets.priceRange.max > facets.priceRange.min && (
          <PriceRangeControl
            key={`${targetState.minPrice ?? ""}-${targetState.maxPrice ?? ""}-${facets.priceRange.min}-${facets.priceRange.max}`}
            boundMin={facets.priceRange.min}
            boundMax={facets.priceRange.max}
            activeMin={targetState.minPrice}
            activeMax={targetState.maxPrice}
            debounceOnSlider={!isMobile}
            onCommit={(nextMin, nextMax) =>
              onChangeState({
                ...targetState,
                minPrice: nextMin,
                maxPrice: nextMax,
              })
            }
          />
        )}

        {/* Category-Specific Badminton Filters */}
        {category === "racquets" && (
          <>
            <FilterSection
              title="Racket weight"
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
              title="Balance type"
              options={sortEntries(facets.balances, [
                "Head Heavy",
                "Even Balance",
                "Head Light",
              ])}
              selected={targetState.balances}
              onToggle={(v) => toggle("balances", v)}
            />
            <FilterSection
              title="Shaft flexibility"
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
              title="Playing level"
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
              title="Playing style"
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
              title="Grip size"
              options={sortEntries(facets.gripSizes, ["G4", "G5", "G6"])}
              selected={targetState.gripSizes}
              onToggle={(v) => toggle("gripSizes", v)}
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
              title="Shoe size"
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
              title="Foot length (cm)"
              options={sortEntries(facets.cms)}
              selected={targetState.cms}
              onToggle={(v) => toggle("cms", v)}
            />
            <FilterSection
              title="Court grip & cushioning"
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
              title="Playing level"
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
              title="Bag type"
              options={sortEntries(facets.groups)}
              selected={targetState.groups}
              onToggle={(v) => toggle("groups", v)}
            />
            <FilterSection
              title="Racket capacity"
              options={sortEntries(facets.sizes, [
                "4-Racquet",
                "6-Racquet",
                "9-Racquet",
              ])}
              selected={targetState.sizes}
              onToggle={(v) => toggle("sizes", v)}
            />
            <FilterSection
              title="Compartments & build"
              options={sortEntries(facets.features)}
              selected={targetState.features}
              onToggle={(v) => toggle("features", v)}
            />
          </>
        )}

        {category === "accessories" && (
          <>
            <FilterSection
              title="Product type"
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
            <FilterSection
              title="Size & speed"
              options={sortEntries(facets.sizes)}
              selected={targetState.sizes}
              onToggle={(v) => toggle("sizes", v)}
            />
            <FilterSection
              title="Playing level"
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
              title="Playing level"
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
    <div className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-[56px] sm:pt-[52px] md:pt-[44px] lg:pt-[48px]">
      {/* Compact Collection Header */}
      <div className="border-b border-[#111C28]/10 pb-6 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          {category === "racquets" ? (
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
              <span className="text-[#111C28] font-medium">Rackets</span>
            </nav>
          ) : (
            copy.eyebrow && (
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/50 block mb-1.5">
                {copy.eyebrow}
              </span>
            )
          )}
          <h1
            className={
              category === "racquets"
                ? "text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-[1.08] text-[#111C28]"
                : "text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-none uppercase"
            }
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            {(() => {
              const cat = normalizeCategorySlug(slug);
              return cat ? CATEGORY_SEO[cat].displayHeading : slug;
            })()}
          </h1>
          <p className="text-[13.5px] sm:text-[14.5px] text-[#475569] mt-2 leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {category === "racquets" ? (
            <>
              <TransitionLink
                href="/racket-finder"
                className="h-10 px-5 rounded-full bg-[#162332] hover:bg-[#0B131C] text-white text-[13px] font-semibold inline-flex items-center transition-colors"
              >
                Find My Racket
              </TransitionLink>
              {compareItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="h-10 px-4 rounded-full border border-[#111C28]/25 bg-white text-[#111C28] hover:border-[#111C28] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <GitCompareArrows size={13} />
                  <span>Compare ({compareItems.length})</span>
                </button>
              )}
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>

      {/* Top Toolbar: Count + Mobile Filter Trigger + Active Chips + Sort */}
      <div
        id="collection-results"
        className="scroll-mt-[84px] flex flex-col gap-3 pb-4 mb-5 border-b border-black/10"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileDraft(filterState);
                setMobileFiltersOpen(true);
              }}
              className="lg:hidden inline-flex items-center gap-2 border border-[#111C28]/25 rounded-full px-4 py-2 text-[12.5px] font-semibold text-[#111C28] bg-white hover:bg-[#162332] hover:text-white hover:border-[#162332] transition-colors"
            >
              <SlidersHorizontal size={14} />
              <span>
                Filters
                {activeChips.length > 0 ? ` (${activeChips.length})` : ""}
              </span>
            </button>

            <span className="text-[13px] font-medium text-[#475569] tabular-nums">
              {(() => {
                const singular =
                  category === "racquets" ? "racket" : "product";
                const plural =
                  category === "racquets" ? "rackets" : "products";
                const noun = products.length === 1 ? singular : plural;
                return products.length < facets.totalMatched
                  ? `${products.length} of ${facets.totalMatched} ${plural}`
                  : `${products.length} ${noun}`;
              })()}
              {isUpdating ? " · Updating..." : ""}
            </span>

            {apiNotice && (
              <span className="text-[11px] text-[#64748B] hidden sm:inline">
                · Catalog sync mode
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="collection-sort"
              className="text-[13px] font-medium text-[#475569] hidden sm:inline"
            >
              Sort by:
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
              className="border border-[#111C28]/25 rounded-full px-4 py-2 text-[13px] font-medium text-[#111C28] bg-white cursor-pointer"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
              {facets.hasDiscounts && (
                <option value="discount_desc">Biggest Discount</option>
              )}
              {facets.hasRatings && (
                <option value="rating_desc">Highest Rated</option>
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#162332] bg-[#162332] text-white text-[12px] font-medium hover:bg-[#0B131C] transition-colors cursor-pointer"
              >
                <span>{chip.label}</span>
                <X size={12} />
              </button>
            ))}

            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3 py-1.5 rounded-full border border-[#111C28]/25 hover:border-[#111C28] text-[12px] font-medium text-[#111C28] transition-colors cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Main Layout: Compact Filter Sidebar + Responsive Product Grid */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          aria-label="Collection filters"
          className="hidden lg:block w-[235px] shrink-0 sticky top-[80px] max-h-[calc(100vh-100px)] overflow-y-auto thin-scrollbar border border-black/10 rounded-xl p-4 bg-[#F8F9FA]"
        >
          <div className="flex items-center justify-between pb-2.5 border-b border-black/12">
            <span className="text-[13px] font-semibold text-[#111C28]">
              Filters
            </span>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[12px] font-medium underline underline-offset-4 text-[#475569] hover:text-[#111C28] cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          {renderFilterSections(filterState, applyFilterState, false)}
        </aside>

        {/* Product Grid */}
        <div className="flex-1 w-full min-w-0">
          {products.length === 0 ? (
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
              <div className="grid grid-cols-1 min-[375px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
                {products.map((product) => (
                  <CollectionProductCard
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
                  <span className="text-[12px] font-medium text-[#475569] block capitalize">
                    {category === "racquets" ? "Rackets" : slug}
                  </span>
                  <h3 className="text-[20px] font-bold text-[#111C28]">Filters</h3>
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
                  className="px-5 py-3 rounded-full border border-[#111C28]/25 text-[12.5px] font-semibold text-[#111C28]"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => {
                    applyFilterState(mobileDraft);
                    setMobileFiltersOpen(false);
                  }}
                  className="flex-1 bg-[#162332] hover:bg-[#0B131C] text-white rounded-full py-3 px-6 text-[12.5px] font-semibold transition-colors"
                >
                  Show results (
                  {
                    filterAndSortProducts(
                      liveCatalog ?? STATIC_POOL,
                      mobileDraft
                    ).products.length
                  }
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
