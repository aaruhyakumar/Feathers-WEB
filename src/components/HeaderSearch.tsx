"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Clock,
  FolderSearch,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { PRODUCTS, formatINR } from "@/data/products";
import type { FilterableProduct } from "@/lib/collectionFilter";
import {
  SEARCH_CATEGORIES,
  type SearchCategoryItem,
  clearRecentSearches,
  formatSearchCategory,
  getMatchingCategories,
  getRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from "@/lib/search";

interface HeaderSearchProps {
  variant: "desktop" | "mobile";
  value: string;
  onChange: (value: string) => void;
  isDark: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate?: () => void;
}

interface SearchCacheEntry {
  products: FilterableProduct[];
  totalMatched: number;
  failed?: boolean;
}

type DropdownEntry =
  | { kind: "recent"; id: string; query: string }
  | { kind: "category"; id: string; category: SearchCategoryItem }
  | { kind: "product"; id: string; product: FilterableProduct }
  | { kind: "view-all"; id: string; query: string };

const PRODUCTS_BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));
const MAX_PRODUCT_SUGGESTIONS = 6;
const DEBOUNCE_MS = 200;

export function HeaderSearch({
  variant,
  value,
  onChange,
  isDark,
  isOpen,
  onOpenChange,
  onNavigate,
}: HeaderSearchProps) {
  const router = useRouter();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [resultsByQuery, setResultsByQuery] = useState<
    Record<string, SearchCacheEntry>
  >({});
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const trimmedQuery = value.trim();
  const cacheKey = trimmedQuery.toLowerCase();
  const cachedResult = cacheKey ? resultsByQuery[cacheKey] : undefined;

  const products = useMemo(
    () => cachedResult?.products ?? [],
    [cachedResult]
  );
  const totalMatched = cachedResult?.totalMatched ?? 0;

  const closeDropdown = () => {
    setHighlightedIndex(-1);
    onOpenChangeRef.current(false);
  };

  // Click outside closes dropdown
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setHighlightedIndex(-1);
        onOpenChangeRef.current(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  // Debounced API search against /api/products (only when query isn't already resolved)
  useEffect(() => {
    if (!isOpen || !cacheKey || cachedResult) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/products?q=${encodeURIComponent(trimmedQuery)}&limit=${MAX_PRODUCT_SUGGESTIONS}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`Search request failed (${res.status})`);
        }
        const json = await res.json();
        const fetched: FilterableProduct[] = Array.isArray(json.products)
          ? json.products
          : [];
        const matchedCount: number =
          typeof json.facets?.totalMatched === "number"
            ? json.facets.totalMatched
            : fetched.length;

        setResultsByQuery((prev) => ({
          ...prev,
          [cacheKey]: { products: fetched, totalMatched: matchedCount },
        }));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setResultsByQuery((prev) => ({
          ...prev,
          [cacheKey]: { products: [], totalMatched: 0, failed: true },
        }));
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cacheKey, cachedResult, isOpen, trimmedQuery]);

  const matchingCategories = useMemo(() => {
    if (!trimmedQuery) return SEARCH_CATEGORIES;
    return getMatchingCategories(trimmedQuery, products, 3);
  }, [products, trimmedQuery]);

  const showLoading = Boolean(trimmedQuery) && isOpen && !cachedResult;
  const showNoResults =
    Boolean(trimmedQuery) &&
    Boolean(cachedResult) &&
    products.length === 0 &&
    matchingCategories.length === 0;

  const entries = useMemo<DropdownEntry[]>(() => {
    if (!trimmedQuery) {
      const list: DropdownEntry[] = recentSearches.map((q, idx) => ({
        kind: "recent",
        id: `${listboxId}-recent-${idx}`,
        query: q,
      }));
      for (const cat of SEARCH_CATEGORIES) {
        list.push({
          kind: "category",
          id: `${listboxId}-${cat.id}`,
          category: cat,
        });
      }
      return list;
    }

    if (!cachedResult) return [];

    const list: DropdownEntry[] = [];
    for (const cat of matchingCategories) {
      list.push({
        kind: "category",
        id: `${listboxId}-${cat.id}`,
        category: cat,
      });
    }
    for (const prod of products) {
      list.push({
        kind: "product",
        id: `${listboxId}-prod-${prod.id}`,
        product: prod,
      });
    }
    if (products.length > 0) {
      list.push({
        kind: "view-all",
        id: `${listboxId}-view-all`,
        query: trimmedQuery,
      });
    }
    return list;
  }, [
    cachedResult,
    listboxId,
    matchingCategories,
    products,
    recentSearches,
    trimmedQuery,
  ]);

  // Keep keyboard-selected row scrolled into view inside the dropdown
  useEffect(() => {
    if (highlightedIndex < 0 || !containerRef.current) return;
    const optionEl = containerRef.current.querySelector<HTMLElement>(
      `[data-search-option-index="${highlightedIndex}"]`
    );
    optionEl?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex]);

  const commitRecentSearch = (term: string) => {
    const updated = saveRecentSearch(term);
    setRecentSearches(updated);
  };

  const navigateAndClose = (href: string, searchToSave?: string) => {
    if (searchToSave?.trim()) {
      commitRecentSearch(searchToSave);
    }
    closeDropdown();
    inputRef.current?.blur();
    onNavigate?.();
    router.push(href);
  };

  const activateEntry = (entry: DropdownEntry) => {
    if (entry.kind === "recent") {
      onChange(entry.query);
      navigateAndClose(
        `/search?q=${encodeURIComponent(entry.query)}`,
        entry.query
      );
      return;
    }
    if (entry.kind === "category") {
      navigateAndClose(
        entry.category.href,
        trimmedQuery ? trimmedQuery : undefined
      );
      return;
    }
    if (entry.kind === "product") {
      navigateAndClose(
        `/products/${entry.product.slug}`,
        trimmedQuery || entry.product.name
      );
      return;
    }
    navigateAndClose(
      `/search?q=${encodeURIComponent(entry.query)}`,
      entry.query
    );
  };

  const submitCurrentSearch = () => {
    if (isOpen && highlightedIndex >= 0 && entries[highlightedIndex]) {
      activateEntry(entries[highlightedIndex]);
      return;
    }
    if (trimmedQuery) {
      navigateAndClose(
        `/search?q=${encodeURIComponent(trimmedQuery)}`,
        trimmedQuery
      );
    } else {
      navigateAndClose("/search");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCurrentSearch();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitCurrentSearch();
      return;
    }

    if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown();
        inputRef.current?.blur();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setRecentSearches(getRecentSearches());
        setHighlightedIndex(-1);
        onOpenChange(true);
        return;
      }
      if (entries.length > 0) {
        setHighlightedIndex((prev) =>
          prev < entries.length - 1 ? prev + 1 : 0
        );
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        setRecentSearches(getRecentSearches());
        setHighlightedIndex(-1);
        onOpenChange(true);
        return;
      }
      if (entries.length > 0) {
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : entries.length - 1
        );
      }
    }
  };

  const handleClearInput = () => {
    onChange("");
    setHighlightedIndex(-1);
    setRecentSearches(getRecentSearches());
    onOpenChange(true);
    inputRef.current?.focus();
  };

  const activeDescendantId =
    highlightedIndex >= 0 && entries[highlightedIndex]
      ? entries[highlightedIndex].id
      : undefined;

  const isDesktop = variant === "desktop";
  let optionCursor = 0;

  const panelClasses = isDark
    ? "bg-[#0D1016] text-white border border-white/15 shadow-[0_22px_50px_rgba(0,0,0,0.62)]"
    : "bg-white text-[#111C28] border border-black/10 ring-1 ring-black/5 shadow-[0_20px_48px_rgba(15,23,42,0.16)]";

  const mutedText = isDark
    ? "text-[var(--brand-dark-text-subtle)]"
    : "text-[var(--brand-ink-muted)]";
  const subtleBorder = isDark ? "border-white/10" : "border-black/8";
  const hoverItemBg = isDark
    ? "hover:bg-white/[0.08]"
    : "hover:bg-black/[0.04]";
  const activeItemBg = isDark ? "bg-white/[0.12]" : "bg-black/[0.065]";

  return (
    <div ref={containerRef} className="relative w-full z-[90]">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label={
          isDesktop ? "Search badminton gear" : "Search badminton gear on mobile"
        }
        className="relative w-full"
      >
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-activedescendant={activeDescendantId}
          aria-label="Search badminton equipment"
          value={value}
          onClick={() => {
            if (!isOpen) {
              setRecentSearches(getRecentSearches());
              onOpenChange(true);
            }
          }}
          onFocus={() => {
            setRecentSearches(getRecentSearches());
            onOpenChange(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setHighlightedIndex(-1);
            if (!isOpen) onOpenChange(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            isDesktop
              ? "Search rackets, court shoes, kit bags, shuttles..."
              : "Search rackets, shoes, bags..."
          }
          className={
            isDesktop
              ? `w-full h-10 rounded-full pl-5 ${
                  value ? "pr-20" : "pr-12"
                } text-[13.5px] transition-all focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
                  isDark
                    ? "bg-white/[0.06] text-white placeholder:text-white/50 border border-white/18 hover:border-white/30 focus:bg-white/[0.1] focus:border-white/45 focus:ring-2 focus:ring-white/10"
                    : "bg-white/95 text-[#111C28] placeholder:text-[#111C28]/45 border border-black/12 shadow-[inset_0_1px_2px_rgba(17,28,40,0.03),0_1px_2px_rgba(17,28,40,0.04)] hover:border-black/25 focus:bg-white focus:border-[#111C28]/45 focus:ring-2 focus:ring-black/[0.06]"
                }`
              : `w-full h-11 rounded-full pl-4 ${
                  value ? "pr-20" : "pr-11"
                } text-[13.5px] transition-all focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
                  isDark
                    ? "bg-white/[0.06] text-white placeholder:text-white/50 border border-white/18 focus:bg-white/[0.1] focus:border-white/45"
                    : "bg-white/95 text-[#111C28] placeholder:text-[#111C28]/45 border border-black/12 shadow-[inset_0_1px_2px_rgba(17,28,40,0.03)] focus:bg-white focus:border-[#111C28]/45"
                }`
          }
        />

        {value && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearInput}
            aria-label="Clear search query"
            className={
              isDesktop
                ? `absolute right-10 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                    isDark
                      ? "text-white/65 hover:text-white hover:bg-white/10"
                      : "text-black/50 hover:text-black hover:bg-black/8"
                  }`
                : `absolute right-10 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    isDark
                      ? "text-white/65 hover:text-white hover:bg-white/10"
                      : "text-black/50 hover:text-black hover:bg-black/8"
                  }`
            }
          >
            <X size={isDesktop ? 13 : 12} strokeWidth={1.8} />
          </button>
        )}

        <button
          type="submit"
          aria-label="Submit search"
          className={
            isDesktop
              ? `absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                  isDark
                    ? "bg-white/15 text-white hover:bg-white hover:text-black"
                    : "bg-[#111C28]/[0.07] text-[#111C28]/80 hover:bg-[#111C28] hover:text-white"
                }`
              : `absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  isDark
                    ? "bg-white/15 text-white hover:bg-white hover:text-black"
                    : "bg-[#111C28]/[0.07] text-[#111C28]/80 hover:bg-[#111C28] hover:text-white"
                }`
          }
        >
          {showLoading ? (
            <Loader2
              size={isDesktop ? 14 : 13}
              strokeWidth={2}
              className="animate-spin"
            />
          ) : (
            <Search size={isDesktop ? 15 : 14} strokeWidth={1.85} />
          )}
        </button>
      </form>

      {/* Overlay Dropdown (zero layout shift) */}
      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className={`absolute left-0 right-0 top-[calc(100%+8px)] md:top-[calc(100%+10px)] rounded-2xl backdrop-blur-xl overflow-hidden max-h-[min(68svh,480px)] overflow-y-auto overscroll-contain ${panelClasses}`}
        >
          {/* EMPTY INPUT STATE: Recent Searches + Category Shortcuts */}
          {!trimmedQuery && (
            <div className="p-2.5 sm:p-3 space-y-3">
              <div>
                <div className="flex items-center justify-between px-2 pb-1.5">
                  <span
                    className={`text-[10.5px] font-semibold uppercase tracking-[0.12em] ${mutedText}`}
                  >
                    Recent Searches
                  </span>
                  {recentSearches.length > 0 && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setRecentSearches(clearRecentSearches())}
                      className={`text-[11px] font-medium transition-colors cursor-pointer ${
                        isDark
                          ? "text-white/55 hover:text-white"
                          : "text-[#111C28]/55 hover:text-[#111C28]"
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {recentSearches.length > 0 ? (
                  <ul className="space-y-0.5 list-none m-0 p-0">
                    {recentSearches.map((recentTerm, idx) => {
                      const entryIdx = optionCursor++;
                      const isActive = highlightedIndex === entryIdx;
                      const optionId = `${listboxId}-recent-${idx}`;
                      return (
                        <li
                          key={recentTerm}
                          id={optionId}
                          role="option"
                          aria-selected={isActive}
                          data-search-option-index={entryIdx}
                          className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors ${
                            isActive ? activeItemBg : hoverItemBg
                          }`}
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setHighlightedIndex(entryIdx)}
                            onClick={() => {
                              onChange(recentTerm);
                              navigateAndClose(
                                `/search?q=${encodeURIComponent(recentTerm)}`,
                                recentTerm
                              );
                            }}
                            className="flex flex-1 items-center gap-2.5 text-left min-w-0 cursor-pointer"
                          >
                            <Clock
                              size={14}
                              strokeWidth={1.75}
                              className={`shrink-0 ${mutedText}`}
                            />
                            <span className="text-[13px] font-medium truncate">
                              {recentTerm}
                            </span>
                          </button>

                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setRecentSearches(removeRecentSearch(recentTerm));
                            }}
                            aria-label={`Remove ${recentTerm} from recent searches`}
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isDark
                                ? "text-white/40 hover:text-white hover:bg-white/10"
                                : "text-[#111C28]/35 hover:text-[#111C28] hover:bg-black/8"
                            }`}
                          >
                            <X size={12} strokeWidth={1.8} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={`px-2 py-1.5 text-[12px] ${mutedText}`}>
                    Your recent searches will appear here.
                  </p>
                )}
              </div>

              <div className={`pt-2.5 border-t ${subtleBorder}`}>
                <span
                  className={`block px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] ${mutedText}`}
                >
                  Browse Categories
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {SEARCH_CATEGORIES.map((cat) => {
                    const entryIdx = optionCursor++;
                    const isActive = highlightedIndex === entryIdx;
                    const optionId = `${listboxId}-${cat.id}`;
                    return (
                      <button
                        key={cat.id}
                        id={optionId}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-search-option-index={entryIdx}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setHighlightedIndex(entryIdx)}
                        onClick={() => navigateAndClose(cat.href)}
                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isActive
                            ? activeItemBg
                            : isDark
                            ? "bg-white/[0.04] hover:bg-white/[0.09]"
                            : "bg-[#F5F7FA] hover:bg-[#EAEFF5]"
                        }`}
                      >
                        <span className="text-[12.5px] font-medium truncate">
                          {cat.label}
                        </span>
                        <ArrowUpRight
                          size={13}
                          strokeWidth={1.8}
                          className={`shrink-0 ${mutedText}`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* LOADING STATE */}
          {showLoading && (
            <div className="p-3 space-y-2.5" aria-live="polite">
              <div className="flex items-center justify-between px-1.5">
                <span
                  className={`text-[10.5px] font-semibold uppercase tracking-[0.12em] ${mutedText}`}
                >
                  Searching catalogue
                </span>
                <Loader2
                  size={13}
                  className={`animate-spin ${mutedText}`}
                  aria-hidden="true"
                />
              </div>
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-xl px-2 py-2 ${
                    isDark ? "bg-white/[0.04]" : "bg-black/[0.03]"
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl shrink-0 animate-pulse ${
                      isDark ? "bg-white/10" : "bg-black/8"
                    }`}
                  />
                  <div className="flex-1 space-y-1.5">
                    <div
                      className={`h-3 w-2/3 rounded animate-pulse ${
                        isDark ? "bg-white/12" : "bg-black/10"
                      }`}
                    />
                    <div
                      className={`h-2.5 w-1/3 rounded animate-pulse ${
                        isDark ? "bg-white/8" : "bg-black/6"
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* NO RESULTS STATE */}
          {showNoResults && (
            <div className="p-4 sm:p-5 text-center space-y-3">
              <div className="space-y-1">
                <p className="text-[13.5px] font-semibold">
                  No results for &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className={`text-[12px] ${mutedText}`}>
                  Try another model, brand, or browse a category below.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {SEARCH_CATEGORIES.slice(0, 4).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => navigateAndClose(cat.href)}
                    className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium border transition-colors cursor-pointer ${
                      isDark
                        ? "border-white/18 hover:bg-white hover:text-black"
                        : "border-black/15 hover:bg-[#111C28] hover:text-white"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleClearInput}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                    isDark
                      ? "text-white/70 hover:text-white hover:bg-white/10"
                      : "text-[#111C28]/70 hover:text-[#111C28] hover:bg-black/6"
                  }`}
                >
                  Clear search
                </button>
              </div>
            </div>
          )}

          {/* POPULATED SUGGESTIONS STATE */}
          {trimmedQuery &&
            !showLoading &&
            cachedResult &&
            (matchingCategories.length > 0 || products.length > 0) && (
              <div className="p-2 sm:p-2.5 space-y-2">
                {/* Category Suggestions */}
                {matchingCategories.length > 0 && (
                  <div>
                    <span
                      className={`block px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] ${mutedText}`}
                    >
                      Categories
                    </span>
                    <div className="space-y-0.5">
                      {matchingCategories.map((cat) => {
                        const entryIdx = optionCursor++;
                        const isActive = highlightedIndex === entryIdx;
                        const optionId = `${listboxId}-${cat.id}`;
                        return (
                          <button
                            key={cat.id}
                            id={optionId}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            data-search-option-index={entryIdx}
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setHighlightedIndex(entryIdx)}
                            onClick={() =>
                              navigateAndClose(cat.href, trimmedQuery)
                            }
                            className={`w-full flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              isActive ? activeItemBg : hoverItemBg
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  isDark
                                    ? "bg-white/[0.08] text-white/80"
                                    : "bg-[#F3F5F8] text-[#111C28]/75"
                                }`}
                              >
                                <FolderSearch size={15} strokeWidth={1.75} />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold leading-tight truncate">
                                  {cat.label}
                                </p>
                                <p
                                  className={`text-[11px] leading-snug truncate ${mutedText}`}
                                >
                                  {cat.subtitle}
                                </p>
                              </div>
                            </div>
                            <ArrowUpRight
                              size={14}
                              strokeWidth={1.8}
                              className={`shrink-0 ${mutedText}`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Product Suggestions */}
                {products.length > 0 && (
                  <div
                    className={
                      matchingCategories.length > 0
                        ? `pt-2 border-t ${subtleBorder}`
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between px-2 pb-1">
                      <span
                        className={`text-[10.5px] font-semibold uppercase tracking-[0.12em] ${mutedText}`}
                      >
                        Products
                      </span>
                      <span className={`text-[11px] tabular-nums ${mutedText}`}>
                        {totalMatched} found
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      {products.map((product) => {
                        const entryIdx = optionCursor++;
                        const isActive = highlightedIndex === entryIdx;
                        const optionId = `${listboxId}-prod-${product.id}`;
                        const staticProduct = PRODUCTS_BY_SLUG.get(product.slug);
                        const priceInr = Math.round(product.pricePaise / 100);
                        const compareInr =
                          product.compareAtPricePaise &&
                          product.compareAtPricePaise > product.pricePaise
                            ? Math.round(product.compareAtPricePaise / 100)
                            : null;
                        const categoryLabel = formatSearchCategory(
                          product.category,
                          product.specs.accessoryGroup
                        );

                        return (
                          <button
                            key={product.id}
                            id={optionId}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            data-search-option-index={entryIdx}
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setHighlightedIndex(entryIdx)}
                            onClick={() =>
                              navigateAndClose(
                                `/products/${product.slug}`,
                                trimmedQuery
                              )
                            }
                            className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 min-h-[44px] text-left transition-colors cursor-pointer ${
                              isActive ? activeItemBg : hoverItemBg
                            }`}
                          >
                            {/* Compact Thumbnail Container */}
                            <div
                              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden flex items-center justify-center p-1.5 shrink-0 ${
                                isDark
                                  ? "bg-white/[0.08] text-white/85"
                                  : "bg-[#F4F6F9] text-[#111C28]"
                              }`}
                            >
                              {staticProduct ? (
                                <AccessoryArtwork
                                  product={staticProduct}
                                  className="max-h-full max-w-full w-auto h-auto"
                                />
                              ) : product.images[0] ? (
                                <Image
                                  src={product.images[0]}
                                  alt={`${product.brand} ${product.name}`}
                                  width={48}
                                  height={48}
                                  sizes="48px"
                                  quality={75}
                                  loading="lazy"
                                  className="max-h-full max-w-full w-auto h-auto object-contain"
                                />
                              ) : (
                                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
                                  {product.brand.slice(0, 2)}
                                </span>
                              )}
                            </div>

                            {/* Name, Brand & Category */}
                            <div className="flex-1 min-w-0">
                              <p
                                className={`text-[10.5px] font-semibold uppercase tracking-[0.08em] leading-tight truncate ${mutedText}`}
                              >
                                {product.brand} · {categoryLabel}
                              </p>
                              <p className="text-[13px] sm:text-[13.5px] font-semibold leading-snug truncate mt-0.5">
                                {product.name}
                              </p>
                            </div>

                            {/* Price */}
                            <div className="text-right shrink-0 pl-1">
                              <p className="text-[13px] font-semibold tabular-nums leading-tight">
                                {formatINR(priceInr)}
                              </p>
                              {compareInr && (
                                <p
                                  className={`text-[11px] tabular-nums line-through leading-tight ${mutedText}`}
                                >
                                  {formatINR(compareInr)}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* View All Results Row */}
                {products.length > 0 && (
                  <div className={`pt-1.5 border-t ${subtleBorder}`}>
                    {(() => {
                      const entryIdx = optionCursor++;
                      const isActive = highlightedIndex === entryIdx;
                      const optionId = `${listboxId}-view-all`;
                      return (
                        <button
                          id={optionId}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          data-search-option-index={entryIdx}
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setHighlightedIndex(entryIdx)}
                          onClick={() =>
                            navigateAndClose(
                              `/search?q=${encodeURIComponent(trimmedQuery)}`,
                              trimmedQuery
                            )
                          }
                          className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                            isActive ? activeItemBg : hoverItemBg
                          }`}
                        >
                          <span className="truncate">
                            View all {totalMatched}{" "}
                            {totalMatched === 1 ? "result" : "results"} for
                            &ldquo;{trimmedQuery}&rdquo;
                          </span>
                          <ArrowUpRight
                            size={14}
                            strokeWidth={1.85}
                            className="shrink-0"
                          />
                        </button>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
