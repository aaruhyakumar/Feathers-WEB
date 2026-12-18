"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronRight,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  Shield,
  UserCog,
} from "lucide-react";
import {
  type CustomerSessionSummary,
  useMotionContext,
} from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { RecentlyViewedSection } from "@/components/RecentlyViewedSection";
import { type CustomerOrderDetail } from "@/components/account/OrderTrackingView";
import { AccountAuthView } from "@/components/account/AccountAuthView";
import { AccountOverviewPanel } from "@/components/account/AccountOverviewPanel";
import { AccountOrdersPanel } from "@/components/account/AccountOrdersPanel";
import {
  AccountAddressesPanel,
  type SavedAddressRecord,
} from "@/components/account/AccountAddressesPanel";
import { AccountProfilePanel } from "@/components/account/AccountProfilePanel";
import {
  AccountSecurityPanel,
  type NotificationPrefsState,
} from "@/components/account/AccountSecurityPanel";
import {
  type CustomerSupportTicketItem,
  SupportCentreTab,
} from "@/components/account/SupportCentreTab";
import type { FilterableProduct } from "@/lib/collectionFilter";

type AccountTab =
  | "overview"
  | "orders"
  | "addresses"
  | "profile"
  | "security"
  | "support";

const DEFAULT_NOTIF_PREFS: NotificationPrefsState = {
  orderStatusUpdates: true,
  backInStockAlerts: false,
  wishlistAvailabilityAlerts: false,
  priceDropAlerts: false,
};

function resolveInitialTab(rawTab: string | null): AccountTab {
  switch (rawTab) {
    case "orders":
    case "addresses":
    case "profile":
    case "security":
    case "support":
    case "overview":
      return rawTab;
    default:
      return "overview";
  }
}

function getSafeRedirectTarget(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/account") ||
    trimmed.startsWith("/admin")
  ) {
    return null;
  }
  return trimmed;
}

function AccountDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    wishlistSlugs,
    customerUser,
    customerAuthLoaded,
    setCustomerSession,
  } = useMotionContext();

  const [activeTab, setActiveTab] = useState<AccountTab>(() =>
    resolveInitialTab(searchParams.get("tab"))
  );
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [supportOrderNumber, setSupportOrderNumber] = useState<string>("");

  // Auth form state
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Order lookup / drilldown state
  const [lookupOrderNumber, setLookupOrderNumber] = useState(
    searchParams.get("order") || ""
  );
  const [lookupContact, setLookupContact] = useState(
    searchParams.get("contact") || ""
  );
  const [trackedOrder, setTrackedOrder] =
    useState<CustomerOrderDetail | null>(null);
  const [selectedOrder, setSelectedOrder] =
    useState<CustomerOrderDetail | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);

  // Live product images for order thumbnails
  const [liveProducts, setLiveProducts] = useState<FilterableProduct[]>([]);

  // Authenticated customer records (strictly cleared on user change or logout)
  const [orders, setOrders] = useState<CustomerOrderDetail[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [addresses, setAddresses] = useState<SavedAddressRecord[]>([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [supportTickets, setSupportTickets] = useState<
    CustomerSupportTicketItem[]
  >([]);
  const [notifPrefs, setNotifPrefs] =
    useState<NotificationPrefsState>(DEFAULT_NOTIF_PREFS);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);

  const [returnReason, setReturnReason] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [returnFeedback, setReturnFeedback] = useState<string | null>(null);

  const activeUserIdRef = useRef<string | null>(null);

  // Fetch products once for order item thumbnail resolution
  useEffect(() => {
    let active = true;
    fetch("/api/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.products)) {
          setLiveProducts(json.products);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadAccountData = useCallback(async (expectedUserId: string) => {
    setDataError(null);
    try {
      const [ordersRes, addrRes, notifRes, suppRes] = await Promise.all([
        fetch("/api/customer/orders"),
        fetch("/api/customer/addresses"),
        fetch("/api/customer/notifications"),
        fetch("/api/customer/support"),
      ]);

      // Guard against session transitions while in flight
      if (activeUserIdRef.current !== expectedUserId) return;

      if (ordersRes.status === 401 || addrRes.status === 401) {
        return;
      }

      if (ordersRes.ok) {
        const oJson = await ordersRes.json();
        setOrders(oJson.orders ?? []);
        setOrdersLoaded(true);
      } else {
        setOrdersLoaded(true);
        setDataError("Some account details could not be loaded.");
      }

      if (addrRes.ok) {
        const aJson = await addrRes.json();
        setAddresses(aJson.addresses ?? []);
        setAddressesLoaded(true);
      } else {
        setAddressesLoaded(true);
      }

      if (notifRes.ok) {
        const nJson = await notifRes.json();
        if (nJson.preferences) setNotifPrefs(nJson.preferences);
      }

      if (suppRes.ok) {
        const sJson = await suppRes.json();
        setSupportTickets(sJson.tickets ?? []);
      }
    } catch {
      if (activeUserIdRef.current === expectedUserId) {
        setOrdersLoaded(true);
        setAddressesLoaded(true);
        setDataError("Unable to load account details right now.");
      }
    }
  }, []);

  // Synchronize user session transitions cleanly and never retain prior user data
  useEffect(() => {
    const currentId = customerUser?.id ?? null;
    if (activeUserIdRef.current === currentId) return;
    activeUserIdRef.current = currentId;

    const raf = window.requestAnimationFrame(() => {
      setOrders([]);
      setOrdersLoaded(false);
      setAddresses([]);
      setAddressesLoaded(false);
      setSupportTickets([]);
      setNotifPrefs(DEFAULT_NOTIF_PREFS);
      setSelectedOrder(null);
      setDataError(null);

      if (currentId) {
        void loadAccountData(currentId);
      }
    });

    return () => window.cancelAnimationFrame(raf);
  }, [customerUser?.id, loadAccountData]);

  // Deep link order lookup from /checkout or direct links (?order=...&contact=...)
  useEffect(() => {
    const qOrder = searchParams.get("order")?.trim();
    const qContact = searchParams.get("contact")?.trim();
    if (!qOrder || !qContact) return;

    const raf = window.requestAnimationFrame(() => {
      setActiveTab("orders");
      setTrackLoading(true);
    });

    fetch(
      `/api/orders/track?orderNumber=${encodeURIComponent(
        qOrder
      )}&contact=${encodeURIComponent(qContact)}`
    )
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setTrackError(json.error || "Order not found.");
          setTrackedOrder(null);
          return;
        }
        setTrackedOrder(json.order);
        setSelectedOrder(json.order);
      })
      .catch(() => {
        setTrackError("Unable to look up that order right now.");
      })
      .finally(() => {
        setTrackLoading(false);
      });

    return () => window.cancelAnimationFrame(raf);
  }, [searchParams]);

  const handleCustomerAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const endpoint =
        authMode === "login"
          ? "/api/customer/auth/login"
          : "/api/customer/auth/register";
      const payload =
        authMode === "login"
          ? {
              email: authEmail.trim(),
              password: authPassword,
              guestWishlistSlugs: wishlistSlugs,
            }
          : {
              name: authName.trim(),
              email: authEmail.trim(),
              phone: authPhone.trim(),
              password: authPassword,
              guestWishlistSlugs: wishlistSlugs,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        if (authMode === "login" && res.status === 401) {
          const adminRes = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: authEmail.trim(),
              password: authPassword,
            }),
          });
          if (adminRes.ok) {
            setAuthPassword("");
            router.push("/admin");
            return;
          }
        }
        setAuthError(json.error || "Authentication failed.");
        return;
      }

      setCustomerSession(
        json.user as CustomerSessionSummary,
        json.wishlistSlugs
      );
      setAuthPassword("");

      const safeRedirect = getSafeRedirectTarget(
        searchParams.get("next") || searchParams.get("redirect")
      );
      if (safeRedirect) {
        router.push(safeRedirect);
      }
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCustomerLogout = async () => {
    try {
      await fetch("/api/customer/auth/logout", { method: "POST" });
    } finally {
      activeUserIdRef.current = null;
      setCustomerSession(null);
      setOrders([]);
      setOrdersLoaded(false);
      setAddresses([]);
      setAddressesLoaded(false);
      setSupportTickets([]);
      setTrackedOrder(null);
      setSelectedOrder(null);
      setNotifPrefs(DEFAULT_NOTIF_PREFS);
      setActiveTab("overview");
    }
  };

  const handleManualTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(
          lookupOrderNumber.trim()
        )}&contact=${encodeURIComponent(lookupContact.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setTrackedOrder(null);
        setTrackError(json.error || "No matching order found.");
        return;
      }
      setTrackedOrder(json.order);
    } catch {
      setTrackError("Network error while looking up order.");
    } finally {
      setTrackLoading(false);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleReturnSubmit = async (e: React.FormEvent, ordNum: string) => {
    e.preventDefault();
    setReturnFeedback(null);
    const contactValue =
      customerUser?.email ||
      trackedOrder?.customerEmail ||
      lookupContact.trim();
    if (!contactValue || !returnReason.trim()) {
      setReturnFeedback("Please enter a short reason for your return request.");
      return;
    }
    const res = await fetch("/api/orders/return", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: ordNum,
        contact: contactValue,
        reason: returnReason.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setReturnFeedback(json.error || "Unable to submit return request.");
      return;
    }
    setReturnReason("");
    setReturnFeedback("Return request submitted.");
    if (customerUser) {
      await loadAccountData(customerUser.id);
    }
  };

  const handleToggleNotifPref = async (key: keyof NotificationPrefsState) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    setNotifFeedback(null);
    try {
      const res = await fetch("/api/customer/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (res.ok) {
        setNotifFeedback("Notification preferences saved.");
      }
    } catch {
      // Revert silently on network failure
      setNotifPrefs(notifPrefs);
    }
  };

  const refreshActiveAccount = async () => {
    if (customerUser) {
      await loadAccountData(customerUser.id);
    }
  };

  const selectTab = (tab: AccountTab, orderNumber?: string) => {
    setActiveTab(tab);
    if (tab !== "orders") {
      setSelectedOrder(null);
    }
    if (tab === "support" && orderNumber) {
      setSupportOrderNumber(orderNumber);
    }
  };

  return (
    <div className="site-container space-y-6 sm:space-y-8">
      {/* Breadcrumb & Page Heading */}
      <div className="space-y-2 pb-4 border-b border-[#111C28]/10">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[12px] text-[#475569]"
        >
          <TransitionLink
            href="/"
            className="hover:text-[#111C28] transition-colors"
          >
            Home
          </TransitionLink>
          <ChevronRight size={12} aria-hidden="true" />
          <span className="text-[#111C28] font-medium">My account</span>
        </nav>

        <h1
          className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] leading-[1.1] text-[#111C28]"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          My account
        </h1>
      </div>

      {/* Auth Loading State */}
      {!customerAuthLoaded ? (
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          <div className="w-full lg:w-[252px] h-72 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse shrink-0" />
          <div className="flex-1 w-full space-y-5">
            <div className="h-28 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="h-24 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
              <div className="h-24 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
              <div className="h-24 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
            </div>
          </div>
        </div>
      ) : !customerUser ? (
        /* Unauthenticated Experience */
        <AccountAuthView
          authMode={authMode}
          onChangeAuthMode={(mode) => {
            setAuthMode(mode);
            setAuthError(null);
          }}
          authName={authName}
          onChangeAuthName={setAuthName}
          authEmail={authEmail}
          onChangeAuthEmail={setAuthEmail}
          authPhone={authPhone}
          onChangeAuthPhone={setAuthPhone}
          authPassword={authPassword}
          onChangeAuthPassword={setAuthPassword}
          authError={authError}
          authBusy={authBusy}
          onSubmitAuth={handleCustomerAuthSubmit}
          wishlistCount={wishlistSlugs.length}
          lookupOrderNumber={lookupOrderNumber}
          onChangeLookupOrderNumber={setLookupOrderNumber}
          lookupContact={lookupContact}
          onChangeLookupContact={setLookupContact}
          trackedOrder={trackedOrder}
          trackError={trackError}
          trackLoading={trackLoading}
          onSubmitLookup={handleManualTrackSubmit}
        />
      ) : (
        /* Authenticated Two-Column Account Experience */
        <div className="flex flex-col lg:flex-row lg:items-start gap-7 lg:gap-8">
          {/* Desktop Left Navigation Sidebar (240-260px sticky) */}
          <aside
            aria-label="Account navigation"
            className="hidden lg:block w-[252px] shrink-0 lg:sticky lg:top-[104px] rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-2.5 space-y-1"
          >
            <nav className="space-y-1">
              {(
                [
                  { id: "overview", label: "Overview", icon: LayoutDashboard },
                  {
                    id: "orders",
                    label: "My orders",
                    icon: Package,
                    count: ordersLoaded ? orders.length : null,
                  },
                  {
                    id: "addresses",
                    label: "Saved addresses",
                    icon: MapPin,
                    count: addressesLoaded ? addresses.length : null,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => selectTab(item.id)}
                    className={`w-full min-h-[42px] px-3.5 rounded-xl text-[13.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? "bg-[#162332] text-white font-semibold"
                        : "text-[#111C28] hover:bg-white"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {"count" in item && item.count !== null && (
                      <span
                        className={`text-[11.5px] tabular-nums px-2 py-0.5 rounded-full ${
                          active
                            ? "bg-white/15 text-white"
                            : "bg-white border border-[#111C28]/12 text-[#475569]"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Direct route link to existing Wishlist page */}
              <TransitionLink
                href="/wishlist"
                className="w-full min-h-[42px] px-3.5 rounded-xl text-[13.5px] font-medium text-[#111C28] hover:bg-white flex items-center justify-between gap-2 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Heart size={16} aria-hidden="true" />
                  <span>Wishlist</span>
                </span>
                <span className="text-[11.5px] tabular-nums px-2 py-0.5 rounded-full bg-white border border-[#111C28]/12 text-[#475569]">
                  {wishlistSlugs.length}
                </span>
              </TransitionLink>

              {(
                [
                  {
                    id: "profile",
                    label: "Profile settings",
                    icon: UserCog,
                  },
                  {
                    id: "security",
                    label: "Account security",
                    icon: Shield,
                  },
                  {
                    id: "support",
                    label: "Help & support",
                    icon: LifeBuoy,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => selectTab(item.id)}
                    className={`w-full min-h-[42px] px-3.5 rounded-xl text-[13.5px] font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                      active
                        ? "bg-[#162332] text-white font-semibold"
                        : "text-[#111C28] hover:bg-white"
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-2 mt-2 border-t border-[#111C28]/10">
              <button
                type="button"
                onClick={handleCustomerLogout}
                className="w-full min-h-[42px] px-3.5 rounded-xl text-[13.5px] font-medium text-[#475569] hover:text-red-700 hover:bg-white flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogOut size={16} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>

          {/* Compact Mobile & Tablet Navigation (no horizontal overflow or nested scroll) */}
          <nav
            aria-label="Mobile account navigation"
            className="lg:hidden grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {(
              [
                { id: "overview", label: "Overview", icon: LayoutDashboard },
                { id: "orders", label: "My orders", icon: Package },
                { id: "addresses", label: "Saved addresses", icon: MapPin },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => selectTab(item.id)}
                  className={`min-h-[42px] px-3 rounded-xl border text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? "bg-[#162332] text-white border-[#162332] font-semibold"
                      : "bg-[#F7F8FA] text-[#111C28] border-[#111C28]/12 hover:border-[#111C28]/30"
                  }`}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <TransitionLink
              href="/wishlist"
              className="min-h-[42px] px-3 rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] text-[#111C28] hover:border-[#111C28]/30 text-[12.5px] font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Heart size={14} aria-hidden="true" />
              <span className="truncate">Wishlist ({wishlistSlugs.length})</span>
            </TransitionLink>

            {(
              [
                { id: "profile", label: "Profile settings", icon: UserCog },
                { id: "security", label: "Account security", icon: Shield },
                { id: "support", label: "Help & support", icon: LifeBuoy },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => selectTab(item.id)}
                  className={`min-h-[42px] px-3 rounded-xl border text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? "bg-[#162332] text-white border-[#162332] font-semibold"
                      : "bg-[#F7F8FA] text-[#111C28] border-[#111C28]/12 hover:border-[#111C28]/30"
                  }`}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleCustomerLogout}
              className="min-h-[42px] px-3 rounded-xl border border-[#111C28]/12 bg-white text-[#475569] hover:text-red-700 hover:border-red-300 text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </nav>

          {/* Main Account Panel */}
          <div className="flex-1 min-w-0 space-y-6">
            {dataError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-amber-950"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{dataError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void refreshActiveAccount()}
                  className="min-h-[34px] px-3 rounded-full bg-white border border-amber-300 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {activeTab === "overview" && (
              <AccountOverviewPanel
                customerName={customerUser.name}
                customerEmail={customerUser.email}
                memberSince={customerUser.createdAt}
                orders={orders}
                ordersLoaded={ordersLoaded}
                addressesCount={addresses.length}
                addressesLoaded={addressesLoaded}
                wishlistCount={wishlistSlugs.length}
                liveProducts={liveProducts}
                onNavigateTab={(tab) => selectTab(tab)}
                onViewOrder={(ord) => {
                  setSelectedOrder(ord);
                  setActiveTab("orders");
                }}
              />
            )}

            {activeTab === "orders" && (
              <AccountOrdersPanel
                orders={orders}
                ordersLoaded={ordersLoaded}
                liveProducts={liveProducts}
                selectedOrder={selectedOrder}
                onSelectOrder={setSelectedOrder}
                onOpenSupport={(order) => selectTab("support", order.orderNumber)}
              />
            )}

            {activeTab === "addresses" && (
              <AccountAddressesPanel
                addresses={addresses}
                addressesLoaded={addressesLoaded}
                defaultRecipientName={customerUser.name}
                defaultPhone={customerUser.phone ?? ""}
                onRefresh={refreshActiveAccount}
                onRemoveLocal={(id) =>
                  setAddresses((prev) => prev.filter((a) => a.id !== id))
                }
              />
            )}

            {activeTab === "profile" && (
              <AccountProfilePanel
                key={customerUser.id}
                customerEmail={customerUser.email}
                initialName={customerUser.name}
                initialPhone={customerUser.phone ?? ""}
                onProfileSaved={(updated) => {
                  setCustomerSession({
                    ...updated,
                    createdAt: updated.createdAt ?? customerUser.createdAt,
                    role: "customer",
                  });
                }}
              />
            )}

            {activeTab === "security" && (
              <AccountSecurityPanel
                notifPrefs={notifPrefs}
                onToggleNotifPref={handleToggleNotifPref}
                notifFeedback={notifFeedback}
                onSignOut={handleCustomerLogout}
              />
            )}

            {activeTab === "support" && (
              <SupportCentreTab
                tickets={supportTickets}
                orders={orders}
                onRefresh={refreshActiveAccount}
                initialOrderNumber={supportOrderNumber}
              />
            )}
          </div>
        </div>
      )}

      {/* Recently Viewed Products — shown only on Overview tab for authenticated customers */}
      {customerAuthLoaded && customerUser && activeTab === "overview" && (
        <RecentlyViewedSection heading="Recently viewed" />
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-20"
    >
      <Suspense
        fallback={
          <div className="site-container space-y-6">
            <div className="h-10 w-48 rounded-xl bg-[#F7F8FA] animate-pulse" />
            <div className="h-64 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
          </div>
        }
      >
        <AccountDashboardContent />
      </Suspense>
    </div>
  );
}
