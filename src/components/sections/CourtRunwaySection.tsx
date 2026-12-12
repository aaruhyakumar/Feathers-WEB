"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Pause,
  Play,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MOTION } from "@/config/site";
import { formatINR, Product } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { DecryptedText } from "@/components/reactbits/DecryptedText";
import { SplitBlurText } from "@/components/reactbits/SplitBlurText";
import {
  getCourtKitProducts,
  getRunwayItems,
  resolveRunwayImage,
  RUNWAY_CATEGORIES,
  RunwayCategoryId,
  RunwayProductItem,
} from "@/components/runway/runwayData";
import { ProductSpotlightModal } from "@/components/runway/ProductSpotlightModal";
import { CourtKitDialog } from "@/components/runway/CourtKitDialog";

const ITEM_COUNT = 6;
const AUTOPLAY_MS = 3500;

function wrapIndex(idx: number, len = ITEM_COUNT): number {
  return ((idx % len) + len) % len;
}

function getDefaultSize(product: Product): string {
  const firstInStock = product.sizes.find((s) => s.inStock) ?? product.sizes[0];
  return firstInStock?.label ?? "Standard";
}

export interface CourtRunwaySectionProps {
  id?: string;
  theme?: "light" | "dark";
  eyebrow?: string;
  title?: string;
  description?: string;
  defaultCategory?: RunwayCategoryId;
  showCategoryTabs?: boolean;
}

export function CourtRunwaySection({
  id = "court-runway",
  theme = "dark",
  eyebrow = "S2 · 3D EXHIBITION RUNWAY",
  title = "Engineered for the Court.",
  description = "Explore performance rackets, court footwear and essential badminton gear.",
  defaultCategory = "rackets",
  showCategoryTabs = true,
}: CourtRunwaySectionProps) {
  const isDark = theme === "dark";
  const { reducedMotion, lowPerf, addToBag, cartCount } = useMotionContext();

  const [categoryId, setCategoryId] = useState<RunwayCategoryId>(defaultCategory);
  const items = useMemo(() => getRunwayItems(categoryId), [categoryId]);
  const activeCategory = useMemo(
    () =>
      RUNWAY_CATEGORIES.find((c) => c.id === categoryId) ?? RUNWAY_CATEGORIES[0],
    [categoryId]
  );

  // Ring state & spring refs
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isStageHovered, setIsStageHovered] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const targetPosRef = useRef<number>(0);
  const currentPosRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const activeIndexRef = useRef<number>(0);
  const pointerTiltRef = useRef<{ x: number; y: number; targetX: number; targetY: number }>({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
  });

  // Drag state
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startPos: number;
    lastX: number;
    moved: boolean;
  }>({ active: false, startX: 0, startPos: 0, lastX: 0, moved: false });
  const [isDraggingUI, setIsDraggingUI] = useState(false);

  // Selected variants per product slug
  const [colourBySlug, setColourBySlug] = useState<Record<string, number>>({});
  const [sizeBySlug, setSizeBySlug] = useState<Record<string, string>>({});

  // Popups & mobile sheet
  const [spotlightItem, setSpotlightItem] = useState<RunwayProductItem | null>(null);
  const [spotlightSourceRect, setSpotlightSourceRect] = useState<DOMRect | null>(null);
  const [kitDialogOpen, setKitDialogOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Add to cart & Complete Your Court Kit states
  const [detailAddStatus, setDetailAddStatus] = useState<"idle" | "adding" | "success">("idle");
  const [detailError, setDetailError] = useState("");
  const [kitSelectedSlugs, setKitSelectedSlugs] = useState<Record<string, boolean>>({});
  const [kitCtaStatus, setKitCtaStatus] = useState<"idle" | "loading" | "success">("idle");
  const [kitError, setKitError] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const activeItem = items[activeIndex] ?? items[0];
  const activeProduct = activeItem?.product;
  const activeColourIdx = activeProduct ? colourBySlug[activeProduct.slug] ?? 0 : 0;
  const activeSize = activeProduct
    ? sizeBySlug[activeProduct.slug] ?? getDefaultSize(activeProduct)
    : "";

  const kitProducts = useMemo(
    () => (activeProduct ? getCourtKitProducts(activeProduct) : []),
    [activeProduct]
  );

  // Ensure kit checkboxes default to selected when active product changes
  useEffect(() => {
    if (!kitProducts.length) return;
    setKitSelectedSlugs((prev) => {
      const next: Record<string, boolean> = {};
      kitProducts.forEach((p) => {
        next[p.slug] = prev[p.slug] ?? true;
      });
      return next;
    });
    setKitError("");
  }, [kitProducts]);

  // Smooth category transition: reset ring gently to slot 0
  const handleSelectCategory = useCallback((nextCat: RunwayCategoryId) => {
    if (nextCat === categoryId) return;
    setCategoryId(nextCat);
    targetPosRef.current = 0;
    currentPosRef.current = 0;
    velocityRef.current = 0;
    activeIndexRef.current = 0;
    setActiveIndex(0);
    setDetailError("");
    setDetailAddStatus("idle");
  }, [categoryId]);

  const stepRing = useCallback((delta: number) => {
    targetPosRef.current += delta;
  }, []);

  const goToSlot = useCallback((targetSlot: number) => {
    const curr = targetPosRef.current;
    const currMod = wrapIndex(Math.round(curr));
    let diff = targetSlot - currMod;
    if (diff > ITEM_COUNT / 2) diff -= ITEM_COUNT;
    if (diff < -ITEM_COUNT / 2) diff += ITEM_COUNT;
    targetPosRef.current = Math.round(curr) + diff;
  }, []);

  // 5-second autoplay
  useEffect(() => {
    if (
      !isPlaying ||
      isStageHovered ||
      isDraggingUI ||
      Boolean(spotlightItem) ||
      kitDialogOpen ||
      mobileSheetOpen ||
      reducedMotion
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      targetPosRef.current += 1;
    }, AUTOPLAY_MS);

    return () => window.clearInterval(interval);
  }, [
    isPlaying,
    isStageHovered,
    isDraggingUI,
    spotlightItem,
    kitDialogOpen,
    mobileSheetOpen,
    reducedMotion,
  ]);

  // 60fps-normalized spring physics + 3D depth layout loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const updateRingTransforms = (now: number) => {
      const dt = Math.min(2.5, Math.max(0.25, (now - lastTime) / 16.6667));
      lastTime = now;

      const stage = stageRef.current;
      const stageWidth = stage?.clientWidth || 760;
      const isCompact = stageWidth < 640;
      const radiusX = isCompact ? stageWidth * 0.34 : Math.min(320, stageWidth * 0.36);

      if (reducedMotion) {
        currentPosRef.current = targetPosRef.current;
        velocityRef.current = 0;
        pointerTiltRef.current.x = 0;
        pointerTiltRef.current.y = 0;
      } else {
        const stiffness = 0.145;
        const damping = Math.pow(0.78, dt);
        const force = (targetPosRef.current - currentPosRef.current) * stiffness * dt;
        velocityRef.current = (velocityRef.current + force) * damping;
        currentPosRef.current += velocityRef.current * dt;

        const tiltStep = 1 - Math.pow(0.88, dt);
        pointerTiltRef.current.x +=
          (pointerTiltRef.current.targetX - pointerTiltRef.current.x) * tiltStep;
        pointerTiltRef.current.y +=
          (pointerTiltRef.current.targetY - pointerTiltRef.current.y) * tiltStep;
      }

      const nearest = wrapIndex(Math.round(currentPosRef.current));
      if (nearest !== activeIndexRef.current) {
        activeIndexRef.current = nearest;
        setActiveIndex(nearest);
      }

      for (let i = 0; i < ITEM_COUNT; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        let delta = (i - currentPosRef.current) % ITEM_COUNT;
        if (delta > ITEM_COUNT / 2) delta -= ITEM_COUNT;
        if (delta < -ITEM_COUNT / 2) delta += ITEM_COUNT;
        if (delta > ITEM_COUNT / 2) delta -= ITEM_COUNT;

        const angle = delta * ((Math.PI * 2) / ITEM_COUNT);
        const x = Math.sin(angle) * radiusX;
        const cosZ = Math.cos(angle); // +1 front center, -1 back
        const depthNorm = (cosZ + 1) / 2; // 0..1

        const scale = 0.50 + 0.50 * depthNorm;
        const opacity = 0.18 + 0.82 * Math.pow(depthNorm, 1.35);
        const yOffset = (1 - depthNorm) * -26;
        const rotateY = -Math.sin(angle) * 20 + (depthNorm > 0.88 ? pointerTiltRef.current.x * 7 : 0);
        const rotateX = depthNorm > 0.88 ? -pointerTiltRef.current.y * 5 : 0;
        const blurPx =
          reducedMotion || lowPerf ? 0 : Math.max(0, (1 - depthNorm) * 5.2);
        const zIndex = Math.round(depthNorm * 40);

        el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${yOffset.toFixed(2)}px), ${(cosZ * 140).toFixed(1)}px) scale(${scale.toFixed(4)}) rotateY(${rotateY.toFixed(2)}deg) rotateX(${rotateX.toFixed(2)}deg)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter = blurPx > 0.25 ? `blur(${blurPx.toFixed(2)}px)` : "none";
        el.style.zIndex = String(zIndex);
      }

      rafId = window.requestAnimationFrame(updateRingTransforms);
    };

    rafId = window.requestAnimationFrame(updateRingTransforms);
    return () => window.cancelAnimationFrame(rafId);
  }, [items, reducedMotion, lowPerf]);

  // Pointer drag / swipe handlers
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button[data-ring-control]")) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startPos: targetPosRef.current,
      lastX: e.clientX,
      moved: false,
    };
    setIsDraggingUI(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (stage && !reducedMotion) {
      const rect = stage.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      pointerTiltRef.current.targetX = Math.max(-1, Math.min(1, nx));
      pointerTiltRef.current.targetY = Math.max(-1, Math.min(1, ny));
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragRef.current.moved = true;
    }
    dragRef.current.lastX = e.clientX;
    targetPosRef.current = dragRef.current.startPos - dx / 185;
  };

  const handleStagePointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDraggingUI(false);
    targetPosRef.current = Math.round(targetPosRef.current);
  };

  const handleStagePointerLeave = () => {
    setIsStageHovered(false);
    pointerTiltRef.current.targetX = 0;
    pointerTiltRef.current.targetY = 0;
    if (dragRef.current.active) {
      handleStagePointerUp();
    }
  };

  const openSpotlightFor = (idx: number) => {
    if (dragRef.current.moved) return;
    if (idx !== activeIndex) {
      goToSlot(idx);
      return;
    }
    const cardEl = cardRefs.current[idx];
    setSpotlightSourceRect(cardEl ? cardEl.getBoundingClientRect() : null);
    setSpotlightItem(items[idx] ?? null);
  };

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stepRing(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepRing(-1);
    } else if (e.key === "Enter" || e.key === " ") {
      if ((e.target as HTMLElement) === stageRef.current) {
        e.preventDefault();
        openSpotlightFor(activeIndex);
      }
    }
  };

  // Add active product from Product Details panel
  const handleDetailAddToCart = () => {
    if (!activeProduct) return;
    const sizeObj =
      activeProduct.sizes.find((s) => s.label === activeSize) ??
      activeProduct.sizes[0];
    if (!activeProduct.inStock || !sizeObj?.inStock) {
      setDetailError("Selected variant is currently unavailable.");
      return;
    }
    setDetailError("");
    setDetailAddStatus("adding");

    const colourObj = activeProduct.colours[activeColourIdx] ?? activeProduct.colours[0];
    const resolved = resolveRunwayImage(activeProduct, activeColourIdx);

    window.setTimeout(() => {
      addToBag({
        slug: activeProduct.slug,
        name: activeProduct.name,
        brand: activeProduct.brand,
        price: activeProduct.price,
        image: resolved.front || activeItem.displayImage,
        size: sizeObj.label,
        colour: colourObj?.name ?? "Standard",
        quantity: 1,
      });
      setDetailAddStatus("success");
      showToast(`Added ${activeProduct.name} (${sizeObj.label}) to Your Court Kit`);
      window.setTimeout(() => setDetailAddStatus("idle"), 1600);
    }, 220);
  };

  // Complete Your Court Kit total & batch add
  const selectedKitItems = useMemo(
    () => kitProducts.filter((p) => kitSelectedSlugs[p.slug] !== false),
    [kitProducts, kitSelectedSlugs]
  );

  const kitTotal = useMemo(
    () => selectedKitItems.reduce((sum, p) => sum + p.price, 0),
    [selectedKitItems]
  );

  const handleAddKitBundle = () => {
    if (selectedKitItems.length === 0) {
      setKitError("Select at least one item to add to Your Court Kit.");
      return;
    }

    for (const prod of selectedKitItems) {
      const sz = sizeBySlug[prod.slug] ?? getDefaultSize(prod);
      const szObj = prod.sizes.find((s) => s.label === sz) ?? prod.sizes[0];
      if (!prod.inStock || !szObj?.inStock) {
        setKitError(`${prod.name} (${sz}) is currently out of stock.`);
        return;
      }
    }

    setKitError("");
    setKitCtaStatus("loading");

    window.setTimeout(() => {
      selectedKitItems.forEach((prod) => {
        const cIdx = colourBySlug[prod.slug] ?? 0;
        const sz = sizeBySlug[prod.slug] ?? getDefaultSize(prod);
        const szObj = prod.sizes.find((s) => s.label === sz) ?? prod.sizes[0];
        const cObj = prod.colours[cIdx] ?? prod.colours[0];
        const img = resolveRunwayImage(prod, cIdx).front;
        addToBag({
          slug: prod.slug,
          name: prod.name,
          brand: prod.brand,
          price: prod.price,
          image: img,
          size: szObj?.label ?? "Standard",
          colour: cObj?.name ?? "Standard",
          quantity: 1,
        });
      });

      setKitCtaStatus("success");
      showToast(
        `Added ${selectedKitItems.length} court ${
          selectedKitItems.length === 1 ? "item" : "items"
        } to Your Court Kit`
      );
      window.setTimeout(() => setKitCtaStatus("idle"), 1800);
    }, 360);
  };

  if (!activeProduct) return null;

  const activeResolved = resolveRunwayImage(activeProduct, activeColourIdx);
  const activeSizeObj =
    activeProduct.sizes.find((s) => s.label === activeSize) ??
    activeProduct.sizes[0];
  const isActiveAvailable =
    activeProduct.inStock && (activeSizeObj ? activeSizeObj.inStock : true);

  return (
    <section
      id={id}
      data-theme={theme}
      className={`relative w-full overflow-hidden py-20 lg:py-28 border-t ${
        isDark
          ? "bg-[#050608] text-white border-white/15"
          : "bg-white text-black border-black"
      }`}
    >
      {/* Subtle architectural grid + ambient studio glow */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none ${
          isDark ? "studio-grid-dark opacity-70" : "studio-grid-light"
        }`}
      />
      {isDark && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 38% 42%, rgba(255,255,255,0.08) 0%, rgba(16,18,24,0.4) 45%, rgba(5,6,8,0.96) 80%)",
          }}
        />
      )}

      <div className="site-container relative z-10">
        {/* Top Editorial Header & Category Selectors */}
        <div
          className={`flex flex-col gap-8 pb-8 border-b ${
            isDark ? "border-white/15" : "border-black"
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <DecryptedText
                text={eyebrow}
                animateOn="view"
                className={`type-label block mb-3 ${
                  isDark ? "text-white/60" : "text-black/60"
                }`}
              />
              <SplitBlurText
                text={title}
                as="h2"
                className={`type-heading ${isDark ? "text-white" : "text-black"}`}
              />
              <p
                className={`type-body mt-3 max-w-xl ${
                  isDark ? "text-white/70" : "text-black/70"
                }`}
              >
                {description}
              </p>
            </div>

            {/* Your Court Kit Trigger */}
            <div className="flex items-center gap-3 self-start lg:self-end">
              <button
                type="button"
                onClick={() => setKitDialogOpen(true)}
                className={`px-5 py-3 rounded-full border transition-colors inline-flex items-center gap-2.5 type-label ${
                  isDark
                    ? "border-white/25 bg-white/[0.04] text-white hover:bg-white hover:text-black"
                    : "border-black bg-white text-black hover:bg-black hover:text-white"
                }`}
              >
                <ShoppingBag size={15} />
                <span>Your Court Kit</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono text-[10px] ${
                    isDark ? "bg-white text-black" : "bg-black text-white"
                  }`}
                >
                  {cartCount}
                </span>
              </button>
            </div>
          </div>

          {/* 3 Category Selectors */}
          {showCategoryTabs ? (
            <div
              role="tablist"
              aria-label="Equipment categories"
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                {RUNWAY_CATEGORIES.map((cat) => {
                  const selected = cat.id === categoryId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectCategory(cat.id)}
                      className={`px-5 py-2.5 rounded-full border font-mono text-xs uppercase tracking-[0.12em] transition-all duration-300 ${
                        selected
                          ? isDark
                            ? "bg-white text-black border-white font-semibold shadow-[0_0_24px_rgba(255,255,255,0.2)]"
                            : "bg-black text-white border-black font-semibold"
                          : isDark
                          ? "bg-transparent text-white/75 border-white/20 hover:border-white/60 hover:text-white"
                          : "bg-white text-black/75 border-black/25 hover:border-black hover:text-black"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <span
                className={`font-mono text-[11px] uppercase tracking-[0.14em] hidden md:inline ${
                  isDark ? "text-white/50" : "text-black/55"
                }`}
              >
                {activeCategory.eyebrow} · 06 MODELS
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.14em] ${
                  isDark ? "text-white/55" : "text-black/60"
                }`}
              >
                {activeCategory.eyebrow} · 06 MODELS
              </span>
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.14em] hidden sm:inline ${
                  isDark ? "text-white/45" : "text-black/55"
                }`}
              >
                {activeCategory.tagline}
              </span>
            </div>
          )}
        </div>

        {/* Main Split Exhibition: Left 3D Ring Stage + Right Product Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-8 lg:pt-12 items-stretch">
          {/* Left: 6-Position 3D Rotating Ring */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
            <div
              ref={stageRef}
              tabIndex={0}
              role="region"
              aria-roledescription="3D product ring"
              aria-label={`${activeCategory.label} 3D runway showcase`}
              data-cursor="drag"
              onKeyDown={handleStageKeyDown}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerLeave={handleStagePointerLeave}
              onMouseEnter={() => setIsStageHovered(true)}
              className={`relative w-full h-[450px] sm:h-[520px] lg:h-[580px] rounded-[28px] border overflow-hidden select-none touch-pan-y ${
                isDark
                  ? "border-white/15 bg-gradient-to-b from-[#111319] via-[#07080B] to-[#040507] focus-visible:outline-white"
                  : "border-black bg-gradient-to-b from-[#F8F9FB] via-[#FFFFFF] to-[#EEF0F4] focus-visible:outline-black"
              }`}
              style={{ perspective: "1200px" }}
            >
              {/* Cinematic rim lighting + spotlight cone */}
              {isDark ? (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 studio-spotlight-cone pointer-events-none"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(ellipse 62% 72% at 50% 35%, rgba(255,255,255,0.9) 0%, rgba(241,243,247,0.35) 55%, rgba(0,0,0,0.04) 100%)",
                  }}
                />
              )}
              {/* Controlled exhibition pedestal floor & reflection */}
              <div
                aria-hidden="true"
                className="absolute left-1/2 bottom-8 -translate-x-1/2 w-[72%] h-[58px] rounded-full pointer-events-none"
                style={{
                  background: isDark
                    ? "radial-gradient(ellipse at center, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 45%, rgba(0,0,0,0) 72%)"
                    : "radial-gradient(ellipse at center, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.05) 45%, rgba(0,0,0,0) 72%)",
                }}
              />

              {/* Top Stage Meta Strip */}
              <div className="relative z-40 flex items-center justify-between px-6 pt-5 pointer-events-none">
                <span
                  className={`font-mono text-[11px] uppercase tracking-[0.16em] ${
                    isDark ? "text-white/60" : "text-black/60"
                  }`}
                >
                  {String(activeIndex + 1).padStart(2, "0")} / 06 · DRAG OR SWIPE
                </span>
                <span
                  className={`font-mono text-[11px] uppercase tracking-[0.16em] hidden sm:inline ${
                    isDark ? "text-white/60" : "text-black/60"
                  }`}
                >
                  {activeProduct.series}
                </span>
              </div>

              {/* 3D Ring Cards */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={categoryId}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0.05 : 0.28 }}
                  className="absolute inset-0"
                  style={{ transformStyle: "preserve-3d" }}
                >
                  {items.map((item, idx) => {
                    const isCenter = idx === activeIndex;
                    const isAdjacent =
                      wrapIndex(idx - activeIndex) === 1 ||
                      wrapIndex(activeIndex - idx) === 1;
                    const cIdx = colourBySlug[item.product.slug] ?? 0;
                    const imgSrc =
                      resolveRunwayImage(item.product, cIdx).front ||
                      item.displayImage;
                    const isShoe = item.categoryId === "footwear";

                    return (
                      <button
                        key={item.product.slug}
                        ref={(el) => {
                          cardRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => openSpotlightFor(idx)}
                        data-cursor={isCenter ? "view" : "drag"}
                        aria-label={
                          isCenter
                            ? `View Product: ${item.product.name}`
                            : `Focus ${item.product.name}`
                        }
                        className={`absolute left-1/2 top-1/2 flex flex-col items-center justify-center bg-transparent border-0 p-2 focus:outline-none ${
                          isShoe
                            ? "w-[240px] sm:w-[300px] h-[230px] sm:h-[260px]"
                            : "w-[200px] sm:w-[250px] h-[300px] sm:h-[370px]"
                        }`}
                        style={{
                          transformStyle: "preserve-3d",
                          willChange: "transform, opacity, filter",
                        }}
                      >
                        <img
                          src={imgSrc}
                          alt={item.product.name}
                          draggable={false}
                          loading={isCenter || isAdjacent ? "eager" : "lazy"}
                          decoding="async"
                          className={`max-h-full max-w-full object-contain pointer-events-none ${
                            isDark
                              ? "drop-shadow-[0_24px_30px_rgba(0,0,0,0.9)]"
                              : "drop-shadow-[0_22px_26px_rgba(0,0,0,0.22)]"
                          }`}
                        />
                        {isCenter && (
                          <span
                            className={`mt-2 px-3 py-1 rounded-full border font-mono text-[10px] uppercase tracking-[0.14em] backdrop-blur-sm ${
                              isDark
                                ? "bg-black/75 border-white/25 text-white/90"
                                : "bg-black text-white border-black"
                            }`}
                          >
                            View Product
                          </span>
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              </AnimatePresence>

              {/* Bottom Ring Controls: Prev/Next + 6-Position Progress + Play/Pause */}
              <div className="absolute bottom-5 left-5 right-5 z-40 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-ring-control
                    onClick={() => stepRing(-1)}
                    aria-label="Previous product"
                    className={`w-10 h-10 rounded-full border transition-colors flex items-center justify-center backdrop-blur-sm ${
                      isDark
                        ? "border-white/25 bg-black/70 text-white hover:bg-white hover:text-black"
                        : "border-black bg-white/90 text-black hover:bg-black hover:text-white"
                    }`}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    data-ring-control
                    onClick={() => stepRing(1)}
                    aria-label="Next product"
                    className={`w-10 h-10 rounded-full border transition-colors flex items-center justify-center backdrop-blur-sm ${
                      isDark
                        ? "border-white/25 bg-black/70 text-white hover:bg-white hover:text-black"
                        : "border-black bg-white/90 text-black hover:bg-black hover:text-white"
                    }`}
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    type="button"
                    data-ring-control
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? "Pause rotation" : "Play rotation"}
                    className={`w-10 h-10 rounded-full border transition-colors flex items-center justify-center backdrop-blur-sm ${
                      isDark
                        ? "border-white/25 bg-black/70 text-white hover:bg-white hover:text-black"
                        : "border-black bg-white/90 text-black hover:bg-black hover:text-white"
                    }`}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                </div>

                {/* 6-Position Progress Indicator */}
                <div
                  role="tablist"
                  aria-label="Runway ring positions"
                  className={`flex items-center gap-1.5 sm:gap-2 border rounded-full px-3 py-2 backdrop-blur-sm ${
                    isDark
                      ? "bg-black/65 border-white/15"
                      : "bg-white/90 border-black/20"
                  }`}
                >
                  {items.map((item, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={item.product.slug}
                        type="button"
                        data-ring-control
                        role="tab"
                        aria-selected={active}
                        aria-label={`Position ${idx + 1}: ${item.product.name}`}
                        onClick={() => goToSlot(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          active
                            ? isDark
                              ? "w-7 bg-white"
                              : "w-7 bg-black"
                            : isDark
                            ? "w-2 bg-white/30 hover:bg-white/60"
                            : "w-2 bg-black/25 hover:bg-black/60"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: "Product Details" Panel synced to active ring product */}
          <div
            className={`lg:col-span-5 xl:col-span-4 rounded-[28px] border p-6 sm:p-8 flex flex-col justify-between ${
              isDark
                ? "border-white/15 bg-[#0A0B0F]"
                : "border-black bg-white"
            }`}
          >
            <div className="flex flex-col gap-5">
              {/* Panel Header */}
              <div
                className={`flex items-center justify-between border-b pb-4 ${
                  isDark ? "border-white/15" : "border-black"
                }`}
              >
                <span
                  className={`type-label ${
                    isDark ? "text-white/65" : "text-black/65"
                  }`}
                >
                  Product Details
                </span>
                <span
                  className={`font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border ${
                    isActiveAvailable
                      ? isDark
                        ? "border-emerald-400/40 text-emerald-300 bg-emerald-500/10"
                        : "border-emerald-600/40 text-emerald-700 bg-emerald-50"
                      : isDark
                      ? "border-red-400/40 text-red-300 bg-red-500/10"
                      : "border-red-600/40 text-red-700 bg-red-50"
                  }`}
                >
                  {isActiveAvailable ? "In Stock" : "Out of Stock"}
                </span>
              </div>

              {/* Thumbnail + Name + Brand + Price */}
              <div className="flex items-center gap-4">
                <div
                  className={`w-20 h-24 rounded-2xl border p-2 flex items-center justify-center shrink-0 ${
                    isDark
                      ? "bg-white/[0.04] border-white/15"
                      : "bg-[#F6F7F9] border-black/15"
                  }`}
                >
                  <img
                    src={activeResolved.front || activeItem.displayImage}
                    alt={activeProduct.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <span
                    className={`font-mono text-[11px] uppercase tracking-[0.14em] block ${
                      isDark ? "text-white/55" : "text-black/55"
                    }`}
                  >
                    {activeProduct.brand} · {activeProduct.series}
                  </span>
                  <h3
                    className={`font-semibold text-xl sm:text-2xl leading-tight mt-1 ${
                      isDark ? "text-white" : "text-black"
                    }`}
                  >
                    {activeProduct.name}
                  </h3>
                  <div className="flex items-baseline gap-2.5 mt-2">
                    <span
                      className={`font-mono text-lg font-semibold ${
                        isDark ? "text-white" : "text-black"
                      }`}
                    >
                      {formatINR(activeProduct.price)}
                    </span>
                    {activeProduct.compareAtPrice && (
                      <span
                        className={`font-mono text-xs line-through ${
                          isDark ? "text-white/45" : "text-black/45"
                        }`}
                      >
                        {formatINR(activeProduct.compareAtPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Technical Specifications */}
              <div
                className={`grid grid-cols-2 gap-3 rounded-2xl border p-4 ${
                  isDark
                    ? "border-white/12 bg-white/[0.03]"
                    : "border-black/15 bg-[#F8F9FB]"
                }`}
              >
                <div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.14em] block ${
                      isDark ? "text-white/45" : "text-black/50"
                    }`}
                  >
                    Weight / Spec
                  </span>
                  <span
                    className={`text-xs font-medium mt-0.5 block ${
                      isDark ? "text-white" : "text-black"
                    }`}
                  >
                    {activeProduct.specs.weight}
                  </span>
                </div>
                <div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.14em] block ${
                      isDark ? "text-white/45" : "text-black/50"
                    }`}
                  >
                    Profile
                  </span>
                  <span
                    className={`text-xs font-medium mt-0.5 block ${
                      isDark ? "text-white" : "text-black"
                    }`}
                  >
                    {activeProduct.specs.balance}
                  </span>
                </div>
                <div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.14em] block ${
                      isDark ? "text-white/45" : "text-black/50"
                    }`}
                  >
                    Construction
                  </span>
                  <span
                    className={`text-xs font-medium mt-0.5 block ${
                      isDark ? "text-white" : "text-black"
                    }`}
                  >
                    {activeProduct.specs.flex}
                  </span>
                </div>
                <div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.14em] block ${
                      isDark ? "text-white/45" : "text-black/50"
                    }`}
                  >
                    Level
                  </span>
                  <span
                    className={`text-xs font-medium mt-0.5 block ${
                      isDark ? "text-white" : "text-black"
                    }`}
                  >
                    {activeProduct.specs.level}
                    {activeProduct.specs.playStyle
                      ? ` · ${activeProduct.specs.playStyle}`
                      : ""}
                  </span>
                </div>
              </div>

              {/* Desktop Inline Option Pickers */}
              <div className="hidden lg:flex flex-col gap-4">
                {activeProduct.colours.length > 0 && (
                  <div>
                    <span
                      className={`font-mono text-[11px] uppercase tracking-[0.14em] block mb-2 ${
                        isDark ? "text-white/55" : "text-black/60"
                      }`}
                    >
                      Colour ·{" "}
                      {(activeProduct.colours[activeColourIdx] ?? activeProduct.colours[0])?.name}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {activeProduct.colours.map((c, idx) => {
                        const selected = idx === activeColourIdx;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() =>
                              setColourBySlug((prev) => ({
                                ...prev,
                                [activeProduct.slug]: idx,
                              }))
                            }
                            className={`px-3 py-1.5 rounded-full border text-xs inline-flex items-center gap-2 transition-colors ${
                              selected
                                ? isDark
                                  ? "border-white bg-white text-black font-medium"
                                  : "border-black bg-black text-white font-medium"
                                : isDark
                                ? "border-white/20 text-white/80 hover:border-white/50"
                                : "border-black/25 text-black/80 hover:border-black"
                            }`}
                          >
                            <span
                              className={`w-3 h-3 rounded-full border ${
                                isDark ? "border-white/30" : "border-black/25"
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeProduct.sizes.length > 0 && (
                  <div>
                    <span
                      className={`font-mono text-[11px] uppercase tracking-[0.14em] block mb-2 ${
                        isDark ? "text-white/55" : "text-black/60"
                      }`}
                    >
                      {categoryId === "rackets"
                        ? "Weight / Grip Size"
                        : categoryId === "footwear"
                        ? "Shoe Size (UK)"
                        : "Available Variant"}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {activeProduct.sizes.map((s) => {
                        const selected = s.label === activeSizeObj?.label;
                        return (
                          <button
                            key={s.label}
                            type="button"
                            disabled={!s.inStock}
                            onClick={() => {
                              setDetailError("");
                              setSizeBySlug((prev) => ({
                                ...prev,
                                [activeProduct.slug]: s.label,
                              }));
                            }}
                            className={`px-3.5 py-1.5 rounded-full border font-mono text-xs transition-colors ${
                              !s.inStock
                                ? isDark
                                  ? "border-white/10 text-white/30 line-through cursor-not-allowed"
                                  : "border-black/15 text-black/30 line-through cursor-not-allowed"
                                : selected
                                ? isDark
                                  ? "border-white bg-white text-black font-semibold"
                                  : "border-black bg-black text-white font-semibold"
                                : isDark
                                ? "border-white/25 text-white/85 hover:border-white"
                                : "border-black/25 text-black/85 hover:border-black"
                            }`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Bottom-Sheet Option Trigger */}
              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(true)}
                  className={`w-full py-3 px-4 rounded-2xl border flex items-center justify-between text-xs font-mono uppercase tracking-[0.12em] ${
                    isDark
                      ? "border-white/20 bg-white/[0.04] text-white"
                      : "border-black/25 bg-[#F8F9FB] text-black"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal size={14} />
                    <span>
                      {(activeProduct.colours[activeColourIdx] ?? activeProduct.colours[0])?.name} ·{" "}
                      {activeSizeObj?.label}
                    </span>
                  </span>
                  <span className={isDark ? "text-white/60" : "text-black/60"}>
                    Change
                  </span>
                </button>
              </div>

              {detailError && (
                <p className="font-mono text-xs text-red-500">{detailError}</p>
              )}
            </div>

            {/* CTAs: View Product + Add to Cart */}
            <div
              className={`pt-6 mt-6 border-t flex flex-col gap-3 ${
                isDark ? "border-white/15" : "border-black"
              }`}
            >
              <button
                type="button"
                onClick={() => openSpotlightFor(activeIndex)}
                className={`w-full py-3.5 px-5 rounded-full border transition-colors font-mono text-xs uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 ${
                  isDark
                    ? "border-white/30 bg-transparent text-white hover:bg-white hover:text-black"
                    : "border-black bg-white text-black hover:bg-black hover:text-white"
                }`}
              >
                <Eye size={15} />
                <span>View Product</span>
              </button>

              <button
                type="button"
                disabled={!isActiveAvailable || detailAddStatus === "adding"}
                onClick={handleDetailAddToCart}
                className={`w-full py-3.5 px-5 rounded-full font-mono text-xs uppercase tracking-[0.14em] font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center gap-2 ${
                  isDark
                    ? "bg-white text-black hover:bg-white/90"
                    : "bg-black text-white hover:bg-black/85"
                }`}
              >
                {detailAddStatus === "adding" ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Adding...</span>
                  </>
                ) : detailAddStatus === "success" ? (
                  <>
                    <Check size={15} />
                    <span>Added to Court Kit</span>
                  </>
                ) : (
                  <span>Add to Cart</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* "Complete Your Court Kit" Bundle Section */}
        <div
          className={`mt-12 lg:mt-16 rounded-[28px] border p-6 sm:p-8 lg:p-10 ${
            isDark
              ? "border-white/15 bg-[#090A0E]"
              : "border-black bg-white"
          }`}
        >
          <div
            className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b ${
              isDark ? "border-white/15" : "border-black"
            }`}
          >
            <div>
              <span
                className={`type-label block mb-2 ${
                  isDark ? "text-white/55" : "text-black/60"
                }`}
              >
                CURATED 3-PIECE SETUP
              </span>
              <h3
                className={`type-heading text-[28px] sm:text-[34px] ${
                  isDark ? "text-white" : "text-black"
                }`}
              >
                Complete Your Court Kit
              </h3>
            </div>
            <p
              className={`text-sm max-w-md ${
                isDark ? "text-white/65" : "text-black/65"
              }`}
            >
              Pair your selected equipment with tournament-matched court
              essentials. Exact catalog pricing with zero hidden fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
            {kitProducts.map((prod) => {
              const checked = kitSelectedSlugs[prod.slug] !== false;
              const cIdx = colourBySlug[prod.slug] ?? 0;
              const sz = sizeBySlug[prod.slug] ?? getDefaultSize(prod);
              const img = resolveRunwayImage(prod, cIdx).front;

              return (
                <div
                  key={prod.slug}
                  className={`rounded-2xl border p-5 transition-colors flex flex-col justify-between gap-4 ${
                    checked
                      ? isDark
                        ? "border-white/40 bg-white/[0.04]"
                        : "border-black bg-[#F8F9FB]"
                      : isDark
                      ? "border-white/10 bg-transparent opacity-60"
                      : "border-black/15 bg-white opacity-60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-16 h-20 rounded-xl border p-1.5 flex items-center justify-center shrink-0 ${
                          isDark
                            ? "bg-white/[0.04] border-white/12"
                            : "bg-white border-black/15"
                        }`}
                      >
                        <img
                          src={img}
                          alt={prod.name}
                          loading="lazy"
                          decoding="async"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-[0.14em] block ${
                            isDark ? "text-white/50" : "text-black/55"
                          }`}
                        >
                          {prod.category}
                        </span>
                        <h4
                          className={`font-semibold text-sm truncate mt-0.5 ${
                            isDark ? "text-white" : "text-black"
                          }`}
                        >
                          {prod.name}
                        </h4>
                        <span
                          className={`font-mono text-sm block mt-1 ${
                            isDark ? "text-white/90" : "text-black"
                          }`}
                        >
                          {formatINR(prod.price)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Include ${prod.name} in court kit`}
                      onClick={() => {
                        setKitError("");
                        setKitSelectedSlugs((prev) => ({
                          ...prev,
                          [prod.slug]: !checked,
                        }));
                      }}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? isDark
                            ? "bg-white border-white text-black"
                            : "bg-black border-black text-white"
                          : isDark
                          ? "border-white/30 bg-transparent text-transparent"
                          : "border-black/30 bg-white text-transparent"
                      }`}
                    >
                      <Check size={14} strokeWidth={2.5} />
                    </button>
                  </div>

                  {/* Quick size selector inside kit card */}
                  <div
                    className={`flex flex-wrap gap-1.5 pt-2 border-t ${
                      isDark ? "border-white/10" : "border-black/10"
                    }`}
                  >
                    {prod.sizes.slice(0, 4).map((s) => {
                      const isSel = s.label === sz;
                      return (
                        <button
                          key={s.label}
                          type="button"
                          disabled={!s.inStock}
                          onClick={() => {
                            setKitError("");
                            setSizeBySlug((prev) => ({
                              ...prev,
                              [prod.slug]: s.label,
                            }));
                          }}
                          className={`px-2.5 py-1 rounded-full border font-mono text-[10px] transition-colors ${
                            !s.inStock
                              ? isDark
                                ? "border-white/10 text-white/25 line-through cursor-not-allowed"
                                : "border-black/15 text-black/25 line-through cursor-not-allowed"
                              : isSel
                              ? isDark
                                ? "border-white bg-white text-black font-semibold"
                                : "border-black bg-black text-white font-semibold"
                              : isDark
                              ? "border-white/20 text-white/75 hover:border-white/50"
                              : "border-black/25 text-black/75 hover:border-black"
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`mt-6 pt-6 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isDark ? "border-white/15" : "border-black"
            }`}
          >
            <div>
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.14em] block ${
                  isDark ? "text-white/55" : "text-black/60"
                }`}
              >
                Kit Subtotal ({selectedKitItems.length} Selected)
              </span>
              <span
                className={`font-mono text-2xl font-semibold ${
                  isDark ? "text-white" : "text-black"
                }`}
              >
                {formatINR(kitTotal)}
              </span>
              {kitError && (
                <p className="font-mono text-xs text-red-500 mt-1">{kitError}</p>
              )}
            </div>

            <button
              type="button"
              disabled={kitCtaStatus === "loading"}
              onClick={handleAddKitBundle}
              className={`px-7 py-3.5 rounded-full font-mono text-xs uppercase tracking-[0.14em] font-semibold disabled:opacity-60 transition-all inline-flex items-center justify-center gap-2 min-w-[230px] ${
                isDark
                  ? "bg-white text-black hover:bg-white/90"
                  : "bg-black text-white hover:bg-black/85"
              }`}
            >
              {kitCtaStatus === "loading" ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Adding Court Kit...</span>
                </>
              ) : kitCtaStatus === "success" ? (
                <>
                  <Check size={15} />
                  <span>Added to Court Kit</span>
                </>
              ) : (
                <span>Add Selected to Court Kit</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet Variant Picker */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select product variants"
            className="fixed inset-0 z-[92] lg:hidden flex items-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.72 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSheetOpen(false)}
              className="fixed inset-0 bg-black"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{
                duration: reducedMotion ? 0.05 : 0.35,
                ease: MOTION.easeMotion,
              }}
              className="relative z-10 w-full rounded-t-[28px] bg-[#0B0C10] text-white border-t border-white/20 p-6 flex flex-col gap-5 max-h-[80vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <span className="type-label text-white">Select Options</span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close options"
                  className="p-2 text-white/75"
                >
                  <X size={18} />
                </button>
              </div>

              {activeProduct.colours.length > 0 && (
                <div>
                  <span className="type-label text-white/60 block mb-2.5">
                    Colour
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.colours.map((c, idx) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() =>
                          setColourBySlug((prev) => ({
                            ...prev,
                            [activeProduct.slug]: idx,
                          }))
                        }
                        className={`px-3.5 py-2 rounded-full border text-xs inline-flex items-center gap-2 ${
                          idx === activeColourIdx
                            ? "border-white bg-white text-black font-semibold"
                            : "border-white/25 text-white/80"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/30"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeProduct.sizes.length > 0 && (
                <div>
                  <span className="type-label text-white/60 block mb-2.5">
                    {categoryId === "rackets"
                      ? "Weight / Grip Size"
                      : categoryId === "footwear"
                      ? "Shoe Size (UK)"
                      : "Variant"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.sizes.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        disabled={!s.inStock}
                        onClick={() => {
                          setDetailError("");
                          setSizeBySlug((prev) => ({
                            ...prev,
                            [activeProduct.slug]: s.label,
                          }));
                        }}
                        className={`px-4 py-2 rounded-full border font-mono text-xs ${
                          !s.inStock
                            ? "border-white/10 text-white/30 line-through"
                            : s.label === activeSizeObj?.label
                            ? "border-white bg-white text-black font-semibold"
                            : "border-white/25 text-white/85"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="w-full py-3.5 rounded-full bg-white text-black font-mono text-xs uppercase tracking-[0.14em] font-semibold"
              >
                Done
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* "View Product" FLIP Popup with Interactive Hotspots */}
      <ProductSpotlightModal
        item={spotlightItem}
        sourceRect={spotlightSourceRect}
        initialColourIdx={
          spotlightItem ? colourBySlug[spotlightItem.product.slug] ?? 0 : 0
        }
        initialSize={
          spotlightItem
            ? sizeBySlug[spotlightItem.product.slug] ??
              getDefaultSize(spotlightItem.product)
            : ""
        }
        onClose={() => setSpotlightItem(null)}
        onColourChange={(idx) => {
          if (!spotlightItem) return;
          setColourBySlug((prev) => ({
            ...prev,
            [spotlightItem.product.slug]: idx,
          }));
        }}
        onSizeChange={(sz) => {
          if (!spotlightItem) return;
          setSizeBySlug((prev) => ({
            ...prev,
            [spotlightItem.product.slug]: sz,
          }));
        }}
        onAddSuccess={showToast}
        onOpenKit={() => setKitDialogOpen(true)}
      />

      {/* "Your Court Kit" Bag Dialog */}
      <CourtKitDialog
        open={kitDialogOpen}
        onClose={() => setKitDialogOpen(false)}
        onNotify={showToast}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: reducedMotion ? 0.05 : 0.25 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-6 right-6 z-[98] max-w-sm rounded-full bg-white text-black border border-black/15 px-5 py-3 shadow-2xl flex items-center gap-3"
          >
            <span className="text-xs font-medium">{toastMessage}</span>
            <button
              type="button"
              onClick={() => {
                setToastMessage(null);
                setKitDialogOpen(true);
              }}
              className="font-mono text-[10px] uppercase tracking-[0.12em] underline underline-offset-4 shrink-0"
            >
              View Kit
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
