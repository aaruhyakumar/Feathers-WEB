"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Check,
  Download,
  Edit3,
  Heart,
  Home,
  LifeBuoy,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react";
import { PRODUCTS, formatINR } from "@/data/products";
import {
  CustomerSessionSummary,
  useMotionContext,
} from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { RecentlyViewedSection } from "@/components/RecentlyViewedSection";
import {
  CustomerOrderDetail,
  OrderTrackingView,
} from "@/components/account/OrderTrackingView";
import {
  CustomerEquipmentItem,
  EquipmentMaintenanceTab,
  RacketMaintenanceRecord,
} from "@/components/account/EquipmentMaintenanceTab";
import {
  CustomerSupportTicketItem,
  SupportCentreTab,
} from "@/components/account/SupportCentreTab";
import type { FilterableProduct } from "@/lib/collectionFilter";

type HubTab =
  | "hub"
  | "equipment"
  | "orders"
  | "tracking"
  | "support"
  | "settings";

interface CustomerAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  isDefault: boolean;
  isDefaultBilling?: boolean;
}

interface NotificationPrefs {
  orderStatusUpdates: boolean;
  backInStockAlerts: boolean;
  wishlistAvailabilityAlerts: boolean;
  priceDropAlerts: boolean;
}

interface GearPreferences {
  enabled: boolean;
  playingLevel: string | null;
  playingStyle: string | null;
  preferredBrand: string | null;
  budgetMaxInr: number | null;
  shoeSizeUk: string | null;
  racketBalance: string | null;
}

interface OrderNotificationLog {
  id: string;
  channel: string;
  eventType: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
}

function AccountDashboardContent() {
  const searchParams = useSearchParams();
  const {
    wishlistSlugs,
    addToBag,
    refreshCart,
    customerUser,
    customerAuthLoaded,
    setCustomerSession,
  } = useMotionContext();

  const [activeTab, setActiveTab] = useState<HubTab>(() =>
    searchParams.get("order")?.trim() && searchParams.get("contact")?.trim()
      ? "tracking"
      : "hub"
  );
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">(
    "login"
  );

  // Auth form
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Password reset / verification token state from query string
  const [resetToken, setResetToken] = useState(
    searchParams.get("resetToken")?.trim() || ""
  );
  const [resetPasswordInput, setResetPasswordInput] = useState("");
  const [resetConfirmInput, setResetConfirmInput] = useState("");
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Guest / manual order lookup
  const [lookupOrderNumber, setLookupOrderNumber] = useState(
    searchParams.get("order") || ""
  );
  const [lookupContact, setLookupContact] = useState(
    searchParams.get("contact") || ""
  );
  const [trackedOrder, setTrackedOrder] =
    useState<CustomerOrderDetail | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);

  // Live products map for Buy Again & Gear Recommendations
  const [liveProducts, setLiveProducts] = useState<FilterableProduct[]>([]);

  // Account Hub data
  const [orders, setOrders] = useState<CustomerOrderDetail[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [equipment, setEquipment] = useState<CustomerEquipmentItem[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<
    RacketMaintenanceRecord[]
  >([]);
  const [supportTickets, setSupportTickets] = useState<
    CustomerSupportTicketItem[]
  >([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>({
    orderStatusUpdates: true,
    backInStockAlerts: false,
    wishlistAvailabilityAlerts: false,
    priceDropAlerts: false,
  });
  const [orderNotifications, setOrderNotifications] = useState<
    OrderNotificationLog[]
  >([]);
  const [gearPrefs, setGearPrefs] = useState<GearPreferences>({
    enabled: true,
    playingLevel: null,
    playingStyle: null,
    preferredBrand: null,
    budgetMaxInr: null,
    shoeSizeUk: null,
    racketBalance: null,
  });
  const [editingGearPrefs, setEditingGearPrefs] = useState(false);
  const [gearPrefsSavedMsg, setGearPrefsSavedMsg] = useState<string | null>(
    null
  );

  // Quick Buy Again feedback
  const [reorderedSlug, setReorderedSlug] = useState<string | null>(null);

  // Profile / Password / Address forms
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrFullName, setAddrFullName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrLine2, setAddrLine2] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrPincode, setAddrPincode] = useState("");
  const [addrGstin, setAddrGstin] = useState("");
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addrIsDefaultBilling, setAddrIsDefaultBilling] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);
  const [addrBusy, setAddrBusy] = useState(false);

  const [returnReason, setReturnReason] = useState("");
  const [returnFeedback, setReturnFeedback] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);
  const [reorderFeedback, setReorderFeedback] = useState<Record<string, string>>({});
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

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

  const loadHubData = useCallback(async () => {
    const [ordersRes, eqRes, maintRes, addrRes, notifRes, prefsRes, suppRes] =
      await Promise.all([
        fetch("/api/customer/orders"),
        fetch("/api/customer/equipment"),
        fetch("/api/customer/maintenance"),
        fetch("/api/customer/addresses"),
        fetch("/api/customer/notifications"),
        fetch("/api/customer/preferences"),
        fetch("/api/customer/support"),
      ]);

    if (ordersRes.ok) {
      const oJson = await ordersRes.json();
      setOrders(oJson.orders ?? []);
      setOrdersLoaded(true);
    }
    if (eqRes.ok) {
      const eJson = await eqRes.json();
      setEquipment(eJson.equipment ?? []);
    }
    if (maintRes.ok) {
      const mJson = await maintRes.json();
      setMaintenanceLogs(mJson.logs ?? []);
    }
    if (addrRes.ok) {
      const aJson = await addrRes.json();
      setAddresses(aJson.addresses ?? []);
    }
    if (notifRes.ok) {
      const nJson = await notifRes.json();
      if (nJson.preferences) setNotifPrefs(nJson.preferences);
      setOrderNotifications(nJson.orderNotifications ?? []);
    }
    if (prefsRes.ok) {
      const pJson = await prefsRes.json();
      if (pJson.preferences) setGearPrefs(pJson.preferences);
    }
    if (suppRes.ok) {
      const sJson = await suppRes.json();
      setSupportTickets(sJson.tickets ?? []);
    }
  }, []);

  useEffect(() => {
    if (!customerUser) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setProfileName(customerUser.name);
      setProfilePhone(customerUser.phone ?? "");
      loadHubData().catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [customerUser, loadHubData]);

  useEffect(() => {
    const qVerifyToken = searchParams.get("verifyToken")?.trim();
    if (!qVerifyToken) return;
    fetch("/api/customer/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: qVerifyToken }),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setVerifyFeedback(json.error || "Email verification failed.");
          return;
        }
        setVerifyFeedback(json.message || "Email verified cleanly.");
        if (customerUser) {
          setCustomerSession({
            ...customerUser,
            emailVerifiedAt: new Date().toISOString(),
          });
        }
      })
      .catch(() => {
        setVerifyFeedback("Network error while verifying email.");
      });
    // Only run once when verifyToken param arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const qOrder = searchParams.get("order")?.trim();
    const qContact = searchParams.get("contact")?.trim();
    if (!qOrder || !qContact) return;
    fetch(
      `/api/orders/track?orderNumber=${encodeURIComponent(
        qOrder
      )}&contact=${encodeURIComponent(qContact)}`
    )
      .then(async (res) => {
        setActiveTab("tracking");
        const json = await res.json();
        if (!res.ok) {
          setTrackError(json.error || "Order not found.");
          setTrackedOrder(null);
          return;
        }
        setTrackedOrder(json.order);
      })
      .catch(() => {});
  }, [searchParams]);

  // Derive Active Orders & Reorder Essentials (Buy Again) from real purchase history
  const activeOrders = useMemo(
    () =>
      orders.filter((o) =>
        [
          "pending_payment",
          "placed",
          "paid",
          "confirmed",
          "processing",
          "invoiced",
          "packed",
          "ready_for_dispatch",
          "shipped",
          "out_for_delivery",
        ].includes(o.status)
      ),
    [orders]
  );

  const buyAgainItems = useMemo(() => {
    const purchasedMap = new Map<
      string,
      {
        sku: string;
        productName: string;
        variantLabel: string;
        lastOrderDate?: string;
        liveProduct?: FilterableProduct;
        staticProduct?: (typeof PRODUCTS)[number];
        consumablePriority: number;
      }
    >();

    for (const order of orders) {
      if (order.status === "cancelled" || order.status === "payment_failed") {
        continue;
      }
      for (const item of order.items) {
        const matchedLive = liveProducts.find(
          (p) =>
            p.variants.some((v) => v.sku === item.sku) ||
            p.name.toLowerCase() === item.productName.toLowerCase()
        );
        const matchedStatic = PRODUCTS.find(
          (p) =>
            p.slug === matchedLive?.slug ||
            p.name.toLowerCase() === item.productName.toLowerCase()
        );

        const slugKey = matchedLive?.slug ?? matchedStatic?.slug ?? item.sku;
        if (purchasedMap.has(slugKey)) continue;

        const group =
          matchedLive?.specs.accessoryGroup ??
          matchedStatic?.specs.accessoryGroup ??
          "";
        const cat = matchedLive?.category ?? matchedStatic?.category ?? "";
        const consumablePriority =
          group === "Grips" || group === "Strings" || group === "Shuttles"
            ? 3
            : cat === "accessories"
            ? 2
            : 1;

        purchasedMap.set(slugKey, {
          sku: item.sku,
          productName: matchedLive?.name ?? matchedStatic?.name ?? item.productName,
          variantLabel: item.variantLabel,
          lastOrderDate: order.createdAt,
          liveProduct: matchedLive,
          staticProduct: matchedStatic,
          consumablePriority,
        });
      }
    }

    return Array.from(purchasedMap.values())
      .sort((a, b) => b.consumablePriority - a.consumablePriority)
      .slice(0, 4);
  }, [orders, liveProducts]);

  // Personalised Gear Recommendations based strictly on editable gearPrefs
  const recommendedGear = useMemo(() => {
    if (!gearPrefs.enabled) return [];
    const pool = liveProducts.length > 0 ? liveProducts : [];
    if (pool.length === 0) return [];

    const hasAnyPref =
      Boolean(gearPrefs.playingLevel) ||
      Boolean(gearPrefs.playingStyle) ||
      Boolean(gearPrefs.preferredBrand) ||
      Boolean(gearPrefs.budgetMaxInr) ||
      Boolean(gearPrefs.shoeSizeUk) ||
      Boolean(gearPrefs.racketBalance);

    if (!hasAnyPref) return [];

    return pool
      .filter((p) => p.inStock && p.totalAvailable > 0)
      .filter((p) => {
        if (
          gearPrefs.budgetMaxInr &&
          Math.round(p.pricePaise / 100) > gearPrefs.budgetMaxInr
        ) {
          return false;
        }
        if (
          gearPrefs.preferredBrand &&
          p.brand.toLowerCase() !== gearPrefs.preferredBrand.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .map((p) => {
        let score = 0;
        const reasons: string[] = [];

        if (
          gearPrefs.playingLevel &&
          p.specs.level.toLowerCase() === gearPrefs.playingLevel.toLowerCase()
        ) {
          score += 3;
          reasons.push(`${gearPrefs.playingLevel} tier`);
        }
        if (
          gearPrefs.playingStyle &&
          p.specs.playStyle?.toLowerCase() ===
            gearPrefs.playingStyle.toLowerCase()
        ) {
          score += 3;
          reasons.push(`${gearPrefs.playingStyle} style`);
        }
        if (
          gearPrefs.racketBalance &&
          p.specs.balance.toLowerCase() ===
            gearPrefs.racketBalance.toLowerCase()
        ) {
          score += 3;
          reasons.push(`${gearPrefs.racketBalance}`);
        }
        if (
          gearPrefs.shoeSizeUk &&
          p.category === "shoes" &&
          p.variants.some(
            (v) =>
              v.sizeLabel.toLowerCase() === gearPrefs.shoeSizeUk!.toLowerCase() &&
              v.inStock
          )
        ) {
          score += 4;
          reasons.push(`${gearPrefs.shoeSizeUk} in stock`);
        }
        return { product: p, score, reasons };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [gearPrefs, liveProducts]);

  const handleQuickReorder = (entry: (typeof buyAgainItems)[number]) => {
    const p = entry.liveProduct;
    const s = entry.staticProduct;
    const slug = p?.slug ?? s?.slug;
    if (!slug) return;
    const inStockVariant =
      p?.variants.find((v) => v.sku === entry.sku && v.inStock) ??
      p?.variants.find((v) => v.inStock);
    if (p && (!p.inStock || !inStockVariant)) return;

    addToBag({
      slug,
      sku: inStockVariant?.sku ?? entry.sku,
      name: entry.productName,
      brand: p?.brand ?? s?.brand ?? "Yonex",
      price: inStockVariant
        ? Math.round(inStockVariant.pricePaise / 100)
        : p
        ? Math.round(p.pricePaise / 100)
        : s?.price ?? 0,
      image: p?.images[0] ?? s?.front ?? "",
      size: inStockVariant?.sizeLabel ?? "Standard",
      colour: inStockVariant?.colourName ?? "Standard",
      quantity: 1,
    });
    setReorderedSlug(slug);
    window.setTimeout(() => {
      setReorderedSlug((curr) => (curr === slug ? null : curr));
    }, 1800);
  };

  const handleSaveGearPrefs = async (next: GearPreferences) => {
    setGearPrefsSavedMsg(null);
    const res = await fetch("/api/customer/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (res.ok) {
      const json = await res.json();
      setGearPrefs(json.preferences);
      setEditingGearPrefs(false);
      setGearPrefsSavedMsg(
        next.enabled
          ? "Gear preferences updated."
          : "Personalisation disabled."
      );
    }
  };

  const handleCustomerAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setAuthBusy(true);
    try {
      if (authMode === "forgot") {
        const res = await fetch("/api/customer/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail.trim() }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAuthError(json.error || "Could not process reset request.");
          return;
        }
        setAuthSuccess(
          json.message ||
            "If an account with this email exists, password reset instructions have been issued."
        );
        return;
      }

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
        setAuthError(json.error || "Authentication failed.");
        return;
      }

      setCustomerSession(
        json.user as CustomerSessionSummary,
        json.wishlistSlugs
      );
      setAuthPassword("");
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    if (resetPasswordInput !== resetConfirmInput) {
      setAuthError("New password and confirmation do not match.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/customer/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: resetToken,
          newPassword: resetPasswordInput,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(json.error || "Password reset failed.");
        return;
      }
      setResetToken("");
      setResetPasswordInput("");
      setResetConfirmInput("");
      setAuthMode("login");
      setAuthSuccess(json.message || "Password updated. Sign in below.");
    } catch {
      setAuthError("Network error while resetting password.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setVerifyFeedback(null);
    setVerifyBusy(true);
    try {
      const res = await fetch("/api/customer/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVerifyFeedback(json.error || "Could not resend verification.");
        return;
      }
      setVerifyFeedback(
        json.alreadyVerified
          ? "Your email is already verified."
          : json.message || "Verification email issued."
      );
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleCustomerLogout = async () => {
    await fetch("/api/customer/auth/logout", { method: "POST" });
    setCustomerSession(null);
    setOrders([]);
    setEquipment([]);
    setMaintenanceLogs([]);
    setSupportTickets([]);
    setAddresses([]);
    setOrderNotifications([]);
    setOrdersLoaded(false);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setProfileBusy(true);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName.trim(),
          phone: profilePhone.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileFeedback(json.error || "Could not update profile.");
        return;
      }
      setCustomerSession(json.user as CustomerSessionSummary);
      setProfileFeedback("Profile updated.");
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword !== confirmPassword) {
      setPasswordFeedback("New password and confirmation do not match.");
      return;
    }
    setPasswordBusy(true);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPasswordFeedback(json.error || "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback("Password updated cleanly.");
    } finally {
      setPasswordBusy(false);
    }
  };

  const resetAddressForm = () => {
    setEditingAddressId(null);
    setAddrLabel("Home");
    setAddrFullName(customerUser?.name ?? "");
    setAddrPhone(customerUser?.phone ?? "");
    setAddrLine1("");
    setAddrLine2("");
    setAddrCity("");
    setAddrState("");
    setAddrPincode("");
    setAddrGstin("");
    setAddrIsDefault(false);
    setAddrIsDefaultBilling(false);
    setAddrError(null);
  };

  const startEditAddress = (addr: CustomerAddress) => {
    setEditingAddressId(addr.id);
    setAddrLabel(addr.label);
    setAddrFullName(addr.fullName);
    setAddrPhone(addr.phone);
    setAddrLine1(addr.line1);
    setAddrLine2(addr.line2);
    setAddrCity(addr.city);
    setAddrState(addr.state);
    setAddrPincode(addr.pincode);
    setAddrGstin(addr.gstin);
    setAddrIsDefault(addr.isDefault);
    setAddrIsDefaultBilling(Boolean(addr.isDefaultBilling));
    setAddrError(null);
    setShowAddressForm(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError(null);
    setAddrBusy(true);
    try {
      const method = editingAddressId ? "PATCH" : "POST";
      const res = await fetch("/api/customer/addresses", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingAddressId ? { id: editingAddressId } : {}),
          label: addrLabel.trim(),
          fullName: addrFullName.trim(),
          phone: addrPhone.trim(),
          line1: addrLine1.trim(),
          line2: addrLine2.trim(),
          city: addrCity.trim(),
          state: addrState.trim(),
          pincode: addrPincode.trim(),
          gstin: addrGstin.trim().toUpperCase(),
          isDefault: addrIsDefault,
          isDefaultBilling: addrIsDefaultBilling,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAddrError(json.error || "Could not save address.");
        return;
      }
      setShowAddressForm(false);
      resetAddressForm();
      await loadHubData();
    } finally {
      setAddrBusy(false);
    }
  };

  const handleSetDefaultAddress = async (
    id: string,
    kind: "shipping" | "billing" = "shipping"
  ) => {
    const res = await fetch("/api/customer/addresses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        kind === "billing" ? { id, isDefaultBilling: true } : { id, isDefault: true }
      ),
    });
    if (res.ok) await loadHubData();
  };

  const handleDeleteAddress = async (id: string) => {
    const res = await fetch(
      `/api/customer/addresses?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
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
    } finally {
      setTrackLoading(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent, ordNum: string) => {
    e.preventDefault();
    setReturnFeedback(null);
    const contactValue =
      customerUser?.email || trackedOrder?.customerEmail || lookupContact.trim();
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
    setReturnFeedback("Return request submitted cleanly.");
    if (customerUser) {
      await loadHubData();
    }
  };

  const handleCancelOrderSubmit = async (
    e: React.FormEvent,
    ord: CustomerOrderDetail
  ) => {
    e.preventDefault();
    setCancelFeedback(null);
    if (cancelReason.trim().length < 4) {
      setCancelFeedback("Please enter a short reason (at least 4 characters).");
      return;
    }

    const endpoint = customerUser
      ? `/api/customer/orders/${encodeURIComponent(ord.id)}/cancel`
      : "/api/orders/cancel";
    const contactValue =
      customerUser?.email || trackedOrder?.customerEmail || lookupContact.trim();

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        customerUser
          ? { reason: cancelReason.trim() }
          : {
              orderNumber: ord.orderNumber,
              contact: contactValue,
              reason: cancelReason.trim(),
            }
      ),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setCancelFeedback(json.error || "Unable to cancel order.");
      return;
    }
    setCancelReason("");
    setCancelFeedback(
      json.mode === "requested"
        ? "Cancellation request recorded for review."
        : "Order cancelled and stock released."
    );
    if (customerUser) {
      await loadHubData();
      const refreshSingle = await fetch(
        `/api/customer/orders/${encodeURIComponent(ord.id)}`
      );
      if (refreshSingle.ok) {
        const sJson = await refreshSingle.json().catch(() => null);
        if (sJson?.order) setTrackedOrder(sJson.order);
      }
    } else if (contactValue) {
      const refreshTrack = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(
          ord.orderNumber
        )}&contact=${encodeURIComponent(contactValue)}`
      );
      if (refreshTrack.ok) {
        const tJson = await refreshTrack.json().catch(() => null);
        if (tJson?.order) setTrackedOrder(tJson.order);
      }
    }
  };

  const handleOrderReorder = async (ord: CustomerOrderDetail) => {
    const res = await fetch(
      `/api/customer/orders/${encodeURIComponent(ord.id)}/reorder`,
      { method: "POST" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setReorderFeedback((prev) => ({
        ...prev,
        [ord.id]: json.error || "Could not reorder items.",
      }));
      return;
    }
    await refreshCart();
    const skipped = Array.isArray(json.skippedItems) ? json.skippedItems.length : 0;
    const priceChanged = Array.isArray(json.priceChanges) ? json.priceChanges.length : 0;
    setReorderFeedback((prev) => ({
      ...prev,
      [ord.id]:
        json.addedCount > 0
          ? `Added ${json.addedCount} item(s) to bag at live prices${
              priceChanged > 0 ? ` (${priceChanged} updated price)` : ""
            }${skipped > 0 ? ` (${skipped} unavailable)` : ""}.`
          : "No items from this order are currently in stock.",
    }));
  };

  const handleToggleNotifPref = async (key: keyof NotificationPrefs) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    setNotifFeedback(null);
    const res = await fetch("/api/customer/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (res.ok) setNotifFeedback("Notification preferences saved.");
  };

  const savedPreviewProducts = useMemo(
    () =>
      Array.from(new Set(wishlistSlugs))
        .slice(0, 3)
        .map((slug) => PRODUCTS.find((p) => p.slug === slug))
        .filter((p): p is (typeof PRODUCTS)[number] => Boolean(p)),
    [wishlistSlugs]
  );

  return (
    <div className="site-container space-y-10">
      {/* Page Header */}
      <div className="border-b border-black pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="type-label block mb-2">
            {customerUser
              ? `PERSONAL BADMINTON GEAR HUB · ${customerUser.email}`
              : "FEATHERS ACCOUNT · EQUIPMENT LOCKER · WISHLIST SYNC"}
          </span>
          <h1 className="type-display uppercase">
            {customerUser ? customerUser.name : "ACCOUNT"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <TransitionLink
            href="/wishlist"
            className="px-5 py-2.5 rounded-full border border-black/25 hover:border-black type-label inline-flex items-center gap-2"
          >
            <Heart size={14} />
            <span>Smart Wishlist ({wishlistSlugs.length})</span>
          </TransitionLink>

          {customerUser && (
            <button
              type="button"
              onClick={handleCustomerLogout}
              className="px-5 py-2.5 rounded-full border border-black hover:bg-black hover:text-white transition-colors type-label inline-flex items-center gap-2"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      {!customerAuthLoaded ? (
        <div className="py-10 type-label text-black/55">
          LOADING YOUR GEAR HUB...
        </div>
      ) : !customerUser ? (
        /* Unauthenticated Customer Sign In / Sign Up + Guest Order Tracker */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 border border-black rounded-[28px] p-6 sm:p-8 space-y-6 bg-white">
            <div className="flex gap-2 border-b border-black/15 pb-4">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`px-5 py-2 rounded-full type-label transition-colors ${
                  authMode === "login"
                    ? "bg-black text-white"
                    : "border border-black/20 text-black hover:border-black"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`px-5 py-2 rounded-full type-label transition-colors ${
                  authMode === "register"
                    ? "bg-black text-white"
                    : "border border-black/20 text-black hover:border-black"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("forgot");
                  setAuthError(null);
                  setAuthSuccess(null);
                }}
                className={`px-4 py-2 rounded-full type-label transition-colors ${
                  authMode === "forgot"
                    ? "bg-black text-white"
                    : "border border-black/20 text-black hover:border-black"
                }`}
              >
                Reset
              </button>
            </div>

            {wishlistSlugs.length > 0 && (
              <div className="rounded-xl border border-black/15 bg-black/[0.03] px-4 py-3 text-xs font-mono text-black/80">
                Your {wishlistSlugs.length} guest wishlist{" "}
                {wishlistSlugs.length === 1 ? "item" : "items"} will
                automatically sync into your Gear Hub upon sign-in.
              </div>
            )}

            {verifyFeedback && (
              <div className="rounded-xl border border-black/20 bg-black/[0.03] px-4 py-3 text-xs font-mono text-black">
                {verifyFeedback}
              </div>
            )}

            {authSuccess && (
              <div className="rounded-xl border border-black/20 bg-black/[0.03] px-4 py-3 text-xs font-mono text-black">
                {authSuccess}
              </div>
            )}

            {authError && (
              <div className="rounded-xl border border-black bg-black text-white px-4 py-3 text-xs font-mono">
                {authError}
              </div>
            )}

            {resetToken ? (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="cust-reset-pw"
                    className="type-label block mb-1.5 text-black/70"
                  >
                    New Password (Min 8 characters)
                  </label>
                  <input
                    id="cust-reset-pw"
                    type="password"
                    required
                    minLength={8}
                    value={resetPasswordInput}
                    onChange={(e) => setResetPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cust-reset-confirm"
                    className="type-label block mb-1.5 text-black/70"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="cust-reset-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={resetConfirmInput}
                    onChange={(e) => setResetConfirmInput(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-black"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex-1 btn-solid-black py-3.5 type-label"
                  >
                    {authBusy ? "Updating..." : "Set New Password"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetToken("")}
                    className="px-5 py-3.5 rounded-full border border-black/30 type-label hover:border-black"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
            <form onSubmit={handleCustomerAuthSubmit} className="space-y-4">
              {authMode === "register" && (
                <div>
                  <label
                    htmlFor="cust-name"
                    className="type-label block mb-1.5 text-black/70"
                  >
                    Full Name
                  </label>
                  <input
                    id="cust-name"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-black"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="cust-email"
                  className="type-label block mb-1.5 text-black/70"
                >
                  Email Address
                </label>
                <input
                  id="cust-email"
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-black"
                />
              </div>

              {authMode === "register" && (
                <div>
                  <label
                    htmlFor="cust-phone"
                    className="type-label block mb-1.5 text-black/70"
                  >
                    Phone Number (Optional)
                  </label>
                  <input
                    id="cust-phone"
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-black"
                  />
                </div>
              )}

              {authMode !== "forgot" && (
                <div>
                  <label
                    htmlFor="cust-password"
                    className="type-label block mb-1.5 text-black/70"
                  >
                    Password {authMode === "register" ? "(Min 8 characters)" : ""}
                  </label>
                  <input
                    id="cust-password"
                    type="password"
                    required
                    minLength={authMode === "register" ? 8 : 1}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:border-black"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full btn-solid-black py-3.5 type-label"
              >
                {authBusy
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Sign In to Gear Hub"
                  : authMode === "register"
                  ? "Create Gear Hub Account"
                  : "Send Reset Instructions"}
              </button>
            </form>
            )}

            <div className="pt-4 border-t border-black/10 flex items-center justify-between text-xs font-mono text-black/65">
              <span>Store Admin &amp; Operations</span>
              <Link
                href="/admin/login"
                className="text-black font-semibold underline underline-offset-4 hover:opacity-70"
              >
                Admin Sign In →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="border border-black/25 rounded-[28px] p-6 sm:p-8 space-y-5 bg-black/[0.015]">
              <div>
                <span className="type-label text-black/55 block mb-1">
                  GUEST ORDER TRACKER
                </span>
                <h2 className="font-semibold text-xl text-black">
                  Track Order Without Signing In
                </h2>
                <p className="text-xs sm:text-sm text-black/65 mt-1">
                  Enter your Feathers order number and checkout email or phone.
                </p>
              </div>

              <form onSubmit={handleManualTrackSubmit} className="space-y-3">
                <input
                  required
                  value={lookupOrderNumber}
                  onChange={(e) => setLookupOrderNumber(e.target.value)}
                  placeholder="Order Number (e.g. FB-2026-XXXX)"
                  className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm font-mono uppercase bg-white focus:outline-none focus:border-black"
                />
                <input
                  required
                  value={lookupContact}
                  onChange={(e) => setLookupContact(e.target.value)}
                  placeholder="Order Email or 10-digit Phone"
                  className="w-full border border-black/30 rounded-full px-4 py-2.5 text-sm font-mono bg-white focus:outline-none focus:border-black"
                />
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="w-full btn-solid-black py-3 type-label"
                >
                  {trackLoading ? "Checking Order..." : "Track Order"}
                </button>
              </form>

              {trackError && (
                <p className="text-xs font-mono text-red-700">{trackError}</p>
              )}
            </div>

            {trackedOrder && (
              <OrderTrackingView
                order={trackedOrder}
                onSubmitReturn={handleReturnSubmit}
                returnReason={returnReason}
                onChangeReturnReason={setReturnReason}
                returnFeedback={returnFeedback}
                onSubmitCancel={handleCancelOrderSubmit}
                cancelReason={cancelReason}
                onChangeCancelReason={setCancelReason}
                cancelFeedback={cancelFeedback}
              />
            )}
          </div>
        </div>
      ) : (
        /* Authenticated Personal Badminton Gear Hub */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Hub Sidebar */}
          <nav
            aria-label="Gear Hub navigation"
            className="lg:col-span-3 flex lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0"
          >
            {(
              [
                { id: "hub", label: "Gear Hub", icon: Home },
                {
                  id: "equipment",
                  label: `My Equipment (${equipment.length})`,
                  icon: Wrench,
                },
                {
                  id: "orders",
                  label: `My Orders (${orders.length})`,
                  icon: Package,
                },
                { id: "tracking", label: "Track Orders", icon: Truck },
                {
                  id: "support",
                  label: `Service Centre (${supportTickets.length})`,
                  icon: LifeBuoy,
                },
                { id: "settings", label: "Settings & Privacy", icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`shrink-0 px-4 py-3 rounded-full border text-left type-label inline-flex items-center gap-2.5 transition-colors ${
                    active
                      ? "bg-black text-white border-black"
                      : "bg-white text-black border-black/20 hover:border-black"
                  }`}
                >
                  <Icon size={14} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Main Hub Panel */}
          <div className="lg:col-span-9 space-y-8">
            {/* TAB: GEAR HUB HOMEPAGE */}
            {activeTab === "hub" && (
              <div className="space-y-8">
                {/* Welcome + Quick Services */}
                <div className="border border-black rounded-[28px] p-6 sm:p-8 bg-[#0b0b0b] text-white space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="type-label text-white/55 block mb-1.5">
                        YOUR COURT COMMAND CENTRE
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                        Welcome back, {customerUser.name.split(" ")[0]}.
                      </h2>
                      <p className="text-sm text-white/65 mt-1">
                        Manage your equipment locker, track restringing, reorder
                        court essentials, and follow active deliveries.
                      </p>
                    </div>
                    <TransitionLink
                      href="/racket-finder"
                      className="btn-solid-white px-5 py-2.5 type-label"
                    >
                      Smart Racket Finder →
                    </TransitionLink>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-white/15">
                    <button
                      type="button"
                      onClick={() => setActiveTab("tracking")}
                      className="px-4 py-2 rounded-full border border-white/25 text-white hover:bg-white hover:text-black transition-colors text-[11px] font-mono uppercase"
                    >
                      Track Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("equipment")}
                      className="px-4 py-2 rounded-full border border-white/25 text-white hover:bg-white hover:text-black transition-colors text-[11px] font-mono uppercase"
                    >
                      Log Restringing ({maintenanceLogs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("support")}
                      className="px-4 py-2 rounded-full border border-white/25 text-white hover:bg-white hover:text-black transition-colors text-[11px] font-mono uppercase"
                    >
                      Customer Service
                    </button>
                    <TransitionLink
                      href="/wishlist"
                      className="px-4 py-2 rounded-full border border-white/25 text-white hover:bg-white hover:text-black transition-colors text-[11px] font-mono uppercase"
                    >
                      Wishlist Collections ({wishlistSlugs.length})
                    </TransitionLink>
                  </div>
                </div>

                {/* Active Orders & Recent Purchases */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="type-label text-black/65">
                      {activeOrders.length > 0
                        ? `Active Orders (${activeOrders.length})`
                        : "Recent Purchases"}
                    </h3>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab("orders")}
                        className="type-label link-underline"
                      >
                        All Orders ({orders.length}) →
                      </button>
                    )}
                  </div>

                  {!ordersLoaded ? (
                    <div className="type-label text-black/45">
                      Checking order history...
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="border border-black/20 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                      <p className="text-sm text-black/65">
                        You have no orders recorded under {customerUser.email}{" "}
                        yet.
                      </p>
                      <TransitionLink
                        href="/collections/racquets"
                        className="btn-solid-black px-5 py-2.5 type-label"
                      >
                        Explore Equipment
                      </TransitionLink>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(activeOrders.length > 0 ? activeOrders : orders)
                        .slice(0, 2)
                        .map((ord) => (
                          <div
                            key={ord.id}
                            className="border border-black rounded-2xl p-5 space-y-3 bg-white"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold">
                                {ord.orderNumber}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-black text-white text-[10px] font-mono uppercase">
                                {ord.status.replaceAll("_", " ")}
                              </span>
                            </div>
                            <p className="text-xs text-black/70">
                              {ord.items
                                .map((i) => `${i.productName} ×${i.quantity}`)
                                .join(", ")}
                            </p>
                            <div className="flex items-center justify-between pt-2 border-t border-black/10 text-xs font-mono">
                              <span className="font-semibold">
                                {formatINR(Math.round(ord.totalPaise / 100))}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setTrackedOrder(ord);
                                  setActiveTab("tracking");
                                }}
                                className="type-label link-underline"
                              >
                                Track →
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Buy Again — Reorder Consumables & Essentials */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="type-label text-black/55 block">
                        REORDER ESSENTIALS
                      </span>
                      <h3 className="font-semibold text-xl">Buy Again</h3>
                    </div>
                    <TransitionLink
                      href="/collections/accessories"
                      className="type-label link-underline"
                    >
                      Shuttles, Grips &amp; Strings →
                    </TransitionLink>
                  </div>

                  {buyAgainItems.length === 0 ? (
                    <div className="border border-black/20 rounded-2xl p-6 text-sm text-black/65">
                      Previously purchased grips, strings, shuttles, and gear
                      from your orders will appear here for one-click reorder.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {buyAgainItems.map((entry) => {
                        const slug =
                          entry.liveProduct?.slug ??
                          entry.staticProduct?.slug ??
                          entry.sku;
                        const inStock = entry.liveProduct
                          ? entry.liveProduct.inStock &&
                            entry.liveProduct.totalAvailable > 0
                          : Boolean(entry.staticProduct?.inStock);
                        const priceInr = entry.liveProduct
                          ? Math.round(entry.liveProduct.pricePaise / 100)
                          : entry.staticProduct?.price ?? 0;

                        return (
                          <div
                            key={slug}
                            className="border border-black/20 rounded-2xl p-4 flex items-center justify-between gap-4 bg-white"
                          >
                            <div className="min-w-0 space-y-1">
                              <span className="text-[10px] font-mono uppercase text-black/50 block">
                                {entry.consumablePriority >= 2
                                  ? "Court Consumable"
                                  : "Past Purchase"}
                              </span>
                              <div className="font-semibold text-sm truncate">
                                {entry.productName}
                              </div>
                              <div className="text-xs font-mono text-black/65">
                                {formatINR(priceInr)} ·{" "}
                                {inStock ? "In Stock" : "Out of Stock"}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => handleQuickReorder(entry)}
                              className="btn-solid-black px-4 py-2 text-[10px] font-mono uppercase shrink-0 inline-flex items-center gap-1.5 disabled:opacity-35"
                            >
                              {reorderedSlug === slug ? (
                                <>
                                  <Check size={12} />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <RefreshCw size={12} />
                                  <span>Buy Again</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Personal Gear Recommendations + Preference Control */}
                <div className="border border-black rounded-[28px] p-6 sm:p-8 space-y-5 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="type-label text-black/55 inline-flex items-center gap-1.5 mb-1">
                        <Sparkles size={13} />
                        <span>PERSONAL GEAR RECOMMENDATIONS</span>
                      </span>
                      <h3 className="font-semibold text-xl">
                        Tailored to Your Court Preferences
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingGearPrefs((s) => !s)}
                        className="px-4 py-2 rounded-full border border-black/30 hover:border-black type-label inline-flex items-center gap-1.5"
                      >
                        <SlidersHorizontal size={12} />
                        <span>Edit Preferences</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveGearPrefs({
                            ...gearPrefs,
                            enabled: !gearPrefs.enabled,
                          })
                        }
                        className="px-4 py-2 rounded-full border border-black/20 text-[11px] font-mono uppercase"
                      >
                        {gearPrefs.enabled
                          ? "Disable Personalisation"
                          : "Enable Personalisation"}
                      </button>
                    </div>
                  </div>

                  {gearPrefsSavedMsg && (
                    <p className="text-xs font-mono text-black/75">
                      {gearPrefsSavedMsg}
                    </p>
                  )}

                  {editingGearPrefs && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveGearPrefs(gearPrefs);
                      }}
                      className="rounded-2xl border border-black/15 bg-black/[0.02] p-5 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                        <select
                          value={gearPrefs.playingLevel ?? ""}
                          onChange={(e) =>
                            setGearPrefs({
                              ...gearPrefs,
                              playingLevel: e.target.value || null,
                            })
                          }
                          className="border border-black/30 rounded-full px-3.5 py-2.5 bg-white"
                        >
                          <option value="">Playing Level (Any)</option>
                          <option value="Beginner">Beginner</option>
                          <option value="Intermediate">Intermediate</option>
                          <option value="Advanced">Advanced</option>
                          <option value="Pro">Pro</option>
                        </select>

                        <select
                          value={gearPrefs.playingStyle ?? ""}
                          onChange={(e) =>
                            setGearPrefs({
                              ...gearPrefs,
                              playingStyle: e.target.value || null,
                            })
                          }
                          className="border border-black/30 rounded-full px-3.5 py-2.5 bg-white"
                        >
                          <option value="">Playing Style (Any)</option>
                          <option value="Attacking">Attacking</option>
                          <option value="Speed">Speed / Defensive</option>
                          <option value="Balanced">All-Round / Balanced</option>
                        </select>

                        <select
                          value={gearPrefs.racketBalance ?? ""}
                          onChange={(e) =>
                            setGearPrefs({
                              ...gearPrefs,
                              racketBalance: e.target.value || null,
                            })
                          }
                          className="border border-black/30 rounded-full px-3.5 py-2.5 bg-white"
                        >
                          <option value="">Racket Balance (Any)</option>
                          <option value="Head Heavy">Head Heavy</option>
                          <option value="Head Light">Head Light</option>
                          <option value="Even Balance">Even Balance</option>
                        </select>

                        <select
                          value={gearPrefs.shoeSizeUk ?? ""}
                          onChange={(e) =>
                            setGearPrefs({
                              ...gearPrefs,
                              shoeSizeUk: e.target.value || null,
                            })
                          }
                          className="border border-black/30 rounded-full px-3.5 py-2.5 bg-white"
                        >
                          <option value="">Shoe Size (Any)</option>
                          <option value="UK 7">UK 7 (25.5 cm)</option>
                          <option value="UK 8">UK 8 (26.5 cm)</option>
                          <option value="UK 9">UK 9 (27.5 cm)</option>
                          <option value="UK 10">UK 10 (28.5 cm)</option>
                          <option value="UK 11">UK 11 (29.5 cm)</option>
                        </select>

                        <input
                          type="number"
                          min={2000}
                          step={500}
                          value={gearPrefs.budgetMaxInr ?? ""}
                          onChange={(e) =>
                            setGearPrefs({
                              ...gearPrefs,
                              budgetMaxInr: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                          placeholder="Max Budget ₹ (Optional)"
                          className="border border-black/30 rounded-full px-3.5 py-2.5 bg-white"
                        />

                        <input
                          value={gearPrefs.preferredBrand ?? ""}
                          onChange={(e) =>
                            setGearPrefs({
                              ...gearPrefs,
                              preferredBrand: e.target.value || null,
                            })
                          }
                          placeholder="Preferred Brand (e.g. Yonex)"
                          className="border border-black/30 rounded-full px-3.5 py-2.5 bg-white"
                        />
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="btn-solid-black px-5 py-2 type-label"
                        >
                          Save Preferences
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingGearPrefs(false)}
                          className="px-4 py-2 rounded-full border border-black/25 type-label"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {!gearPrefs.enabled ? (
                    <p className="text-xs font-mono text-black/55">
                      Gear personalisation is currently paused per your privacy
                      setting.
                    </p>
                  ) : recommendedGear.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {recommendedGear.map(({ product, reasons }) => {
                        const staticP = PRODUCTS.find(
                          (x) => x.slug === product.slug
                        );
                        return (
                          <TransitionLink
                            key={product.slug}
                            href={`/products/${product.slug}`}
                            className="border border-black/20 rounded-2xl p-4 hover:border-black transition-colors space-y-2"
                          >
                            {staticP && (
                              <div className="h-32 flex items-center justify-center">
                                <AccessoryArtwork
                                  product={staticP}
                                  className="max-h-full max-w-full object-contain"
                                />
                              </div>
                            )}
                            <div className="font-semibold text-sm">
                              {product.name}
                            </div>
                            <div className="font-mono text-xs text-black/70">
                              {formatINR(Math.round(product.pricePaise / 100))}
                            </div>
                            <div className="text-[11px] font-mono text-black/55">
                              Matched: {reasons.join(" · ")}
                            </div>
                          </TransitionLink>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-black/65">
                      Set your playing level, style, shoe size, or balance
                      preference using &ldquo;Edit Preferences&rdquo; to see
                      real-time in-stock matches.
                    </p>
                  )}
                </div>

                {/* Saved Wishlist Snapshot */}
                {savedPreviewProducts.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="type-label text-black/65">
                        Saved Wishlist Highlights
                      </h3>
                      <TransitionLink
                        href="/wishlist"
                        className="type-label link-underline"
                      >
                        Manage Collections →
                      </TransitionLink>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {savedPreviewProducts.map((p) => (
                        <TransitionLink
                          key={p.slug}
                          href={`/products/${p.slug}`}
                          className="border border-black/20 rounded-2xl p-4 hover:border-black transition-colors flex items-center gap-3"
                        >
                          <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                            <AccessoryArtwork
                              product={p}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {p.name}
                            </div>
                            <div className="text-xs font-mono text-black/65">
                              {formatINR(p.price)}
                            </div>
                          </div>
                        </TransitionLink>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: MY EQUIPMENT & MAINTENANCE */}
            {activeTab === "equipment" && (
              <EquipmentMaintenanceTab
                equipment={equipment}
                maintenanceLogs={maintenanceLogs}
                orders={orders}
                onRefresh={loadHubData}
              />
            )}

            {/* TAB: MY ORDERS */}
            {activeTab === "orders" && (
              <div className="space-y-5">
                {!ordersLoaded ? (
                  <div className="type-label text-black/55">
                    LOADING YOUR ORDERS...
                  </div>
                ) : orders.length === 0 ? (
                  <div className="border border-black rounded-[28px] p-10 text-center space-y-4">
                    <p className="type-heading text-[24px]">NO ORDERS YET</p>
                    <p className="text-sm text-black/65 max-w-md mx-auto">
                      Orders placed with {customerUser.email} appear here
                      automatically.
                    </p>
                    <TransitionLink
                      href="/collections/racquets"
                      className="btn-solid-black px-6 py-3 type-label inline-flex"
                    >
                      Shop Equipment
                    </TransitionLink>
                  </div>
                ) : (
                  orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="border border-black rounded-[24px] p-6 space-y-4 bg-white"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/10 pb-4">
                        <div>
                          <span className="type-label text-black/55 block">
                            ORDER {ord.orderNumber} ·{" "}
                            {ord.createdAt
                              ? new Date(ord.createdAt).toLocaleDateString(
                                  "en-IN",
                                  {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )
                              : ""}
                          </span>
                          <div className="flex flex-wrap gap-2 mt-2">
                            <span className="px-3 py-1 rounded-full bg-black text-white text-[10px] font-mono uppercase">
                              {ord.status.replaceAll("_", " ")}
                            </span>
                            <span className="px-3 py-1 rounded-full border border-black/20 text-[10px] font-mono uppercase">
                              Payment: {ord.paymentStatus}
                            </span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right font-mono space-y-2">
                          <div className="text-lg font-semibold">
                            {formatINR(Math.round(ord.totalPaise / 100))}
                          </div>
                          <div className="flex flex-wrap sm:justify-end gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setTrackedOrder(ord);
                                setActiveTab("tracking");
                              }}
                              className="type-label link-underline"
                            >
                              Track →
                            </button>
                            {(ord.invoiceAvailable ?? true) && (
                              <a
                                href={`/api/customer/orders/${encodeURIComponent(
                                  ord.id
                                )}/invoice`}
                                className="type-label inline-flex items-center gap-1 link-underline"
                              >
                                <Download size={12} />
                                <span>Invoice</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOrderReorder(ord)}
                              className="type-label link-underline"
                            >
                              Reorder
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveTab("support")}
                              className="type-label link-underline"
                            >
                              Report Issue
                            </button>
                          </div>
                          {reorderFeedback[ord.id] && (
                            <p className="text-[11px] font-mono text-black/70">
                              {reorderFeedback[ord.id]}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs font-mono text-black/75">
                        {ord.items.map((it) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              {it.productName} ({it.variantLabel}) ×{" "}
                              {it.quantity}
                            </span>
                            <span>
                              {formatINR(Math.round(it.totalPaise / 100))}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB: TRACK ORDERS */}
            {activeTab === "tracking" && (
              <div className="space-y-6">
                {orders.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {orders.map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setTrackedOrder(ord)}
                        className={`px-4 py-2 rounded-full border text-xs font-mono transition-colors ${
                          (trackedOrder?.id ?? orders[0]?.id) === ord.id
                            ? "bg-black text-white border-black"
                            : "border-black/25 hover:border-black"
                        }`}
                      >
                        {ord.orderNumber}
                      </button>
                    ))}
                  </div>
                )}

                {(trackedOrder || orders[0]) && (
                  <OrderTrackingView
                    order={trackedOrder ?? orders[0]}
                    allowInvoiceDownload={true}
                    onSubmitReturn={handleReturnSubmit}
                    returnReason={returnReason}
                    onChangeReturnReason={setReturnReason}
                    returnFeedback={returnFeedback}
                    onSubmitCancel={handleCancelOrderSubmit}
                    cancelReason={cancelReason}
                    onChangeCancelReason={setCancelReason}
                    cancelFeedback={cancelFeedback}
                  />
                )}

                <div className="border border-black/20 rounded-[24px] p-6 space-y-3 bg-black/[0.02]">
                  <span className="type-label text-black/60 block">
                    LOOK UP ANOTHER ORDER NUMBER
                  </span>
                  <form
                    onSubmit={handleManualTrackSubmit}
                    className="flex flex-wrap gap-2"
                  >
                    <input
                      required
                      value={lookupOrderNumber}
                      onChange={(e) => setLookupOrderNumber(e.target.value)}
                      placeholder="Order Number"
                      className="flex-1 min-w-[180px] border border-black/30 rounded-full px-4 py-2 text-xs font-mono uppercase bg-white"
                    />
                    <input
                      required
                      value={lookupContact}
                      onChange={(e) => setLookupContact(e.target.value)}
                      placeholder="Order Email or Phone"
                      className="flex-1 min-w-[180px] border border-black/30 rounded-full px-4 py-2 text-xs font-mono bg-white"
                    />
                    <button
                      type="submit"
                      className="btn-solid-black px-5 py-2 type-label"
                    >
                      Look Up
                    </button>
                  </form>
                  {trackError && (
                    <p className="text-xs font-mono text-red-700">
                      {trackError}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB: CUSTOMER SERVICE CENTRE */}
            {activeTab === "support" && (
              <SupportCentreTab
                tickets={supportTickets}
                orders={orders}
                onRefresh={loadHubData}
              />
            )}

            {/* TAB: SETTINGS, ADDRESSES, NOTIFICATIONS & PRIVACY */}
            {activeTab === "settings" && (
              <div className="space-y-8">
                {/* Profile Edit */}
                <div className="border border-black rounded-[28px] p-6 sm:p-8 space-y-5 bg-white">
                  <span className="type-label text-black/55 block">
                    PROFILE DETAILS
                  </span>
                  <form
                    onSubmit={handleUpdateProfile}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <input
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Full Name"
                      className="border border-black/30 rounded-full px-4 py-2.5 text-sm"
                    />
                    <input
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="Phone (+91)"
                      className="border border-black/30 rounded-full px-4 py-2.5 text-sm font-mono"
                    />
                    <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
                      <button
                        type="submit"
                        disabled={profileBusy}
                        className="btn-solid-black px-6 py-2.5 type-label"
                      >
                        {profileBusy ? "Saving..." : "Save Profile"}
                      </button>
                      {profileFeedback && (
                        <span className="text-xs font-mono">
                          {profileFeedback}
                        </span>
                      )}
                    </div>
                  </form>
                </div>

                {/* Delivery Addresses */}
                <div className="border border-black rounded-[28px] p-6 sm:p-8 space-y-5 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="type-label text-black/55 block mb-1">
                        DELIVERY ADDRESSES
                      </span>
                      <h3 className="font-semibold text-lg">Saved Addresses</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetAddressForm();
                        setShowAddressForm((s) => !s);
                      }}
                      className="btn-solid-black px-4 py-2 type-label inline-flex items-center gap-1"
                    >
                      <Plus size={13} />
                      <span>Add Address</span>
                    </button>
                  </div>

                  {showAddressForm && (
                    <form
                      onSubmit={handleSaveAddress}
                      className="border border-black/20 rounded-2xl p-5 space-y-3"
                    >
                      {addrError && (
                        <p className="text-xs font-mono text-red-700">
                          {addrError}
                        </p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                        <input
                          required
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          placeholder="Label (Home / Club)"
                          className="border border-black/30 rounded-full px-4 py-2"
                        />
                        <input
                          required
                          value={addrFullName}
                          onChange={(e) => setAddrFullName(e.target.value)}
                          placeholder="Recipient Full Name *"
                          className="border border-black/30 rounded-full px-4 py-2"
                        />
                        <input
                          required
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          placeholder="Phone *"
                          className="border border-black/30 rounded-full px-4 py-2 font-mono"
                        />
                      </div>
                      <input
                        required
                        value={addrLine1}
                        onChange={(e) => setAddrLine1(e.target.value)}
                        placeholder="Street Address *"
                        className="w-full border border-black/30 rounded-full px-4 py-2 text-sm"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
                        <input
                          required
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          placeholder="City *"
                          className="border border-black/30 rounded-full px-4 py-2"
                        />
                        <input
                          required
                          value={addrState}
                          onChange={(e) => setAddrState(e.target.value)}
                          placeholder="State *"
                          className="border border-black/30 rounded-full px-4 py-2"
                        />
                        <input
                          required
                          maxLength={6}
                          value={addrPincode}
                          onChange={(e) =>
                            setAddrPincode(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="PIN *"
                          className="border border-black/30 rounded-full px-4 py-2 font-mono"
                        />
                        <input
                          value={addrGstin}
                          onChange={(e) => setAddrGstin(e.target.value)}
                          placeholder="GSTIN (Optional)"
                          className="border border-black/30 rounded-full px-4 py-2 font-mono"
                        />
                      </div>
                      <div className="flex flex-wrap gap-4">
                        <label className="inline-flex items-center gap-2 text-xs font-mono">
                          <input
                            type="checkbox"
                            checked={addrIsDefault}
                            onChange={(e) => setAddrIsDefault(e.target.checked)}
                          />
                          <span>Default shipping address</span>
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-mono">
                          <input
                            type="checkbox"
                            checked={addrIsDefaultBilling}
                            onChange={(e) =>
                              setAddrIsDefaultBilling(e.target.checked)
                            }
                          />
                          <span>Default billing address</span>
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={addrBusy}
                          className="btn-solid-black px-5 py-2 type-label"
                        >
                          {addrBusy ? "Saving..." : "Save Address"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAddressForm(false)}
                          className="px-4 py-2 rounded-full border border-black/25 type-label"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {addresses.length === 0 ? (
                    <p className="text-xs font-mono text-black/55">
                      No addresses saved yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {addresses.map((addr) => (
                        <div
                          key={addr.id}
                          className={`rounded-2xl border p-4 space-y-2 ${
                            addr.isDefault
                              ? "border-black ring-1 ring-black"
                              : "border-black/20"
                          }`}
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="type-label">{addr.label}</span>
                            <div className="flex gap-1.5">
                              {addr.isDefault && (
                                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-black text-white">
                                  Default Shipping
                                </span>
                              )}
                              {addr.isDefaultBilling && (
                                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border border-black text-black">
                                  Default Billing
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-sm font-semibold">
                            {addr.fullName}
                          </div>
                          <div className="text-xs text-black/70">
                            {addr.line1}, {addr.city}, {addr.state} —{" "}
                            {addr.pincode}
                          </div>
                          <div className="flex flex-wrap gap-2 pt-2">
                            {!addr.isDefault && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetDefaultAddress(addr.id, "shipping")
                                }
                                className="text-[10px] font-mono uppercase px-3 py-1 rounded-full border border-black hover:bg-black hover:text-white"
                              >
                                Set Shipping Default
                              </button>
                            )}
                            {!addr.isDefaultBilling && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetDefaultAddress(addr.id, "billing")
                                }
                                className="text-[10px] font-mono uppercase px-3 py-1 rounded-full border border-black/40 hover:border-black"
                              >
                                Set Billing Default
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditAddress(addr)}
                              className="text-[10px] font-mono uppercase px-3 py-1 rounded-full border border-black/25 inline-flex items-center gap-1"
                            >
                              <Edit3 size={11} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAddress(addr.id)}
                              className="text-[10px] font-mono uppercase px-3 py-1 rounded-full border border-black/25 inline-flex items-center gap-1"
                            >
                              <Trash2 size={11} />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notifications & Privacy */}
                <div className="border border-black rounded-[28px] p-6 sm:p-8 space-y-5 bg-white">
                  <div className="flex items-center gap-2">
                    <Bell size={16} />
                    <h3 className="font-semibold text-lg">
                      Notifications &amp; Privacy
                    </h3>
                  </div>

                  <div className="divide-y divide-black/10 border border-black/15 rounded-2xl overflow-hidden">
                    {(
                      [
                        {
                          key: "orderStatusUpdates",
                          title: "Order Status Updates",
                          desc: "Order confirmation, invoice, and dispatch notifications.",
                        },
                        {
                          key: "backInStockAlerts",
                          title: "Back-in-Stock & Restring Alerts",
                          desc: "Consent for stock alerts & personal restringing email reminders when scheduler dispatch is enabled.",
                        },
                        {
                          key: "wishlistAvailabilityAlerts",
                          title: "Wishlist Availability Updates",
                          desc: "Alerts for saved collection items returning to stock.",
                        },
                        {
                          key: "priceDropAlerts",
                          title: "Price-Drop Alerts",
                          desc: "Consent for verified wishlist discount notifications.",
                        },
                      ] as const
                    ).map((pref) => (
                      <div
                        key={pref.key}
                        className="p-4 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="text-sm font-semibold">
                            {pref.title}
                          </div>
                          <p className="text-xs text-black/60">{pref.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleNotifPref(pref.key)}
                          className={`px-4 py-1.5 rounded-full border text-[11px] font-mono uppercase ${
                            notifPrefs[pref.key]
                              ? "bg-black text-white border-black"
                              : "border-black/25 text-black/60"
                          }`}
                        >
                          {notifPrefs[pref.key] ? "Enabled" : "Off"}
                        </button>
                      </div>
                    ))}
                  </div>
                  {notifFeedback && (
                    <p className="text-xs font-mono">{notifFeedback}</p>
                  )}

                  {orderNotifications.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <span className="type-label text-black/55 block">
                        Sent / Queued Order Notifications
                      </span>
                      <div className="divide-y divide-black/10 border border-black/15 rounded-2xl px-4 text-xs font-mono">
                        {orderNotifications.slice(0, 5).map((n) => (
                          <div key={n.id} className="py-2.5">
                            <span className="font-semibold">{n.subject}</span> ·{" "}
                            <span className="text-black/55 uppercase">
                              {n.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Password & Logout */}
                <div className="border border-black rounded-[28px] p-6 sm:p-8 space-y-5 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-lg">
                      Password &amp; Security
                    </h3>
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="px-3 py-1 rounded-full border border-black/20">
                        {customerUser.emailVerifiedAt
                          ? "Email Verified"
                          : "Email Unverified"}
                      </span>
                      {!customerUser.emailVerifiedAt && (
                        <button
                          type="button"
                          disabled={verifyBusy}
                          onClick={handleResendVerification}
                          className="underline underline-offset-4 hover:opacity-70"
                        >
                          {verifyBusy ? "Sending..." : "Resend Verification"}
                        </button>
                      )}
                    </div>
                  </div>
                  {verifyFeedback && (
                    <p className="text-xs font-mono">{verifyFeedback}</p>
                  )}
                  <form
                    onSubmit={handleChangePassword}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm"
                  >
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current Password"
                      className="border border-black/30 rounded-full px-4 py-2.5"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New Password (8+ chars)"
                      className="border border-black/30 rounded-full px-4 py-2.5"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm Password"
                      className="border border-black/30 rounded-full px-4 py-2.5"
                    />
                    <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={passwordBusy}
                        className="btn-solid-black px-6 py-2.5 type-label"
                      >
                        {passwordBusy ? "Updating..." : "Update Password"}
                      </button>
                      <button
                        type="button"
                        onClick={handleCustomerLogout}
                        className="px-5 py-2.5 rounded-full border border-black hover:bg-black hover:text-white type-label inline-flex items-center gap-1.5"
                      >
                        <LogOut size={13} />
                        <span>Secure Sign Out</span>
                      </button>
                    </div>
                  </form>
                  {passwordFeedback && (
                    <p className="text-xs font-mono">{passwordFeedback}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recently Viewed Gear */}
      <RecentlyViewedSection />
    </div>
  );
}

export default function AccountPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <Suspense
        fallback={
          <div className="site-container type-label">LOADING GEAR HUB...</div>
        }
      >
        <AccountDashboardContent />
      </Suspense>
    </div>
  );
}
