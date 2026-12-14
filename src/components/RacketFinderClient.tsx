"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GitCompareArrows,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { MOTION } from "@/config/site";
import { PRODUCTS, Product, formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { CollectionCompareModal } from "@/components/CollectionCompareModal";
import {
  FilterableProduct,
  mapStaticProductToFilterable,
} from "@/lib/collectionFilter";
import {
  BUDGET_BRACKETS,
  BalanceAnswer,
  BudgetId,
  FINDER_QUESTIONS,
  FinderAnswers,
  FlexAnswer,
  PlayingLevelAnswer,
  PlayingStyleAnswer,
  recommendRackets,
} from "@/lib/racketFinder";

const COMPARE_STORAGE_KEY = "feathers_compare_v1";

const STATIC_RACQUETS: FilterableProduct[] = PRODUCTS.filter(
  (p) => p.category === "racquets"
).map(mapStaticProductToFilterable);

const QUESTION_STEPS = [
  FINDER_QUESTIONS.level,
  FINDER_QUESTIONS.style,
  FINDER_QUESTIONS.balance,
  FINDER_QUESTIONS.flex,
  FINDER_QUESTIONS.budget,
] as const;

export function RacketFinderClient() {
  const { reducedMotion, addToBag } = useMotionContext();

  const [racquetsPool, setRacquetsPool] =
    useState<FilterableProduct[]>(STATIC_RACQUETS);
  const [liveSynced, setLiveSynced] = useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [answers, setAnswers] = useState<FinderAnswers>({});
  const [addedSlug, setAddedSlug] = useState<string | null>(null);

  // Synced comparison state (shared with CollectionClient)
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCompareSlugs(parsed.slice(0, 4));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(compareSlugs)
      );
    } catch {
      // ignore storage errors
    }
  }, [compareSlugs]);

  useEffect(() => {
    let active = true;
    fetch("/api/products?category=racquets")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.products || !Array.isArray(json.products)) return;
        const dbRacquets = (json.products as FilterableProduct[]).filter(
          (p) => p.category === "racquets"
        );
        if (dbRacquets.length > 0) {
          setRacquetsPool(dbRacquets);
          setLiveSynced(true);
        }
      })
      .catch(() => {
        // Static catalog pool remains active cleanly if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const currentQuestion = QUESTION_STEPS[stepIndex];
  const currentValue = answers[currentQuestion.key];
  const progressPct = showResults
    ? 100
    : Math.round(((stepIndex + 1) / QUESTION_STEPS.length) * 100);

  const handleSelectOption = (value: string) => {
    const key = currentQuestion.key;
    const nextAnswers: FinderAnswers = {
      ...answers,
      ...(key === "level" ? { level: value as PlayingLevelAnswer } : {}),
      ...(key === "style" ? { style: value as PlayingStyleAnswer } : {}),
      ...(key === "balance" ? { balance: value as BalanceAnswer } : {}),
      ...(key === "flex" ? { flex: value as FlexAnswer } : {}),
      ...(key === "budget" ? { budget: value as BudgetId } : {}),
    };
    setAnswers(nextAnswers);

    if (stepIndex < QUESTION_STEPS.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      setShowResults(true);
    }
  };

  const handlePrev = () => {
    if (showResults) {
      setShowResults(false);
      setStepIndex(QUESTION_STEPS.length - 1);
      return;
    }
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
    }
  };

  const handleNext = () => {
    if (!currentValue) return;
    if (stepIndex < QUESTION_STEPS.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      setShowResults(true);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setStepIndex(0);
    setShowResults(false);
  };

  const result = useMemo(
    () => recommendRackets(racquetsPool, answers),
    [racquetsPool, answers]
  );

  const toggleCompare = (slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const compareItems = useMemo(() => {
    const staticAll = PRODUCTS.map(mapStaticProductToFilterable);
    return compareSlugs
      .map(
        (slug) =>
          racquetsPool.find((p) => p.slug === slug) ??
          staticAll.find((p) => p.slug === slug)
      )
      .filter((item): item is FilterableProduct => Boolean(item));
  }, [compareSlugs, racquetsPool]);

  const handleAddRecommendedToBag = (product: FilterableProduct) => {
    if (!product.inStock || product.totalAvailable <= 0) return;
    const chosenVariant =
      product.variants.find((v) => v.inStock && v.availableOnline > 0) ??
      product.variants[0];
    const staticProd = getProductBySlug(product.slug);

    addToBag({
      slug: product.slug,
      sku: chosenVariant?.sku,
      name: product.name,
      brand: product.brand,
      price: Math.round(
        (chosenVariant?.pricePaise ?? product.pricePaise) / 100
      ),
      image: product.images[0] ?? staticProd?.front ?? "",
      size: chosenVariant?.sizeLabel ?? staticProd?.sizes[0]?.label ?? "4U / G5",
      colour:
        chosenVariant?.colourName ??
        staticProd?.colours[0]?.name ??
        "Standard",
      quantity: 1,
    });

    setAddedSlug(product.slug);
    window.setTimeout(() => {
      setAddedSlug((curr) => (curr === product.slug ? null : curr));
    }, 1800);
  };

  const buildFallbackProductForArtwork = (
    item: FilterableProduct
  ): Product => {
    const existing = getProductBySlug(item.slug);
    if (existing) return existing;
    return {
      slug: item.slug,
      name: item.name,
      brand: item.brand,
      series: item.series,
      category: "racquets",
      price: Math.round(item.pricePaise / 100),
      front: item.images[0] ?? "",
      back: item.images[1] ?? item.images[0] ?? "",
      gallery: item.images,
      colours: [{ name: "Standard", hex: "#111111" }],
      sizes: [{ label: "4U / G5", inStock: item.inStock }],
      specs: {
        weight: item.specs.weight || "4U",
        balance: item.specs.balance || "Even Balance",
        flex: item.specs.flex || "Medium",
        level:
          item.specs.level === "Beginner" ||
          item.specs.level === "Intermediate" ||
          item.specs.level === "Advanced" ||
          item.specs.level === "Pro"
            ? item.specs.level
            : "Intermediate",
      },
      theme: "dark",
      badges: item.badges,
      inStock: item.inStock,
    };
  };

  const budgetLabel =
    BUDGET_BRACKETS.find((b) => b.id === answers.budget)?.label ?? "Any Budget";

  return (
    <div className="site-container">
      {/* Header Row */}
      <div className="border-b border-white/15 pb-8 mb-10 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5 mb-3">
            <Sparkles size={14} className="text-white/75" />
            <span className="type-label text-white/65">
              FEATHERS SMART RACKET FINDER ·{" "}
              {liveSynced ? "LIVE STORE INVENTORY" : "CATALOG ENGINE"}
            </span>
          </div>
          <h1 className="type-heading text-white">
            Find Your Perfect Racket.
          </h1>
          <p className="type-body text-white/65 mt-3">
            Answer five court-focused questions to get transparent, spec-matched
            recommendations from our live racquet inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {compareItems.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-5 py-3 rounded-full border border-white/30 bg-white/10 text-white hover:bg-white hover:text-black transition-colors type-label inline-flex items-center gap-2"
            >
              <GitCompareArrows size={14} />
              <span>Compare ({compareItems.length})</span>
            </button>
          )}
          <TransitionLink
            href="/collections/racquets"
            className="px-6 py-3 rounded-full border border-white/25 text-white/85 hover:border-white hover:text-white transition-colors type-label"
          >
            Browse All Racquets
          </TransitionLink>
        </div>
      </div>

      {/* Progress Indicator + Answered Summary Strip */}
      <div className="mb-10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono uppercase tracking-[0.1em]">
          <span className="text-white/70">
            {showResults
              ? "Recommendations Ready · 5 / 5 Complete"
              : `Question ${stepIndex + 1} of ${QUESTION_STEPS.length}`}
          </span>
          <span className="text-white/55">{progressPct}%</span>
        </div>

        <div
          className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-white transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Clickable Question Pills so users can jump back cleanly */}
        <div className="flex flex-wrap gap-2 pt-1">
          {QUESTION_STEPS.map((q, idx) => {
            const val = answers[q.key];
            const displayVal =
              q.key === "budget" && val
                ? BUDGET_BRACKETS.find((b) => b.id === val)?.label ?? val
                : val;
            const isCurrent = !showResults && idx === stepIndex;
            const isAccessible = Boolean(val) || idx <= stepIndex;

            return (
              <button
                key={q.key}
                type="button"
                disabled={!isAccessible}
                onClick={() => {
                  setShowResults(false);
                  setStepIndex(idx);
                }}
                className={`px-3.5 py-1.5 rounded-full border text-[11px] font-mono uppercase tracking-[0.06em] transition-colors ${
                  isCurrent
                    ? "bg-white text-black border-white"
                    : displayVal
                    ? "bg-white/10 text-white border-white/25 hover:border-white"
                    : "bg-transparent text-white/35 border-white/10 cursor-not-allowed"
                }`}
              >
                {idx + 1}. {displayVal ? displayVal : q.key}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content: Questionnaire Steps OR Results */}
      <AnimatePresence mode="wait">
        {!showResults ? (
          <motion.div
            key={`q-${currentQuestion.key}`}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -10 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.micro,
              ease: MOTION.easeMotion,
            }}
            className="rounded-[28px] border border-white/15 bg-[#101010] p-6 sm:p-10 lg:p-12"
          >
            <div className="max-w-2xl mb-8">
              <p className="type-label text-white/50 mb-3">
                Step 0{currentQuestion.step} / 05
              </p>
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
                {currentQuestion.prompt}
              </h2>
              <p className="text-sm sm:text-base text-white/60 mt-2.5">
                {currentQuestion.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentQuestion.options.map((opt) => {
                const isSelected = currentValue === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectOption(opt.value)}
                    className={`group text-left rounded-2xl border p-5 sm:p-6 transition-all flex items-start justify-between gap-4 ${
                      isSelected
                        ? "bg-white text-black border-white shadow-[0_12px_32px_rgba(255,255,255,0.12)]"
                        : "bg-[#151515] text-white border-white/15 hover:border-white/60 hover:bg-[#1a1a1a]"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="text-lg font-semibold tracking-tight">
                        {opt.label}
                      </div>
                      <p
                        className={`text-xs sm:text-sm leading-relaxed ${
                          isSelected ? "text-black/75" : "text-white/60"
                        }`}
                      >
                        {opt.hint}
                      </p>
                    </div>
                    <span
                      className={`h-7 w-7 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        isSelected
                          ? "bg-black text-white border-black"
                          : "border-white/25 text-white/50 group-hover:border-white group-hover:text-white"
                      }`}
                    >
                      {isSelected ? (
                        <Check size={14} strokeWidth={2.5} />
                      ) : (
                        <ArrowRight size={14} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Step Footer Controls */}
            <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={handlePrev}
                  className="px-5 py-2.5 rounded-full border border-white/20 text-white/85 hover:border-white hover:text-white transition-colors type-label inline-flex items-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ArrowLeft size={14} />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2.5 rounded-full text-white/55 hover:text-white transition-colors type-label inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              </div>

              <button
                type="button"
                disabled={!currentValue}
                onClick={handleNext}
                className="btn-solid-white px-6 py-3 type-label inline-flex items-center gap-2 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <span>
                  {stepIndex === QUESTION_STEPS.length - 1
                    ? "See Recommendations"
                    : "Next Question"}
                </span>
                <ArrowRight size={14} />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="results-view"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -10 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.micro,
              ease: MOTION.easeMotion,
            }}
            className="space-y-8"
          >
            {/* Results Header & Chosen Profile */}
            <div className="rounded-[24px] border border-white/15 bg-[#101010] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-5">
              <div className="space-y-2">
                <p className="type-label text-white/55">
                  Your Player Profile · {result.totalBudgetMatches}{" "}
                  {result.totalBudgetMatches === 1 ? "racquet" : "racquets"} in{" "}
                  {budgetLabel}
                </p>
                <div className="flex flex-wrap gap-2 text-xs font-mono text-white/90">
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                    Level: {answers.level}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                    Style: {answers.style}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                    Balance: {answers.balance}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                    Flex: {answers.flex}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                    Budget: {budgetLabel}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="px-5 py-2.5 rounded-full border border-white/25 text-white hover:bg-white hover:text-black transition-colors type-label inline-flex items-center gap-2"
                >
                  <SlidersHorizontal size={13} />
                  <span>Edit Answers</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-5 py-2.5 rounded-full border border-white/15 text-white/75 hover:border-white hover:text-white transition-colors type-label inline-flex items-center gap-2"
                >
                  <RotateCcw size={13} />
                  <span>Retake Finder</span>
                </button>
              </div>
            </div>

            {/* Recommendations Grid OR Empty Budget Adjustment State */}
            {result.recommendations.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {result.recommendations.map((rec, idx) => {
                  const p = rec.product;
                  const artworkProduct = buildFallbackProductForArtwork(p);
                  const priceInr = Math.round(p.pricePaise / 100);
                  const compareInr =
                    p.compareAtPricePaise && p.compareAtPricePaise > p.pricePaise
                      ? Math.round(p.compareAtPricePaise / 100)
                      : null;
                  const isCompared = compareSlugs.includes(p.slug);
                  const isOutOfStock = !p.inStock || p.totalAvailable <= 0;
                  const isAdded = addedSlug === p.slug;

                  return (
                    <article
                      key={p.slug}
                      className={`rounded-[28px] border flex flex-col justify-between overflow-hidden ${
                        idx === 0
                          ? "border-white bg-[#131313]"
                          : "border-white/15 bg-[#0f0f0f]"
                      }`}
                    >
                      <div>
                        {/* Match Banner */}
                        <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.1em] ${
                                idx === 0
                                  ? "bg-white text-black font-semibold"
                                  : "bg-white/15 text-white"
                              }`}
                            >
                              #{idx + 1} · {rec.matchLabel}
                            </span>
                            <span className="text-xs font-mono text-white/70">
                              {rec.matchScore}% Fit
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-mono uppercase tracking-[0.08em] ${
                              isOutOfStock
                                ? "text-red-300"
                                : "text-emerald-400"
                            }`}
                          >
                            {isOutOfStock
                              ? "Out of Stock"
                              : `${p.totalAvailable} Online`}
                          </span>
                        </div>

                        {/* Product Studio Stage */}
                        <TransitionLink
                          href={`/products/${p.slug}`}
                          className="block relative h-64 p-6 bg-gradient-to-b from-white/[0.04] to-transparent flex items-center justify-center group"
                        >
                          <AccessoryArtwork
                            product={artworkProduct}
                            className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                          />
                        </TransitionLink>

                        {/* Core Identity & Price */}
                        <div className="px-6 pb-5 space-y-4">
                          <div>
                            <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-white/50">
                              {p.brand} · {p.series}
                            </p>
                            <h3 className="text-xl font-semibold text-white mt-1">
                              <TransitionLink
                                href={`/products/${p.slug}`}
                                className="hover:underline underline-offset-4"
                              >
                                {p.name}
                              </TransitionLink>
                            </h3>
                            <div className="flex items-baseline gap-2.5 mt-2">
                              <span className="text-2xl font-semibold text-white">
                                {formatINR(priceInr)}
                              </span>
                              {compareInr && (
                                <span className="text-sm text-white/40 line-through">
                                  {formatINR(compareInr)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Key Technical Specs */}
                          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-white/10 bg-black/40 p-3.5 text-xs">
                            <div>
                              <span className="block text-[10px] font-mono uppercase text-white/45">
                                Weight
                              </span>
                              <span className="text-white font-medium">
                                {p.specs.weight}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] font-mono uppercase text-white/45">
                                Balance
                              </span>
                              <span className="text-white font-medium">
                                {p.specs.balance}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] font-mono uppercase text-white/45">
                                Flex
                              </span>
                              <span className="text-white font-medium">
                                {p.specs.flex}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] font-mono uppercase text-white/45">
                                Level / Style
                              </span>
                              <span className="text-white font-medium">
                                {p.specs.level}
                                {p.specs.playStyle ? ` · ${p.specs.playStyle}` : ""}
                              </span>
                            </div>
                          </div>

                          {/* Match Explanations */}
                          <div className="space-y-2">
                            <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-white/55">
                              Why It Fits You
                            </p>
                            <ul className="space-y-1.5 text-xs text-white/80 leading-relaxed">
                              {rec.reasons.map((reason) => (
                                <li key={reason} className="flex items-start gap-2">
                                  <Check
                                    size={13}
                                    className="mt-0.5 shrink-0 text-white"
                                  />
                                  <span>{reason}</span>
                                </li>
                              ))}
                            </ul>
                            {rec.tradeoffNote && (
                              <p className="text-[11px] text-amber-300/90 leading-relaxed pt-1">
                                Note: {rec.tradeoffNote}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Card Action Bar */}
                      <div className="px-6 pb-6 pt-4 border-t border-white/10 space-y-2.5">
                        <div className="flex gap-2.5">
                          <TransitionLink
                            href={`/products/${p.slug}`}
                            className="flex-1 py-3 px-4 rounded-full border border-white/30 text-white hover:bg-white hover:text-black transition-colors text-center type-label"
                          >
                            View Details
                          </TransitionLink>
                          <button
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => handleAddRecommendedToBag(p)}
                            className="btn-solid-white flex-1 py-3 px-4 type-label inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            {isOutOfStock ? (
                              <span>Out of Stock</span>
                            ) : isAdded ? (
                              <>
                                <Check size={13} />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag size={13} />
                                <span>Add to Bag</span>
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleCompare(p.slug)}
                          aria-pressed={isCompared}
                          className={`w-full py-2.5 px-4 rounded-full border text-[11px] font-mono uppercase tracking-[0.08em] inline-flex items-center justify-center gap-2 transition-colors ${
                            isCompared
                              ? "bg-white text-black border-white"
                              : "bg-transparent text-white/75 border-white/15 hover:border-white hover:text-white"
                          }`}
                        >
                          <GitCompareArrows size={13} />
                          <span>
                            {isCompared
                              ? "Selected for Compare"
                              : "Compare Racket"}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              /* Honest Empty-Match State */
              <div className="rounded-[28px] border border-white/15 bg-[#111111] p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
                <p className="type-label text-white/50">
                  0 Matching Racquets in {budgetLabel}
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                  No current store racquets sit within {budgetLabel}.
                </h2>
                <p className="text-sm sm:text-base text-white/70 leading-relaxed">
                  Our live catalogue currently carries tour and pro-spec Yonex
                  frames
                  {result.lowestPricedInStock
                    ? ` starting at ${formatINR(
                        result.lowestPricedInStock.priceInr
                      )} (${result.lowestPricedInStock.name})`
                    : ""}
                  . Adjust your budget below to view matched frames from live
                  inventory.
                </p>

                {result.suggestedAvailableBrackets.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    {result.suggestedAvailableBrackets.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, budget: b.id }))
                        }
                        className="btn-solid-white px-6 py-3 type-label"
                      >
                        Try {b.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowResults(false);
                      setStepIndex(4);
                    }}
                    className="type-label text-white/70 hover:text-white underline underline-offset-4"
                  >
                    Return to Budget Question
                  </button>
                </div>
              </div>
            )}

            {/* Shared Compare Floating Trigger Bar */}
            {compareItems.length >= 2 && (
              <div className="rounded-2xl border border-white/25 bg-white text-black px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs font-mono uppercase tracking-[0.08em]">
                  Comparing {compareItems.length} rackets side-by-side
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCompareSlugs([])}
                    className="type-label text-black/60 hover:text-black"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="btn-solid-black px-5 py-2.5 type-label"
                  >
                    Open Side-by-Side Comparison
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Existing Feathers Comparison Modal */}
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
