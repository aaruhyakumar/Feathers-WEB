"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Sparkles, X } from "lucide-react";
import { MOTION } from "@/config/site";
import { type Product } from "@/data/products";
import { type FilterableProduct } from "@/lib/collectionFilter";
import { MAX_COMPARE_ITEMS } from "@/lib/compareSpecs";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { ComparisonMatrix } from "@/components/ComparisonMatrix";

interface CollectionCompareModalProps {
  open: boolean;
  items: FilterableProduct[];
  compareSlugs?: string[];
  unavailableSlugs?: string[];
  catalogProducts: Product[];
  catalogStatus?: "idle" | "loading" | "ready" | "error";
  onRetryCatalog?: () => void;
  onClose: () => void;
  onRemove: (slug: string) => void;
  onClear: () => void;
}

export function CollectionCompareModal({
  open,
  items,
  compareSlugs,
  unavailableSlugs = [],
  catalogProducts,
  catalogStatus = "ready",
  onRetryCatalog = () => {},
  onClose,
  onRemove,
  onClear,
}: CollectionCompareModalProps) {
  const { reducedMotion } = useMotionContext();
  const [highlightDiffs, setHighlightDiffs] = useState(true);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const prevFocusedRef = useRef<HTMLElement | null>(null);

  const effectiveSlugs =
    compareSlugs ?? items.map((item) => item.slug);
  const shareItemsQuery = encodeURIComponent(effectiveSlugs.join(","));

  useEffect(() => {
    if (!open) return;

    prevFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.cancelAnimationFrame(raf);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener("keydown", onKeyDown);
      prevFocusedRef.current?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-modal-heading"
          data-lenis-prevent
          className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-6 overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.68 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.micro,
              ease: MOTION.easeMotion,
            }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B131C]"
          />

          <motion.div
            initial={
              reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }
            }
            transition={{
              duration: reducedMotion ? 0.05 : 0.25,
              ease: MOTION.easeMotion,
            }}
            className="relative z-10 w-full max-w-[1220px] max-h-[90vh] bg-white text-[#111C28] border border-[#111C28]/14 rounded-2xl shadow-[0_24px_60px_rgba(11,19,28,0.22)] overflow-hidden flex flex-col"
          >
            {/* Header (Non-shrinking so controls stay pinned while scrolling) */}
            <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-[#111C28]/10 bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="compare-modal-heading"
                  className="text-[19px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#111C28]"
                  style={{
                    fontFamily:
                      'var(--font-inter-tight), "Inter Tight", sans-serif',
                  }}
                >
                  Compare products
                </h2>
                <p className="text-[12px] text-[#475569]">
                  {effectiveSlugs.length} of {MAX_COMPARE_ITEMS} products selected
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {effectiveSlugs.length >= 2 && (
                  <button
                    type="button"
                    aria-pressed={highlightDiffs}
                    onClick={() => setHighlightDiffs((v) => !v)}
                    className={`h-9 px-3.5 rounded-full border text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      highlightDiffs
                        ? "bg-[#162332] text-white border-[#162332]"
                        : "bg-white text-[#475569] border-[#111C28]/18 hover:border-[#111C28] hover:text-[#111C28]"
                    }`}
                  >
                    {highlightDiffs ? (
                      <Check size={13} aria-hidden="true" />
                    ) : (
                      <Sparkles size={13} aria-hidden="true" />
                    )}
                    <span>Highlight differences</span>
                  </button>
                )}

                {effectiveSlugs.length > 0 && (
                  <TransitionLink
                    href={
                      shareItemsQuery
                        ? `/compare?items=${shareItemsQuery}`
                        : "/compare"
                    }
                    onClick={onClose}
                    className="h-9 px-3.5 rounded-full border border-[#111C28]/18 bg-white text-[#111C28] hover:border-[#111C28] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Open full comparison</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </TransitionLink>
                )}

                {effectiveSlugs.length > 0 && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="h-9 px-3.5 rounded-full border border-[#111C28]/15 bg-white text-[#475569] hover:text-[#111C28] hover:border-[#111C28] text-[12px] font-medium transition-colors cursor-pointer"
                  >
                    Clear all
                  </button>
                )}

                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close comparison modal"
                  className="w-10 h-10 rounded-full border border-[#111C28]/15 bg-white text-[#111C28] flex items-center justify-center hover:bg-[#162332] hover:text-white hover:border-[#162332] transition-colors cursor-pointer"
                >
                  <X size={17} strokeWidth={1.9} />
                </button>
              </div>
            </div>

            {/* Scrollable Body (flex-1 + min-h-0 + overflow-y-auto prevents flex clipping & scroll traps) */}
            <div
              data-lenis-prevent
              tabIndex={0}
              aria-label="Comparison details scrollable region"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 focus:outline-none"
              style={{
                WebkitOverflowScrolling: "touch",
                touchAction: "pan-y pan-x",
              }}
            >
              {effectiveSlugs.length === 0 ? (
                <div className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] py-14 px-6 text-center space-y-2.5">
                  <p className="text-[18px] font-bold text-[#111C28]">
                    No products selected
                  </p>
                  <p className="text-[13.5px] text-[#475569] max-w-md mx-auto">
                    Select &ldquo;Compare&rdquo; on up to four badminton products
                    across categories to review specs side by side.
                  </p>
                </div>
              ) : (
                <ComparisonMatrix
                  compareSlugs={effectiveSlugs}
                  items={items}
                  unavailableSlugs={unavailableSlugs}
                  catalogProducts={catalogProducts}
                  catalogStatus={catalogStatus}
                  onRetryCatalog={onRetryCatalog}
                  onRemove={onRemove}
                  highlightDiffs={highlightDiffs}
                  onCloseContainer={onClose}
                  variant="modal"
                />
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
