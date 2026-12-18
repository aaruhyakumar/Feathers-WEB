"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Footprints,
  Ruler,
  X,
} from "lucide-react";
import { Product } from "@/data/products";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import {
  FootWidthAnswer,
  MEASURING_STEPS,
  ProductSizeOptionState,
  ShoeFitPreferenceAnswer,
  getSupportedShoeBrands,
  recommendShoeSize,
} from "@/lib/shoeFitFinder";

interface ShoeFitFinderModalProps {
  open: boolean;
  product: Product;
  activeColourName: string;
  activeImage: string;
  sizeOptions: ProductSizeOptionState[];
  onClose: () => void;
  onSelectSize: (sizeLabel: string) => void;
}

const WIDTH_OPTIONS: Array<{ value: FootWidthAnswer; hint: string }> = [
  {
    value: "Narrow",
    hint: "Low-volume midfoot or slimmer forefoot profile.",
  },
  {
    value: "Regular",
    hint: "Balanced everyday width with standard toe splay.",
  },
  {
    value: "Wide",
    hint: "Broader forefoot across the ball of the foot.",
  },
  {
    value: "Not Sure",
    hint: "Use pure CM length conversion on the brand chart.",
  },
];

const FIT_OPTIONS: Array<{ value: ShoeFitPreferenceAnswer; hint: string }> = [
  {
    value: "Snug Fit",
    hint: "Minimal toe-box movement for locked-in footwork.",
  },
  {
    value: "Regular Fit",
    hint: "Standard court clearance in front of the toes.",
  },
  {
    value: "Comfortable Fit",
    hint: "Slightly roomier forefoot feel during long sessions.",
  },
];

export function ShoeFitFinderModal({
  open,
  product,
  activeColourName,
  activeImage,
  sizeOptions,
  onClose,
  onSelectSize,
}: ShoeFitFinderModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [footLengthInput, setFootLengthInput] = useState("26.5");
  const [width, setWidth] = useState<FootWidthAnswer>("Regular");
  const [fitPreference, setFitPreference] =
    useState<ShoeFitPreferenceAnswer>("Regular Fit");
  const [brand, setBrand] = useState(product.brand);
  const [prevProductBrand, setPrevProductBrand] = useState(product.brand);
  const [customBrandInput, setCustomBrandInput] = useState("");
  const [lengthError, setLengthError] = useState<string | null>(null);

  if (prevProductBrand !== product.brand) {
    setPrevProductBrand(product.brand);
    setBrand(product.brand);
    setCustomBrandInput("");
  }

  const brandChoices = useMemo(
    () => [...getSupportedShoeBrands(product.brand), "Other Brand"],
    [product.brand]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const parsedCm = Number.parseFloat(footLengthInput);
  const validCm =
    !Number.isNaN(parsedCm) && parsedCm >= 18 && parsedCm <= 34;

  const effectiveBrand =
    brand === "Other Brand"
      ? customBrandInput.trim() || "Unlisted Brand"
      : brand;

  const recommendation = useMemo(
    () =>
      recommendShoeSize(
        {
          footLengthCm: validCm ? parsedCm : 26.5,
          width,
          fitPreference,
          brand: effectiveBrand,
        },
        sizeOptions
      ),
    [validCm, parsedCm, width, fitPreference, effectiveBrand, sizeOptions]
  );

  if (!open) return null;

  const progressPct = step === 5 ? 100 : Math.round((step / 4) * 100);

  const goNext = () => {
    if (step === 1) {
      if (!validCm) {
        setLengthError("Enter a valid foot length between 18.0 cm and 34.0 cm.");
        return;
      }
      setLengthError(null);
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    }
  };

  const handleConfirmSize = (sizeLabel: string) => {
    onSelectSize(sizeLabel);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Find My Shoe Size Assistant"
      className="fixed inset-0 z-[125] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-[28px] border border-white/20 bg-[#0d0d0d] text-white p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <p className="type-label text-white/55 inline-flex items-center gap-1.5 mb-1.5">
              <Footprints size={13} />
              <span>SMART SHOE FIT FINDER</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold text-white">
              Find Your Size — {product.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shoe Fit Finder"
            className="h-9 w-9 rounded-full border border-white/20 flex items-center justify-center text-white/80 hover:bg-white hover:text-black transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.08em] text-white/60">
            <span>
              {step === 5
                ? "Recommendation Ready"
                : `Question ${step} of 4`}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { id: 1 as const, label: validCm ? `${parsedCm.toFixed(1)} cm` : "Length" },
              { id: 2 as const, label: width },
              { id: 3 as const, label: fitPreference },
              { id: 4 as const, label: effectiveBrand },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStep(pill.id)}
                className={`px-3 py-1 rounded-full border text-[10px] font-mono uppercase tracking-[0.06em] transition-colors ${
                  step === pill.id
                    ? "bg-white text-black border-white"
                    : "border-white/20 text-white/75 hover:border-white"
                }`}
              >
                {pill.id}. {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step 1: Foot Length in CM */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-white">
                What is your foot length?
              </h3>
              <p className="text-xs sm:text-sm text-white/65 mt-1">
                Enter your heel-to-toe measurement in centimetres (cm).
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="shoe-cm-input"
                className="type-label text-white/60 block"
              >
                Foot Length (CM)
              </label>
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-xs">
                  <Ruler
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45 pointer-events-none"
                  />
                  <input
                    id="shoe-cm-input"
                    type="number"
                    step="0.5"
                    min="18"
                    max="34"
                    inputMode="decimal"
                    value={footLengthInput}
                    onChange={(e) => {
                      setFootLengthInput(e.target.value);
                      setLengthError(null);
                    }}
                    className="w-full rounded-full border border-white/30 bg-white/[0.06] pl-10 pr-12 py-3 text-base font-mono text-white focus:outline-none focus:border-white"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono text-white/60">
                    cm
                  </span>
                </div>
              </div>
              {lengthError && (
                <p className="text-xs font-mono text-red-300 flex items-center gap-1.5">
                  <AlertCircle size={13} />
                  <span>{lengthError}</span>
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.03] p-4 space-y-2">
              <p className="type-label text-white/70">
                How to Measure Foot Length Correctly
              </p>
              <ol className="list-decimal pl-5 space-y-1 text-xs text-white/70 leading-relaxed">
                {MEASURING_STEPS.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {/* Step 2: Foot Width */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-white">
                What is your foot width?
              </h3>
              <p className="text-xs sm:text-sm text-white/65 mt-1">
                Helps tailor fit context around the toe box and midfoot.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WIDTH_OPTIONS.map((opt) => {
                const active = width === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setWidth(opt.value);
                      setStep(3);
                    }}
                    className={`text-left rounded-2xl border p-4 transition-colors ${
                      active
                        ? "bg-white text-black border-white"
                        : "bg-white/[0.03] text-white border-white/15 hover:border-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{opt.value}</span>
                      {active && <Check size={14} />}
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        active ? "text-black/70" : "text-white/60"
                      }`}
                    >
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Fit Preference */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-white">
                How do you prefer your shoes to fit?
              </h3>
              <p className="text-xs sm:text-sm text-white/65 mt-1">
                Guides clearance between your toes and the front edge during lunges.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {FIT_OPTIONS.map((opt) => {
                const active = fitPreference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFitPreference(opt.value);
                      setStep(4);
                    }}
                    className={`text-left rounded-2xl border p-4 transition-colors ${
                      active
                        ? "bg-white text-black border-white"
                        : "bg-white/[0.03] text-white border-white/15 hover:border-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{opt.value}</span>
                      {active && <Check size={14} />}
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        active ? "text-black/70" : "text-white/60"
                      }`}
                    >
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 4: Shoe Brand */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-white">
                Which shoe brand are you selecting?
              </h3>
              <p className="text-xs sm:text-sm text-white/65 mt-1">
                Conversions are strictly brand-specific rather than using a generic chart.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {brandChoices.map((b) => {
                const active = brand === b;
                const isShoeBrand =
                  b.toLowerCase() === product.brand.toLowerCase();
                return (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBrand(b)}
                    className={`text-left rounded-2xl border p-4 transition-colors ${
                      active
                        ? "bg-white text-black border-white"
                        : "bg-white/[0.03] text-white border-white/15 hover:border-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{b}</span>
                      {isShoeBrand && (
                        <span
                          className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${
                            active
                              ? "border-black/30 text-black"
                              : "border-white/25 text-white/70"
                          }`}
                        >
                          Current Shoe
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {brand === "Other Brand" && (
              <div className="space-y-1.5">
                <label className="type-label text-white/60 block">
                  Enter Brand Name
                </label>
                <input
                  type="text"
                  value={customBrandInput}
                  onChange={(e) => setCustomBrandInput(e.target.value)}
                  placeholder="e.g. Li-Ning, Victor, Asics"
                  className="w-full rounded-full border border-white/30 bg-white/[0.06] px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                />
              </div>
            )}
          </div>
        )}

        {/* Step 5: Results View */}
        {step === 5 && (
          <div className="space-y-5">
            {/* Result Summary Card */}
            <div className="rounded-2xl border border-white/20 bg-white/[0.04] p-5 flex flex-col sm:flex-row gap-5 items-center sm:items-start">
              <div className="w-28 h-28 rounded-2xl bg-white p-3 flex items-center justify-center shrink-0">
                <AccessoryArtwork
                  product={product}
                  activeFront={activeImage}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full bg-white text-black font-semibold">
                    {recommendation.status === "matched"
                      ? "Recommended Size"
                      : recommendation.status === "out_of_stock"
                      ? "Size Out of Stock"
                      : recommendation.status === "out_of_range"
                      ? "Out of Range"
                      : "Missing Size Chart"}
                  </span>
                  <span className="text-xs font-mono text-white/65">
                    {effectiveBrand} · {parsedCm.toFixed(1)} cm · {fitPreference}
                  </span>
                </div>

                {recommendation.recommendedUk ? (
                  <div>
                    <div className="text-3xl font-bold tracking-tight text-white">
                      {recommendation.recommendedUk}
                      {recommendation.recommendedChartCm !== null && (
                        <span className="text-base font-mono font-normal text-white/70 ml-2">
                          ({recommendation.recommendedChartCm.toFixed(1)} cm)
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs font-mono mt-1 ${
                        recommendation.isAvailableOnProduct
                          ? "text-emerald-400"
                          : "text-red-300"
                      }`}
                    >
                      {recommendation.isAvailableOnProduct
                        ? `Available online in ${activeColourName}`
                        : `Unavailable (Out of Stock) in ${activeColourName}`}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-amber-200 leading-relaxed">
                    {recommendation.missingReason}
                  </p>
                )}
              </div>
            </div>

            {/* Transparent Explanations */}
            <div className="space-y-2 text-xs text-white/80 leading-relaxed">
              {recommendation.reasons.map((reason) => (
                <p key={reason} className="flex items-start gap-2">
                  <Check size={13} className="mt-0.5 shrink-0 text-white" />
                  <span>{reason}</span>
                </p>
              ))}
              <p className="text-white/55">{recommendation.widthNote}</p>
            </div>

            {/* Verified Brand-Specific Size Chart */}
            {recommendation.chart && (
              <div className="space-y-2">
                <p className="type-label text-white/55">
                  {recommendation.chart.brand} Size Chart Reference
                </p>
                <div className="rounded-2xl border border-white/15 overflow-hidden max-h-48 overflow-y-auto">
                  <div className="grid grid-cols-3 bg-white/[0.06] px-4 py-2 text-[10px] font-mono uppercase tracking-[0.08em] text-white/60 sticky top-0">
                    <span>UK Size</span>
                    <span>CM</span>
                    <span className="text-right">Status</span>
                  </div>
                  <div className="divide-y divide-white/10">
                    {recommendation.chart.rows.map((row) => {
                      const isRec =
                        recommendation.recommendedUk?.toLowerCase() ===
                        row.uk.toLowerCase();
                      const modelSize = sizeOptions.find(
                        (s) => s.label.toLowerCase() === row.uk.toLowerCase()
                      );
                      return (
                        <div
                          key={row.uk}
                          className={`grid grid-cols-3 px-4 py-2 text-xs font-mono items-center ${
                            isRec ? "bg-white text-black font-semibold" : ""
                          }`}
                        >
                          <span>{row.uk}</span>
                          <span>{row.cm.toFixed(1)} cm</span>
                          <span
                            className={`text-right ${
                              isRec
                                ? "text-black"
                                : !modelSize
                                ? "text-white/35"
                                : modelSize.inStock
                                ? "text-emerald-400"
                                : "text-red-300"
                            }`}
                          >
                            {!modelSize
                              ? "—"
                              : modelSize.inStock
                              ? "In Stock"
                              : "Sold Out"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Confirmation CTA (Never Auto-Adds to Cart) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex flex-wrap gap-2">
                {recommendation.recommendedUk &&
                  recommendation.isAvailableOnProduct &&
                  effectiveBrand.toLowerCase() === product.brand.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() =>
                        handleConfirmSize(recommendation.recommendedUk!)
                      }
                      className="btn-solid-white px-6 py-3 type-label"
                    >
                      Select This Size ({recommendation.recommendedUk})
                    </button>
                  )}

                {!recommendation.isAvailableOnProduct &&
                  recommendation.availableAlternative &&
                  effectiveBrand.toLowerCase() === product.brand.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() =>
                        handleConfirmSize(
                          recommendation.availableAlternative!.uk
                        )
                      }
                      className="btn-solid-white px-6 py-3 type-label"
                    >
                      Select Nearest Available (
                      {recommendation.availableAlternative.uk})
                    </button>
                  )}
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-full border border-white/20 text-white/75 hover:text-white type-label"
              >
                Adjust Measurements
              </button>
            </div>
          </div>
        )}

        {/* Navigation Footer for Steps 1-4 */}
        {step < 5 && (
          <div className="flex items-center justify-between pt-4 border-t border-white/10">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
              className="px-5 py-2.5 rounded-full border border-white/20 text-white/80 hover:border-white hover:text-white transition-colors type-label inline-flex items-center gap-1.5 disabled:opacity-30"
            >
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={goNext}
              className="btn-solid-white px-6 py-2.5 type-label inline-flex items-center gap-1.5"
            >
              <span>{step === 4 ? "See My Size" : "Continue"}</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
