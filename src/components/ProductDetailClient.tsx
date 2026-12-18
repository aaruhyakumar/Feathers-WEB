"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Footprints,
  Heart,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  Star,
  Truck,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { PRODUCTS, Product, formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { TransitionLink } from "@/components/TransitionLink";
import { CompactProductCard } from "@/components/CompactProductCard";
import { QuickViewDrawer } from "@/components/QuickViewDrawer";
import { CollectionCompareModal } from "@/components/CollectionCompareModal";
import {
  FilterableProduct,
  mapStaticProductToFilterable,
  SHOE_UK_TO_CM,
} from "@/lib/collectionFilter";
import { ProductSizeOptionState } from "@/lib/shoeFitFinder";
import { ShoeFitFinderModal } from "@/components/ShoeFitFinderModal";
import { ShoeSizeGuideModal } from "@/components/ShoeSizeGuideModal";
import { RecentlyViewedSection } from "@/components/RecentlyViewedSection";
import {
  CustomStringingSelection,
  StringingConfigurator,
} from "@/components/StringingConfigurator";
import { ProductReviewsSection } from "@/components/ProductReviewsSection";
import type { ProductReviewSummary } from "@/lib/reviews";
import { SITE } from "@/config/site";

interface LiveVariant {
  id: string;
  sku: string;
  title: string;
  colourName: string;
  colourHex: string;
  sizeLabel: string;
  pricePaise: number;
  availableOnline: number;
  inStock: boolean;
}

interface LiveProductMeta {
  name?: string;
  brand?: string;
  series?: string;
  description?: string | null;
  highlights?: string[];
  compareAtPricePaise?: number | null;
  hsnCode?: string | null;
  gstRateBps?: number | null;
  images?: string[];
  variants?: LiveVariant[];
}

const STATIC_POOL: FilterableProduct[] = PRODUCTS.map(
  mapStaticProductToFilterable
);

function buildSpecRows(product: Product, liveMeta: LiveProductMeta | null) {
  const rows: Array<{ label: string; value: string }> = [
    { label: "Brand", value: product.brand },
    { label: "Series", value: product.series },
  ];

  if (product.category === "racquets") {
    if (product.specs.weight) rows.push({ label: "Weight", value: product.specs.weight });
    if (product.specs.balance) rows.push({ label: "Balance Point", value: product.specs.balance });
    if (product.specs.flex) rows.push({ label: "Shaft Flexibility", value: product.specs.flex });
    if (product.specs.playStyle) rows.push({ label: "Playing Style", value: product.specs.playStyle });
    if (product.specs.level) rows.push({ label: "Player Level", value: product.specs.level });
    if (product.specs.maxTensionLbs) {
      rows.push({
        label: "Max String Tension",
        value: `Up to ${product.specs.maxTensionLbs} lbs`,
      });
    }
    if (product.specs.recommendedTension) {
      rows.push({
        label: "Recommended Tension",
        value: product.specs.recommendedTension,
      });
    }
    const gripSizes = product.sizes.map((s) => s.label).join(", ");
    if (gripSizes) rows.push({ label: "Weight / Grip Options", value: gripSizes });
  } else if (product.category === "shoes") {
    if (product.specs.weight) rows.push({ label: "Shoe Weight", value: product.specs.weight });
    if (product.specs.balance) rows.push({ label: "Court Profile", value: product.specs.balance });
    if (product.specs.flex) rows.push({ label: "Midsole / Chassis", value: product.specs.flex });
    if (product.specs.level) rows.push({ label: "Player Level", value: product.specs.level });
    const sizeRange = product.sizes.map((s) => s.label).join(", ");
    if (sizeRange) rows.push({ label: "Available Sizes", value: sizeRange });
  } else if (product.category === "bags") {
    if (product.specs.weight) rows.push({ label: "Dimensions / Build", value: product.specs.weight });
    if (product.specs.balance) rows.push({ label: "Compartments", value: product.specs.balance });
    if (product.specs.flex) rows.push({ label: "Construction", value: product.specs.flex });
    const cap = product.sizes.map((s) => s.label).join(", ");
    if (cap) rows.push({ label: "Capacity", value: cap });
  } else {
    if (product.specs.weight) rows.push({ label: "Specification", value: product.specs.weight });
    if (product.specs.balance) rows.push({ label: "Profile", value: product.specs.balance });
    if (product.specs.flex) rows.push({ label: "Material / Spec", value: product.specs.flex });
    if (product.specs.accessoryGroup) {
      rows.push({ label: "Equipment Type", value: product.specs.accessoryGroup });
    }
  }

  if (liveMeta?.hsnCode) rows.push({ label: "HSN Code", value: liveMeta.hsnCode });
  if (typeof liveMeta?.gstRateBps === "number") {
    rows.push({
      label: "GST Rate",
      value: `${(liveMeta.gstRateBps / 100).toFixed(0)}% Included`,
    });
  }

  return rows;
}

export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addToBag, wishlistSlugs, toggleWishlist, recordProductView } =
    useMotionContext();
  const isWishlisted = wishlistSlugs.includes(product.slug);

  const [liveMeta, setLiveMeta] = useState<LiveProductMeta | null>(null);
  const [selectedColour, setSelectedColour] = useState(
    product.colours[0]?.name ?? "Standard"
  );
  const [selectedSize, setSelectedSize] = useState(
    product.sizes.find((s) => s.inStock)?.label ??
      product.sizes[0]?.label ??
      "Standard"
  );
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [fitFinderOpen, setFitFinderOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<
    "description" | "specs" | "features" | "shipping" | null
  >("description");

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [reviewSummary, setReviewSummary] =
    useState<ProductReviewSummary | null>(null);
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [stringingSelection, setStringingSelection] =
    useState<CustomStringingSelection>({
      mode: "standard",
      canPurchaseCustom: false,
      selectedString: null,
      selectedTensionLbs: null,
      serviceChargeInr: null,
      configuredTotalInr: product.price,
    });

  const handleStringingChange = useCallback(
    (next: CustomStringingSelection) => {
      setStringingSelection(next);
    },
    []
  );

  // PIN code serviceability check
  const [pincode, setPincode] = useState("");
  const [pinStatus, setPinStatus] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [pinChecking, setPinChecking] = useState(false);

  useEffect(() => {
    recordProductView(product.slug);
  }, [product.slug, recordProductView]);

  useEffect(() => {
    let active = true;
    fetch(`/api/products/${product.slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.product) {
          setLiveMeta(json.product as LiveProductMeta);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [product.slug]);

  const liveVariants = liveMeta?.variants ?? null;

  const activeVariant = useMemo(() => {
    if (!liveVariants || liveVariants.length === 0) return null;
    return (
      liveVariants.find(
        (v) =>
          v.colourName === selectedColour && v.sizeLabel === selectedSize
      ) ??
      liveVariants.find((v) => v.sizeLabel === selectedSize) ??
      liveVariants[0]
    );
  }, [liveVariants, selectedColour, selectedSize]);

  const activeColourObj =
    product.colours.find((c) => c.name === selectedColour) ?? product.colours[0];

  // Genuine deduplicated gallery images only (no synthetic duplicates)
  const galleryImages = useMemo(() => {
    const candidates = [
      activeColourObj?.front,
      activeColourObj?.back,
      product.front,
      product.back,
      ...(product.gallery ?? []),
      ...(liveMeta?.images ?? []),
    ].filter((src): src is string => Boolean(src && src.trim().length > 0));
    return Array.from(new Set(candidates));
  }, [activeColourObj, liveMeta?.images, product.back, product.front, product.gallery]);

  const safeImgIdx = activeImgIdx < galleryImages.length ? activeImgIdx : 0;
  const activeImage = galleryImages[safeImgIdx] ?? activeColourObj?.front ?? product.front;

  const priceInr = activeVariant
    ? Math.round(activeVariant.pricePaise / 100)
    : product.price;

  const compareAtInr =
    liveMeta?.compareAtPricePaise &&
    Math.round(liveMeta.compareAtPricePaise / 100) > priceInr
      ? Math.round(liveMeta.compareAtPricePaise / 100)
      : product.compareAtPrice && product.compareAtPrice > priceInr
      ? product.compareAtPrice
      : null;

  const discountPct = compareAtInr
    ? Math.round(((compareAtInr - priceInr) / compareAtInr) * 100)
    : null;

  const sizeOptions: ProductSizeOptionState[] = useMemo(
    () =>
      product.sizes.map((s) => {
        const matchedVar = liveVariants?.find(
          (v) => v.colourName === selectedColour && v.sizeLabel === s.label
        );
        return {
          label: s.label,
          inStock: matchedVar ? matchedVar.availableOnline > 0 : s.inStock,
          availableOnline: matchedVar?.availableOnline ?? null,
        };
      }),
    [product.sizes, liveVariants, selectedColour]
  );

  const selectedSizeState = sizeOptions.find((s) => s.label === selectedSize);
  const availableStock = activeVariant ? activeVariant.availableOnline : null;
  const customBlocked =
    product.category === "racquets" &&
    stringingSelection.mode === "custom" &&
    !stringingSelection.canPurchaseCustom;
  const canPurchase =
    !customBlocked &&
    (selectedSizeState ? selectedSizeState.inStock : true) &&
    (availableStock === null ? product.inStock : availableStock > 0);
  const effectivePriceInr =
    product.category === "racquets" &&
    stringingSelection.mode === "custom" &&
    stringingSelection.canPurchaseCustom
      ? stringingSelection.configuredTotalInr
      : priceInr;

  const handleColourChange = (colourName: string) => {
    setSelectedColour(colourName);
    setActiveImgIdx(0);
    setZoomActive(false);
  };

  const handleGalleryMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleAdd = (goToCart = false) => {
    if (!canPurchase) return;
    addToBag({
      slug: product.slug,
      sku: activeVariant?.sku,
      name: product.name,
      brand: product.brand,
      price: effectivePriceInr,
      image: activeImage || "",
      size: selectedSize,
      colour: selectedColour,
      quantity,
      ...(product.category === "racquets" &&
      stringingSelection.mode === "custom" &&
      stringingSelection.canPurchaseCustom &&
      stringingSelection.selectedString
        ? {
            stringing: {
              mode: "custom",
              stringSlug: stringingSelection.selectedString.slug,
              stringSku: stringingSelection.selectedString.sku,
              stringName: stringingSelection.selectedString.name,
              stringGauge: stringingSelection.selectedString.thickness,
              stringPrice: Math.round(
                stringingSelection.selectedString.pricePaise / 100
              ),
              tensionLbs: stringingSelection.selectedTensionLbs,
              serviceCharge: stringingSelection.serviceChargeInr,
            },
          }
        : {}),
    });
    if (goToCart) {
      router.push("/cart");
      return;
    }
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
  };

  const handlePinCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pincode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setPinStatus({
        type: "error",
        text: "Enter a valid 6-digit Indian PIN code.",
      });
      return;
    }
    setPinChecking(true);
    try {
      const res = await fetch(
        `/api/checkout/options?pincode=${encodeURIComponent(trimmed)}`
      );
      if (res.ok) {
        const json = await res.json();
        setPinStatus({
          type: "ok",
          text: `Estimated delivery in ${json.estimatedDays} business days · ${
            json.codEligibleForPincode
              ? `Cash on Delivery available up to ${formatINR(
                  Math.round(json.codMaxOrderPaise / 100)
                )}`
              : "Prepaid UPI, Cards & Net Banking only"
          }`,
        });
      } else {
        setPinStatus({
          type: "error",
          text: "Could not verify PIN code serviceability right now.",
        });
      }
    } catch {
      setPinStatus({
        type: "error",
        text: "Unable to check PIN code right now.",
      });
    } finally {
      setPinChecking(false);
    }
  };

  const specRows = useMemo(
    () => buildSpecRows(product, liveMeta),
    [liveMeta, product]
  );

  // Quick-scan 3 summary specs right in the purchase column
  const quickSpecs = useMemo(() => {
    if (product.category === "racquets") {
      return [
        { label: "Weight", value: product.specs.weight },
        { label: "Balance", value: product.specs.balance },
        { label: "Flex", value: product.specs.flex },
      ];
    }
    if (product.category === "shoes") {
      return [
        { label: "Weight", value: product.specs.weight },
        { label: "Court Grip", value: product.specs.balance },
        { label: "Cushioning", value: product.specs.flex },
      ];
    }
    return [
      { label: "Specification", value: product.specs.weight },
      { label: "Profile", value: product.specs.balance },
      { label: "Build", value: product.specs.flex },
    ];
  }, [product]);

  // Real related products: same category peers + complementary equipment
  const relatedProducts = useMemo(() => {
    const sameCategory = STATIC_POOL.filter(
      (p) => p.category === product.category && p.slug !== product.slug
    );
    const complementary =
      product.category === "racquets"
        ? STATIC_POOL.filter(
            (p) =>
              p.slug !== product.slug &&
              (p.specs.accessoryGroup === "Strings" ||
                p.specs.accessoryGroup === "Grips" ||
                p.category === "bags")
          )
        : STATIC_POOL.filter(
            (p) => p.slug !== product.slug && p.category !== product.category
          );
    return [...sameCategory.slice(0, 3), ...complementary.slice(0, 3)].slice(
      0,
      5
    );
  }, [product.category, product.slug]);

  const compareItems = useMemo(
    () =>
      compareSlugs
        .map((s) => STATIC_POOL.find((p) => p.slug === s))
        .filter((p): p is FilterableProduct => Boolean(p)),
    [compareSlugs]
  );

  const toggleCompare = (slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const productDescription =
    product.description ||
    liveMeta?.description?.trim() ||
    `${product.brand} ${product.series} ${product.name} (${product.specs.weight} · ${product.specs.balance} · ${product.specs.flex}), engineered for ${product.specs.level.toLowerCase()} badminton play.`;

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8 sm:space-y-10">
      {/* Compact Breadcrumb Row */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-[11px] font-medium text-black/50"
      >
        <TransitionLink href="/" className="hover:text-black transition-colors">
          Home
        </TransitionLink>
        <ChevronRight size={12} />
        <TransitionLink
          href={`/collections/${product.category}`}
          className="capitalize hover:text-black transition-colors"
        >
          {product.category}
        </TransitionLink>
        <ChevronRight size={12} />
        <span className="text-black truncate">{product.name}</span>
      </nav>

      {/* ─── MAIN 2-COLUMN PDP WORKSPACE (Exact 55% Gallery / 45% Purchase Panel) ─── */}
      <div className="grid grid-cols-1 md:grid-cols-[55fr_45fr] gap-6 lg:gap-10 items-start">
        {/* LEFT COLUMN (55%): Sticky Clean Product Gallery Stage */}
        <div className="w-full md:sticky md:top-[92px] flex flex-col gap-3">
          <div
            onMouseMove={handleGalleryMouseMove}
            onMouseLeave={() => setZoomActive(false)}
            className="relative rounded-2xl border border-black/10 bg-[#F5F6F8] p-4 sm:p-6 flex flex-col justify-between overflow-hidden"
          >
            {/* Top Gallery Bar: Brand/Series + Wishlist */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-black/55">
                  {product.brand} · {product.series}
                </span>
                {activeVariant && (
                  <span className="text-[10px] font-mono text-black/45">
                    SKU {activeVariant.sku}
                  </span>
                )}
              </div>

              <button
                type="button"
                aria-label={
                  isWishlisted ? "Remove from Wishlist" : "Save to Wishlist"
                }
                aria-pressed={isWishlisted}
                onClick={() => toggleWishlist(product.slug)}
                className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                  isWishlisted
                    ? "bg-black text-white border-black"
                    : "bg-white border-black/12 text-black/75 hover:border-black hover:text-black"
                }`}
              >
                <Heart
                  size={15}
                  fill={isWishlisted ? "currentColor" : "none"}
                />
              </button>
            </div>

            {/* Center Product Image with Explicit Responsive Height & Magnifier Zoom */}
            <div
              onClick={() => setZoomActive((z) => !z)}
              className={`relative h-[280px] sm:h-[360px] md:h-[400px] lg:h-[440px] w-full my-3 flex items-center justify-center overflow-hidden ${
                zoomActive ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
            >
              <div
                className="w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
                style={{
                  transform: zoomActive ? "scale(1.65)" : "scale(1)",
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                }}
              >
                <AccessoryArtwork
                  product={product}
                  activeFront={activeImage}
                  priority
                  alt={`${product.brand} ${product.name} (${selectedColour}) — ${product.specs.weight} ${product.specs.balance}`}
                  className="h-[92%] w-auto max-w-[92%] transition-opacity duration-200"
                />
              </div>
            </div>

            {/* Bottom Gallery Bar: Verified Badges + Dot Indicator + Zoom Button */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {product.badges.map((b) => (
                  <span
                    key={b}
                    className="text-[10px] font-semibold uppercase tracking-[0.08em] border border-black/15 bg-white/90 text-black/75 px-2.5 py-1 rounded-full"
                  >
                    {b}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {galleryImages.length > 1 && (
                  <div className="flex items-center gap-1.5 px-2">
                    {galleryImages.map((imgSrc, idx) => (
                      <button
                        key={imgSrc}
                        type="button"
                        aria-label={`View image ${idx + 1}`}
                        onClick={() => {
                          setActiveImgIdx(idx);
                          setZoomActive(false);
                        }}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === safeImgIdx
                            ? "w-5 bg-black"
                            : "w-1.5 bg-black/25 hover:bg-black/50"
                        }`}
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setZoomActive((z) => !z)}
                  aria-label={zoomActive ? "Zoom out" : "Zoom in product image"}
                  className="w-8 h-8 rounded-full border border-black/12 bg-white text-black/75 hover:border-black hover:text-black flex items-center justify-center transition-colors"
                >
                  {zoomActive ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
                </button>
              </div>
            </div>
          </div>

          {/* Real Multi-Image Thumbnails (only rendered if >1 unique product images exist) */}
          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((imgSrc, idx) => {
                const selected = idx === safeImgIdx;
                return (
                  <button
                    key={imgSrc}
                    type="button"
                    onClick={() => {
                      setActiveImgIdx(idx);
                      setZoomActive(false);
                    }}
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border p-2 bg-[#F5F6F8] flex items-center justify-center shrink-0 transition-all ${
                      selected
                        ? "border-black ring-1 ring-black"
                        : "border-black/10 opacity-75 hover:opacity-100 hover:border-black/35"
                    }`}
                  >
                    <Image
                      src={imgSrc}
                      alt={`${product.brand} ${product.name} (${selectedColour}) angle ${idx + 1}`}
                      width={80}
                      height={80}
                      sizes="80px"
                      quality={75}
                      loading="lazy"
                      className="max-h-full max-w-full w-auto h-auto object-contain"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (45%): Compact Professional E-Commerce Purchase Panel */}
        <div className="w-full flex flex-col gap-3.5">
          {/* 1-5: Category/Brand, Title, Price, Discount & GST */}
          <div className="space-y-1.5 pb-3.5 border-b border-black/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-black/55">
                {product.brand} · {product.category}
              </span>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                  canPurchase
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {availableStock !== null
                  ? availableStock > 0
                    ? `${availableStock} in stock`
                    : "Out of stock"
                  : product.inStock
                  ? "In stock"
                  : "Out of stock"}
              </span>
            </div>

            <h1
              className="text-[24px] sm:text-[28px] lg:text-[32px] font-bold tracking-[-0.025em] leading-[1.14] text-black"
              style={{
                fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
              }}
            >
              {product.name}
            </h1>

            {reviewSummary &&
              reviewSummary.totalReviews > 0 &&
              reviewSummary.averageRating !== null && (
                <a
                  href="#customer-reviews"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-black/75 hover:text-black transition-colors pt-0.5"
                >
                  <Star size={13} className="fill-black text-black" />
                  <span className="font-semibold tabular-nums text-black">
                    {reviewSummary.averageRating.toFixed(1)}
                  </span>
                  <span className="text-black/45">
                    ({reviewSummary.totalReviews} review
                    {reviewSummary.totalReviews === 1 ? "" : "s"})
                  </span>
                </a>
              )}

            <div className="flex items-baseline flex-wrap gap-2 pt-0.5">
              <span className="text-[22px] sm:text-[25px] font-bold tracking-[-0.02em] text-black tabular-nums">
                {formatINR(priceInr)}
              </span>
              {compareAtInr && (
                <span className="text-[15px] text-black/45 line-through tabular-nums">
                  {formatINR(compareAtInr)}
                </span>
              )}
              {discountPct && discountPct > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black text-white">
                  Save {discountPct}%
                </span>
              )}
            </div>

            <p className="text-[11px] text-black/50">
              Inclusive of GST
              {liveMeta?.hsnCode ? ` · HSN ${liveMeta.hsnCode}` : ""}
            </p>

            <p className="text-[13px] text-black/75 leading-relaxed pt-1.5">
              {productDescription}
            </p>
          </div>

          {/* 6: Colour Selection */}
          {product.colours.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-black">
                  Colour:{" "}
                  <span className="font-normal text-black/65">
                    {selectedColour}
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {product.colours.map((c) => {
                  const selected = c.name === selectedColour;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      aria-label={`Select colour ${c.name}`}
                      aria-pressed={selected}
                      onClick={() => handleColourChange(c.name)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[12px] font-medium transition-all ${
                        selected
                          ? "border-black bg-black text-white"
                          : "border-black/15 bg-white text-black/80 hover:border-black"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7 & 8: Size / Specification Selector */}
          {product.sizes.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-black">
                  {product.category === "shoes"
                    ? "Shoe Size (UK)"
                    : product.category === "racquets"
                    ? "Weight / Grip Size"
                    : "Size / Variant"}
                </span>

                {product.category === "shoes" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFitFinderOpen(true)}
                      className="text-[11px] font-semibold text-black underline underline-offset-4 hover:opacity-70 inline-flex items-center gap-1"
                    >
                      <Footprints size={12} />
                      <span>Find My Size</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSizeGuideOpen(true)}
                      className="text-[11px] font-medium text-black/65 hover:text-black inline-flex items-center gap-1"
                    >
                      <Ruler size={12} />
                      <span>Size Chart</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {sizeOptions.map((s) => {
                  const footCm =
                    product.category === "shoes"
                      ? SHOE_UK_TO_CM[s.label]
                      : undefined;
                  const active = selectedSize === s.label;
                  return (
                    <button
                      key={s.label}
                      type="button"
                      disabled={!s.inStock}
                      onClick={() => setSelectedSize(s.label)}
                      className={`h-9 px-3.5 rounded-lg border text-[12px] font-medium transition-colors ${
                        !s.inStock
                          ? "border-black/10 bg-[#F5F6F8] text-black/35 line-through cursor-not-allowed"
                          : active
                          ? "bg-black text-white border-black font-semibold"
                          : "bg-white text-black border-black/20 hover:border-black"
                      }`}
                    >
                      {s.label}
                      {footCm ? ` · ${footCm}` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9: Custom Stringing Configurator */}
          {product.category === "racquets" && (
            <StringingConfigurator
              product={product}
              racketPriceInr={priceInr}
              selectedColour={selectedColour}
              selectedSize={selectedSize}
              onChange={handleStringingChange}
            />
          )}

          {/* 10: Quantity + Primary ADD TO BAG + BUY NOW + Wishlist */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="h-11 inline-flex items-center border border-black/20 rounded-xl bg-white px-2.5 gap-3 shrink-0">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-1 text-black/75 hover:text-black"
                >
                  <Minus size={14} strokeWidth={1.75} />
                </button>
                <span className="text-[13px] font-semibold tabular-nums w-5 text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQuantity((q) =>
                      availableStock ? Math.min(availableStock, q + 1) : q + 1
                    )
                  }
                  className="p-1 text-black/75 hover:text-black"
                >
                  <Plus size={14} strokeWidth={1.75} />
                </button>
              </div>

              <button
                type="button"
                disabled={!canPurchase}
                onClick={() => handleAdd(false)}
                className="flex-1 h-11 rounded-xl bg-black text-white hover:bg-black/88 disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-semibold uppercase tracking-[0.1em] inline-flex items-center justify-center gap-2 transition-colors"
              >
                {added ? (
                  <>
                    <Check size={15} />
                    <span>Added to Bag</span>
                  </>
                ) : customBlocked ? (
                  <span>Select Standard Racket Above</span>
                ) : !canPurchase ? (
                  <span>Out of Stock</span>
                ) : (
                  <span>Add to Bag</span>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!canPurchase}
                onClick={() => handleAdd(true)}
                className="flex-1 h-11 rounded-xl border border-black/25 bg-white text-black hover:border-black hover:bg-[#F8F9FA] disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors"
              >
                Buy Now
              </button>

              <button
                type="button"
                aria-label={isWishlisted ? "Remove from Wishlist" : "Save"}
                onClick={() => toggleWishlist(product.slug)}
                className={`h-11 px-4 rounded-xl border inline-flex items-center gap-1.5 text-[12px] font-semibold transition-colors ${
                  isWishlisted
                    ? "bg-black text-white border-black"
                    : "bg-white text-black border-black/20 hover:border-black"
                }`}
              >
                <Heart
                  size={14}
                  fill={isWishlisted ? "currentColor" : "none"}
                />
                <span>{isWishlisted ? "Saved" : "Save"}</span>
              </button>
            </div>

            {added && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 flex items-center justify-between text-[12px] text-emerald-800">
                <span>Added {product.name} to your shopping bag.</span>
                <TransitionLink
                  href="/cart"
                  className="font-semibold underline underline-offset-2"
                >
                  View Bag →
                </TransitionLink>
              </div>
            )}
          </div>

          {/* Compact Key Specifications Strip */}
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-black/10 bg-[#F8F9FA] p-3.5">
            {quickSpecs.map((item) => (
              <div key={item.label} className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-black/45 block">
                  {item.label}
                </span>
                <span className="text-[12px] font-semibold text-black block truncate mt-0.5">
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          {/* PIN-code Delivery Serviceability Checker */}
          <form
            onSubmit={handlePinCheck}
            className="rounded-xl border border-black/10 bg-white p-3.5 space-y-2"
          >
            <label
              htmlFor="pdp-pincode"
              className="text-[11px] font-semibold uppercase tracking-[0.08em] text-black/75 flex items-center gap-1.5"
            >
              <Truck size={14} />
              <span>Check Delivery &amp; COD Availability</span>
            </label>
            <div className="flex gap-2">
              <input
                id="pdp-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit PIN (e.g. 560038)"
                className="flex-1 h-10 border border-black/20 rounded-lg px-3 text-[13px] bg-white focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                disabled={pinChecking}
                className="h-10 px-5 rounded-lg bg-black text-white hover:bg-black/85 disabled:opacity-50 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors shrink-0"
              >
                {pinChecking ? "..." : "Check"}
              </button>
            </div>
            {pinStatus && (
              <p
                className={`text-[12px] leading-snug pt-0.5 ${
                  pinStatus.type === "error"
                    ? "text-red-600"
                    : "text-emerald-700"
                }`}
              >
                {pinStatus.text}
              </p>
            )}
          </form>
        </div>
      </div>

      {/* ─── ORGANIZED DETAILS ACCORDION (Description, Technical Specs, Features, Shipping & Returns) ─── */}
      <section
        aria-label="Detailed Product Information"
        className="rounded-2xl border border-black/10 bg-[#FAFAFA] divide-y divide-black/10 px-5 sm:px-8"
      >
        <h2 className="sr-only">
          {product.brand} {product.name} Description, Technical Specifications &amp; Shipping
        </h2>
        {/* Description */}
        <div className="py-4 sm:py-5">
          <button
            type="button"
            aria-expanded={openAccordion === "description"}
            onClick={() =>
              setOpenAccordion((prev) =>
                prev === "description" ? null : "description"
              )
            }
            className="w-full flex items-center justify-between text-left"
          >
            <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-black">
              Description
            </span>
            {openAccordion === "description" ? (
              <Minus size={16} />
            ) : (
              <Plus size={16} />
            )}
          </button>
          {openAccordion === "description" && (
            <div className="pt-3 text-[14px] leading-relaxed text-black/75 max-w-3xl">
              {productDescription}
            </div>
          )}
        </div>

        {/* Technical Specifications */}
        <div className="py-4 sm:py-5">
          <button
            type="button"
            aria-expanded={openAccordion === "specs"}
            onClick={() =>
              setOpenAccordion((prev) => (prev === "specs" ? null : "specs"))
            }
            className="w-full flex items-center justify-between text-left"
          >
            <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-black">
              Technical Specifications
            </span>
            {openAccordion === "specs" ? (
              <Minus size={16} />
            ) : (
              <Plus size={16} />
            )}
          </button>
          {openAccordion === "specs" && (
            <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
              {specRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-4 border-b border-black/8 pb-2"
                >
                  <span className="text-[12px] text-black/55">{row.label}</span>
                  <span className="text-[12px] font-semibold text-black text-right">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Features & Benefits */}
        <div className="py-4 sm:py-5">
          <button
            type="button"
            aria-expanded={openAccordion === "features"}
            onClick={() =>
              setOpenAccordion((prev) =>
                prev === "features" ? null : "features"
              )
            }
            className="w-full flex items-center justify-between text-left"
          >
            <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-black">
              Features &amp; Court Highlights
            </span>
            {openAccordion === "features" ? (
              <Minus size={16} />
            ) : (
              <Plus size={16} />
            )}
          </button>
          {openAccordion === "features" && (
            <ul className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-black/75">
              {product.badges.map((badge) => (
                <li key={badge} className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-black shrink-0" />
                  <span>{badge}</span>
                </li>
              ))}
              <li className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-black shrink-0" />
                <span>
                  Authentic {product.brand} {product.series} hardware sourced
                  for {product.specs.level.toLowerCase()} play
                </span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-black shrink-0" />
                <span>
                  Calibrated specification: {product.specs.weight} ·{" "}
                  {product.specs.balance}
                </span>
              </li>
            </ul>
          )}
        </div>

        {/* Shipping & Return Policies (strictly verified store rules) */}
        <div className="py-4 sm:py-5">
          <button
            type="button"
            aria-expanded={openAccordion === "shipping"}
            onClick={() =>
              setOpenAccordion((prev) =>
                prev === "shipping" ? null : "shipping"
              )
            }
            className="w-full flex items-center justify-between text-left"
          >
            <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-black">
              Shipping &amp; Returns
            </span>
            {openAccordion === "shipping" ? (
              <Minus size={16} />
            ) : (
              <Plus size={16} />
            )}
          </button>
          {openAccordion === "shipping" && (
            <div className="pt-3 space-y-2.5 text-[13px] text-black/75 leading-relaxed max-w-3xl">
              <p>
                Orders confirmed before 2:00 PM IST dispatch the same business
                day. Orders above ₹
                {SITE.freeShippingThreshold.toLocaleString("en-IN")} qualify for
                free insured delivery (2–3 business days metro; 4–6 days rest of
                India).
              </p>
              <p>
                Unused gear with original factory packaging may be returned within
                7 days via the{" "}
                <TransitionLink
                  href="/account"
                  className="font-semibold text-black underline underline-offset-2"
                >
                  Orders portal
                </TransitionLink>
                . View full{" "}
                <TransitionLink
                  href="/policies/shipping"
                  className="font-semibold text-black underline underline-offset-2"
                >
                  Shipping
                </TransitionLink>{" "}
                and{" "}
                <TransitionLink
                  href="/policies/returns"
                  className="font-semibold text-black underline underline-offset-2"
                >
                  Returns
                </TransitionLink>{" "}
                policies.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ─── CUSTOMER REVIEWS & RATINGS ─── */}
      <ProductReviewsSection
        productSlug={product.slug}
        productName={product.name}
        onSummaryChange={setReviewSummary}
      />

      {/* ─── YOU ALSO LIKE (Compact Related Products Grid) ─── */}
      {relatedProducts.length > 0 && (
        <section
          aria-label="You Also Like"
          className="pt-4 border-t border-black/10 space-y-5"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/45 block mb-1">
                COMPLEMENTARY &amp; SIMILAR GEAR
              </span>
              <h2
                className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-black"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                You Also Like
              </h2>
            </div>

            <TransitionLink
              href={`/collections/${product.category}`}
              className="text-[12px] font-semibold text-black hover:opacity-70 transition-opacity"
            >
              View All {product.category} →
            </TransitionLink>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {relatedProducts.map((rel) => (
              <CompactProductCard
                key={rel.slug}
                product={rel}
                isWishlisted={wishlistSlugs.includes(rel.slug)}
                isCompared={compareSlugs.includes(rel.slug)}
                onToggleWishlist={toggleWishlist}
                onToggleCompare={toggleCompare}
                onQuickView={(fallback) => setQuickViewProduct(fallback)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed History */}
      <RecentlyViewedSection excludeSlug={product.slug} />

      {/* Contextual Category, Sibling Gear & Buying Guide Internal Links */}
      <nav
        aria-label="Explore related badminton equipment and guides"
        className="pt-4 border-t border-black/10 flex flex-wrap items-center gap-2 text-[12px]"
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/45 mr-1">
          Explore More:
        </span>
        <TransitionLink
          href={`/collections/${product.category}`}
          className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
        >
          All {product.category === "racquets" ? "Badminton Rackets" : product.category === "shoes" ? "Court Shoes" : product.category === "bags" ? "Kit Bags" : product.category === "apparel" ? "Badminton Apparel" : "Court Accessories"}
        </TransitionLink>
        {product.category === "racquets" && (
          <>
            <TransitionLink
              href="/guides/how-to-choose-a-badminton-racket"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Racket Buying Guide
            </TransitionLink>
            <TransitionLink
              href="/guides/3u-vs-4u-badminton-rackets"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              3U vs 4U Weight Guide
            </TransitionLink>
            <TransitionLink
              href="/collections/accessories?group=Strings"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Badminton Strings
            </TransitionLink>
          </>
        )}
        {product.category === "shoes" && (
          <>
            <TransitionLink
              href="/guides/how-to-choose-badminton-shoes"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Badminton Shoe Buying Guide
            </TransitionLink>
            <TransitionLink
              href="/collections/apparel"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Court Socks &amp; Apparel
            </TransitionLink>
          </>
        )}
        {product.category === "bags" && (
          <>
            <TransitionLink
              href="/guides/how-to-choose-a-badminton-kit-bag"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Kit Bag Buying Guide
            </TransitionLink>
            <TransitionLink
              href="/collections/racquets"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Badminton Rackets
            </TransitionLink>
          </>
        )}
        {product.category === "apparel" && (
          <>
            <TransitionLink
              href="/guides/badminton-equipment-checklist-for-beginners"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Beginner Equipment Checklist
            </TransitionLink>
            <TransitionLink
              href="/collections/shoes"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Court Shoes
            </TransitionLink>
          </>
        )}
        {product.category === "accessories" && (
          <>
            <TransitionLink
              href="/guides/badminton-racket-string-tension-guide"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              String Tension Guide
            </TransitionLink>
            <TransitionLink
              href="/collections/racquets"
              className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
            >
              Badminton Rackets
            </TransitionLink>
          </>
        )}
        {product.category !== "accessories" && (
          <TransitionLink
            href="/collections/accessories?group=Shuttles"
            className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
          >
            Feather Shuttlecocks
          </TransitionLink>
        )}
        <TransitionLink
          href="/racket-finder"
          className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
        >
          Smart Racket Finder
        </TransitionLink>
        <TransitionLink
          href="/court-kit-builder"
          className="px-3 py-1 rounded-full border border-black/15 text-black/80 hover:border-black hover:text-black transition-colors"
        >
          Build Court Kit
        </TransitionLink>
      </nav>

      {/* Shoe Fit Modals */}
      {product.category === "shoes" && (
        <>
          <ShoeFitFinderModal
            open={fitFinderOpen}
            product={product}
            activeColourName={selectedColour}
            activeImage={activeImage || ""}
            sizeOptions={sizeOptions}
            onClose={() => setFitFinderOpen(false)}
            onSelectSize={(sizeLabel) => setSelectedSize(sizeLabel)}
          />
          <ShoeSizeGuideModal
            open={sizeGuideOpen}
            product={product}
            sizeOptions={sizeOptions}
            onClose={() => setSizeGuideOpen(false)}
            onOpenFitFinder={() => setFitFinderOpen(true)}
          />
        </>
      )}

      {/* Related Gear Quick View & Compare Modals */}
      <QuickViewDrawer
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />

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
