"use client";

import React, { useEffect } from "react";
import { Ruler, X } from "lucide-react";
import { Product } from "@/data/products";
import {
  MEASURING_STEPS,
  ProductSizeOptionState,
  getVerifiedBrandChart,
} from "@/lib/shoeFitFinder";

interface ShoeSizeGuideModalProps {
  open: boolean;
  product: Product;
  sizeOptions: ProductSizeOptionState[];
  onClose: () => void;
  onOpenFitFinder: () => void;
}

export function ShoeSizeGuideModal({
  open,
  product,
  sizeOptions,
  onClose,
  onOpenFitFinder,
}: ShoeSizeGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const chart = getVerifiedBrandChart(product.brand);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.brand} shoe size guide`}
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[28px] border border-white/20 bg-[#0d0d0d] text-white p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <p className="type-label text-white/55 inline-flex items-center gap-1.5 mb-1.5">
              <Ruler size={13} />
              <span>{product.brand} FOOTWEAR SIZE GUIDE</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold text-white">
              {product.name} — Size Chart &amp; Fit Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="h-9 w-9 rounded-full border border-white/20 flex items-center justify-center text-white/80 hover:bg-white hover:text-black transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {chart ? (
          <div className="space-y-3">
            <p className="text-xs text-white/65">{chart.sourceNote}</p>

            {/* Responsive Table */}
            <div className="rounded-2xl border border-white/15 overflow-hidden">
              <div className="grid grid-cols-3 bg-white/[0.06] px-4 py-2.5 text-[11px] font-mono uppercase tracking-[0.08em] text-white/65">
                <span>{chart.brand} UK Size</span>
                <span>Foot Length (CM)</span>
                <span className="text-right">Model Stock</span>
              </div>
              <div className="divide-y divide-white/10">
                {chart.rows.map((row) => {
                  const modelSize = sizeOptions.find(
                    (s) => s.label.toLowerCase() === row.uk.toLowerCase()
                  );
                  return (
                    <div
                      key={row.uk}
                      className="grid grid-cols-3 px-4 py-2.5 text-xs font-mono items-center"
                    >
                      <span className="text-white font-semibold">{row.uk}</span>
                      <span className="text-white/80">{row.cm.toFixed(1)} cm</span>
                      <span
                        className={`text-right ${
                          !modelSize
                            ? "text-white/35"
                            : modelSize.inStock
                            ? "text-emerald-400"
                            : "text-red-300"
                        }`}
                      >
                        {!modelSize
                          ? "Not Stocked"
                          : modelSize.inStock
                          ? "In Stock"
                          : "Out of Stock"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/15 bg-white/[0.03] p-5 text-sm text-white/75">
            Verified CM conversion chart data is not yet configured for{" "}
            <strong>{product.brand}</strong>. Only model-listed size labels can
            be selected below.
          </div>
        )}

        {/* Measurement Instructions */}
        <div className="space-y-2.5 rounded-2xl border border-white/15 bg-white/[0.03] p-5">
          <p className="type-label text-white/75">How to Measure Foot Length</p>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-white/70 leading-relaxed">
            {MEASURING_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        {/* Verified Fit Notes */}
        <div className="space-y-1.5 text-xs text-white/65">
          <p className="type-label text-white/55">Verified Model &amp; Fit Notes</p>
          <p>
            Profile: <strong className="text-white">{product.specs.balance}</strong>{" "}
            · Sole/Chassis:{" "}
            <strong className="text-white">{product.specs.flex}</strong> · Weight:{" "}
            <strong className="text-white">{product.specs.weight}</strong>
          </p>
          {chart && <p>{chart.widthSupportNote}</p>}
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFitFinder();
            }}
            className="btn-solid-white px-6 py-3 type-label"
          >
            Find My Shoe Size →
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-full border border-white/25 text-white/80 hover:text-white type-label"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
