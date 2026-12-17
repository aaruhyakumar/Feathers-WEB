"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Trophy,
  Truck,
  Users,
  X,
} from "lucide-react";
import { ADMIN_NAV_GROUPS, type AdminNavItem } from "@/config/admin";
import { getAdminApiClient } from "@/lib/api/client";
import { useAdminAuth } from "./AdminProviders";
import { CommandPalette } from "./CommandPalette";
import { Tooltip } from "./Tooltip";

const ICON_STROKE = 1.75;

function renderNavIcon(icon: AdminNavItem["icon"]) {
  const cls = "w-4 h-4 shrink-0";
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "orders":
      return <ShoppingCart className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "products":
      return <Package className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "inventory":
      return <Boxes className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "invoices":
      return <FileText className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "purchasing":
      return <Truck className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "customers":
      return <Users className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "returns":
      return <RotateCcw className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "reviews":
      return <MessageSquare className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "coupons":
      return <Tag className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "tournaments":
      return <Trophy className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "content":
      return <LayoutTemplate className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "reports":
      return <BarChart3 className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "sync":
      return <Activity className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "settings":
      return <Settings className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
    case "help":
      return <HelpCircle className={cls} strokeWidth={ICON_STROKE} aria-hidden="true" />;
  }
}

function FeathersBrandMark() {
  return (
    <span className="w-8 h-8 rounded-[10px] bg-[#D4ED91] text-[#161B19] flex items-center justify-center shrink-0">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
        <line x1="16" y1="8" x2="2" y2="22" />
        <line x1="17.5" y1="15" x2="9" y2="15" />
      </svg>
    </span>
  );
}

function buildContextualBreadcrumbs(
  pathname: string | null,
  pageTitle: string
): Array<{ label: string; href?: string }> {
  const path = pathname || "/admin";

  let matchedGroup: string | null = null;
  let matchedItem: AdminNavItem | null = null;

  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      const isMatch =
        item.href === "/admin"
          ? path === "/admin" || path === "/admin/"
          : path === item.href || path.startsWith(`${item.href}/`);
      if (
        isMatch &&
        (!matchedItem || item.href.length > matchedItem.href.length)
      ) {
        matchedGroup = group.heading;
        matchedItem = item;
      }
    }
  }

  if (!matchedItem || !matchedGroup) {
    return [{ label: "Admin", href: "/admin" }, { label: pageTitle }];
  }

  const crumbs: Array<{ label: string; href?: string }> = [
    { label: matchedGroup },
    {
      label: matchedItem.label,
      href:
        path !== matchedItem.href && path !== `${matchedItem.href}/`
          ? matchedItem.href
          : undefined,
    },
  ];

  if (path !== matchedItem.href && path !== `${matchedItem.href}/`) {
    const suffix = path.slice(matchedItem.href.length).replace(/^\/+|\/+$/g, "");
    if (suffix) {
      const segmentLabel =
        suffix === "new"
          ? "New"
          : suffix === "import"
          ? "CSV Import"
          : suffix.length > 18
          ? `${suffix.slice(0, 8)}…`
          : suffix;
      crumbs.push({ label: segmentLabel });
    }
  }

  return crumbs;
}

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, permissions, isLoading, logout } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});

  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const userMenuWrapRef = useRef<HTMLDivElement | null>(null);
  const sidebarAsideRef = useRef<HTMLElement | null>(null);
  const sidebarNavRef = useRef<HTMLElement | null>(null);

  const canSearchOrAlerts = Boolean(permissions?.canViewDashboard);

  const {
    data: shellStatus,
    isLoading: shellLoading,
    error: shellError,
  } = useQuery({
    queryKey: ["admin-shell-status"],
    queryFn: () => api.shell.getStatus(),
    enabled: Boolean(user && canSearchOrAlerts),
  });

  // Global keyboard shortcuts: Cmd/Ctrl+K (Search), Cmd/Ctrl+B (Sidebar), Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!canSearchOrAlerts) return;
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((v) => !v);
      } else if (e.key === "Escape") {
        setNotifOpen(false);
        setUserMenuOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSearchOrAlerts]);

  // Close topbar dropdowns when clicking outside
  useEffect(() => {
    if (!notifOpen && !userMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        notifOpen &&
        notifWrapRef.current &&
        !notifWrapRef.current.contains(target)
      ) {
        setNotifOpen(false);
      }
      if (
        userMenuOpen &&
        userMenuWrapRef.current &&
        !userMenuWrapRef.current.contains(target)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [notifOpen, userMenuOpen]);

  // Route all vertical mouse-wheel events over the fixed desktop sidebar directly to sidebar nav
  useEffect(() => {
    const aside = sidebarAsideRef.current;
    if (!aside) return;
    const onWheel = (e: WheelEvent) => {
      const nav = sidebarNavRef.current;
      if (!nav) return;
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const deltaPx =
        e.deltaMode === 1
          ? e.deltaY * 18
          : e.deltaMode === 2
          ? e.deltaY * nav.clientHeight
          : e.deltaY;
      if (deltaPx !== 0 && nav.scrollHeight > nav.clientHeight) {
        nav.scrollTop += deltaPx;
      }
      e.preventDefault();
      e.stopPropagation();
    };
    aside.addEventListener("wheel", onWheel, { passive: false });
    return () => aside.removeEventListener("wheel", onWheel);
  }, [isLoading, user]);

  // Guard flash while auth session loads
  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-[var(--admin-shell)] md:py-3 md:pr-3 flex">
        <div className="flex-1 bg-[var(--admin-bg)] md:rounded-[24px] flex items-center justify-center text-sm font-medium text-[var(--admin-muted)]">
          Verifying session...
        </div>
      </div>
    );
  }

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const breadcrumbs = buildContextualBreadcrumbs(pathname, title);
  const activeGroupHeading = breadcrumbs[0]?.label ?? null;

  const toggleGroup = (heading: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [heading]: !prev[heading],
    }));
  };

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full bg-[var(--admin-sidebar)] text-[var(--admin-sidebar-text)] select-none">
        {/* Compact Brand Header aligned with 68px Topbar */}
        <div
          className={
            isCollapsed
              ? "h-[68px] shrink-0 px-2 flex items-center justify-center gap-1 border-b border-[var(--admin-sidebar-border)]"
              : "h-[68px] shrink-0 px-3.5 flex items-center justify-between gap-2 border-b border-[var(--admin-sidebar-border)]"
          }
        >
          {isCollapsed ? (
            <>
              <Tooltip label="FEATHERS Admin" side="right">
                <Link
                  href="/admin"
                  aria-label="FEATHERS Dashboard"
                  className="inline-flex items-center justify-center rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <FeathersBrandMark />
                </Link>
              </Tooltip>
              <Tooltip label="Expand sidebar (Ctrl+B)" side="right">
                <button
                  type="button"
                  onClick={() => setCollapsed(false)}
                  aria-label="Expand sidebar"
                  className="w-7 h-7 rounded-lg text-[var(--admin-sidebar-muted)] hover:text-[#F8F9F5] hover:bg-[var(--admin-sidebar-hover)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                </button>
              </Tooltip>
            </>
          ) : (
            <>
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
              >
                <FeathersBrandMark />
                <div className="min-w-0">
                  <div className="text-[14px] font-bold tracking-[0.06em] leading-none text-[#F8F9F5] truncate">
                    FEATHERS
                  </div>
                  <div className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--admin-sidebar-muted)] mt-1 truncate">
                    Commerce
                  </div>
                </div>
              </Link>

              {isMobile ? (
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-7 h-7 rounded-lg text-[var(--admin-sidebar-muted)] hover:text-[#F8F9F5] hover:bg-[var(--admin-sidebar-hover)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <X className="w-4 h-4" strokeWidth={ICON_STROKE} />
                </button>
              ) : (
                <Tooltip label="Collapse sidebar (Ctrl+B)" side="bottom">
                  <button
                    type="button"
                    onClick={() => setCollapsed(true)}
                    aria-label="Collapse sidebar"
                    className="w-7 h-7 rounded-lg text-[var(--admin-sidebar-muted)] hover:text-[#F8F9F5] hover:bg-[var(--admin-sidebar-hover)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                  >
                    <PanelLeftClose className="w-4 h-4" strokeWidth={ICON_STROKE} />
                  </button>
                </Tooltip>
              )}
            </>
          )}
        </div>

        {/* Independent Scrollable Navigation */}
        <nav
          ref={isMobile ? undefined : sidebarNavRef}
          aria-label="Admin Navigation"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain admin-sidebar-scroll px-2.5 py-2.5 space-y-2"
        >
          {ADMIN_NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) =>
                !item.permission || Boolean(permissions?.[item.permission])
            );
            if (visibleItems.length === 0) return null;

            const isGroupCollapsed =
              !isCollapsed &&
              activeGroupHeading !== group.heading &&
              Boolean(collapsedGroups[group.heading]);

            return (
              <div key={group.heading} className="space-y-0.5">
                {!isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.heading)}
                    aria-expanded={!isGroupCollapsed}
                    className="w-full flex items-center justify-between px-2.5 py-0.5 rounded-lg text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--admin-sidebar-muted)] hover:text-[#F8F9F5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                  >
                    <span>{group.heading}</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-150 ${
                        isGroupCollapsed ? "-rotate-90" : "rotate-0"
                      }`}
                      strokeWidth={ICON_STROKE}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div
                    className="mx-3 my-1 border-t border-[var(--admin-sidebar-border)]"
                    aria-hidden="true"
                  />
                )}

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {visibleItems.map((item) => {
                      const active =
                        item.href === "/admin"
                          ? pathname === "/admin" || pathname === "/admin/"
                          : pathname === item.href ||
                            pathname?.startsWith(`${item.href}/`);

                      const navLink = (
                        <Link
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-center ${
                            isCollapsed
                              ? "justify-center w-10 h-[40px] mx-auto"
                              : "gap-2.5 px-3 h-[40px]"
                          } rounded-xl text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91] ${
                            active
                              ? "bg-[#D4ED91] text-[#161B19] font-semibold"
                              : "text-[#CFD7D2] font-medium hover:text-[#F8F9F5] hover:bg-[var(--admin-sidebar-hover)]"
                          }`}
                        >
                          {renderNavIcon(item.icon)}
                          {!isCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </Link>
                      );

                      return (
                        <div
                          key={item.href}
                          className={isCollapsed ? "flex justify-center" : undefined}
                        >
                          {isCollapsed ? (
                            <Tooltip label={item.label} side="right">
                              {navLink}
                            </Tooltip>
                          ) : (
                            navLink
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Footer: Administrator Profile */}
        <div
          className={
            isCollapsed
              ? "shrink-0 p-2.5 border-t border-[var(--admin-sidebar-border)] flex flex-col items-center gap-2"
              : "shrink-0 p-3 border-t border-[var(--admin-sidebar-border)]"
          }
        >
          {/* Administrator Profile Card */}
          {isCollapsed ? (
            <Tooltip label={`${user.name} (${user.role}) — Sign out`} side="right">
              <button
                type="button"
                onClick={logout}
                aria-label={`Signed in as ${user.name}. Sign out`}
                className="w-10 h-10 rounded-xl bg-[var(--admin-sidebar-surface)] border border-[var(--admin-sidebar-border)] flex items-center justify-center hover:border-[#D4ED91]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
              >
                <span className="w-7 h-7 rounded-lg bg-[#D4ED91] text-[#161B19] flex items-center justify-center text-[11px] font-bold">
                  {initials}
                </span>
              </button>
            </Tooltip>
          ) : (
            <div className="flex items-center justify-between gap-2.5 rounded-xl bg-[var(--admin-sidebar-surface)] border border-[var(--admin-sidebar-border)] px-2.5 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#D4ED91] text-[#161B19] flex items-center justify-center text-xs font-bold shrink-0">
                  {initials}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F8F9F5] truncate">
                    {user.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-[0.08em] text-[var(--admin-sidebar-muted)] truncate">
                    {user.role}
                  </div>
                </div>
              </div>
              <Tooltip label="Sign out" side="top">
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="p-1.5 rounded-lg text-[var(--admin-sidebar-muted)] hover:text-[#F4C5C5] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                </button>
              </Tooltip>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full flex bg-[var(--admin-shell)] text-[var(--admin-text)]">
      {/* Desktop Collapsible Midnight Sidebar (fixed left pane + direct wheel scroll) */}
      <aside
        ref={sidebarAsideRef}
        className={`hidden md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:flex-col h-screen overflow-hidden transition-[width] duration-200 ease-out ${
          collapsed ? "w-[72px]" : "w-[228px]"
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#161B19]/70 transition-opacity"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[256px] max-w-[84vw] h-full admin-drawer-slide shadow-xl border-r border-[var(--admin-sidebar-border)]">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Floating Porcelain Workspace Container (12px outer margin, 24px corner radius) */}
      <div
        className={`flex-1 min-w-0 flex flex-col md:py-3 md:pr-3 transition-[padding-left] duration-200 ease-out ${
          collapsed ? "md:pl-[72px]" : "md:pl-[228px]"
        }`}
      >
        <div className="flex-1 min-w-0 flex flex-col bg-[var(--admin-bg)] text-[var(--admin-text)] md:rounded-[24px] overflow-x-clip ring-1 ring-[#DCE2D6]/25">
          {/* Minimal Sticky Top Navigation Bar (68px height) */}
          <header className="sticky top-0 z-30 h-[68px] shrink-0 bg-[var(--admin-card)] border-b border-[var(--admin-border)] px-4 lg:px-6 flex items-center justify-between gap-3 md:rounded-t-[24px]">
            {/* Left: Mobile Trigger + Breadcrumb & Current Page Title */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open sidebar navigation"
                className="md:hidden h-9 w-9 shrink-0 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center justify-center text-[var(--admin-text)] hover:bg-[var(--admin-card-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
              >
                <Menu className="w-4 h-4" strokeWidth={ICON_STROKE} />
              </button>

              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[var(--admin-muted)] leading-none mb-1"
                >
                  <span>FEATHERS</span>
                  {breadcrumbs.map((crumb, idx) => (
                    <React.Fragment key={`${crumb.label}-${idx}`}>
                      <ChevronRight
                        className="w-3 h-3 shrink-0 opacity-60"
                        strokeWidth={ICON_STROKE}
                        aria-hidden="true"
                      />
                      {crumb.href ? (
                        <Link
                          href={crumb.href}
                          className="hover:text-[var(--admin-text)] transition-colors truncate"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          className={
                            idx === breadcrumbs.length - 1
                              ? "text-[var(--admin-text)] font-semibold truncate"
                              : "truncate"
                          }
                        >
                          {crumb.label}
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>

                <h1 className="text-[18px] font-semibold tracking-[-0.02em] leading-tight text-[var(--admin-text)] truncate">
                  {title}
                </h1>
              </div>
            </div>

            {/* Right: Global Search, View Store, Notifications, Profile Dropdown */}
            <div className="flex items-center gap-2 shrink-0">
              {canSearchOrAlerts && (
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Open global search"
                  className="inline-flex items-center justify-between gap-2.5 h-9 px-2.5 lg:px-3 lg:w-52 xl:w-64 rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] text-[13px] text-[var(--admin-muted)] hover:border-[var(--admin-text)]/40 hover:text-[var(--admin-text)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Search
                      className="w-3.5 h-3.5 shrink-0"
                      strokeWidth={ICON_STROKE}
                      aria-hidden="true"
                    />
                    <span className="hidden lg:inline truncate">
                      Search orders, SKUs...
                    </span>
                  </span>
                  <kbd className="hidden xl:inline-block px-1.5 py-0.5 rounded-md bg-[var(--admin-card)] border border-[var(--admin-border)] text-[10px] font-mono font-medium text-[var(--admin-muted)]">
                    Ctrl+K
                  </kbd>
                </button>
              )}

              <Tooltip label="View Customer Storefront" side="bottom">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-card-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <Store
                    className="w-3.5 h-3.5 text-[var(--admin-muted)] shrink-0"
                    strokeWidth={ICON_STROKE}
                    aria-hidden="true"
                  />
                  <span className="hidden lg:inline">View Store</span>
                  <ExternalLink
                    className="hidden sm:inline w-3 h-3 text-[var(--admin-muted)] shrink-0"
                    strokeWidth={ICON_STROKE}
                    aria-hidden="true"
                  />
                </Link>
              </Tooltip>

              {/* Notifications Bell */}
              {canSearchOrAlerts && (
                <div ref={notifWrapRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((v) => !v);
                      setUserMenuOpen(false);
                    }}
                    aria-label="Open notifications"
                    aria-expanded={notifOpen}
                    className="relative h-9 w-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center justify-center text-[var(--admin-text)] hover:bg-[var(--admin-card-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                  >
                    <Bell className="w-4 h-4" strokeWidth={ICON_STROKE} />
                    {(shellStatus?.alerts.length ?? 0) > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D97706] ring-2 ring-[var(--admin-card)]"
                      />
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-lg p-3 space-y-2">
                      <div className="px-2 py-1 text-xs font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2 flex items-center justify-between">
                        <span>Attention &amp; Alerts</span>
                        <span className="text-[11px] font-medium text-[var(--admin-muted)] tabular-nums">
                          {shellStatus?.alerts.length ?? 0}
                        </span>
                      </div>
                      {shellLoading ? (
                        <p className="px-2 py-3 text-[11px] text-[var(--admin-muted)]">
                          Checking store alerts...
                        </p>
                      ) : shellError ? (
                        <p className="px-2 py-3 text-[11px] text-[var(--admin-red)]">
                          Unable to load operational alerts right now.
                        </p>
                      ) : (shellStatus?.alerts.length ?? 0) === 0 ? (
                        <p className="px-2 py-3 text-[11px] text-[var(--admin-muted)]">
                          No active store alerts.
                        </p>
                      ) : (
                        (shellStatus?.alerts ?? []).map((a) => (
                          <Link
                            key={a.id}
                            href={a.href}
                            onClick={() => setNotifOpen(false)}
                            className="block rounded-xl p-2.5 hover:bg-[var(--admin-card-subtle)] transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--admin-text)]">
                                {a.title}
                              </span>
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    a.severity === "red"
                                      ? "var(--admin-red)"
                                      : a.severity === "amber"
                                      ? "var(--admin-amber)"
                                      : "var(--admin-blue)",
                                }}
                              />
                            </div>
                            <p className="text-[11px] text-[var(--admin-muted)]">
                              {a.detail}
                            </p>
                          </Link>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Administrator Profile Dropdown */}
              <div ref={userMenuWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-label="Open administrator menu"
                  aria-expanded={userMenuOpen}
                  className="h-9 pl-1.5 pr-2.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center gap-2 hover:bg-[var(--admin-card-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                >
                  <span className="w-6 h-6 rounded-lg bg-[#D4ED91] text-[#161B19] flex items-center justify-center text-[11px] font-bold shrink-0">
                    {initials}
                  </span>
                  <span className="hidden lg:inline text-xs font-semibold text-[var(--admin-text)] max-w-[110px] truncate">
                    {user.name}
                  </span>
                  <span className="hidden xl:inline px-1.5 py-0.5 rounded-md bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] text-[10px] font-semibold uppercase text-[var(--admin-muted)]">
                    {user.role}
                  </span>
                  <ChevronDown
                    className="w-3.5 h-3.5 text-[var(--admin-muted)]"
                    strokeWidth={ICON_STROKE}
                    aria-hidden="true"
                  />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-11 z-40 w-60 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-lg p-2 space-y-1">
                    <div className="px-3 py-2 border-b border-[var(--admin-border)]">
                      <div className="text-xs font-semibold text-[var(--admin-text)]">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-[var(--admin-muted)] truncate">
                        {user.email}
                      </div>
                    </div>
                    {permissions?.canEditSettings && (
                      <Link
                        href="/admin/settings"
                        onClick={() => setUserMenuOpen(false)}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-card-subtle)] transition-colors"
                      >
                        <Settings
                          className="w-3.5 h-3.5 text-[var(--admin-muted)]"
                          strokeWidth={ICON_STROKE}
                        />
                        Workspace Settings
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--admin-red)] hover:bg-[var(--admin-red-bg)] transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Page Content (24-32px consistent padding) */}
          <main className="flex-1 min-w-0 max-w-[1600px] w-full mx-auto px-5 sm:px-6 lg:px-8 py-6">
            {(subtitle || actions) && (
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                {subtitle ? (
                  <p className="text-[13px] text-[var(--admin-muted)]">
                    {subtitle}
                  </p>
                ) : (
                  <span />
                )}
                {actions && (
                  <div className="flex flex-wrap items-center gap-2">
                    {actions}
                  </div>
                )}
              </div>
            )}

            {children}
          </main>
        </div>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}

export { ChevronLeft, ChevronRight };
