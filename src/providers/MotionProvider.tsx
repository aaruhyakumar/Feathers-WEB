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
  addToBag: (item: BagItemInput) => void;
  updateBagQuantity: (index: number, quantity: number) => void;
  replaceBagItem: (index: number, nextItem: BagItemInput) => void;
  removeFromBag: (index: number) => void;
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
  const bagHydratedRef = useRef(false);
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
  const [customerAuthLoaded, setCustomerAuthLoaded] = useState(false);

  useEffect(() => {
    let initialWish: string[] = [];
    try {
      const saved = window.localStorage.getItem("feathers_bag_v1");
      if (saved) {
        const parsed = JSON.parse(saved) as BagItemInput[];
        if (Array.isArray(parsed) && parsed.length > 0) {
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

    // Check signed-in customer session & merge guest wishlist seamlessly
    let active = true;
    fetch("/api/customer/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        if (!active) return;
        const user = (json?.user as CustomerSessionSummary | null) ?? null;
        setCustomerUser(user);
        if (user) {
          const mergeRes = await fetch("/api/customer/wishlist/merge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slugs: initialWish }),
          }).catch(() => null);
          if (active && mergeRes?.ok) {
            const mergeJson = await mergeRes.json();
            if (Array.isArray(mergeJson?.slugs)) {
              setWishlistSlugs(mergeJson.slugs);
              try {
                window.localStorage.removeItem("feathers_wishlist_v1");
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
    };
  }, []);

  useEffect(() => {
    if (!bagHydratedRef.current) return;
    try {
      window.localStorage.setItem("feathers_bag_v1", JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [bagItems]);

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

  const setCustomerSession = useCallback(
    (
      user: CustomerSessionSummary | null,
      mergedWishlistSlugs?: string[]
    ) => {
      setCustomerUser(user);
      setCustomerAuthLoaded(true);
      setWishlistSyncError(null);
      if (user === null) {
        // Clear account-synced wishlist and guest keys on explicit logout for cross-account isolation
        setWishlistSlugs([]);
        try {
          window.localStorage.removeItem("feathers_wishlist_v1");
          window.localStorage.removeItem("feathers_guest_wishlist_collections_v1");
          window.localStorage.removeItem("feathers_guest_wishlist_meta_v1");
        } catch {}
      } else {
        if (Array.isArray(mergedWishlistSlugs)) {
          setWishlistSlugs(Array.from(new Set(mergedWishlistSlugs)));
        }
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

  const addToBag = useCallback((incoming: BagItemInput) => {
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
          quantity: next[idx].quantity + incoming.quantity,
        };
        return next;
      }
      return [...prev, incoming];
    });
  }, []);

  const updateBagQuantity = useCallback((index: number, quantity: number) => {
    setBagItems((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      if (quantity <= 0) return prev.filter((_, i) => i !== index);
      const next = [...prev];
      next[index] = { ...next[index], quantity };
      return next;
    });
  }, []);

  const removeFromBag = useCallback((index: number) => {
    setBagItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const replaceBagItem = useCallback((index: number, nextItem: BagItemInput) => {
    setBagItems((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const nextSig = getBagItemSignature(nextItem);
      const mergeIdx = prev.findIndex(
        (existing, idx) => idx !== index && getBagItemSignature(existing) === nextSig
      );
      if (mergeIdx >= 0) {
        const merged = prev.map((existing, idx) =>
          idx === mergeIdx
            ? { ...nextItem, quantity: existing.quantity + nextItem.quantity }
            : existing
        );
        return merged.filter((_, idx) => idx !== index);
      }
      const next = [...prev];
      next[index] = nextItem;
      return next;
    });
  }, []);

  const clearBag = useCallback(() => {
    setBagItems([]);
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
      addToBag,
      updateBagQuantity,
      replaceBagItem,
      removeFromBag,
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
      addToBag,
      updateBagQuantity,
      replaceBagItem,
      removeFromBag,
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
