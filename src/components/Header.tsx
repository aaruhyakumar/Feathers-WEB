"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Search,
  Heart,
  User,
  ShoppingBag,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import {
  MEGA_MENUS,
  MORE_NAV_ITEMS,
  MOTION,
  NAV_ITEMS,
  SITE,
} from "@/config/site";
import { formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { Magnet } from "@/components/reactbits/Magnet";

type MegaKey = "racquets" | "shoes" | "bags" | null;

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    headerTheme,
    headerVisible,
    setHeaderForceVisible,
    reducedMotion,
    cartCount,
    wishlistCount,
  } = useMotionContext();

  const [activeMega, setActiveMega] = useState<MegaKey>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const closeTimeoutRef = useRef<number | null>(null);

  const isDark = headerTheme === "dark";

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    openMega(null);
    setMoreOpen(false);
    setMobileOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const clearCloseTimer = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const openMega = (key: MegaKey) => {
    clearCloseTimer();
    setActiveMega(key);
    if (key) setMoreOpen(false);
    setHeaderForceVisible(Boolean(key));
  };

  const openMore = () => {
    clearCloseTimer();
    setActiveMega(null);
    setMoreOpen(true);
    setHeaderForceVisible(true);
  };

  const scheduleCloseMega = () => {
    clearCloseTimer();
    closeTimeoutRef.current = window.setTimeout(() => {
      setActiveMega(null);
      setMoreOpen(false);
      setHeaderForceVisible(false);
    }, 120);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMega(null);
        setMoreOpen(false);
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
      className="fixed top-2.5 sm:top-3.5 left-0 right-0 z-[70] px-2.5 sm:px-4 lg:px-5 pointer-events-none"
      style={{
        transform:
          headerVisible || activeMega || moreOpen || mobileOpen
            ? "translateY(0%)"
            : "translateY(calc(-100% - 24px))",
        transition: `transform ${MOTION.durations.headerToggle * 1000}ms ${MOTION.easeCss}`,
      }}
    >
      {/* Floating Rounded Translucent Two-Tier Capsule Navbar (94% of hero container width) */}
      <div
        className={`pointer-events-auto mx-auto w-[95%] sm:w-[94%] rounded-[22px] sm:rounded-[26px] backdrop-blur-xl transition-colors duration-300 ${
          isDark
            ? "header-dark bg-[#0A0C10]/88 text-white border border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
            : "bg-white/90 text-[#111C28] border border-white/85 shadow-[0_10px_34px_rgba(15,23,42,0.10)] ring-1 ring-black/6"
        }`}
      >
        {/* Top Row: Left Logo · Center Clean Search Bar · Right Wishlist, Account & Bag */}
        <div className="px-3 sm:px-6 lg:px-8 h-[56px] sm:h-[62px] flex items-center justify-between gap-1.5 sm:gap-5 lg:gap-8">
          {/* Left: Mobile Menu Trigger + FEATHERS Logo */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="w-8 h-8 md:hidden -ml-0.5 rounded-full flex items-center justify-center hover:bg-current/5 transition-colors"
            >
              {mobileOpen ? (
                <X size={19} strokeWidth={1.7} />
              ) : (
                <Menu size={19} strokeWidth={1.7} />
              )}
            </button>

            <TransitionLink
              href="/"
              onClick={() => {
                openMega(null);
                setMobileOpen(false);
              }}
              className="font-bold uppercase tracking-[-0.04em] text-[22px] sm:text-[27px] leading-none whitespace-nowrap select-none transition-opacity hover:opacity-75"
              style={{
                fontFamily: "var(--font-inter-tight), Inter Tight, sans-serif",
              }}
            >
              {SITE.name}
            </TransitionLink>
          </div>

          {/* Center (Tablet & Desktop): Clean Premium Search Input */}
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Search badminton gear"
            className="hidden md:flex flex-1 max-w-[540px] lg:max-w-[600px] xl:max-w-[660px] items-center"
          >
            <div className="relative w-full">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search rackets, court shoes, kit bags, shuttles..."
                aria-label="Search badminton equipment"
                className={`w-full h-10 rounded-full pl-5 ${
                  searchTerm ? "pr-20" : "pr-12"
                } text-[13.5px] transition-all focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
                  isDark
                    ? "bg-white/[0.06] text-white placeholder:text-white/50 border border-white/18 hover:border-white/30 focus:bg-white/[0.1] focus:border-white/45 focus:ring-2 focus:ring-white/10"
                    : "bg-white/95 text-[#111C28] placeholder:text-[#111C28]/45 border border-black/12 shadow-[inset_0_1px_2px_rgba(17,28,40,0.03),0_1px_2px_rgba(17,28,40,0.04)] hover:border-black/25 focus:bg-white focus:border-[#111C28]/45 focus:ring-2 focus:ring-black/[0.06]"
                }`}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search query"
                  className={`absolute right-10 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                    isDark
                      ? "text-white/65 hover:text-white hover:bg-white/10"
                      : "text-black/50 hover:text-black hover:bg-black/8"
                  }`}
                >
                  <X size={13} strokeWidth={1.8} />
                </button>
              )}
              <button
                type="submit"
                aria-label="Submit search"
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                  isDark
                    ? "bg-white/15 text-white hover:bg-white hover:text-black"
                    : "bg-[#111C28]/[0.07] text-[#111C28]/80 hover:bg-[#111C28] hover:text-white"
                }`}
              >
                <Search size={15} strokeWidth={1.85} />
              </button>
            </div>
          </form>

          {/* Right: Wishlist, Account & Shopping Bag Controls */}
          <div className="flex items-center justify-end gap-1 sm:gap-2.5 shrink-0">
            <TransitionLink
              href="/wishlist"
              aria-label={`Wishlist (${wishlistCount})`}
              className={`h-9 sm:h-10 px-2 sm:px-3.5 inline-flex items-center gap-1 sm:gap-1.5 rounded-full border transition-colors ${
                pathname.startsWith("/wishlist")
                  ? isDark
                    ? "bg-white text-black border-white"
                    : "bg-black text-white border-black"
                  : isDark
                  ? "border-transparent text-white/85 hover:bg-white/[0.08] hover:border-white/20 hover:text-white"
                  : "border-transparent text-[#111C28]/80 hover:bg-black/[0.04] hover:border-black/15 hover:text-black"
              }`}
            >
              <Heart
                size={17}
                strokeWidth={1.65}
                className="sm:w-[18px] sm:h-[18px]"
                fill={wishlistCount > 0 ? "currentColor" : "none"}
              />
              <span className="tabular-nums text-[11.5px] sm:text-[12px] font-semibold leading-none">
                {wishlistCount}
              </span>
            </TransitionLink>

            <TransitionLink
              href="/account"
              aria-label="Account"
              className={`w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center rounded-full border transition-colors ${
                pathname.startsWith("/account")
                  ? isDark
                    ? "bg-white text-black border-white"
                    : "bg-black text-white border-black"
                  : isDark
                  ? "border-transparent text-white/85 hover:bg-white/[0.08] hover:border-white/20 hover:text-white"
                  : "border-transparent text-[#111C28]/80 hover:bg-black/[0.04] hover:border-black/15 hover:text-black"
              }`}
            >
              <User size={17} strokeWidth={1.65} className="sm:w-[18px] sm:h-[18px]" />
            </TransitionLink>

            <Magnet strength={0.2}>
              <TransitionLink
                href="/cart"
                aria-label={`Cart with ${cartCount} items`}
                className={`h-9 sm:h-10 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 whitespace-nowrap shrink-0 text-[11px] sm:text-[12.5px] font-semibold uppercase tracking-[0.03em] sm:tracking-[0.04em] leading-none rounded-full border transition-colors ${
                  isDark
                    ? "bg-white text-black border-white hover:bg-black hover:text-white"
                    : "bg-black text-white border-black hover:bg-white hover:text-black"
                }`}
              >
                <ShoppingBag size={15} strokeWidth={1.7} className="sm:w-[17px] sm:h-[17px]" />
                <span>Bag ({cartCount})</span>
              </TransitionLink>
            </Magnet>
          </div>
        </div>

        {/* Mobile Compact Search Bar Row */}
        <div
          className={`md:hidden px-4 pb-3 pt-1.5 border-t ${
            isDark ? "border-white/10" : "border-black/8"
          }`}
        >
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Search badminton gear on mobile"
            className="relative w-full"
          >
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search rackets, shoes, bags..."
              aria-label="Search badminton equipment"
              className={`w-full h-9 rounded-full pl-4 ${
                searchTerm ? "pr-16" : "pr-10"
              } text-[13px] transition-all focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
                isDark
                  ? "bg-white/[0.06] text-white placeholder:text-white/50 border border-white/18 focus:bg-white/[0.1] focus:border-white/45"
                  : "bg-white/95 text-[#111C28] placeholder:text-[#111C28]/45 border border-black/12 shadow-[inset_0_1px_2px_rgba(17,28,40,0.03)] focus:bg-white focus:border-[#111C28]/45"
              }`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search query"
                className={`absolute right-9 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                  isDark
                    ? "text-white/65 hover:text-white hover:bg-white/10"
                    : "text-black/50 hover:text-black hover:bg-black/8"
                }`}
              >
                <X size={12} strokeWidth={1.8} />
              </button>
            )}
            <button
              type="submit"
              aria-label="Submit search"
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-6.5 h-6.5 rounded-full flex items-center justify-center transition-colors ${
                isDark
                  ? "bg-white/15 text-white hover:bg-white hover:text-black"
                  : "bg-[#111C28]/[0.07] text-[#111C28]/80 hover:bg-[#111C28] hover:text-white"
              }`}
            >
              <Search size={14} strokeWidth={1.85} />
            </button>
          </form>
        </div>

        {/* Secondary Navigation Row: Centered Category Group + More Dropdown (Tablet & Desktop) */}
        <nav
          aria-label="Primary"
          className={`hidden md:flex items-center justify-center gap-1 lg:gap-4 xl:gap-8 px-3 sm:px-5 lg:px-8 h-[42px] border-t ${
            isDark ? "border-white/10" : "border-black/8"
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const isMega = item.megaKey !== null;
            const isOpen = isMega && activeMega === item.megaKey;
            const hasQuery = item.href.includes("?");
            const isActive = hasQuery
              ? false
              : pathname === item.href ||
                Boolean(pathname?.startsWith(`${item.href}/`));
            return (
              <div
                key={item.label}
                onMouseEnter={() => {
                  setMoreOpen(false);
                  if (isMega) {
                    openMega(item.megaKey);
                  } else {
                    openMega(null);
                  }
                }}
              >
                <TransitionLink
                  href={item.href}
                  aria-expanded={isMega ? isOpen : undefined}
                  onFocus={() => {
                    setMoreOpen(false);
                    if (isMega) {
                      openMega(item.megaKey);
                    } else {
                      openMega(null);
                    }
                  }}
                  onClick={() => {
                    openMega(null);
                    setMoreOpen(false);
                  }}
                  className={`inline-flex items-center gap-0.5 xl:gap-1 px-1 lg:px-1.5 xl:px-2 py-1 rounded-full text-[10.5px] lg:text-[12px] xl:text-[13px] font-medium uppercase tracking-[0.02em] xl:tracking-[0.03em] leading-none whitespace-nowrap transition-colors duration-200 ${
                    isOpen || isActive
                      ? isDark
                        ? "text-white bg-white/[0.12]"
                        : "text-[#111C28] bg-black/[0.06]"
                      : isDark
                      ? "text-white/85 hover:text-white hover:bg-white/[0.08]"
                      : "text-[#111C28]/88 hover:text-[#111C28] hover:bg-black/[0.045]"
                  }`}
                >
                  <span>{item.label}</span>
                  {isMega && (
                    <ChevronDown
                      size={13}
                      strokeWidth={2}
                      aria-hidden="true"
                      className={`opacity-70 transition-transform duration-200 ${
                        isOpen ? "rotate-180 opacity-100" : ""
                      }`}
                    />
                  )}
                </TransitionLink>
              </div>
            );
          })}

          {/* Secondary More Dropdown: Guides & Tournaments */}
          <div
            className="relative"
            onMouseEnter={openMore}
            onMouseLeave={scheduleCloseMega}
          >
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onFocus={openMore}
              onClick={() => {
                clearCloseTimer();
                setActiveMega(null);
                setMoreOpen((prev) => {
                  const next = !prev;
                  setHeaderForceVisible(next);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-0.5 xl:gap-1 px-1 lg:px-1.5 xl:px-2 py-1 rounded-full text-[10.5px] lg:text-[12px] xl:text-[13px] font-medium uppercase tracking-[0.02em] xl:tracking-[0.03em] leading-none whitespace-nowrap transition-colors duration-200 cursor-pointer ${
                moreOpen ||
                MORE_NAV_ITEMS.some(
                  (m) => pathname === m.href || pathname?.startsWith(`${m.href}/`)
                )
                  ? isDark
                    ? "text-white bg-white/[0.12]"
                    : "text-[#111C28] bg-black/[0.06]"
                  : isDark
                  ? "text-white/85 hover:text-white hover:bg-white/[0.08]"
                  : "text-[#111C28]/88 hover:text-[#111C28] hover:bg-black/[0.045]"
              }`}
            >
              <span>More</span>
              <ChevronDown
                size={13}
                strokeWidth={2}
                aria-hidden="true"
                className={`opacity-70 transition-transform duration-200 ${
                  moreOpen ? "rotate-180 opacity-100" : ""
                }`}
              />
            </button>

            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  role="menu"
                  aria-label="More navigation links"
                  onMouseEnter={clearCloseTimer}
                  onMouseLeave={scheduleCloseMega}
                  initial={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -6, scale: 0.98 }
                  }
                  animate={
                    reducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -4, scale: 0.98 }
                  }
                  transition={{
                    duration: reducedMotion ? 0.05 : 0.18,
                    ease: MOTION.easeMotion,
                  }}
                  className={`absolute right-0 top-[calc(100%+10px)] min-w-[228px] rounded-2xl p-2 shadow-2xl backdrop-blur-xl z-30 ${
                    isDark
                      ? "bg-[#0A0C10]/95 text-white border border-white/15"
                      : "bg-white/95 text-[#111C28] border border-black/10 ring-1 ring-black/5"
                  }`}
                >
                  {MORE_NAV_ITEMS.map((subItem) => {
                    const subActive =
                      pathname === subItem.href ||
                      Boolean(pathname?.startsWith(`${subItem.href}/`));
                    return (
                      <TransitionLink
                        key={subItem.label}
                        href={subItem.href}
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setHeaderForceVisible(false);
                        }}
                        className={`flex flex-col gap-0.5 rounded-xl px-3.5 py-2.5 transition-colors ${
                          subActive
                            ? isDark
                              ? "bg-white/[0.12] text-white"
                              : "bg-black/[0.06] text-[#111C28]"
                            : isDark
                            ? "text-white/90 hover:bg-white/[0.08] hover:text-white"
                            : "text-[#111C28] hover:bg-black/[0.045]"
                        }`}
                      >
                        <span className="text-[13px] font-medium uppercase tracking-[0.03em] leading-tight">
                          {subItem.label}
                        </span>
                        <span
                          className={`text-[11.5px] leading-snug ${
                            isDark ? "text-white/60" : "text-[#111C28]/60"
                          }`}
                        >
                          {subItem.description}
                        </span>
                      </TransitionLink>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>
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
            className={`pointer-events-auto mx-auto w-[95%] sm:w-[94%] mt-2 rounded-3xl overflow-hidden shadow-2xl ${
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
            className={`pointer-events-auto md:hidden mx-auto w-[95%] sm:w-[94%] mt-2 rounded-3xl overflow-hidden shadow-2xl ${
              isDark ? "bg-black/95 text-white border border-white/18" : "bg-white/95 text-black border border-black/12 backdrop-blur-xl"
            }`}
          >
            <nav
              aria-label="Mobile"
              className="site-container py-5 max-h-[calc(100svh-140px)] overflow-y-auto flex flex-col gap-2"
            >
              {[...NAV_ITEMS, ...MORE_NAV_ITEMS].map((item) => (
                <TransitionLink
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="type-heading text-[21px] py-2 border-b border-current/15 flex items-center justify-between"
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
