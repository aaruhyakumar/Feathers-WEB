"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Edit3,
  FolderOpen,
  Layers,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { PRODUCTS, Product, formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import {
  FilterableProduct,
  mapStaticProductToFilterable,
} from "@/lib/collectionFilter";
import {
  KIT_STEPS,
  KitBuilderItem,
  KitMode,
  KitPlayerPreferences,
  KitSlotKey,
  buildStarterKit,
  filterProductsForKitStep,
  pickPreferredVariantForProduct,
  recommendProductsForStep,
} from "@/lib/courtKitBuilder";

interface SavedKitRecord {
  id: string;
  name: string;
  mode: KitMode;
  items: KitBuilderItem[];
  couponCode: string | null;
  updatedAt?: string;
}

interface ActiveStoreCoupon {
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  minOrderPaise: number;
}

interface ServerQuoteResult {
  valid: boolean;
  stockErrors: string[];
  originalTotalPaise: number;
  discountPaise: number;
  couponCode: string | null;
  couponDescription: string | null;
  couponError: string | null;
  shippingPaise: number;
  freeShippingThresholdPaise: number;
  finalTotalPaise: number;
}

const STATIC_ALL: FilterableProduct[] = PRODUCTS.map(
  mapStaticProductToFilterable
);
const GUEST_ACTIVE_KIT_KEY = "feathers_guest_active_kit_v1";
const GUEST_SAVED_KITS_KEY = "feathers_guest_saved_kits_v1";

export function CourtKitBuilderClient() {
  const { addToBag, customerUser, customerAuthLoaded } = useMotionContext();
  const searchParams = useSearchParams();
  const requestedModeParam = searchParams.get("mode");
  const requestedMode: KitMode | null =
    requestedModeParam === "beginner" ||
    requestedModeParam === "tournament" ||
    requestedModeParam === "custom"
      ? requestedModeParam
      : null;

  const [pool, setPool] = useState<FilterableProduct[]>(STATIC_ALL);
  const [liveSynced, setLiveSynced] = useState(false);

  const [mode, setMode] = useState<KitMode>("tournament");
  const [activeStep, setActiveStep] = useState<KitSlotKey>("racquets");
  const [kitItems, setKitItems] = useState<KitBuilderItem[]>([]);
  const [kitInitialized, setKitInitialized] = useState(false);

  // Player preference controls for smart recommendations
  const [prefs, setPrefs] = useState<KitPlayerPreferences>({
    level: null,
    style: null,
    preferredBrand: null,
    budgetMaxInr: null,
    shoeSizeUk: null,
    racketBalance: null,
  });

  // Search & category step filters
  const [stepQuery, setStepQuery] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(true);

  // Per-card variant draft choices
  const [cardVariantSelection, setCardVariantSelection] = useState<
    Record<string, { colour: string; size: string }>
  >({});

  // Coupon & Server Quote
  const [activeCoupons, setActiveCoupons] = useState<ActiveStoreCoupon[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>("");
  const [quote, setQuote] = useState<ServerQuoteResult | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);

  // Save / Edit / Duplicate / Reopen kits
  const [savedKits, setSavedKits] = useState<SavedKitRecord[]>([]);
  const [saveKitName, setSaveKitName] = useState("");
  const [renamingKitId, setRenamingKitId] = useState<string | null>(null);
  const [renameKitInput, setRenameKitInput] = useState("");
  const [activeSavedKitId, setActiveSavedKitId] = useState<string | null>(null);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Add complete kit to bag feedback
  const [addingKitBusy, setAddingKitBusy] = useState(false);
  const [bagConfirmMessage, setBagConfirmMessage] = useState<string | null>(
    null
  );
  const [bagErrorMessage, setBagErrorMessage] = useState<string | null>(null);

  // Load live DB catalog & active store coupons
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/products").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/kits/quote").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([prodJson, quoteInfoJson]) => {
        if (!active) return;
        if (Array.isArray(prodJson?.products) && prodJson.products.length > 0) {
          setPool(prodJson.products);
          setLiveSynced(true);
        }
        if (Array.isArray(quoteInfoJson?.activeCoupons)) {
          setActiveCoupons(quoteInfoJson.activeCoupons);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load customer saved preferences + saved kits (DB or guest localStorage)
  const loadSavedKits = useCallback(async () => {
    if (customerUser) {
      const [kitsRes, prefsRes] = await Promise.all([
        fetch("/api/customer/kits"),
        fetch("/api/customer/preferences"),
      ]);
      if (kitsRes.ok) {
        const kJson = await kitsRes.json();
        setSavedKits(kJson.kits ?? []);
      }
      if (prefsRes.ok) {
        const pJson = await prefsRes.json();
        const gp = pJson.preferences;
        if (gp && gp.enabled) {
          setPrefs({
            level: gp.playingLevel ?? null,
            style: gp.playingStyle ?? null,
            preferredBrand: gp.preferredBrand ?? null,
            budgetMaxInr: gp.budgetMaxInr ?? null,
            shoeSizeUk: gp.shoeSizeUk ?? null,
            racketBalance: gp.racketBalance ?? null,
          });
        }
      }
      return;
    }

    try {
      const rawSaved = window.localStorage.getItem(GUEST_SAVED_KITS_KEY);
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved);
        if (Array.isArray(parsed)) setSavedKits(parsed);
      }
    } catch {
      // ignore
    }
  }, [customerUser]);

  useEffect(() => {
    if (!customerAuthLoaded) return;
    loadSavedKits().catch(() => {});
  }, [customerAuthLoaded, loadSavedKits]);

  // Initialize kit from URL mode param, guest storage, OR Tournament default
  useEffect(() => {
    if (kitInitialized || pool.length === 0) return;

    if (requestedMode) {
      const starter = buildStarterKit(pool, requestedMode, prefs);
      setMode(requestedMode);
      setKitItems(starter.items);
      setKitInitialized(true);
      return;
    }

    try {
      const savedDraft = window.localStorage.getItem(GUEST_ACTIVE_KIT_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft) as {
          mode?: KitMode;
          items?: KitBuilderItem[];
        };
        if (Array.isArray(parsed.items)) {
          setMode(parsed.mode ?? "custom");
          setKitItems(parsed.items);
          setKitInitialized(true);
          return;
        }
      }
    } catch {
      // ignore
    }

    const starter = buildStarterKit(pool, "tournament", prefs);
    setKitItems(starter.items);
    setKitInitialized(true);
  }, [kitInitialized, pool, prefs, requestedMode]);

  // Persist guest working kit during session
  useEffect(() => {
    if (!kitInitialized) return;
    try {
      window.localStorage.setItem(
        GUEST_ACTIVE_KIT_KEY,
        JSON.stringify({ mode, items: kitItems })
      );
    } catch {
      // ignore
    }
  }, [mode, kitItems, kitInitialized]);

  // Refresh server-validated quote whenever kitItems or appliedCouponCode changes
  useEffect(() => {
    if (kitItems.length === 0) {
      setQuote(null);
      return;
    }
    let active = true;
    setQuoteBusy(true);
    fetch("/api/kits/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: kitItems.map((i) => ({
          slug: i.slug,
          sku: i.sku,
          colour: i.colour,
          size: i.size,
          quantity: i.quantity,
        })),
        couponCode: appliedCouponCode || undefined,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: ServerQuoteResult | null) => {
        if (active && json) setQuote(json);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setQuoteBusy(false);
      });

    return () => {
      active = false;
    };
  }, [kitItems, appliedCouponCode]);

  const handleSwitchMode = (nextMode: KitMode) => {
    setMode(nextMode);
    setActiveSavedKitId(null);
    setBagConfirmMessage(null);
    setBagErrorMessage(null);
    const starter = buildStarterKit(pool, nextMode, prefs);
    setKitItems(starter.items);
  };

  const stepDef =
    KIT_STEPS.find((s) => s.key === activeStep) ?? KIT_STEPS[0];

  const stepProducts = useMemo(() => {
    const base = filterProductsForKitStep(pool, activeStep);
    const q = stepQuery.trim().toLowerCase();
    return base.filter((p) => {
      if (onlyInStock && (!p.inStock || p.totalAvailable <= 0)) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.series} ${p.specs.weight} ${p.specs.balance}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pool, activeStep, stepQuery, onlyInStock]);

  const stepRecommendations = useMemo(
    () => recommendProductsForStep(stepProducts, activeStep, mode, prefs),
    [stepProducts, activeStep, mode, prefs]
  );

  const getProductArtworkModel = (fp: FilterableProduct): Product => {
    const staticMatch = getProductBySlug(fp.slug);
    if (staticMatch) return staticMatch;
    return {
      slug: fp.slug,
      name: fp.name,
      brand: fp.brand,
      series: fp.series,
      category:
        fp.category === "racquets" ||
        fp.category === "shoes" ||
        fp.category === "bags" ||
        fp.category === "apparel"
          ? fp.category
          : "accessories",
      price: Math.round(fp.pricePaise / 100),
      front: fp.images[0] ?? "",
      back: fp.images[1] ?? fp.images[0] ?? "",
      gallery: fp.images,
      colours: [{ name: "Standard", hex: "#111111" }],
      sizes: fp.variants.map((v) => ({
        label: v.sizeLabel,
        inStock: v.inStock,
      })),
      specs: {
        weight: fp.specs.weight || "Standard",
        balance: fp.specs.balance || "Standard",
        flex: fp.specs.flex || "Standard",
        level:
          fp.specs.level === "Beginner" ||
          fp.specs.level === "Intermediate" ||
          fp.specs.level === "Advanced" ||
          fp.specs.level === "Pro"
            ? fp.specs.level
            : "Intermediate",
      },
      theme: "dark",
      badges: fp.badges,
      inStock: fp.inStock,
    };
  };

  const handleSelectOrReplaceProduct = (fp: FilterableProduct) => {
    const draft = cardVariantSelection[fp.slug];
    const matchedVar =
      (draft
        ? fp.variants.find(
            (v) =>
              v.colourName === draft.colour &&
              v.sizeLabel === draft.size &&
              v.inStock &&
              v.availableOnline > 0
          )
        : undefined) ?? pickPreferredVariantForProduct(fp, prefs);

    if (!matchedVar || matchedVar.availableOnline <= 0) return;

    const newEntry: KitBuilderItem = {
      slot: activeStep,
      slug: fp.slug,
      sku: matchedVar.sku,
      colour: matchedVar.colourName,
      size: matchedVar.sizeLabel,
      quantity: 1,
    };

    setBagConfirmMessage(null);
    setBagErrorMessage(null);

    setKitItems((prev) => {
      const sameProductIdx = prev.findIndex((x) => x.slug === fp.slug);
      if (sameProductIdx >= 0) {
        const next = [...prev];
        next[sameProductIdx] = newEntry;
        return next;
      }

      if (!stepDef.allowMultiple) {
        // Single-slot categories (shoes, bags) smoothly replace existing product in that slot
        const withoutSlot = prev.filter((x) => x.slot !== activeStep);
        return [...withoutSlot, newEntry];
      }
      return [...prev, newEntry];
    });
  };

  const handleRemoveKitItem = (slug: string, sku?: string) => {
    setKitItems((prev) =>
      prev.filter((i) => !(i.slug === slug && i.sku === sku))
    );
  };

  const handleUpdateKitQty = (slug: string, sku: string | undefined, delta: number) => {
    setKitItems((prev) =>
      prev
        .map((item) => {
          if (item.slug !== slug || item.sku !== sku) return item;
          const prod = pool.find((p) => p.slug === slug);
          const v = prod?.variants.find((x) => x.sku === sku);
          const maxQty = v ? v.availableOnline : 10;
          const nextQty = Math.max(0, Math.min(maxQty, item.quantity + delta));
          return { ...item, quantity: nextQty };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const persistGuestSavedKits = (nextList: SavedKitRecord[]) => {
    if (customerUser) return;
    try {
      window.localStorage.setItem(
        GUEST_SAVED_KITS_KEY,
        JSON.stringify(nextList)
      );
    } catch {
      // ignore
    }
  };

  const handleSaveKit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = saveKitName.trim();
    if (!cleanName || kitItems.length === 0) return;
    setSaveFeedback(null);

    if (customerUser) {
      if (activeSavedKitId) {
        const res = await fetch("/api/customer/kits", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: activeSavedKitId,
            name: cleanName,
            mode,
            items: kitItems,
            couponCode: appliedCouponCode || null,
          }),
        });
        if (res.ok) {
          await loadSavedKits();
          setSaveFeedback(`Updated "${cleanName}".`);
        }
      } else {
        const res = await fetch("/api/customer/kits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: cleanName,
            mode,
            items: kitItems,
            couponCode: appliedCouponCode || null,
          }),
        });
        if (res.ok) {
          const j = await res.json();
          setActiveSavedKitId(j.kit.id);
          await loadSavedKits();
          setSaveFeedback(`Saved "${cleanName}" to your account.`);
        }
      }
    } else {
      const created: SavedKitRecord = {
        id: activeSavedKitId ?? `guest_kit_${Date.now()}`,
        name: cleanName,
        mode,
        items: kitItems,
        couponCode: appliedCouponCode || null,
        updatedAt: new Date().toISOString(),
      };
      const nextList = activeSavedKitId
        ? savedKits.map((k) => (k.id === activeSavedKitId ? created : k))
        : [created, ...savedKits];
      setSavedKits(nextList);
      setActiveSavedKitId(created.id);
      persistGuestSavedKits(nextList);
      setSaveFeedback(`Saved "${cleanName}" in this browser session.`);
    }

    setSaveKitName("");
    window.setTimeout(() => setSaveFeedback(null), 2400);
  };

  const handleDuplicateSavedKit = async (kit: SavedKitRecord) => {
    const dupName = `${kit.name} (Copy)`.slice(0, 60);
    if (customerUser) {
      const res = await fetch("/api/customer/kits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: dupName,
          mode: kit.mode,
          items: kit.items,
          couponCode: kit.couponCode,
        }),
      });
      if (res.ok) await loadSavedKits();
    } else {
      const next = [
        { ...kit, id: `guest_kit_${Date.now()}`, name: dupName },
        ...savedKits,
      ];
      setSavedKits(next);
      persistGuestSavedKits(next);
    }
  };

  const handleRenameSavedKit = async (id: string) => {
    const clean = renameKitInput.trim();
    if (!clean) return;
    if (customerUser) {
      const res = await fetch("/api/customer/kits", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name: clean }),
      });
      if (res.ok) await loadSavedKits();
    } else {
      const next = savedKits.map((k) =>
        k.id === id ? { ...k, name: clean } : k
      );
      setSavedKits(next);
      persistGuestSavedKits(next);
    }
    setRenamingKitId(null);
    setRenameKitInput("");
  };

  const handleDeleteSavedKit = async (id: string) => {
    if (customerUser) {
      const res = await fetch(
        `/api/customer/kits?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) await loadSavedKits();
    } else {
      const next = savedKits.filter((k) => k.id !== id);
      setSavedKits(next);
      persistGuestSavedKits(next);
    }
    if (activeSavedKitId === id) setActiveSavedKitId(null);
  };

  const handleReopenKit = (kit: SavedKitRecord) => {
    setMode(kit.mode);
    setKitItems(kit.items);
    setAppliedCouponCode(kit.couponCode ?? "");
    setCouponInput(kit.couponCode ?? "");
    setActiveSavedKitId(kit.id);
    setSaveKitName(kit.name);
    setShowSavedDrawer(false);
  };

  const handleAddCompleteKitToBag = async () => {
    if (kitItems.length === 0 || addingKitBusy) return;
    setAddingKitBusy(true);
    setBagConfirmMessage(null);
    setBagErrorMessage(null);

    try {
      const res = await fetch("/api/kits/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: kitItems.map((i) => ({
            slug: i.slug,
            sku: i.sku,
            colour: i.colour,
            size: i.size,
            quantity: i.quantity,
          })),
          couponCode: appliedCouponCode || undefined,
        }),
      });
      const latestQuote: ServerQuoteResult | null = await res
        .json()
        .catch(() => null);

      if (!res.ok || !latestQuote) {
        setBagErrorMessage(
          "Could not validate live kit stock. Please try again."
        );
        return;
      }

      if (!latestQuote.valid || latestQuote.stockErrors.length > 0) {
        setBagErrorMessage(
          latestQuote.stockErrors[0] ??
            "One or more items in your kit are unavailable."
        );
        return;
      }

      for (const item of kitItems) {
        const prod = pool.find((p) => p.slug === item.slug);
        const staticP = getProductBySlug(item.slug);
        const variant =
          prod?.variants.find((v) => v.sku === item.sku) ??
          prod?.variants.find(
            (v) => v.colourName === item.colour && v.sizeLabel === item.size
          );

        addToBag({
          slug: item.slug,
          sku: variant?.sku ?? item.sku,
          name: prod?.name ?? staticP?.name ?? item.slug,
          brand: prod?.brand ?? staticP?.brand ?? "Yonex",
          price: variant
            ? Math.round(variant.pricePaise / 100)
            : prod
            ? Math.round(prod.pricePaise / 100)
            : staticP?.price ?? 0,
          image: prod?.images[0] ?? staticP?.front ?? "",
          size: item.size,
          colour: item.colour,
          quantity: item.quantity,
          kitContext: { slot: item.slot },
        });
      }

      setBagConfirmMessage(
        `Added ${kitItems.reduce((s, x) => s + x.quantity, 0)} kit items to your bag.${
          latestQuote.couponCode
            ? ` Use code ${latestQuote.couponCode} at checkout.`
            : ""
        }`
      );
    } finally {
      setAddingKitBusy(false);
    }
  };

  // Fallback client subtotal while quote loads
  const clientSubtotalInr = useMemo(() => {
    return kitItems.reduce((sum, item) => {
      const p = pool.find((x) => x.slug === item.slug);
      const v = p?.variants.find((x) => x.sku === item.sku);
      const unitInr = v
        ? Math.round(v.pricePaise / 100)
        : p
        ? Math.round(p.pricePaise / 100)
        : 0;
      return sum + unitInr * item.quantity;
    }, 0);
  }, [kitItems, pool]);

  const originalDisplayInr = quote
    ? Math.round(quote.originalTotalPaise / 100)
    : clientSubtotalInr;
  const discountDisplayInr = quote ? Math.round(quote.discountPaise / 100) : 0;
  const finalDisplayInr = quote
    ? Math.round(quote.finalTotalPaise / 100)
    : clientSubtotalInr;

  return (
    <div className="site-container space-y-10">
      {/* Editorial Header */}
      <div className="border-b border-white/15 pb-8 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-white/65 mb-3">
            <Layers size={14} />
            <span className="type-label">
              FEATHERS COURT KIT BUILDER ·{" "}
              {liveSynced ? "LIVE STORE INVENTORY" : "CATALOG ENGINE"}
            </span>
          </div>
          <h1 className="type-heading text-white">Build Your Court Kit.</h1>
          <p className="type-body text-white/65 mt-3">
            Start with a curated loadout or assemble everything from scratch across
            live in-stock rackets, footwear, bags, strings, grips, and shuttles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowSavedDrawer((s) => !s)}
            className="px-5 py-3 rounded-full border border-white/30 bg-white/10 text-white hover:bg-white hover:text-black transition-colors type-label inline-flex items-center gap-2"
          >
            <FolderOpen size={14} />
            <span>Saved Kits ({savedKits.length})</span>
          </button>
          <TransitionLink
            href="/cart"
            className="px-5 py-3 rounded-full border border-white/25 text-white/85 hover:border-white hover:text-white transition-colors type-label"
          >
            View Bag →
          </TransitionLink>
        </div>
      </div>

      {/* Saved Kits Drawer */}
      {showSavedDrawer && (
        <div className="rounded-[24px] border border-white/20 bg-[#121212] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-lg text-white">
              {customerUser
                ? `${customerUser.name.split(" ")[0]}'s Saved Kits`
                : "Saved Browser Kits"}
            </h2>
            {!customerUser && (
              <TransitionLink
                href="/account"
                className="text-xs font-mono text-white/65 hover:text-white underline"
              >
                Sign in to save kits across devices →
              </TransitionLink>
            )}
          </div>

          {savedKits.length === 0 ? (
            <p className="text-xs font-mono text-white/55">
              No saved kits yet. Save your active kit from the summary panel.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedKits.map((k) => (
                <div
                  key={k.id}
                  className={`rounded-2xl border p-4 space-y-3 bg-black/40 ${
                    activeSavedKitId === k.id
                      ? "border-white"
                      : "border-white/15"
                  }`}
                >
                  {renamingKitId === k.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleRenameSavedKit(k.id);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        value={renameKitInput}
                        onChange={(e) => setRenameKitInput(e.target.value)}
                        className="flex-1 rounded-full border border-white/30 bg-black px-3 py-1 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="btn-solid-white px-3 py-1 text-[10px] font-mono uppercase"
                      >
                        Save
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-white">
                          {k.name}
                        </div>
                        <div className="text-[11px] font-mono text-white/55 uppercase">
                          {k.mode} · {k.items.length} items
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Rename ${k.name}`}
                          onClick={() => {
                            setRenamingKitId(k.id);
                            setRenameKitInput(k.name);
                          }}
                          className="p-1.5 rounded-full border border-white/15 text-white/70 hover:text-white"
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicate ${k.name}`}
                          onClick={() => handleDuplicateSavedKit(k)}
                          className="p-1.5 rounded-full border border-white/15 text-white/70 hover:text-white"
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${k.name}`}
                          onClick={() => handleDeleteSavedKit(k.id)}
                          className="p-1.5 rounded-full border border-white/15 text-red-300 hover:border-red-300"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleReopenKit(k)}
                    className="w-full py-2 rounded-full border border-white/30 text-[11px] font-mono uppercase text-white hover:bg-white hover:text-black transition-colors"
                  >
                    Open in Builder
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 1: Three Starting Modes */}
      <div className="space-y-4">
        <span className="type-label text-white/55 block">
          Select Starting Loadout Mode
        </span>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                id: "beginner" as KitMode,
                title: "A. Beginner Kit",
                desc: "Starter recommendations prioritizing forgiving Medium-flex club frames, accessible shoes, carry duffel, overgrip, and match shuttles.",
              },
              {
                id: "tournament" as KitMode,
                title: "B. Tournament Kit",
                desc: "Performance loadout with Pro Tour frame, competition Power Cushion shoes, thermo-lined hard-shell bag, string, grip, and BWF shuttles.",
              },
              {
                id: "custom" as KitMode,
                title: "C. Custom Kit",
                desc: "Start with an empty kit and pick only the exact categories, models, and variants you need.",
              },
            ] as const
          ).map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSwitchMode(m.id)}
                className={`text-left rounded-2xl border p-5 transition-colors space-y-1.5 ${
                  active
                    ? "bg-white text-black border-white"
                    : "bg-[#111111] text-white border-white/15 hover:border-white/55"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-base">{m.title}</span>
                  {active && <Check size={15} />}
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    active ? "text-black/70" : "text-white/60"
                  }`}
                >
                  {m.desc}
                </p>
              </button>
            );
          })}
        </div>
        {mode === "beginner" && (
          <p className="text-[11px] font-mono text-white/55">
            Note: Our current catalog starts at Intermediate club-level frames
            (e.g. Arcsaber 7 Pro / Nanoflare 700 Pro) rather than sub-₹3,000
            entry rackets; the builder recommends our most forgiving in-stock
            models accordingly.
          </p>
        )}
      </div>

      {/* Main Split Workspace: Left Category Selector + Right Live Kit Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Category Steps & Product Cards */}
        <div className="lg:col-span-8 space-y-6">
          {/* Category Step Pills */}
          <div className="flex flex-wrap gap-2">
            {KIT_STEPS.map((s) => {
              const countInSlot = kitItems.filter((i) => i.slot === s.key).length;
              const active = activeStep === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setActiveStep(s.key);
                    setStepQuery("");
                  }}
                  className={`px-4 py-2.5 rounded-full border text-xs font-mono uppercase tracking-[0.06em] inline-flex items-center gap-2 transition-colors ${
                    active
                      ? "bg-white text-black border-white"
                      : countInSlot > 0
                      ? "bg-white/10 text-white border-white/40 hover:border-white"
                      : "bg-transparent text-white/65 border-white/15 hover:border-white"
                  }`}
                >
                  <span>
                    {s.stepNumber}. {s.label}
                  </span>
                  {countInSlot > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                        active ? "bg-black text-white" : "bg-white text-black"
                      }`}
                    >
                      {countInSlot}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Optional Smart Preferences Filters & Search */}
          <div className="rounded-2xl border border-white/15 bg-[#101010] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Step {stepDef.stepNumber}: {stepDef.label}
                </h2>
                <p className="text-xs text-white/60">{stepDef.subtitle}</p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-mono text-white/75 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                />
                <span>In Stock Only</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs font-mono">
              <input
                value={stepQuery}
                onChange={(e) => setStepQuery(e.target.value)}
                placeholder={`Filter ${stepDef.label.toLowerCase()}...`}
                className="sm:col-span-2 rounded-full border border-white/25 bg-black px-4 py-2 text-white placeholder:text-white/40 focus:outline-none focus:border-white"
              />
              <select
                aria-label="Playing level preference"
                value={prefs.level ?? ""}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, level: e.target.value || null }))
                }
                className="rounded-full border border-white/25 bg-black px-3.5 py-2 text-white"
              >
                <option value="">Any Level</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Pro">Pro</option>
              </select>
              <select
                aria-label="Playing style preference"
                value={prefs.style ?? ""}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, style: e.target.value || null }))
                }
                className="rounded-full border border-white/25 bg-black px-3.5 py-2 text-white"
              >
                <option value="">Any Style</option>
                <option value="Attacking">Attacking</option>
                <option value="Speed">Speed / Defence</option>
                <option value="Balanced">All-Round</option>
              </select>
            </div>
          </div>

          {/* Smart Recommendation Callout for Active Step */}
          {stepRecommendations.length > 0 && mode !== "custom" && (
            <div className="rounded-2xl border border-white/20 bg-white/[0.04] px-4 py-3 flex flex-wrap items-center gap-2 text-xs font-mono text-white/85">
              <Sparkles size={14} className="shrink-0 text-white" />
              <span>
                Recommended for {mode} kit:{" "}
                <strong>
                  {
                    stepProducts.find(
                      (p) => p.slug === stepRecommendations[0].slug
                    )?.name
                  }
                </strong>{" "}
                — {stepRecommendations[0].reason}
              </span>
            </div>
          )}

          {/* Product Grid for Current Step */}
          {stepProducts.length === 0 ? (
            <div className="rounded-[24px] border border-white/15 p-10 text-center space-y-3 bg-[#101010]">
              <p className="font-semibold text-lg">
                No {stepDef.label.toLowerCase()} match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStepQuery("");
                  setOnlyInStock(false);
                }}
                className="btn-solid-white px-5 py-2.5 type-label"
              >
                Reset Step Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {stepProducts.map((fp) => {
                const artworkProd = getProductArtworkModel(fp);
                const priceInr = Math.round(fp.pricePaise / 100);
                const recInfo = stepRecommendations.find(
                  (r) => r.slug === fp.slug
                );
                const existingInKit = kitItems.find(
                  (i) => i.slug === fp.slug && i.slot === activeStep
                );

                const availableVariants = fp.variants.filter(
                  (v) => v.inStock && v.availableOnline > 0
                );
                const chosenVar = cardVariantSelection[fp.slug] ?? {
                  colour:
                    existingInKit?.colour ??
                    availableVariants[0]?.colourName ??
                    fp.variants[0]?.colourName ??
                    "Standard",
                  size:
                    existingInKit?.size ??
                    availableVariants[0]?.sizeLabel ??
                    fp.variants[0]?.sizeLabel ??
                    "Standard",
                };

                const slotAlreadyHasOther =
                  !stepDef.allowMultiple &&
                  kitItems.some(
                    (i) => i.slot === activeStep && i.slug !== fp.slug
                  );

                return (
                  <div
                    key={fp.slug}
                    className={`rounded-[24px] border p-5 flex flex-col justify-between space-y-4 ${
                      existingInKit
                        ? "border-white bg-[#151515]"
                        : "border-white/15 bg-[#0f0f0f]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-white/55">
                          {fp.brand} · {fp.series}
                        </span>
                        {recInfo ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-white text-black text-[10px] font-mono uppercase font-semibold">
                            Recommended
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono uppercase text-white/50">
                            {fp.inStock && fp.totalAvailable > 0
                              ? `${fp.totalAvailable} Online`
                              : "Out of Stock"}
                          </span>
                        )}
                      </div>

                      <div className="h-44 flex items-center justify-center p-4 bg-white/[0.03] rounded-2xl mb-4">
                        <AccessoryArtwork
                          product={artworkProd}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>

                      <h3 className="font-semibold text-base text-white">
                        {fp.name}
                      </h3>
                      <p className="font-mono text-sm font-semibold text-white mt-1">
                        {formatINR(priceInr)}
                      </p>
                      <p className="text-[11px] font-mono text-white/55 mt-1">
                        {[fp.specs.weight, fp.specs.balance, fp.specs.level]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {recInfo && (
                        <p className="text-[11px] text-emerald-300/90 mt-1.5">
                          {recInfo.reason}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-white/10">
                      {fp.variants.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {fp.variants.slice(0, 5).map((v) => {
                            const disabled = !v.inStock || v.availableOnline <= 0;
                            const active =
                              chosenVar.colour === v.colourName &&
                              chosenVar.size === v.sizeLabel;
                            return (
                              <button
                                key={v.sku}
                                type="button"
                                disabled={disabled}
                                onClick={() =>
                                  setCardVariantSelection((prev) => ({
                                    ...prev,
                                    [fp.slug]: {
                                      colour: v.colourName,
                                      size: v.sizeLabel,
                                    },
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-full border text-[10px] font-mono transition-colors ${
                                  disabled
                                    ? "border-white/10 text-white/30 line-through cursor-not-allowed"
                                    : active
                                    ? "bg-white text-black border-white"
                                    : "border-white/25 text-white/75 hover:border-white"
                                }`}
                              >
                                {v.sizeLabel}
                                {fp.variants.some(
                                  (x) => x.colourName !== v.colourName
                                )
                                  ? ` · ${v.colourName}`
                                  : ""}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <TransitionLink
                          href={`/products/${fp.slug}`}
                          className="px-4 py-2.5 rounded-full border border-white/25 text-[10px] font-mono uppercase text-white/85 hover:border-white"
                        >
                          Details
                        </TransitionLink>

                        {existingInKit ? (
                          <button
                            type="button"
                            onClick={() => handleSelectOrReplaceProduct(fp)}
                            className="flex-1 py-2.5 px-4 rounded-full bg-emerald-400 text-black text-[10px] font-mono uppercase font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Check size={13} />
                            <span>
                              {existingInKit.size === chosenVar.size &&
                              existingInKit.colour === chosenVar.colour
                                ? "In Kit"
                                : "Update Variant"}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!fp.inStock || fp.totalAvailable <= 0}
                            onClick={() => handleSelectOrReplaceProduct(fp)}
                            className="btn-solid-white flex-1 py-2.5 px-4 text-[10px] font-mono uppercase inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            {slotAlreadyHasOther ? (
                              <>
                                <RefreshCw size={12} />
                                <span>Replace</span>
                              </>
                            ) : (
                              <>
                                <Plus size={12} />
                                <span>Add to Kit</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sticky Live Kit Summary + Coupons + Save + Add to Bag */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[108px] rounded-[28px] border border-white/20 bg-[#111111] p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <div>
              <span className="type-label text-white/55 block">
                LIVE KIT SUMMARY
              </span>
              <h2 className="font-semibold text-xl text-white">
                {kitItems.reduce((s, x) => s + x.quantity, 0)}{" "}
                {kitItems.length === 1 ? "Item" : "Items"} Selected
              </h2>
            </div>
            {kitItems.length > 0 && (
              <button
                type="button"
                onClick={() => setKitItems([])}
                className="text-[11px] font-mono uppercase text-white/55 hover:text-white"
              >
                Clear Kit
              </button>
            )}
          </div>

          {kitItems.length === 0 ? (
            <div className="py-8 text-center space-y-2 border border-dashed border-white/15 rounded-2xl px-4">
              <p className="text-sm font-semibold text-white">
                Your court kit is empty.
              </p>
              <p className="text-xs text-white/55">
                Pick products from any step on the left, or choose Beginner /
                Tournament mode above.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {kitItems.map((item) => {
                const prod = pool.find((p) => p.slug === item.slug);
                const artworkProd = prod
                  ? getProductArtworkModel(prod)
                  : getProductBySlug(item.slug);
                const matchedVar = prod?.variants.find(
                  (v) => v.sku === item.sku
                );
                const unitPriceInr = matchedVar
                  ? Math.round(matchedVar.pricePaise / 100)
                  : prod
                  ? Math.round(prod.pricePaise / 100)
                  : artworkProd?.price ?? 0;

                return (
                  <div
                    key={`${item.slot}-${item.slug}-${item.sku ?? item.size}`}
                    className="rounded-2xl border border-white/15 bg-black/45 p-3 flex items-center gap-3"
                  >
                    <div className="w-14 h-14 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0">
                      {artworkProd && (
                        <AccessoryArtwork
                          product={artworkProd}
                          className="max-h-full max-w-full object-contain"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {prod?.name ?? artworkProd?.name ?? item.slug}
                      </div>
                      <div className="text-[10px] font-mono text-white/55 truncate">
                        {item.colour} · {item.size}
                      </div>
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="inline-flex items-center border border-white/20 rounded-full px-2 py-0.5 gap-2 text-[11px] font-mono">
                          <button
                            type="button"
                            aria-label="Decrease kit quantity"
                            onClick={() =>
                              handleUpdateKitQty(item.slug, item.sku, -1)
                            }
                          >
                            <Minus size={11} />
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase kit quantity"
                            onClick={() =>
                              handleUpdateKitQty(item.slug, item.sku, 1)
                            }
                          >
                            <Plus size={11} />
                          </button>
                        </div>

                        <span className="font-mono text-xs font-semibold text-white">
                          {formatINR(unitPriceInr * item.quantity)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="Remove item from kit"
                      onClick={() => handleRemoveKitItem(item.slug, item.sku)}
                      className="text-white/40 hover:text-white shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Store Coupon / Verified Discount */}
          {kitItems.length > 0 && (
            <div className="space-y-2.5 border-t border-white/15 pt-4">
              <div className="flex items-center justify-between text-[11px] font-mono text-white/65">
                <span className="inline-flex items-center gap-1.5">
                  <Tag size={12} />
                  <span>Apply Store Coupon</span>
                </span>
                <span>No automatic bundle discount</span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAppliedCouponCode(couponInput.trim().toUpperCase());
                }}
                className="flex gap-2"
              >
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                  className="flex-1 rounded-full border border-white/25 bg-black px-3.5 py-2 text-xs font-mono uppercase text-white focus:outline-none focus:border-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full border border-white/30 text-[10px] font-mono uppercase text-white hover:bg-white hover:text-black"
                >
                  Apply
                </button>
              </form>

              {activeCoupons.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeCoupons.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCouponInput(c.code);
                        setAppliedCouponCode(c.code);
                      }}
                      className={`px-2.5 py-1 rounded-full border text-[10px] font-mono ${
                        appliedCouponCode === c.code
                          ? "bg-white text-black border-white"
                          : "border-white/20 text-white/75 hover:border-white"
                      }`}
                      title={c.description}
                    >
                      {c.code}
                    </button>
                  ))}
                </div>
              )}

              {quote?.couponError && (
                <p className="text-[11px] font-mono text-amber-300">
                  {quote.couponError}
                </p>
              )}
              {quote?.couponCode && quote.discountPaise > 0 && (
                <p className="text-[11px] font-mono text-emerald-400">
                  Applied {quote.couponCode}: {quote.couponDescription}
                </p>
              )}
            </div>
          )}

          {/* Price Breakdown */}
          {kitItems.length > 0 && (
            <div className="border-t border-white/15 pt-4 space-y-2 text-xs font-mono">
              <div className="flex justify-between text-white/70">
                <span>Original Combined Price</span>
                <span>{formatINR(originalDisplayInr)}</span>
              </div>
              {discountDisplayInr > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({quote?.couponCode})</span>
                  <span>-{formatINR(discountDisplayInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-white/70">
                <span>Shipping</span>
                <span>
                  {quote
                    ? quote.shippingPaise === 0
                      ? "FREE"
                      : formatINR(Math.round(quote.shippingPaise / 100))
                    : "Calculated at checkout"}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-white pt-2 border-t border-white/15">
                <span>Final Kit Total</span>
                <span>
                  {quoteBusy ? "..." : formatINR(finalDisplayInr)}
                </span>
              </div>
            </div>
          )}

          {/* Add Complete Kit to Bag + Save Kit */}
          {bagErrorMessage && (
            <div className="rounded-xl border border-red-400/50 bg-red-950/50 p-3 text-xs font-mono text-red-200 flex items-start gap-2">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{bagErrorMessage}</span>
            </div>
          )}

          {bagConfirmMessage && (
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/40 p-3.5 text-xs font-mono text-emerald-200 space-y-2">
              <div className="flex items-start gap-2">
                <Check size={14} className="shrink-0 mt-0.5" />
                <span>{bagConfirmMessage}</span>
              </div>
              <TransitionLink
                href="/cart"
                className="inline-block underline underline-offset-4 text-white font-semibold"
              >
                Proceed to Checkout →
              </TransitionLink>
            </div>
          )}

          <button
            type="button"
            disabled={kitItems.length === 0 || addingKitBusy}
            onClick={handleAddCompleteKitToBag}
            className="btn-solid-white w-full py-3.5 px-5 type-label inline-flex items-center justify-center gap-2 disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ShoppingBag size={14} />
            <span>
              {addingKitBusy ? "Validating Inventory..." : "Add Complete Kit to Bag"}
            </span>
          </button>

          {/* Save Current Kit Form */}
          {kitItems.length > 0 && (
            <form
              onSubmit={handleSaveKit}
              className="border-t border-white/15 pt-4 space-y-2.5"
            >
              <label className="text-[10px] font-mono uppercase tracking-[0.1em] text-white/55 block">
                {customerUser
                  ? "Save Kit to Account"
                  : "Save Kit for This Session"}
              </label>
              <div className="flex gap-2">
                <input
                  required
                  value={saveKitName}
                  onChange={(e) => setSaveKitName(e.target.value)}
                  placeholder="e.g. Weekend Doubles Kit"
                  className="flex-1 rounded-full border border-white/25 bg-black px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full border border-white/30 text-[10px] font-mono uppercase text-white hover:bg-white hover:text-black inline-flex items-center gap-1"
                >
                  <Bookmark size={12} />
                  <span>{activeSavedKitId ? "Update" : "Save"}</span>
                </button>
              </div>
              {saveFeedback && (
                <p className="text-[11px] font-mono text-emerald-300">
                  {saveFeedback}
                </p>
              )}
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
