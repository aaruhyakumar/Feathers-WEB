"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, Heart, User, ShoppingBag, Menu, X } from "lucide-react";
import { MEGA_MENUS, MOTION, NAV_ITEMS, SITE } from "@/config/site";
import { formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { Magnet } from "@/components/reactbits/Magnet";

type MegaKey = "racquets" | "shoes" | "bags" | null;

export function Header() {
  const pathname = usePathname();
  const {
    headerTheme,
    headerVisible,
    setHeaderForceVisible,
    reducedMotion,
    cartCount,
    wishlistCount,
  } = useMotionContext();

  const [activeMega, setActiveMega] = useState<MegaKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeTimeoutRef = useRef<number | null>(null);

  const isDark = headerTheme === "dark";

  const clearCloseTimer = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const openMega = (key: MegaKey) => {
    clearCloseTimer();
    setActiveMega(key);
    setHeaderForceVisible(Boolean(key));
  };

  const scheduleCloseMega = () => {
    clearCloseTimer();
    closeTimeoutRef.current = window.setTimeout(() => {
      setActiveMega(null);
      setHeaderForceVisible(false);
    }, 120);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMega(null);
        setMobileOpen(false);
        setHeaderForceVisible(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setHeaderForceVisible]);

  const activeConfig = activeMega ? MEGA_MENUS[activeMega] : null;
  const featuredProduct = activeConfig
    ? getProductBySlug(activeConfig.featuredProductSlug)
    : undefined;

  return (
    <header
      onMouseLeave={scheduleCloseMega}
      className="fixed top-3 sm:top-4 left-0 right-0 z-[70] px-3 sm:px-6 pointer-events-none"
      style={{
        transform:
          headerVisible || activeMega || mobileOpen
            ? "translateY(0%)"
            : "translateY(calc(-100% - 24px))",
        transition: `transform ${MOTION.durations.headerToggle * 1000}ms ${MOTION.easeCss}`,
      }}
    >
      {/* Floating Rounded Translucent Capsule Navbar */}
      <div
        className={`pointer-events-auto mx-auto max-w-[1320px] rounded-full backdrop-blur-xl transition-colors duration-300 ${
          isDark
            ? "header-dark bg-[#0A0C10]/88 text-white border border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
            : "bg-white/88 text-[#111C28] border border-white/80 shadow-[0_10px_34px_rgba(15,23,42,0.10)] ring-1 ring-black/6"
        }`}
      >
        <div className="px-4 sm:px-6 lg:px-7 h-[58px] sm:h-[62px] flex items-center justify-between gap-2 lg:grid lg:grid-cols-12">
        {/* Left: Primary Navigation (Desktop) */}
        <nav
          aria-label="Primary"
          className="col-span-5 hidden lg:flex items-center gap-3 xl:gap-4"
        >
          {NAV_ITEMS.map((item) => {
            const isMega = item.megaKey !== null;
            const isOpen = isMega && activeMega === item.megaKey;
            const isActive =
              pathname === item.href ||
              Boolean(pathname?.startsWith(`${item.href}/`));
            return (
              <div
                key={item.label}
                onMouseEnter={() =>
                  isMega ? openMega(item.megaKey) : openMega(null)
                }
              >
                <TransitionLink
                  href={item.href}
                  aria-expanded={isMega ? isOpen : undefined}
                  onFocus={() =>
                    isMega ? openMega(item.megaKey) : openMega(null)
                  }
                  onClick={() => openMega(null)}
                  className={`type-label link-underline py-2 whitespace-nowrap transition-opacity ${
                    isActive
                      ? "opacity-100 underline underline-offset-4"
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  {item.label}
                </TransitionLink>
              </div>
            );
          })}
        </nav>

        {/* Mobile menu trigger */}
        <div className="flex lg:hidden items-center shrink-0">
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center hover:bg-current/5 transition-colors"
          >
            {mobileOpen ? (
              <X size={20} strokeWidth={1.5} />
            ) : (
              <Menu size={20} strokeWidth={1.5} />
            )}
          </button>
        </div>

        {/* Centre: Feathers Wordmark */}
        <div className="lg:col-span-2 flex justify-center shrink-0">
          <TransitionLink
            href="/"
            onClick={() => {
              openMega(null);
              setMobileOpen(false);
            }}
            className="font-bold uppercase tracking-[-0.045em] text-[19px] sm:text-[24px] leading-none whitespace-nowrap select-none transition-opacity hover:opacity-75"
            style={{
              fontFamily: "var(--font-inter-tight), Inter Tight, sans-serif",
            }}
          >
            {SITE.name}
          </TransitionLink>
        </div>

        {/* Right: Consistent Utility Icons + Bag CTA */}
        <div className="lg:col-span-5 flex items-center justify-end gap-1.5 sm:gap-3 shrink-0">
          <TransitionLink
            href="/search"
            aria-label="Search"
            className={`w-9 h-9 hidden sm:inline-flex items-center justify-center rounded-full border transition-colors ${
              pathname === "/search"
                ? isDark
                  ? "bg-white text-black border-white"
                  : "bg-black text-white border-black"
                : isDark
                ? "border-transparent text-white/80 hover:border-white/30 hover:text-white"
                : "border-transparent text-black/75 hover:border-black/25 hover:text-black"
            }`}
          >
            <Search size={16} strokeWidth={1.6} />
          </TransitionLink>

          <TransitionLink
            href="/wishlist"
            aria-label={`Wishlist (${wishlistCount})`}
            className={`h-9 px-2.5 inline-flex items-center gap-1.5 rounded-full border type-label transition-colors ${
              pathname.startsWith("/wishlist")
                ? isDark
                  ? "bg-white text-black border-white"
                  : "bg-black text-white border-black"
                : isDark
                ? "border-transparent text-white/80 hover:border-white/30 hover:text-white"
                : "border-transparent text-black/75 hover:border-black/25 hover:text-black"
            }`}
          >
            <Heart
              size={15}
              strokeWidth={1.6}
              fill={wishlistCount > 0 ? "currentColor" : "none"}
            />
            <span className="tabular-nums text-[10px]">{wishlistCount}</span>
          </TransitionLink>

          <TransitionLink
            href="/account"
            aria-label="Account"
            className={`w-9 h-9 hidden sm:inline-flex items-center justify-center rounded-full border transition-colors ${
              pathname.startsWith("/account")
                ? isDark
                  ? "bg-white text-black border-white"
                  : "bg-black text-white border-black"
                : isDark
                ? "border-transparent text-white/80 hover:border-white/30 hover:text-white"
                : "border-transparent text-black/75 hover:border-black/25 hover:text-black"
            }`}
          >
            <User size={16} strokeWidth={1.6} />
          </TransitionLink>

          <Magnet strength={0.2}>
            <TransitionLink
              href="/cart"
              aria-label={`Cart with ${cartCount} items`}
              className={`h-9 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 whitespace-nowrap shrink-0 type-label rounded-full border transition-colors ${
                isDark
                  ? "bg-white text-black border-white hover:bg-black hover:text-white"
                  : "bg-black text-white border-black hover:bg-white hover:text-black"
              }`}
            >
              <ShoppingBag size={14} strokeWidth={1.75} />
              <span>Bag ({cartCount})</span>
            </TransitionLink>
          </Magnet>
        </div>
        </div>
      </div>

      {/* Full-width Mega Menu Panel (400ms slide down) */}
      <AnimatePresence>
        {activeConfig && (
          <motion.div
            key={activeConfig.key}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleCloseMega}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0 }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { height: "auto", opacity: 1 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0 }
            }
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.megaMenu,
              ease: MOTION.easeMotion,
            }}
            className={`pointer-events-auto mx-auto max-w-[1320px] mt-2 rounded-3xl overflow-hidden shadow-2xl ${
              isDark ? "bg-black/95 text-white" : "bg-white/95 text-black backdrop-blur-xl"
            }`}
            style={{
              border: isDark ? "1px solid rgba(255,255,255,0.18)" : "1px solid rgba(0,0,0,0.12)",
            }}
          >
            <div className="site-container py-10 grid grid-cols-12 gap-6 items-stretch">
              {/* 4 Category Column Groups */}
              <div className="col-span-8 grid grid-cols-4 gap-6">
                {activeConfig.groups.map((group) => (
                  <div key={group.heading} className="flex flex-col gap-4">
                    <span className="type-label pb-2 border-b border-current">
                      {group.heading}
                    </span>
                    <ul className="flex flex-col gap-2.5 list-none m-0 p-0">
                      {group.links.map((link) => (
                        <li key={link.label}>
                          <TransitionLink
                            href={link.href}
                            onClick={() => openMega(null)}
                            className="type-body text-[16px] link-underline"
                          >
                            {link.label}
                          </TransitionLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Large Featured Product Tile */}
              {featuredProduct && (
                <div className="col-span-4">
                  <TransitionLink
                    href={`/products/${featuredProduct.slug}`}
                    onClick={() => openMega(null)}
                    data-cursor="view"
                    className={`group flex flex-col justify-between h-full p-6 rounded-[28px] border ${
                      isDark
                        ? "border-white bg-black text-white hover:bg-white hover:text-black"
                        : "border-black bg-white text-black hover:bg-black hover:text-white"
                    }`}
                    style={{
                      transition: `background-color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}, color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-label">{featuredProduct.series} SERIES</span>
                      <span className="type-label">{formatINR(featuredProduct.price)}</span>
                    </div>

                    <div className="relative w-full h-[210px] my-4 flex items-center justify-center overflow-hidden">
                      <Image
                        src={featuredProduct.front}
                        alt={`${featuredProduct.brand} ${featuredProduct.name} (${featuredProduct.specs.weight}, ${featuredProduct.specs.balance})`}
                        width={260}
                        height={260}
                        sizes="240px"
                        quality={78}
                        loading="lazy"
                        className="max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="type-label mb-1">{featuredProduct.brand}</p>
                        <p
                          className="font-semibold text-[22px] leading-tight tracking-[-0.02em]"
                          style={{ fontFamily: "var(--font-inter-tight), Inter Tight, sans-serif" }}
                        >
                          {featuredProduct.name}
                        </p>
                      </div>
                      <span className="type-label">View</span>
                    </div>
                  </TransitionLink>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.megaMenu,
              ease: MOTION.easeMotion,
            }}
            className={`pointer-events-auto lg:hidden mx-auto max-w-[1320px] mt-2 rounded-3xl overflow-hidden shadow-2xl ${
              isDark ? "bg-black/95 text-white border border-white/18" : "bg-white/95 text-black border border-black/12 backdrop-blur-xl"
            }`}
          >
            <nav aria-label="Mobile" className="site-container py-6 flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <TransitionLink
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="type-heading text-[24px] py-2 border-b border-current/15 flex items-center justify-between"
                >
                  <span>{item.label}</span>
                  <span className="type-label opacity-50">→</span>
                </TransitionLink>
              ))}
              <div className="grid grid-cols-2 gap-2.5 pt-3">
                <TransitionLink
                  href="/racket-finder"
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-2.5 rounded-full border border-current/25 text-center type-label"
                >
                  Racket Finder
                </TransitionLink>
                <TransitionLink
                  href="/court-kit-builder"
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-2.5 rounded-full border border-current/25 text-center type-label"
                >
                  Court Kit Builder
                </TransitionLink>
              </div>
              <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-current/15">
                <TransitionLink
                  href="/search"
                  onClick={() => setMobileOpen(false)}
                  className="type-label link-underline"
                >
                  Search
                </TransitionLink>
                <TransitionLink
                  href="/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="type-label link-underline"
                >
                  Wishlist ({wishlistCount})
                </TransitionLink>
                <TransitionLink
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="type-label link-underline"
                >
                  Account
                </TransitionLink>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
