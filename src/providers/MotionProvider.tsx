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
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BASE_PATH, MOTION } from "@/config/site";
import { type FilterableProduct } from "@/lib/collectionFilter";
import {
  COMPARE_STORAGE_KEY,
  MAX_COMPARE_ITEMS,
  parseCompareSlugs,
} from "@/lib/compareSpecs";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export type TransitionPhase = "idle" | "entering" | "holding" | "exiting";

export interface BagStringingConfig {
  mode: "standard" | "custom";
  stringSlug?: string;
  stringVariantId?: string;
  stringSku?: string;
  stringName?: string;
  stringGauge?: string;
  stringPrice?: number;
  tensionLbs?: number | null;
  serviceCharge?: number | null;
}

export interface BagItemInput {
  slug: string;
  variantId?: string;
  sku?: string;
  category?: string;
  name: string;
  brand: string;
  price: number;
  racketPrice?: number;
  image: string;
  size: string;
  colour: string;
  quantity: number;
  stringing?: BagStringingConfig;
}

export function getBagItemSignature(item: BagItemInput): string {
  const strPart = item.stringing
    ? `${item.stringing.mode}:${item.stringing.stringSlug ?? ""}:${
        item.stringing.tensionLbs ?? ""
      }`
    : "standard";
  return `${item.slug}::${item.colour}::${item.size}::${strPart}`;
}

export interface CustomerSessionSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "customer";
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
  bagHydrated: boolean;
  bagSyncError: string | null;
  clearBagSyncError: () => void;
  cartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  addToBag: (item: BagItemInput) => void;
  addItemsToBag: (items: BagItemInput[]) => Promise<boolean>;
  updateBagQuantity: (index: number, quantity: number) => void;
  replaceBagItem: (index: number, nextItem: BagItemInput) => void;
  removeFromBag: (index: number) => void;
  restoreBagItem: (item: BagItemInput, index?: number) => void;
  clearBag: () => void;
  wishlistCount: number;
  wishlistSlugs: string[];
  wishlistSyncError: string | null;
  clearWishlistSyncError: () => void;
  toggleWishlist: (slug: string) => void;
  restoreWishlistSlug: (slug: string) => Promise<boolean>;
  recentlyViewedSlugs: string[];
  recordProductView: (slug: string) => void;
  customerUser: CustomerSessionSummary | null;
  customerAuthLoaded: boolean;
  setCustomerSession: (
    user: CustomerSessionSummary | null,
    mergedWishlistSlugs?: string[]
  ) => void;
  compareSlugs: string[];
  compareOpen: boolean;
  acquireScrollLock: () => () => void;
  compareLimitNotice: string | null;
  compareCatalogStatus: "idle" | "loading" | "ready" | "error";
  compareCatalogList: FilterableProduct[];
  compareItems: FilterableProduct[];
  unavailableCompareSlugs: string[];
  isCompared: (slug: string) => boolean;
  addToCompare: (slug: string) => { added: boolean; limitReached: boolean };
  toggleCompare: (slug: string) => { added: boolean; limitReached: boolean };
  removeFromCompare: (slug: string) => void;
  clearCompare: () => void;
  openCompare: () => void;
  closeCompare: () => void;
  clearCompareLimitNotice: () => void;
  ensureCompareCatalog: (force?: boolean) => Promise<void>;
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
  onPathChange: (pathname: string, search: string) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  useEffect(() => {
    onPathChange(pathname, searchString);
  }, [pathname, searchString, onPathChange]);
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
  const [bagHydrated, setBagHydrated] = useState(false);
  const bagHydratedRef = useRef(false);
  const [bagSyncError, setBagSyncError] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [wishlistSlugs, setWishlistSlugs] = useState<string[]>([]);
  const [wishlistSyncError, setWishlistSyncError] = useState<string | null>(
    null
  );
  const wishlistHydratedRef = useRef(false);
  const [recentlyViewedSlugs, setRecentlyViewedSlugs] = useState<string[]>([]);
  const recentHydratedRef = useRef(false);
  const [customerUser, setCustomerUser] = useState<CustomerSessionSummary | null>(
    null
  );
  const customerUserRef = useRef<CustomerSessionSummary | null>(null);
  const [customerAuthLoaded, setCustomerAuthLoaded] = useState(false);

  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const compareSlugsRef = useRef<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [scrollLockCount, setScrollLockCount] = useState(0);
  const [compareLimitNotice, setCompareLimitNotice] = useState<string | null>(
    null
  );
  const compareLimitTimerRef = useRef<number | null>(null);
  const [compareCatalogMap, setCompareCatalogMap] = useState<
    Record<string, FilterableProduct>
  >({});
  const [compareCatalogStatus, setCompareCatalogStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const compareFetchInFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let initialBag: BagItemInput[] = [];
    let initialWish: string[] = [];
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
      const savedCompare = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (savedCompare) {
        const parsedCompare = parseCompareSlugs(JSON.parse(savedCompare));
        if (parsedCompare.length > 0) {
          compareSlugsRef.current = parsedCompare;
          requestAnimationFrame(() => setCompareSlugs(parsedCompare));
        }
      }
    } catch {
      // Ignore invalid localStorage payload
    } finally {
      bagHydratedRef.current = true;
      wishlistHydratedRef.current = true;
      recentHydratedRef.current = true;
      requestAnimationFrame(() => setBagHydrated(true));
    }

    const onStorageSync = (e: StorageEvent) => {
      if (e.key === "feathers_bag_v1" && !customerUserRef.current) {
        try {
          const nextBag = e.newValue
            ? (JSON.parse(e.newValue) as BagItemInput[])
            : [];
          if (Array.isArray(nextBag)) {
            bagItemsRef.current = nextBag;
            setBagItems(nextBag);
          }
        } catch {
          bagItemsRef.current = [];
          setBagItems([]);
        }
        return;
      }
      if (e.key !== COMPARE_STORAGE_KEY) return;
      try {
        const nextCompare = e.newValue
          ? parseCompareSlugs(JSON.parse(e.newValue))
          : [];
        compareSlugsRef.current = nextCompare;
        setCompareSlugs(nextCompare);
      } catch {
        compareSlugsRef.current = [];
        setCompareSlugs([]);
      }
    };
    window.addEventListener("storage", onStorageSync);

    // Check signed-in customer session & merge guest wishlist + bag seamlessly
    let active = true;
    fetch("/api/customer/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        if (!active) return;
        const user = (json?.user as CustomerSessionSummary | null) ?? null;
        customerUserRef.current = user;
        setCustomerUser(user);
        if (user) {
          const [wishRes, bagRes] = await Promise.all([
            fetch("/api/customer/wishlist/merge", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ slugs: initialWish }),
            }).catch(() => null),
            fetch("/api/customer/cart/merge", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                items: bagItemsRef.current.length > 0 ? bagItemsRef.current : initialBag,
              }),
            }).catch(() => null),
          ]);
          if (active && wishRes?.ok) {
            const mergeJson = await wishRes.json();
            if (Array.isArray(mergeJson?.slugs)) {
              setWishlistSlugs(mergeJson.slugs);
              try {
                window.localStorage.removeItem("feathers_wishlist_v1");
              } catch {}
            }
          }
          if (active && bagRes?.ok) {
            const bagJson = await bagRes.json();
            if (Array.isArray(bagJson?.items)) {
              bagItemsRef.current = bagJson.items;
              setBagItems(bagJson.items);
              try {
                window.localStorage.removeItem("feathers_bag_v1");
              } catch {}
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
      window.removeEventListener("storage", onStorageSync);
      if (compareLimitTimerRef.current !== null) {
        window.clearTimeout(compareLimitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    bagItemsRef.current = bagItems;
    if (!bagHydratedRef.current || !customerAuthLoaded || customerUser) {
      return;
    }
    try {
      window.localStorage.setItem("feathers_bag_v1", JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [bagItems, customerAuthLoaded, customerUser]);

  // Persist wishlist locally ONLY for unauthenticated guest sessions to preserve cross-account isolation
  useEffect(() => {
    if (!wishlistHydratedRef.current || !customerAuthLoaded || customerUser) {
      return;
    }
    try {
      window.localStorage.setItem(
        "feathers_wishlist_v1",
        JSON.stringify(wishlistSlugs)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistSlugs, customerAuthLoaded, customerUser]);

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

  const clearWishlistSyncError = useCallback(() => {
    setWishlistSyncError(null);
  }, []);

  const syncWishlistMutation = useCallback(
    async (
      slug: string,
      action: "add" | "remove",
      snapshot: string[]
    ): Promise<boolean> => {
      try {
        const res =
          action === "remove"
            ? await fetch(
                `/api/customer/wishlist?slug=${encodeURIComponent(slug)}`,
                { method: "DELETE" }
              )
            : await fetch("/api/customer/wishlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug }),
              });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (Array.isArray(json?.slugs)) {
          setWishlistSlugs(json.slugs);
        }
        setWishlistSyncError(null);
        return true;
      } catch {
        setWishlistSlugs(snapshot);
        setWishlistSyncError(
          action === "remove"
            ? "Could not remove item from your account wishlist. Your saved item has been restored."
            : "Could not save item to your account wishlist. Please try again."
        );
        return false;
      }
    },
    []
  );

  const toggleWishlist = useCallback(
    (slug: string) => {
      const trimmed = slug.trim();
      if (!trimmed) return;
      const prevSnapshot = wishlistSlugs;
      const isAlreadySaved = prevSnapshot.includes(trimmed);
      setWishlistSyncError(null);

      setWishlistSlugs((prev) =>
        isAlreadySaved
          ? prev.filter((s) => s !== trimmed)
          : Array.from(new Set([trimmed, ...prev]))
      );

      if (customerUser) {
        void syncWishlistMutation(
          trimmed,
          isAlreadySaved ? "remove" : "add",
          prevSnapshot
        );
      }
    },
    [wishlistSlugs, customerUser, syncWishlistMutation]
  );

  const restoreWishlistSlug = useCallback(
    async (slug: string): Promise<boolean> => {
      const trimmed = slug.trim();
      if (!trimmed) return false;
      const prevSnapshot = wishlistSlugs;
      setWishlistSyncError(null);
      if (!prevSnapshot.includes(trimmed)) {
        setWishlistSlugs((prev) => Array.from(new Set([trimmed, ...prev])));
      }
      if (customerUser) {
        return syncWishlistMutation(trimmed, "add", prevSnapshot);
      }
      return true;
    },
    [wishlistSlugs, customerUser, syncWishlistMutation]
  );

  const recordProductView = useCallback((slug: string) => {
    const trimmed = slug.trim();
    if (!trimmed) return;
    setRecentlyViewedSlugs((prev) => {
      if (prev[0] === trimmed) return prev;
      return [trimmed, ...prev.filter((s) => s !== trimmed)].slice(0, 8);
    });
  }, []);

  const clearCompareLimitNotice = useCallback(() => {
    if (compareLimitTimerRef.current !== null) {
      window.clearTimeout(compareLimitTimerRef.current);
      compareLimitTimerRef.current = null;
    }
    setCompareLimitNotice(null);
  }, []);

  const showCompareLimitFeedback = useCallback(() => {
    setCompareLimitNotice(
      `Compare limit reached (${MAX_COMPARE_ITEMS} of ${MAX_COMPARE_ITEMS} products). Remove a product to add another.`
    );
    if (compareLimitTimerRef.current !== null) {
      window.clearTimeout(compareLimitTimerRef.current);
    }
    compareLimitTimerRef.current = window.setTimeout(() => {
      setCompareLimitNotice(null);
      compareLimitTimerRef.current = null;
    }, 4500);
  }, []);

  const commitCompareSlugs = useCallback((nextSlugs: string[]) => {
    const clean = parseCompareSlugs(nextSlugs);
    compareSlugsRef.current = clean;
    setCompareSlugs(clean);
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const ensureCompareCatalog = useCallback(async (force = false) => {
    if (!force && compareFetchInFlightRef.current) {
      return compareFetchInFlightRef.current;
    }
    if (!force && Object.keys(compareCatalogMap).length > 0) {
      return;
    }

    setCompareCatalogStatus("loading");
    const task = fetch("/api/products")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const list: FilterableProduct[] = Array.isArray(json?.products)
          ? json.products
          : [];
        const map: Record<string, FilterableProduct> = {};
        for (const prod of list) {
          map[prod.slug] = prod;
        }
        setCompareCatalogMap(map);
        setCompareCatalogStatus("ready");
      })
      .catch(() => {
        setCompareCatalogStatus("error");
      })
      .finally(() => {
        compareFetchInFlightRef.current = null;
      });

    compareFetchInFlightRef.current = task;
    return task;
  }, [compareCatalogMap]);

  useEffect(() => {
    if (
      (compareSlugs.length > 0 || compareOpen) &&
      compareCatalogStatus === "idle"
    ) {
      const raf = window.requestAnimationFrame(() => {
        void ensureCompareCatalog();
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [compareCatalogStatus, compareOpen, compareSlugs.length, ensureCompareCatalog]);

  const isCompared = useCallback(
    (slug: string) => compareSlugs.includes(slug.trim()),
    [compareSlugs]
  );

  const addToCompare = useCallback(
    (slug: string): { added: boolean; limitReached: boolean } => {
      const clean = slug.trim();
      if (!clean) return { added: false, limitReached: false };
      const current = compareSlugsRef.current;
      if (current.includes(clean)) {
        return { added: false, limitReached: false };
      }
      if (current.length >= MAX_COMPARE_ITEMS) {
        showCompareLimitFeedback();
        return { added: false, limitReached: true };
      }
      clearCompareLimitNotice();
      commitCompareSlugs([...current, clean]);
      return { added: true, limitReached: false };
    },
    [clearCompareLimitNotice, commitCompareSlugs, showCompareLimitFeedback]
  );

  const toggleCompare = useCallback(
    (slug: string): { added: boolean; limitReached: boolean } => {
      const clean = slug.trim();
      if (!clean) return { added: false, limitReached: false };
      const current = compareSlugsRef.current;
      if (current.includes(clean)) {
        clearCompareLimitNotice();
        commitCompareSlugs(current.filter((s) => s !== clean));
        return { added: false, limitReached: false };
      }
      if (current.length >= MAX_COMPARE_ITEMS) {
        showCompareLimitFeedback();
        return { added: false, limitReached: true };
      }
      clearCompareLimitNotice();
      commitCompareSlugs([...current, clean]);
      return { added: true, limitReached: false };
    },
    [clearCompareLimitNotice, commitCompareSlugs, showCompareLimitFeedback]
  );

  const removeFromCompare = useCallback(
    (slug: string) => {
      const clean = slug.trim();
      clearCompareLimitNotice();
      const next = compareSlugsRef.current.filter((s) => s !== clean);
      commitCompareSlugs(next);
      if (next.length === 0) {
        setCompareOpen(false);
      }
    },
    [clearCompareLimitNotice, commitCompareSlugs]
  );

  const clearCompare = useCallback(() => {
    clearCompareLimitNotice();
    commitCompareSlugs([]);
    setCompareOpen(false);
  }, [clearCompareLimitNotice, commitCompareSlugs]);

  const openCompare = useCallback(() => {
    setCompareOpen(true);
    void ensureCompareCatalog();
  }, [ensureCompareCatalog]);

  const closeCompare = useCallback(() => {
    setCompareOpen(false);
  }, []);

  const acquireScrollLock = useCallback(() => {
    setScrollLockCount((c) => c + 1);
    return () => {
      setScrollLockCount((c) => Math.max(0, c - 1));
    };
  }, []);

  const compareCatalogList = useMemo(
    () => Object.values(compareCatalogMap),
    [compareCatalogMap]
  );

  const compareItems = useMemo(
    () =>
      compareSlugs
        .map((s) => compareCatalogMap[s])
        .filter((p): p is FilterableProduct => Boolean(p)),
    [compareCatalogMap, compareSlugs]
  );

  const unavailableCompareSlugs = useMemo(() => {
    if (compareCatalogStatus !== "ready") return [];
    return compareSlugs.filter((s) => !compareCatalogMap[s]);
  }, [compareCatalogMap, compareCatalogStatus, compareSlugs]);

  const setCustomerSession = useCallback(
    (
      user: CustomerSessionSummary | null,
      mergedWishlistSlugs?: string[]
    ) => {
      customerUserRef.current = user;
      setCustomerUser(user);
      setCustomerAuthLoaded(true);
      setWishlistSyncError(null);
      setBagSyncError(null);
      if (user === null) {
        // Clear account-synced wishlist & bag for cross-account isolation on logout
        setWishlistSlugs([]);
        bagItemsRef.current = [];
        setBagItems([]);
        setCartDrawerOpen(false);
        try {
          window.localStorage.removeItem("feathers_wishlist_v1");
          window.localStorage.removeItem("feathers_guest_wishlist_collections_v1");
          window.localStorage.removeItem("feathers_guest_wishlist_meta_v1");
          window.localStorage.removeItem("feathers_bag_v1");
        } catch {}
      } else {
        if (Array.isArray(mergedWishlistSlugs)) {
          setWishlistSlugs(Array.from(new Set(mergedWishlistSlugs)));
        }
        const guestBag = bagItemsRef.current;
        void fetch("/api/customer/cart/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: guestBag }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (Array.isArray(json?.items)) {
              bagItemsRef.current = json.items;
              setBagItems(json.items);
              try {
                window.localStorage.removeItem("feathers_bag_v1");
              } catch {}
            }
          })
          .catch(() => {});
        try {
          window.localStorage.removeItem("feathers_wishlist_v1");
          window.localStorage.removeItem("feathers_guest_wishlist_collections_v1");
          window.localStorage.removeItem("feathers_guest_wishlist_meta_v1");
        } catch {}
      }
    },
    []
  );

  const cartCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.quantity, 0),
    [bagItems]
  );

  const clearBagSyncError = useCallback(() => setBagSyncError(null), []);
  const openCartDrawer = useCallback(() => setCartDrawerOpen(true), []);
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);

  const persistBagSnapshot = useCallback(
    async (
      nextItems: BagItemInput[],
      prevSnapshot: BagItemInput[]
    ): Promise<boolean> => {
      if (!customerUserRef.current) {
        try {
          window.localStorage.setItem(
            "feathers_bag_v1",
            JSON.stringify(nextItems)
          );
        } catch {
          // Ignore storage quota errors
        }
        return true;
      }
      try {
        const res = await fetch("/api/customer/cart", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: nextItems }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (Array.isArray(json?.items)) {
          bagItemsRef.current = json.items;
          setBagItems(json.items);
        }
        setBagSyncError(null);
        return true;
      } catch {
        bagItemsRef.current = prevSnapshot;
        setBagItems(prevSnapshot);
        setBagSyncError(
          "Could not update your shopping bag. Your previous bag has been restored."
        );
        return false;
      }
    },
    []
  );

  const addToBag = useCallback(
    (incoming: BagItemInput) => {
      const prevSnapshot = bagItemsRef.current;
      const incomingSig = getBagItemSignature(incoming);
      const idx = prevSnapshot.findIndex(
        (x) => getBagItemSignature(x) === incomingSig
      );
      let nextItems: BagItemInput[];
      if (idx >= 0) {
        nextItems = [...prevSnapshot];
        nextItems[idx] = {
          ...nextItems[idx],
          sku: incoming.sku ?? nextItems[idx].sku,
          variantId: incoming.variantId ?? nextItems[idx].variantId,
          quantity: Math.min(20, nextItems[idx].quantity + incoming.quantity),
        };
      } else {
        nextItems = [
          ...prevSnapshot,
          { ...incoming, quantity: Math.max(1, Math.min(20, incoming.quantity)) },
        ];
      }
      bagItemsRef.current = nextItems;
      setBagItems(nextItems);
      setBagSyncError(null);
      void persistBagSnapshot(nextItems, prevSnapshot);
    },
    [persistBagSnapshot]
  );

  const addItemsToBag = useCallback(
    async (incomingList: BagItemInput[]): Promise<boolean> => {
      if (incomingList.length === 0) return true;
      const prevSnapshot = bagItemsRef.current;
      let nextItems = [...prevSnapshot];

      for (const incoming of incomingList) {
        const incomingSig = getBagItemSignature(incoming);
        const idx = nextItems.findIndex(
          (x) => getBagItemSignature(x) === incomingSig
        );
        if (idx >= 0) {
          nextItems[idx] = {
            ...nextItems[idx],
            sku: incoming.sku ?? nextItems[idx].sku,
            variantId: incoming.variantId ?? nextItems[idx].variantId,
            quantity: Math.min(20, nextItems[idx].quantity + incoming.quantity),
          };
        } else {
          nextItems = [
            ...nextItems,
            {
              ...incoming,
              quantity: Math.max(1, Math.min(20, incoming.quantity)),
            },
          ];
        }
      }

      bagItemsRef.current = nextItems;
      setBagItems(nextItems);
      setBagSyncError(null);
      return persistBagSnapshot(nextItems, prevSnapshot);
    },
    [persistBagSnapshot]
  );

  const updateBagQuantity = useCallback(
    (index: number, quantity: number) => {
      const prevSnapshot = bagItemsRef.current;
      if (index < 0 || index >= prevSnapshot.length) return;
      const nextItems =
        quantity <= 0
          ? prevSnapshot.filter((_, i) => i !== index)
          : prevSnapshot.map((item, i) =>
              i === index
                ? { ...item, quantity: Math.max(1, Math.min(20, quantity)) }
                : item
            );
      bagItemsRef.current = nextItems;
      setBagItems(nextItems);
      setBagSyncError(null);
      void persistBagSnapshot(nextItems, prevSnapshot);
    },
    [persistBagSnapshot]
  );

  const removeFromBag = useCallback(
    (index: number) => {
      const prevSnapshot = bagItemsRef.current;
      if (index < 0 || index >= prevSnapshot.length) return;
      const nextItems = prevSnapshot.filter((_, i) => i !== index);
      bagItemsRef.current = nextItems;
      setBagItems(nextItems);
      setBagSyncError(null);
      void persistBagSnapshot(nextItems, prevSnapshot);
    },
    [persistBagSnapshot]
  );

  const restoreBagItem = useCallback(
    (item: BagItemInput, index?: number) => {
      const prevSnapshot = bagItemsRef.current;
      const sig = getBagItemSignature(item);
      if (prevSnapshot.some((x) => getBagItemSignature(x) === sig)) return;
      const nextItems = [...prevSnapshot];
      const safeIdx =
        typeof index === "number" && index >= 0 && index <= nextItems.length
          ? index
          : nextItems.length;
      nextItems.splice(safeIdx, 0, item);
      bagItemsRef.current = nextItems;
      setBagItems(nextItems);
      setBagSyncError(null);
      void persistBagSnapshot(nextItems, prevSnapshot);
    },
    [persistBagSnapshot]
  );

  const replaceBagItem = useCallback(
    (index: number, nextItem: BagItemInput) => {
      const prevSnapshot = bagItemsRef.current;
      if (index < 0 || index >= prevSnapshot.length) return;
      const nextSig = getBagItemSignature(nextItem);
      const mergeIdx = prevSnapshot.findIndex(
        (existing, idx) =>
          idx !== index && getBagItemSignature(existing) === nextSig
      );
      const nextItems =
        mergeIdx >= 0
          ? prevSnapshot
              .map((existing, idx) =>
                idx === mergeIdx
                  ? {
                      ...nextItem,
                      quantity: Math.min(20, existing.quantity + nextItem.quantity),
                    }
                  : existing
              )
              .filter((_, idx) => idx !== index)
          : prevSnapshot.map((it, idx) => (idx === index ? nextItem : it));
      bagItemsRef.current = nextItems;
      setBagItems(nextItems);
      setBagSyncError(null);
      void persistBagSnapshot(nextItems, prevSnapshot);
    },
    [persistBagSnapshot]
  );

  const clearBag = useCallback(() => {
    const prevSnapshot = bagItemsRef.current;
    bagItemsRef.current = [];
    setBagItems([]);
    setBagSyncError(null);
    if (customerUserRef.current) {
      void fetch("/api/customer/cart", { method: "DELETE" }).catch(() => {
        bagItemsRef.current = prevSnapshot;
        setBagItems(prevSnapshot);
        setBagSyncError("Could not clear your bag. Please try again.");
      });
    }
  }, []);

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
  const lastRoutePathnameRef = useRef<string | null>(null);
  const pendingHrefRef = useRef<string | null>(null);
  const transitionHoldTimeoutRef = useRef<number | null>(null);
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

  // Scroll pipeline: Lenis smooth wheel only on desktop fine-pointer devices;
  // native compositor scroll + passive listener on mobile/touch & reduced-motion.
  useEffect(() => {
    const syncScrollState = (scroll: number, limit: number) => {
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

    const isFinePointerDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !reducedMotion;

    if (!isFinePointerDesktop) {
      let rafId = 0;
      const onNativeScroll = () => {
        if (rafId !== 0) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          const scroll = window.scrollY || window.pageYOffset || 0;
          const limit = Math.max(
            1,
            document.documentElement.scrollHeight - window.innerHeight
          );
          syncScrollState(scroll, limit);
        });
      };
      onNativeScroll();
      window.addEventListener("scroll", onNativeScroll, { passive: true });
      return () => {
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        window.removeEventListener("scroll", onNativeScroll);
      };
    }

    const lenis = new Lenis({
      lerp: MOTION.lenis.lerp,
      smoothWheel: true,
    });

    lenisRef.current = lenis;

    const onScroll = ({
      scroll,
      limit,
    }: {
      scroll: number;
      limit: number;
    }) => {
      syncScrollState(scroll, limit);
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

  // Pause Lenis while preloader, comparison modal, or any overlay drawer is active
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (!preloaderDone || compareOpen || scrollLockCount > 0) {
      lenis.stop();
    } else {
      lenis.start();
      ScrollTrigger.refresh();
    }
  }, [compareOpen, preloaderDone, scrollLockCount]);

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
        const offset = typeof target === "number" ? 0 : -144;
        lenisRef.current.scrollTo(target, {
          offset,
          immediate: immediate || reducedMotion,
        });
      } else if (typeof target === "number") {
        window.scrollTo(0, target);
      } else if (typeof target === "string") {
        const el = document.querySelector<HTMLElement>(target);
        el?.scrollIntoView({ behavior: immediate || reducedMotion ? "auto" : "smooth", block: "start" });
      } else {
        target.scrollIntoView({ behavior: immediate || reducedMotion ? "auto" : "smooth", block: "start" });
      }
    },
    [reducedMotion]
  );

  const handlePathChange = useCallback(
    (nextPathname: string, _nextSearch = "") => {
      void _nextSearch;
      if (transitionHoldTimeoutRef.current !== null) {
        window.clearTimeout(transitionHoldTimeoutRef.current);
        transitionHoldTimeoutRef.current = null;
      }

      const isInitialMount = lastRoutePathnameRef.current === null;
      const pathnameChanged = lastRoutePathnameRef.current !== nextPathname;
      lastRoutePathnameRef.current = nextPathname;

      const syncRaf = requestAnimationFrame(() => refreshThemeTriggers());
      const timer = window.setTimeout(() => {
        refreshThemeTriggers();
      }, 140);

      const syncViewportScroll = () => {
        const hash = typeof window !== "undefined" ? window.location.hash : "";
        if (hash && hash.length > 1) {
          const target = document.getElementById(decodeURIComponent(hash.slice(1)));
          if (target) {
            if (lenisRef.current) {
              lenisRef.current.scrollTo(target, {
                offset: -144,
                immediate: true,
              });
            } else {
              target.scrollIntoView({ behavior: "auto", block: "start" });
            }
            return;
          }
        }
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: true, force: true });
        }
        window.scrollTo(0, 0);
      };

      let postMountScrollRaf = 0;
      if (isInitialMount || pathnameChanged) {
        syncViewportScroll();
        postMountScrollRaf = requestAnimationFrame(() => {
          syncViewportScroll();
        });
      }

      if (
        transitionPhaseRef.current === "holding" ||
        transitionPhaseRef.current === "entering"
      ) {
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
          if (postMountScrollRaf) cancelAnimationFrame(postMountScrollRaf);
          window.clearTimeout(timer);
          window.clearTimeout(exitTimer);
        };
      }

      return () => {
        cancelAnimationFrame(syncRaf);
        if (postMountScrollRaf) cancelAnimationFrame(postMountScrollRaf);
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
        if (target) {
          if (lenisRef.current) {
            lenisRef.current.scrollTo(target, {
              offset: -144,
              immediate: reducedMotion,
            });
          } else {
            target.scrollIntoView({
              behavior: reducedMotion ? "auto" : "smooth",
              block: "start",
            });
          }
        }
        return;
      }

      const currentPath =
        BASE_PATH && window.location.pathname.startsWith(BASE_PATH)
          ? window.location.pathname.slice(BASE_PATH.length) || "/"
          : window.location.pathname;

      let targetPath = href;
      let targetSearch = "";
      let targetHash = "";
      try {
        const parsed = new URL(href, window.location.origin);
        targetPath =
          BASE_PATH && parsed.pathname.startsWith(BASE_PATH)
            ? parsed.pathname.slice(BASE_PATH.length) || "/"
            : parsed.pathname;
        targetSearch = parsed.search;
        targetHash = parsed.hash;
      } catch {
        // Keep href fallback if non-standard string
      }

      const currentFull = `${currentPath}${window.location.search}${window.location.hash}`;
      const targetFull = `${targetPath}${targetSearch}${targetHash}`;

      if (targetFull === currentFull) {
        if (targetHash && targetHash.length > 1) {
          const el = document.getElementById(decodeURIComponent(targetHash.slice(1)));
          if (el) {
            if (lenisRef.current) {
              lenisRef.current.scrollTo(el, {
                offset: -144,
                immediate: reducedMotion,
              });
            } else {
              el.scrollIntoView({
                behavior: reducedMotion ? "auto" : "smooth",
                block: "start",
              });
            }
            return;
          }
        }
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: reducedMotion });
        } else {
          window.scrollTo({
            top: 0,
            behavior: reducedMotion ? "auto" : "smooth",
          });
        }
        return;
      }

      // Same-pathname query/hash change (e.g. header sub-category filters): navigate directly without locking curtain
      if (targetPath === currentPath) {
        router.push(href);
        if (!targetHash) {
          if (lenisRef.current) {
            lenisRef.current.scrollTo(0, { immediate: reducedMotion });
          } else {
            window.scrollTo({
              top: 0,
              behavior: reducedMotion ? "auto" : "smooth",
            });
          }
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
        if (transitionHoldTimeoutRef.current !== null) {
          window.clearTimeout(transitionHoldTimeoutRef.current);
        }
        // Failsafe: never allow PageTransition overlay to remain stuck if router navigation is aborted
        transitionHoldTimeoutRef.current = window.setTimeout(() => {
          transitionHoldTimeoutRef.current = null;
          if (
            transitionPhaseRef.current === "holding" ||
            transitionPhaseRef.current === "entering"
          ) {
            updateTransitionPhase("exiting");
            window.setTimeout(() => {
              updateTransitionPhase("idle");
            }, halfMs);
          }
        }, 1800);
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
      bagHydrated,
      bagSyncError,
      clearBagSyncError,
      cartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      addToBag,
      addItemsToBag,
      updateBagQuantity,
      replaceBagItem,
      removeFromBag,
      restoreBagItem,
      clearBag,
      wishlistCount,
      wishlistSlugs,
      wishlistSyncError,
      clearWishlistSyncError,
      toggleWishlist,
      restoreWishlistSlug,
      recentlyViewedSlugs,
      recordProductView,
      customerUser,
      customerAuthLoaded,
      setCustomerSession,
      compareSlugs,
      compareOpen,
      acquireScrollLock,
      compareLimitNotice,
      compareCatalogStatus,
      compareCatalogList,
      compareItems,
      unavailableCompareSlugs,
      isCompared,
      addToCompare,
      toggleCompare,
      removeFromCompare,
      clearCompare,
      openCompare,
      closeCompare,
      clearCompareLimitNotice,
      ensureCompareCatalog,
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
      bagHydrated,
      bagSyncError,
      clearBagSyncError,
      cartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      addToBag,
      addItemsToBag,
      updateBagQuantity,
      replaceBagItem,
      removeFromBag,
      restoreBagItem,
      clearBag,
      wishlistCount,
      wishlistSlugs,
      wishlistSyncError,
      clearWishlistSyncError,
      toggleWishlist,
      restoreWishlistSlug,
      recentlyViewedSlugs,
      recordProductView,
      customerUser,
      customerAuthLoaded,
      setCustomerSession,
      compareSlugs,
      compareOpen,
      acquireScrollLock,
      compareLimitNotice,
      compareCatalogStatus,
      compareCatalogList,
      compareItems,
      unavailableCompareSlugs,
      isCompared,
      addToCompare,
      toggleCompare,
      removeFromCompare,
      clearCompare,
      openCompare,
      closeCompare,
      clearCompareLimitNotice,
      ensureCompareCatalog,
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
