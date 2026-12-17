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
    let active = true;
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
      aria-label="Customize your racket"
      className="border border-[#111C28]/12 rounded-xl p-4 space-y-3 bg-[#F7F8FA]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#111C28]/10 pb-2.5">
        <h2 className="font-semibold text-[13.5px] tracking-[-0.01em] text-[#111C28]">
          Customize your racket
        </h2>
        <span className="text-[11.5px] font-medium text-[#475569]">
          {selectedColour} · {selectedSize}
        </span>
      </div>

      {/* Compact Mode Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={mode === "standard"}
          onClick={() => setMode("standard")}
          className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
            mode === "standard"
              ? "border-[#162332] bg-[#162332] text-white"
              : "border-[#111C28]/15 bg-white text-[#111C28] hover:border-[#111C28]/45"
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-semibold text-[12.5px]">Standard racket</span>
            {mode === "standard" && <Check size={14} />}
          </div>
          <p
            className={`text-[11.5px] mt-0.5 leading-snug ${
              mode === "standard" ? "text-white/75" : "text-[#475569]"
            }`}
          >
            Supplied in standard factory retail configuration.
          </p>
        </button>

        <button
          type="button"
          aria-pressed={mode === "custom"}
          onClick={() => setMode("custom")}
          className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
            mode === "custom"
              ? "border-[#162332] bg-[#162332] text-white"
              : "border-[#111C28]/15 bg-white text-[#111C28] hover:border-[#111C28]/45"
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-semibold text-[12.5px]">Custom stringing</span>
            {mode === "custom" ? (
              <Check size={14} />
            ) : (
              !serviceAvailable && (
                <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-[#F2F4F7] text-[#475569]">
                  Unavailable online
                </span>
              )
            )}
          </div>
          <p
            className={`text-[11.5px] mt-0.5 leading-snug ${
              mode === "custom" ? "text-white/75" : "text-[#475569]"
            }`}
          >
            Choose string model and tension.
          </p>
        </button>
      </div>

      {/* Custom Stringing Configurator Panel */}
      {mode === "custom" && (
        <div className="space-y-4 pt-1">
          {loading ? (
            <div className="flex items-center gap-2 text-[12.5px] text-[#475569] py-3">
              <Loader2 size={14} className="animate-spin" />
              <span>Loading store strings and frame specifications...</span>
            </div>
          ) : (
            <>
              {/* Step A: Real Strings from Database */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[#111C28]">
                    1. String options
                  </span>
                  <span className="text-[11.5px] text-[#475569]">
                    {apiData?.strings.length ?? 0} available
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
                          className={`w-full text-left rounded-xl border p-3 transition-colors flex items-start justify-between gap-3 cursor-pointer disabled:cursor-not-allowed ${
                            !str.inStock
                              ? "border-[#111C28]/10 bg-[#F2F4F7] opacity-55"
                              : isSelected
                              ? "border-[#162332] bg-white ring-1 ring-[#162332]"
                              : "border-[#111C28]/15 bg-white hover:border-[#111C28]/45"
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[13px] text-[#111C28]">
                                {str.name}
                              </span>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F2F4F7] text-[#475569]">
                                {str.brand}
                              </span>
                              {str.thickness && (
                                <span className="text-[11px] font-medium text-[#475569]">
                                  {str.thickness}
                                </span>
                              )}
                            </div>
                            {str.description && (
                              <p className="text-[12px] text-[#475569]">
                                {str.description}
                              </p>
                            )}
                            <p className="text-[11px] text-[#64748B]">
                              {str.inStock ? "In stock" : "Out of stock"}
                            </p>
                          </div>

                          <span className="text-[13px] font-semibold text-[#111C28] tabular-nums shrink-0">
                            {formatINR(Math.round(str.pricePaise / 100))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[12px] text-[#475569] border border-[#111C28]/12 rounded-xl p-3 bg-white">
                    No string products are currently available in store inventory.
                  </p>
                )}
              </div>

              {/* Step B: Tension Selection with Strict Verified Limit Guard */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#111C28]">
                    2. Tension (lbs)
                  </span>
                  <span className="text-[11.5px] text-[#475569]">
                    {racketMaxTension !== null
                      ? `Max limit: ${racketMaxTension} lbs`
                      : "Max tension unverified"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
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
                          className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors ${
                            !supported
                              ? "border-[#111C28]/10 bg-white text-[#94A3B8] cursor-not-allowed"
                              : isSelected
                              ? "bg-[#162332] text-white border-[#162332] font-semibold"
                              : "bg-white text-[#111C28] border-[#111C28]/20 hover:border-[#111C28]"
                          }`}
                        >
                          {lbs} lbs
                        </button>
                      );
                    }
                  )}
                </div>

                {racketMaxTension === null && (
                  <div className="rounded-lg border border-[#111C28]/12 bg-white p-2.5 text-[11.5px] text-[#475569] flex items-start gap-2">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-[#111C28]" />
                    <span>
                      Custom tension selection is disabled until maximum frame tension is verified.
                    </span>
                  </div>
                )}

                <p className="text-[11.5px] text-[#64748B] leading-snug flex items-start gap-1.5">
                  <Info size={12} className="shrink-0 mt-0.5 text-[#64748B]" />
                  <span>
                    Lower tension aids repulsion; higher tension prioritizes shuttle control.
                  </span>
                </p>
              </div>

              {/* Step C: Live Configuration Summary & Price Breakdown */}
              <div className="rounded-xl border border-[#111C28]/12 bg-white p-3.5 space-y-1.5 text-[12px]">
                <span className="text-[11px] font-semibold text-[#475569] block pb-0.5">
                  Configuration summary
                </span>
                <div className="flex justify-between gap-3">
                  <span className="text-[#475569]">Racket</span>
                  <span className="text-[#111C28] text-right font-medium">
                    {product.name} ({formatINR(racketPriceInr)})
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#475569]">Selected string</span>
                  <span className="text-[#111C28] text-right font-medium">
                    {selectedString
                      ? `${selectedString.name} (${formatINR(
                          selectedStringPriceInr
                        )})`
                      : "None"}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#475569]">Tension</span>
                  <span className="text-[#111C28] text-right font-medium">
                    {racketMaxTension === null
                      ? "Unavailable"
                      : selectedTensionLbs
                      ? `${selectedTensionLbs} lbs`
                      : "Not selected"}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#475569]">Stringing charge</span>
                  <span className="text-[#111C28] text-right font-medium">
                    {serviceChargeInr !== null
                      ? formatINR(serviceChargeInr)
                      : "Not configured"}
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-1.5 border-t border-[#111C28]/10 font-semibold text-[13px] text-[#111C28]">
                  <span>Estimated total</span>
                  <span>
                    {serviceAvailable
                      ? formatINR(configuredTotalInr)
                      : `${formatINR(racketPriceInr + selectedStringPriceInr)} + stringing charge`}
                  </span>
                </div>
              </div>

              {/* Step D: Honest Backend Capability Notice & Separate String Add */}
              {!serviceAvailable && (
                <div className="rounded-xl border border-[#111C28]/15 p-3.5 space-y-2.5 bg-white">
                  <p className="text-[12px] text-[#475569] leading-relaxed">
                    <strong className="text-[#111C28]">Custom pre-stringing is unavailable online:</strong>{" "}
                    Stringing service charges and frame-specific maximum tensions are not yet configured for this item. Unused factory-sealed rackets and sealed string packs remain eligible for 7-day return under our returns policy.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedString && selectedString.inStock && (
                      <button
                        type="button"
                        onClick={handleAddStandaloneStringPack}
                        className="h-9 px-4 rounded-full bg-[#162332] text-white hover:bg-[#0B131C] transition-colors text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {addedPackSlug === selectedString.slug ? (
                          <>
                            <Check size={13} />
                            <span>String pack added</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag size={13} />
                            <span>Add string pack separately</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMode("standard")}
                      className="h-9 px-4 rounded-full border border-[#111C28]/20 text-[#111C28] hover:border-[#111C28] transition-colors text-[12px] font-semibold cursor-pointer"
                    >
                      Use standard racket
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
