"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BASE_PATH, MOTION } from "@/config/site";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export type TransitionPhase = "idle" | "entering" | "holding" | "exiting";

export interface BagStringingConfig {
  mode: "standard" | "custom";
  stringSlug?: string;
  stringSku?: string;
  stringName?: string;
  stringGauge?: string;
  stringPrice?: number;
  tensionLbs?: number | null;
  serviceCharge?: number | null;
}

export interface BagKitContext {
  kitId?: string;
  slot?: string;
  kitName?: string;
}

export interface BagItemInput {
  itemId?: string;
  slug: string;
  sku?: string;
  name: string;
  brand: string;
  price: number;
  unitPricePaise?: number;
  unitMrpPaise?: number;
  unitPriceSnapshotPaise?: number;
  priceChanged?: boolean;
  availableOnline?: number;
  inStock?: boolean;
  issue?: string;
  image: string;
  size: string;
  colour: string;
  quantity: number;
  stringing?: BagStringingConfig;
  kitContext?: BagKitContext;
}

export interface CartSummaryClient {
  cartId: string | null;
  itemCount: number;
  subtotalPaise: number;
  mrpTotalPaise: number;
  mrpSavingsPaise: number;
  gstIncludedPaise: number;
  discountPaise: number;
  couponCode: string | null;
  couponDescription: string | null;
  couponError: string | null;
  shippingPaise: number;
  freeShippingThresholdPaise: number;
  remainingForFreeShippingPaise: number;
  totalPaise: number;
  hasUnavailableItems: boolean;
  warnings: string[];
  priceChanges: Array<{
    sku: string;
    productName: string;
    previousUnitPricePaise: number;
    currentUnitPricePaise: number;
  }>;
}

export function getBagItemSignature(item: BagItemInput): string {
  const strPart = item.stringing
    ? `${item.stringing.mode}:${item.stringing.stringSlug ?? ""}:${
        item.stringing.tensionLbs ?? ""
      }`
    : "standard";
  const kitPart = item.kitContext?.slot
    ? `${item.kitContext.kitId ?? ""}:${item.kitContext.slot}`
    : "single";
  return `${item.slug}::${item.colour}::${item.size}::${strPart}::${kitPart}`;
}

export interface CustomerSessionSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "customer";
  emailVerifiedAt?: string | null;
  createdAt: string;
}

interface MotionContextValue {
  scrollTo: (target: string | number | HTMLElement, immediate?: boolean) => void;
  reducedMotion: boolean;
  lowPerf: boolean;
  preloaderDone: boolean;
  setPreloaderDone: (done: boolean) => void;
  headerTheme: "light" | "dark";
  headerVisible: boolean;
  setHeaderForceVisible: (force: boolean) => void;
  subscribeScrollProgress: (listener: (progress: number) => void) => () => void;
  transitionPhase: TransitionPhase;
  navigateWithTransition: (href: string) => void;
  refreshThemeTriggers: () => void;
  cartCount: number;
  bagItems: BagItemInput[];
  cartSummary: CartSummaryClient | null;
  cartError: string | null;
  clearCartError: () => void;
  refreshCart: (pincode?: string) => Promise<void>;
  applyCartCoupon: (code: string) => Promise<{ ok: boolean; error?: string }>;
  removeCartCoupon: () => Promise<void>;
  addToBag: (item: BagItemInput) => void;
  updateBagQuantity: (index: number, quantity: number) => void;
  removeFromBag: (index: number) => void;
  clearBag: () => void;
  wishlistCount: number;
  wishlistSlugs: string[];
  toggleWishlist: (slug: string) => void;
  recentlyViewedSlugs: string[];
  recordProductView: (slug: string) => void;
  customerUser: CustomerSessionSummary | null;
  customerAuthLoaded: boolean;
  setCustomerSession: (
    user: CustomerSessionSummary | null,
    mergedWishlistSlugs?: string[]
  ) => void;
}

const MotionContext = createContext<MotionContextValue | null>(null);

export function useMotionContext() {
  const ctx = useContext(MotionContext);
  if (!ctx) {
    throw new Error("useMotionContext must be used inside MotionProvider");
  }
  return ctx;
}

function PathnameWatcher({
  onPathChange,
}: {
  onPathChange: (pathname: string) => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    onPathChange(pathname);
  }, [pathname, onPathChange]);
  return null;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const lenisRef = useRef<Lenis | null>(null);
  const progressListenersRef = useRef<Set<(p: number) => void>>(new Set());
  const headerVisibleRef = useRef(true);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [lowPerf, setLowPerf] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(true);
  const [headerTheme, setHeaderTheme] = useState<"light" | "dark">("light");
  const [headerVisible, setHeaderVisible] = useState(true);
  const [headerForceVisible, setHeaderForceVisible] = useState(false);
  const [transitionPhase, setTransitionPhase] =
    useState<TransitionPhase>("idle");
  const transitionPhaseRef = useRef<TransitionPhase>("idle");
  const [bagItems, setBagItems] = useState<BagItemInput[]>([]);
  const bagItemsRef = useRef<BagItemInput[]>([]);
  useEffect(() => {
    bagItemsRef.current = bagItems;
  }, [bagItems]);
  const [cartSummary, setCartSummary] = useState<CartSummaryClient | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const clearCartError = useCallback(() => setCartError(null), []);
  const bagHydratedRef = useRef(false);
  const [wishlistSlugs, setWishlistSlugs] = useState<string[]>([]);
  const wishlistHydratedRef = useRef(false);
  const [recentlyViewedSlugs, setRecentlyViewedSlugs] = useState<string[]>([]);
  const recentHydratedRef = useRef(false);
  const [customerUser, setCustomerUser] = useState<CustomerSessionSummary | null>(
    null
  );
  const [customerAuthLoaded, setCustomerAuthLoaded] = useState(false);

  const applyServerCart = useCallback(
    (serverCart: {
      cartId: string | null;
      items: Array<{
        id: string;
        slug: string;
        sku: string;
        name: string;
        brand: string;
        image: string;
        colour: string;
        size: string;
        quantity: number;
        unitPricePaise: number;
        unitMrpPaise: number;
        unitPriceSnapshotPaise: number;
        priceChanged: boolean;
        availableOnline: number;
        inStock: boolean;
        issue?: string;
        stringing?: BagStringingConfig | null;
        kitContext?: BagKitContext | null;
      }>;
      itemCount: number;
      subtotalPaise: number;
      mrpTotalPaise: number;
      mrpSavingsPaise: number;
      gstIncludedPaise: number;
      discountPaise: number;
      couponCode: string | null;
      couponDescription: string | null;
      couponError: string | null;
      shippingPaise: number;
      freeShippingThresholdPaise: number;
      remainingForFreeShippingPaise: number;
      totalPaise: number;
      hasUnavailableItems: boolean;
      warnings: string[];
      priceChanges: CartSummaryClient["priceChanges"];
    }) => {
      const mapped: BagItemInput[] = serverCart.items.map((it) => ({
        itemId: it.id,
        slug: it.slug,
        sku: it.sku,
        name: it.name,
        brand: it.brand,
        price: Math.round(it.unitPricePaise / 100),
        unitPricePaise: it.unitPricePaise,
        unitMrpPaise: it.unitMrpPaise,
        unitPriceSnapshotPaise: it.unitPriceSnapshotPaise,
        priceChanged: it.priceChanged,
        availableOnline: it.availableOnline,
        inStock: it.inStock,
        issue: it.issue,
        image: it.image,
        size: it.size,
        colour: it.colour,
        quantity: it.quantity,
        ...(it.stringing ? { stringing: it.stringing } : {}),
        ...(it.kitContext ? { kitContext: it.kitContext } : {}),
      }));
      setBagItems(mapped);
      bagItemsRef.current = mapped;
      setCartSummary({
        cartId: serverCart.cartId,
        itemCount: serverCart.itemCount,
        subtotalPaise: serverCart.subtotalPaise,
        mrpTotalPaise: serverCart.mrpTotalPaise,
        mrpSavingsPaise: serverCart.mrpSavingsPaise,
        gstIncludedPaise: serverCart.gstIncludedPaise,
        discountPaise: serverCart.discountPaise,
        couponCode: serverCart.couponCode,
        couponDescription: serverCart.couponDescription,
        couponError: serverCart.couponError,
        shippingPaise: serverCart.shippingPaise,
        freeShippingThresholdPaise: serverCart.freeShippingThresholdPaise,
        remainingForFreeShippingPaise: serverCart.remainingForFreeShippingPaise,
        totalPaise: serverCart.totalPaise,
        hasUnavailableItems: serverCart.hasUnavailableItems,
        warnings: serverCart.warnings,
        priceChanges: serverCart.priceChanges,
      });
    },
    []
  );

  const refreshCart = useCallback(
    async (pincode?: string) => {
      const qs = pincode ? `?pincode=${encodeURIComponent(pincode)}` : "";
      const res = await fetch(`/api/cart${qs}`).catch(() => null);
      if (res?.ok) {
        const json = await res.json().catch(() => null);
        if (json?.cart) applyServerCart(json.cart);
      }
    },
    [applyServerCart]
  );

  useEffect(() => {
    let initialWish: string[] = [];
    let initialBag: BagItemInput[] = [];
    try {
      const saved = window.localStorage.getItem("feathers_bag_v1");
      if (saved) {
        const parsed = JSON.parse(saved) as BagItemInput[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          initialBag = parsed;
          bagItemsRef.current = parsed;
          requestAnimationFrame(() => setBagItems(parsed));
        }
      }
      const savedWish = window.localStorage.getItem("feathers_wishlist_v1");
      if (savedWish) {
        const parsedWish = JSON.parse(savedWish) as string[];
        if (Array.isArray(parsedWish) && parsedWish.length > 0) {
          initialWish = Array.from(new Set(parsedWish.filter(Boolean)));
          requestAnimationFrame(() => setWishlistSlugs(initialWish));
        }
      }
      const savedRecent = window.localStorage.getItem(
        "feathers_recently_viewed_v1"
      );
      if (savedRecent) {
        const parsedRecent = JSON.parse(savedRecent) as string[];
        if (Array.isArray(parsedRecent) && parsedRecent.length > 0) {
          requestAnimationFrame(() =>
            setRecentlyViewedSlugs(
              Array.from(new Set(parsedRecent.filter(Boolean))).slice(0, 8)
            )
          );
        }
      }
    } catch {
      // Ignore invalid localStorage payload
    } finally {
      bagHydratedRef.current = true;
      wishlistHydratedRef.current = true;
      recentHydratedRef.current = true;
    }

    // Check signed-in customer session, merge guest wishlist & DB-backed cart
    let active = true;
    fetch("/api/customer/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        if (!active) return;
        const user = (json?.user as CustomerSessionSummary | null) ?? null;
        setCustomerUser(user);
        if (user) {
          const [mergeWishRes, mergeCartRes] = await Promise.all([
            fetch("/api/customer/wishlist/merge", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ slugs: initialWish }),
            }).catch(() => null),
            fetch("/api/cart/merge", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                guestItems: initialBag.map((i) => ({
                  sku: i.sku,
                  slug: i.slug,
                  colour: i.colour,
                  size: i.size,
                  quantity: i.quantity,
                  stringing: i.stringing
                    ? {
                        mode: i.stringing.mode,
                        stringSlug: i.stringing.stringSlug,
                        stringSku: i.stringing.stringSku,
                        stringName: i.stringing.stringName,
                        tensionLbs: i.stringing.tensionLbs ?? undefined,
                      }
                    : undefined,
                  kitContext: i.kitContext,
                })),
              }),
            }).catch(() => null),
          ]);
          if (active && mergeWishRes?.ok) {
            const mergeJson = await mergeWishRes.json();
            if (Array.isArray(mergeJson?.slugs)) {
              setWishlistSlugs(mergeJson.slugs);
            }
          }
          if (active && mergeCartRes?.ok) {
            const cartJson = await mergeCartRes.json();
            if (cartJson?.cart) applyServerCart(cartJson.cart);
          }
        } else {
          const cartRes = await fetch("/api/cart").catch(() => null);
          if (active && cartRes?.ok) {
            const cartJson = await cartRes.json();
            if (cartJson?.cart) {
              if (cartJson.cart.items.length > 0 || initialBag.length === 0) {
                applyServerCart(cartJson.cart);
              } else {
                // Hydrate DB guest cart from existing local items
                for (const it of initialBag) {
                  await fetch("/api/cart", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "add",
                      sku: it.sku,
                      slug: it.slug,
                      colour: it.colour,
                      size: it.size,
                      quantity: it.quantity,
                      kitContext: it.kitContext,
                    }),
                  }).catch(() => null);
                }
                const synced = await fetch("/api/cart").catch(() => null);
                if (active && synced?.ok) {
                  const syncedJson = await synced.json();
                  if (syncedJson?.cart) applyServerCart(syncedJson.cart);
                }
              }
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCustomerAuthLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [applyServerCart]);

  useEffect(() => {
    if (!bagHydratedRef.current) return;
    try {
      window.localStorage.setItem("feathers_bag_v1", JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [bagItems]);

  useEffect(() => {
    if (!wishlistHydratedRef.current) return;
    try {
      window.localStorage.setItem(
        "feathers_wishlist_v1",
        JSON.stringify(wishlistSlugs)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistSlugs]);

  useEffect(() => {
    if (!recentHydratedRef.current) return;
    try {
      window.localStorage.setItem(
        "feathers_recently_viewed_v1",
        JSON.stringify(recentlyViewedSlugs)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [recentlyViewedSlugs]);

  const wishlistCount = wishlistSlugs.length;

  const toggleWishlist = useCallback(
    (slug: string) => {
      const trimmed = slug.trim();
      if (!trimmed) return;
      const isAlreadySaved = wishlistSlugs.includes(trimmed);

      setWishlistSlugs((prev) =>
        isAlreadySaved
          ? prev.filter((s) => s !== trimmed)
          : Array.from(new Set([trimmed, ...prev]))
      );

      if (customerUser) {
        if (isAlreadySaved) {
          fetch(
            `/api/customer/wishlist?slug=${encodeURIComponent(trimmed)}`,
            { method: "DELETE" }
          )
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
              if (Array.isArray(j?.slugs)) setWishlistSlugs(j.slugs);
            })
            .catch(() => {});
        } else {
          fetch("/api/customer/wishlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug: trimmed }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
              if (Array.isArray(j?.slugs)) setWishlistSlugs(j.slugs);
            })
            .catch(() => {});
        }
      }
    },
    [wishlistSlugs, customerUser]
  );

  const recordProductView = useCallback((slug: string) => {
    const trimmed = slug.trim();
    if (!trimmed) return;
    setRecentlyViewedSlugs((prev) => {
      if (prev[0] === trimmed) return prev;
      return [trimmed, ...prev.filter((s) => s !== trimmed)].slice(0, 8);
    });
  }, []);

  const setCustomerSession = useCallback(
    (
      user: CustomerSessionSummary | null,
      mergedWishlistSlugs?: string[]
    ) => {
      setCustomerUser(user);
      setCustomerAuthLoaded(true);
      if (user === null) {
        // Clear account-synced wishlist & bag from local state upon explicit logout
        setWishlistSlugs([]);
        setBagItems([]);
        bagItemsRef.current = [];
        setCartSummary(null);
      } else {
        if (Array.isArray(mergedWishlistSlugs)) {
          setWishlistSlugs(Array.from(new Set(mergedWishlistSlugs)));
        }
        const snapshot = bagItemsRef.current;
        void fetch("/api/cart/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestItems: snapshot.map((i) => ({
              sku: i.sku,
              slug: i.slug,
              colour: i.colour,
              size: i.size,
              quantity: i.quantity,
              stringing: i.stringing
                ? {
                    mode: i.stringing.mode,
                    stringSlug: i.stringing.stringSlug,
                    stringSku: i.stringing.stringSku,
                    stringName: i.stringing.stringName,
                    tensionLbs: i.stringing.tensionLbs ?? undefined,
                  }
                : undefined,
              kitContext: i.kitContext,
            })),
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            if (j?.cart) applyServerCart(j.cart);
          })
          .catch(() => {});
      }
    },
    [applyServerCart]
  );

  const cartCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.quantity, 0),
    [bagItems]
  );

  const addToBag = useCallback(
    (incoming: BagItemInput) => {
      setCartError(null);
      const incomingSig = getBagItemSignature(incoming);
      setBagItems((prev) => {
        const idx = prev.findIndex(
          (x) => getBagItemSignature(x) === incomingSig
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            sku: incoming.sku ?? next[idx].sku,
            quantity: Math.min(20, next[idx].quantity + incoming.quantity),
          };
          return next;
        }
        return [...prev, incoming];
      });

      void fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          sku: incoming.sku,
          slug: incoming.slug,
          colour: incoming.colour,
          size: incoming.size,
          quantity: incoming.quantity,
          stringing: incoming.stringing
            ? {
                mode: incoming.stringing.mode,
                stringSlug: incoming.stringing.stringSlug,
                stringSku: incoming.stringing.stringSku,
                stringName: incoming.stringing.stringName,
                tensionLbs: incoming.stringing.tensionLbs ?? undefined,
              }
            : undefined,
          kitContext: incoming.kitContext,
        }),
      })
        .then(async (r) => ({ ok: r.ok, json: await r.json().catch(() => null) }))
        .then(({ ok, json }) => {
          if (ok && json?.cart) {
            applyServerCart(json.cart);
          } else if (!ok) {
            setCartError(json?.error || "Could not add item to bag.");
            void refreshCart();
          }
        })
        .catch(() => {});
    },
    [applyServerCart, refreshCart]
  );

  const updateBagQuantity = useCallback(
    (index: number, quantity: number) => {
      setCartError(null);
      const target = bagItemsRef.current[index];
      if (!target) return;

      setBagItems((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        if (quantity <= 0) return prev.filter((_, i) => i !== index);
        const next = [...prev];
        next[index] = { ...next[index], quantity: Math.min(20, quantity) };
        return next;
      });

      if (target.itemId) {
        void fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "updateQuantity",
            itemId: target.itemId,
            quantity: Math.max(0, Math.min(20, quantity)),
          }),
        })
          .then(async (r) => ({ ok: r.ok, json: await r.json().catch(() => null) }))
          .then(({ ok, json }) => {
            if (ok && json?.cart) {
              applyServerCart(json.cart);
            } else if (!ok) {
              setCartError(json?.error || "Unable to update quantity.");
              void refreshCart();
            }
          })
          .catch(() => {});
      }
    },
    [applyServerCart, refreshCart]
  );

  const removeFromBag = useCallback(
    (index: number) => {
      setCartError(null);
      const target = bagItemsRef.current[index];
      setBagItems((prev) => prev.filter((_, i) => i !== index));

      if (target?.itemId) {
        void fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "remove",
            itemId: target.itemId,
          }),
        })
          .then(async (r) => ({ ok: r.ok, json: await r.json().catch(() => null) }))
          .then(({ ok, json }) => {
            if (ok && json?.cart) applyServerCart(json.cart);
          })
          .catch(() => {});
      }
    },
    [applyServerCart]
  );

  const clearBag = useCallback(() => {
    setCartError(null);
    setBagItems([]);
    bagItemsRef.current = [];
    setCartSummary(null);
    void fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.cart) applyServerCart(j.cart);
      })
      .catch(() => {});
  }, [applyServerCart]);

  const applyCartCoupon = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "applyCoupon", code }),
      }).catch(() => null);
      if (!res) return { ok: false, error: "Network error applying coupon." };
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false, error: json?.error || "Coupon not applicable." };
      }
      if (json?.cart) applyServerCart(json.cart);
      return { ok: true };
    },
    [applyServerCart]
  );

  const removeCartCoupon = useCallback(async () => {
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "removeCoupon" }),
    }).catch(() => null);
    if (res?.ok) {
      const json = await res.json().catch(() => null);
      if (json?.cart) applyServerCart(json.cart);
    }
  }, [applyServerCart]);

  const updateTransitionPhase = useCallback((next: TransitionPhase) => {
    transitionPhaseRef.current = next;
    setTransitionPhase(next);
  }, []);

  const subscribeScrollProgress = useCallback(
    (listener: (progress: number) => void) => {
      progressListenersRef.current.add(listener);
      return () => {
        progressListenersRef.current.delete(listener);
      };
    },
    []
  );

  const lastScrollYRef = useRef(0);
  const pendingHrefRef = useRef<string | null>(null);
  const themeTriggersRef = useRef<ScrollTrigger[]>([]);

  // Reduced motion listener
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Early low-end hardware guard + post-preloader frame-time profiler
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowCores =
      typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
    const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
    if (lowCores || lowMem) {
      const raf = requestAnimationFrame(() => {
        setLowPerf(true);
        document.documentElement.dataset.perf = "low";
      });
      return () => cancelAnimationFrame(raf);
    }

    if (!preloaderDone) return;

    let rafId = 0;
    let frames = 0;
    let prev = performance.now();
    const deltas: number[] = [];

    const startTimer = window.setTimeout(() => {
      prev = performance.now();
      const tick = (now: number) => {
        const dt = now - prev;
        prev = now;
        if (frames > 4) {
          deltas.push(dt);
        }
        frames += 1;
        if (frames < MOTION.performance.sampleFrames) {
          rafId = requestAnimationFrame(tick);
        } else if (deltas.length > 0) {
          const sorted = [...deltas].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          if (median > MOTION.performance.maxAvgFrameMs) {
            setLowPerf(true);
            document.documentElement.dataset.perf = "low";
          }
        }
      };
      rafId = requestAnimationFrame(tick);
    }, 600);

    return () => {
      window.clearTimeout(startTimer);
      cancelAnimationFrame(rafId);
    };
  }, [preloaderDone]);

  // Single scroll source: Lenis wired into the GSAP ticker (ZERO React re-renders per scroll frame)
  useEffect(() => {
    const lenis = new Lenis({
      lerp: reducedMotion ? 1 : MOTION.lenis.lerp,
      smoothWheel: !reducedMotion,
    });

    lenisRef.current = lenis;

    const onScroll = ({
      scroll,
      limit,
    }: {
      scroll: number;
      limit: number;
    }) => {
      ScrollTrigger.update();
      const max = Math.max(1, limit);
      const progress = Math.min(1, Math.max(0, scroll / max));
      progressListenersRef.current.forEach((cb) => cb(progress));

      const prevY = lastScrollYRef.current;
      const delta = scroll - prevY;
      lastScrollYRef.current = scroll;

      if (scroll <= 48) {
        if (!headerVisibleRef.current) {
          headerVisibleRef.current = true;
          setHeaderVisible(true);
        }
      } else if (delta > 6) {
        if (headerVisibleRef.current) {
          headerVisibleRef.current = false;
          setHeaderVisible(false);
        }
      } else if (delta < -6) {
        if (!headerVisibleRef.current) {
          headerVisibleRef.current = true;
          setHeaderVisible(true);
        }
      }
    };

    lenis.on("scroll", onScroll);

    const updateTicker = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateTicker);
      lenis.off("scroll", onScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  // Pause Lenis while preloader is active
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (!preloaderDone) {
      lenis.stop();
    } else {
      lenis.start();
      ScrollTrigger.refresh();
    }
  }, [preloaderDone]);

  // ScrollTrigger-driven header & progress theme inversion over [data-theme="dark"] sections
  const refreshThemeTriggers = useCallback(() => {
    themeTriggersRef.current.forEach((st) => st.kill());
    themeTriggersRef.current = [];

    const darkSections = Array.from(
      document.querySelectorAll<HTMLElement>('[data-theme="dark"]')
    );

    const syncInitial = () => {
      const y = 40;
      const isOverDark = darkSections.some((el) => {
        const rect = el.getBoundingClientRect();
        return rect.top <= y && rect.bottom >= y;
      });
      setHeaderTheme(isOverDark ? "dark" : "light");
    };

    darkSections.forEach((el) => {
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top 40px",
        end: "bottom 40px",
        onEnter: () => setHeaderTheme("dark"),
        onEnterBack: () => setHeaderTheme("dark"),
        onLeave: () => syncInitial(),
        onLeaveBack: () => syncInitial(),
      });
      themeTriggersRef.current.push(st);
    });

    ScrollTrigger.refresh();
    syncInitial();
  }, []);

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, immediate = false) => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, {
          immediate: immediate || reducedMotion,
        });
      } else if (typeof target === "number") {
        window.scrollTo(0, target);
      }
    },
    [reducedMotion]
  );

  const handlePathChange = useCallback(
    (nextPathname: string) => {
      void nextPathname;
      const syncRaf = requestAnimationFrame(() => refreshThemeTriggers());
      const timer = window.setTimeout(() => {
        refreshThemeTriggers();
      }, 140);

      if (
        transitionPhaseRef.current === "holding" ||
        transitionPhaseRef.current === "entering"
      ) {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: true });
        } else {
          window.scrollTo(0, 0);
        }
        const exitMs = reducedMotion
          ? 40
          : MOTION.durations.pageTransitionHalf * 1000;
        const exitTimer = window.setTimeout(() => {
          updateTransitionPhase("exiting");
          window.setTimeout(() => {
            updateTransitionPhase("idle");
            refreshThemeTriggers();
          }, exitMs);
        }, 0);
        return () => {
          cancelAnimationFrame(syncRaf);
          window.clearTimeout(timer);
          window.clearTimeout(exitTimer);
        };
      }

      return () => {
        cancelAnimationFrame(syncRaf);
        window.clearTimeout(timer);
      };
    },
    [reducedMotion, refreshThemeTriggers, updateTransitionPhase]
  );

  const navigateWithTransition = useCallback(
    (href: string) => {
      if (!href) return;

      if (href.startsWith("#")) {
        const target = document.querySelector<HTMLElement>(href);
        if (target && lenisRef.current) {
          lenisRef.current.scrollTo(target, { immediate: reducedMotion });
        }
        return;
      }

      const currentPath =
        BASE_PATH && window.location.pathname.startsWith(BASE_PATH)
          ? window.location.pathname.slice(BASE_PATH.length) || "/"
          : window.location.pathname;

      if (href === currentPath) {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: reducedMotion });
        }
        return;
      }

      if (reducedMotion) {
        router.push(href);
        return;
      }

      if (transitionPhaseRef.current !== "idle") return;
      pendingHrefRef.current = href;
      updateTransitionPhase("entering");

      const halfMs = MOTION.durations.pageTransitionHalf * 1000;
      window.setTimeout(() => {
        updateTransitionPhase("holding");
        router.push(pendingHrefRef.current || href);
      }, halfMs);
    },
    [reducedMotion, router, updateTransitionPhase]
  );

  const contextValue = useMemo<MotionContextValue>(
    () => ({
      scrollTo,
      reducedMotion,
      lowPerf,
      preloaderDone,
      setPreloaderDone,
      headerTheme,
      headerVisible: headerVisible || headerForceVisible,
      setHeaderForceVisible,
      subscribeScrollProgress,
      transitionPhase,
      navigateWithTransition,
      refreshThemeTriggers,
      cartCount,
      bagItems,
      cartSummary,
      cartError,
      clearCartError,
      refreshCart,
      applyCartCoupon,
      removeCartCoupon,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
      wishlistCount,
      wishlistSlugs,
      toggleWishlist,
      recentlyViewedSlugs,
      recordProductView,
      customerUser,
      customerAuthLoaded,
      setCustomerSession,
    }),
    [
      scrollTo,
      reducedMotion,
      lowPerf,
      preloaderDone,
      headerTheme,
      headerVisible,
      headerForceVisible,
      subscribeScrollProgress,
      transitionPhase,
      navigateWithTransition,
      refreshThemeTriggers,
      cartCount,
      bagItems,
      cartSummary,
      cartError,
      clearCartError,
      refreshCart,
      applyCartCoupon,
      removeCartCoupon,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
      wishlistCount,
      wishlistSlugs,
      toggleWishlist,
      recentlyViewedSlugs,
      recordProductView,
      customerUser,
      customerAuthLoaded,
      setCustomerSession,
    ]
  );

  return (
    <MotionContext.Provider value={contextValue}>
      <Suspense fallback={null}>
        <PathnameWatcher onPathChange={handlePathChange} />
      </Suspense>
      {children}
    </MotionContext.Provider>
  );
}
