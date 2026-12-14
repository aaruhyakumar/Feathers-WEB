"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Info, Loader2, ShoppingBag } from "lucide-react";
import { Product, formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import type { StringingOptionProduct } from "@/app/api/stringing/options/route";

export interface CustomStringingSelection {
  mode: "standard" | "custom";
  canPurchaseCustom: boolean;
  selectedString: StringingOptionProduct | null;
  selectedTensionLbs: number | null;
  serviceChargeInr: number | null;
  configuredTotalInr: number;
}

interface StringingApiResponse {
  serviceAvailable: boolean;
  serviceChargePaise: number | null;
  racketMaxTensionLbs: number | null;
  recommendedTension: string | null;
  tensionOptionsLbs: number[];
  strings: StringingOptionProduct[];
  missingRequirements: string[];
}

interface StringingConfiguratorProps {
  product: Product;
  racketPriceInr: number;
  selectedColour: string;
  selectedSize: string;
  onChange: (selection: CustomStringingSelection) => void;
}

export function StringingConfigurator({
  product,
  racketPriceInr,
  selectedColour,
  selectedSize,
  onChange,
}: StringingConfiguratorProps) {
  const { addToBag } = useMotionContext();

  const [mode, setMode] = useState<"standard" | "custom">("standard");
  const [loading, setLoading] = useState(true);
  const [apiData, setApiData] = useState<StringingApiResponse | null>(null);
  const [selectedStringSlug, setSelectedStringSlug] = useState<string>("");
  const [selectedTensionLbs, setSelectedTensionLbs] = useState<number | null>(
    null
  );
  const [addedPackSlug, setAddedPackSlug] = useState<string | null>(null);

  useEffect(() => {
    setMode("standard");
    setSelectedTensionLbs(null);
    setAddedPackSlug(null);
  }, [product.slug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/stringing/options?slug=${encodeURIComponent(product.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: StringingApiResponse | null) => {
        if (!active || !json) return;
        setApiData(json);
        const firstInStock =
          json.strings.find((s) => s.inStock) ?? json.strings[0] ?? null;
        if (firstInStock) {
          setSelectedStringSlug(firstInStock.slug);
        }
        if (typeof json.racketMaxTensionLbs === "number") {
          const validTensions = json.tensionOptionsLbs.filter(
            (t) => t <= json.racketMaxTensionLbs!
          );
          if (validTensions.length > 0) {
            setSelectedTensionLbs(
              validTensions.includes(24) ? 24 : validTensions[0]
            );
          }
        } else {
          setSelectedTensionLbs(null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [product.slug]);

  const selectedString = useMemo(
    () =>
      apiData?.strings.find((s) => s.slug === selectedStringSlug) ??
      apiData?.strings[0] ??
      null,
    [apiData, selectedStringSlug]
  );

  const racketMaxTension = apiData?.racketMaxTensionLbs ?? null;
  const serviceAvailable = Boolean(apiData?.serviceAvailable);
  const serviceChargeInr =
    typeof apiData?.serviceChargePaise === "number"
      ? Math.round(apiData.serviceChargePaise / 100)
      : null;

  const selectedStringPriceInr = selectedString
    ? Math.round(selectedString.pricePaise / 100)
    : 0;

  const canPurchaseCustom =
    mode === "custom" &&
    serviceAvailable &&
    racketMaxTension !== null &&
    selectedTensionLbs !== null &&
    selectedTensionLbs <= racketMaxTension &&
    Boolean(selectedString && selectedString.inStock) &&
    serviceChargeInr !== null;

  const configuredTotalInr =
    mode === "standard"
      ? racketPriceInr
      : racketPriceInr +
        selectedStringPriceInr +
        (serviceChargeInr ?? 0);

  useEffect(() => {
    onChange({
      mode,
      canPurchaseCustom,
      selectedString,
      selectedTensionLbs,
      serviceChargeInr,
      configuredTotalInr,
    });
  }, [
    mode,
    canPurchaseCustom,
    selectedString,
    selectedTensionLbs,
    serviceChargeInr,
    configuredTotalInr,
    onChange,
  ]);

  const handleAddStandaloneStringPack = () => {
    if (!selectedString || !selectedString.inStock) return;
    addToBag({
      slug: selectedString.slug,
      sku: selectedString.sku,
      name: selectedString.name,
      brand: selectedString.brand,
      price: Math.round(selectedString.pricePaise / 100),
      image: "",
      size: selectedString.sizeLabel,
      colour: selectedString.colourName,
      quantity: 1,
    });
    setAddedPackSlug(selectedString.slug);
    window.setTimeout(() => {
      setAddedPackSlug((prev) =>
        prev === selectedString.slug ? null : prev
      );
    }, 1800);
  };

  return (
    <section
      aria-label="Personalise Your Racket"
      className="border border-black rounded-2xl p-5 space-y-5 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
        <div>
          <span className="type-label text-black/55 block mb-1">
            Workshop Options
          </span>
          <h2 className="font-semibold text-base tracking-tight text-black">
            Personalise Your Racket
          </h2>
        </div>
        <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-black/55">
          {selectedColour} · {selectedSize}
        </span>
      </div>

      {/* Mode Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          aria-pressed={mode === "standard"}
          onClick={() => setMode("standard")}
          className={`text-left rounded-xl border p-4 transition-colors ${
            mode === "standard"
              ? "border-black bg-black text-white"
              : "border-black/25 bg-white text-black hover:border-black"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm">Standard Racket</span>
            {mode === "standard" && <Check size={14} />}
          </div>
          <p
            className={`text-xs mt-1 leading-relaxed ${
              mode === "standard" ? "text-white/75" : "text-black/60"
            }`}
          >
            Purchase without additional custom stringing.
          </p>
        </button>

        <button
          type="button"
          aria-pressed={mode === "custom"}
          onClick={() => setMode("custom")}
          className={`text-left rounded-xl border p-4 transition-colors ${
            mode === "custom"
              ? "border-black bg-black text-white"
              : "border-black/25 bg-white text-black hover:border-black"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm">Custom Stringing</span>
            {mode === "custom" ? (
              <Check size={14} />
            ) : (
              !serviceAvailable && (
                <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full border border-black/20 text-black/60">
                  Preview
                </span>
              )
            )}
          </div>
          <p
            className={`text-xs mt-1 leading-relaxed ${
              mode === "custom" ? "text-white/75" : "text-black/60"
            }`}
          >
            Personalise the racket before purchasing.
          </p>
        </button>
      </div>

      {/* Custom Stringing Configurator Panel */}
      {mode === "custom" && (
        <div className="space-y-5 pt-1">
          {loading ? (
            <div className="flex items-center gap-2 text-xs font-mono text-black/60 py-4">
              <Loader2 size={14} className="animate-spin" />
              <span>Loading verified store strings and frame limits...</span>
            </div>
          ) : (
            <>
              {/* Step A: Real Strings from Database */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="type-label text-black/65">
                    1. Select String (Live Stock)
                  </span>
                  <span className="text-[11px] font-mono text-black/50">
                    {apiData?.strings.length ?? 0} supported
                  </span>
                </div>

                {apiData && apiData.strings.length > 0 ? (
                  <div className="space-y-2">
                    {apiData.strings.map((str) => {
                      const isSelected = str.slug === selectedString?.slug;
                      return (
                        <button
                          key={str.slug}
                          type="button"
                          disabled={!str.inStock}
                          onClick={() => setSelectedStringSlug(str.slug)}
                          className={`w-full text-left rounded-xl border p-3.5 transition-colors flex items-start justify-between gap-3 ${
                            !str.inStock
                              ? "border-black/10 bg-black/[0.03] opacity-50 cursor-not-allowed"
                              : isSelected
                              ? "border-black bg-black/[0.04] ring-1 ring-black"
                              : "border-black/20 hover:border-black"
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-black">
                                {str.name}
                              </span>
                              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border border-black/15 text-black/70">
                                {str.brand}
                              </span>
                              {str.thickness && (
                                <span className="text-[10px] font-mono uppercase text-black/60">
                                  {str.thickness}
                                </span>
                              )}
                            </div>
                            {str.description && (
                              <p className="text-xs text-black/60">
                                {str.description}
                              </p>
                            )}
                            <p className="text-[10px] font-mono text-black/50">
                              {str.inStock
                                ? `${str.availableOnline} sets available online`
                                : "Out of Stock"}
                            </p>
                          </div>

                          <span className="font-mono text-sm font-semibold text-black shrink-0">
                            {formatINR(Math.round(str.pricePaise / 100))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs font-mono text-black/60 border border-black/15 rounded-xl p-3">
                    No string products are currently available in store
                    inventory.
                  </p>
                )}
              </div>

              {/* Step B: Tension Selection with Strict Verified Limit Guard */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-label text-black/65">
                    2. Select Tension (lbs)
                  </span>
                  <span className="text-[11px] font-mono text-black/60">
                    {racketMaxTension !== null
                      ? `Max verified limit: ${racketMaxTension} lbs`
                      : "Max tension unverified in specs"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(apiData?.tensionOptionsLbs ?? [20, 22, 24, 25, 26, 27, 28, 30]).map(
                    (lbs) => {
                      const supported =
                        racketMaxTension !== null && lbs <= racketMaxTension;
                      const isSelected = supported && selectedTensionLbs === lbs;

                      return (
                        <button
                          key={lbs}
                          type="button"
                          disabled={!supported}
                          onClick={() => setSelectedTensionLbs(lbs)}
                          className={`px-3.5 py-2 rounded-full border text-xs font-mono transition-colors ${
                            !supported
                              ? "border-black/15 bg-black/[0.03] text-black/35 cursor-not-allowed"
                              : isSelected
                              ? "bg-black text-white border-black"
                              : "bg-white text-black border-black/25 hover:border-black"
                          }`}
                        >
                          {lbs} lbs
                        </button>
                      );
                    }
                  )}
                </div>

                {racketMaxTension === null && (
                  <div className="rounded-xl border border-black/15 bg-black/[0.03] p-3 text-xs text-black/75 flex items-start gap-2">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-black" />
                    <span>
                      Custom tension selection is disabled because maximum
                      supported tension (`maxTensionLbs`) is not yet verified
                      for this frame in product data.
                    </span>
                  </div>
                )}

                <p className="text-[11px] text-black/60 leading-relaxed flex items-start gap-1.5">
                  <Info size={13} className="shrink-0 mt-0.5 text-black/50" />
                  <span>
                    Ideal tension depends on player experience and swing speed:
                    lower tensions offer extra shuttle repulsion and comfort,
                    while higher tensions prioritise direct control for fast
                    swings. No single tension is universally best.
                  </span>
                </p>
              </div>

              {/* Step C: Live Configuration Summary & Price Breakdown */}
              <div className="rounded-xl border border-black/15 bg-black/[0.025] p-4 space-y-2 text-xs font-mono">
                <span className="type-label text-black/55 block mb-2">
                  Live Configuration Summary
                </span>
                <div className="flex justify-between gap-3">
                  <span className="text-black/60">Racket</span>
                  <span className="text-black text-right">
                    {product.name} ({formatINR(racketPriceInr)})
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-black/60">Selected String</span>
                  <span className="text-black text-right">
                    {selectedString
                      ? `${selectedString.name} (${formatINR(
                          selectedStringPriceInr
                        )})`
                      : "None"}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-black/60">Tension</span>
                  <span className="text-black text-right">
                    {racketMaxTension === null
                      ? "Disabled (max tension unverified)"
                      : selectedTensionLbs
                      ? `${selectedTensionLbs} lbs`
                      : "Not selected"}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-black/60">Stringing Service</span>
                  <span className="text-black text-right">
                    {serviceChargeInr !== null
                      ? formatINR(serviceChargeInr)
                      : "Not activated on store backend"}
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-2 border-t border-black/15 font-semibold text-sm text-black">
                  <span>Configured Total</span>
                  <span>
                    {serviceAvailable
                      ? formatINR(configuredTotalInr)
                      : `${formatINR(racketPriceInr + selectedStringPriceInr)} + pending service`}
                  </span>
                </div>
              </div>

              {/* Step D: Honest Backend Capability Notice & Real Separate String Add */}
              {!serviceAvailable && (
                <div className="rounded-xl border border-black/20 p-4 space-y-3 bg-white">
                  <p className="text-xs text-black/75 leading-relaxed">
                    <strong>Pre-strung installation unavailable online:</strong>{" "}
                    The store backend has not yet configured a verified
                    custom stringing service charge or per-racket{" "}
                    <code>maxTensionLbs</code> limit, so custom-strung rackets
                    cannot be purchased directly.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedString && selectedString.inStock && (
                      <button
                        type="button"
                        onClick={handleAddStandaloneStringPack}
                        className="px-4 py-2.5 rounded-full border border-black bg-black text-white hover:bg-white hover:text-black transition-colors text-[11px] font-mono uppercase tracking-[0.08em] inline-flex items-center gap-1.5"
                      >
                        {addedPackSlug === selectedString.slug ? (
                          <>
                            <Check size={13} />
                            <span>String Pack Added</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag size={13} />
                            <span>Add String Pack Separately</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMode("standard")}
                      className="px-4 py-2.5 rounded-full border border-black/30 text-black hover:border-black transition-colors text-[11px] font-mono uppercase tracking-[0.08em]"
                    >
                      Order Standard Racket
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
