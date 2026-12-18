"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  CreditCard,
  Info,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { useMotionContext } from "@/providers/MotionProvider";
import { formatINR } from "@/data/products";
import type { RevalidatedCartSummary } from "@/lib/server/cart";
import {
  readStoredCoupon,
  type StoredAppliedCoupon,
  validateCouponWithServer,
  writeStoredCoupon,
} from "@/lib/checkoutCoupon";
import {
  CheckoutHeader,
  type CheckoutProgressState,
  type CheckoutStep,
} from "@/components/checkout/CheckoutHeader";
import {
  CheckoutOrderSummary,
  type CheckoutShippingOptions,
} from "@/components/checkout/CheckoutOrderSummary";
import {
  CheckoutConfirmation,
  type PlacedOrder,
} from "@/components/checkout/CheckoutConfirmation";

interface SavedCustomerAddress {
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
}

const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const SERVICEABLE_PIN_REGEX = /^[1-8]\d{5}$/;
const ONLINE_PAYMENTS_AVAILABLE = false;

type PaymentMethodType = "upi" | "card" | "netbanking" | "cod";

function normalizeMobileInput(raw: string): string {
  const cleaned = raw.replace(/^\+91[\s-]*/, "");
  return cleaned;
}

function buildApiPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91 ${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2)}`;
  }
  return raw.trim();
}

export default function CheckoutPage() {
  const {
    bagItems,
    bagHydrated,
    bagSyncError,
    clearBagSyncError,
    clearBag,
    customerUser,
  } = useMotionContext();

  const [revalidated, setRevalidated] =
    useState<RevalidatedCartSummary | null>(null);
  const [validating, setValidating] = useState(false);
  const [validateError, setValidateError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [mobileSummaryExpanded, setMobileSummaryExpanded] = useState(false);

  const [options, setOptions] = useState<CheckoutShippingOptions>({
    serviceable: undefined,
    codEnabled: true,
    codMaxOrderPaise: 1500000,
    codEligibleForPincode: true,
    freeShippingThresholdPaise: 499900,
    defaultShippingPaise: 14900,
    estimatedDays: null,
  });
  const [checkingPincode, setCheckingPincode] = useState(false);

  // Coupon state (carried over from /cart via sessionStorage & revalidated live)
  const [couponInput, setCouponInput] = useState("");
  const [couponApplying, setCouponApplying] = useState(false);
  const [appliedCoupon, setAppliedCoupon] =
    useState<StoredAppliedCoupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const couponRestoredRef = useRef(false);

  // Saved addresses for signed-in users
  const [savedAddresses, setSavedAddresses] = useState<SavedCustomerAddress[]>(
    []
  );
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<
    string | "new" | null
  >(null);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressMutationBusy, setAddressMutationBusy] = useState(false);
  const [addressFeedback, setAddressFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [addressLabel, setAddressLabel] = useState("Home");
  const [saveNewAddress, setSaveNewAddress] = useState(true);

  // Contact & delivery fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");

  // Billing & optional business invoice
  const [sameAsDelivery, setSameAsDelivery] = useState(true);
  const [billingFullName, setBillingFullName] = useState("");
  const [billingLine1, setBillingLine1] = useState("");
  const [billingLine2, setBillingLine2] = useState("");
  const [billingPincode, setBillingPincode] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingState, setBillingState] = useState("");

  const [includeBusinessInvoice, setIncludeBusinessInvoice] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [gstin, setGstin] = useState("");

  // Payment method & active step
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("cod");
  const [activeStep, setActiveStep] = useState<"delivery" | "payment">(
    "delivery"
  );

  // Form errors & submission
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // Confirmation state
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [billingNotices, setBillingNotices] = useState<string[]>([]);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const prefilledCustomerRef = useRef<string | null>(null);
  const loadedAddressesForUserRef = useRef<string | null>(null);
  const errorAlertRef = useRef<HTMLDivElement>(null);

  const applySavedAddressToForm = React.useCallback(
    (addr: SavedCustomerAddress) => {
      setFullName(addr.fullName);
      setPhone(normalizeMobileInput(addr.phone));
      setLine1(addr.line1);
      setLine2(addr.line2 || "");
      setCity(addr.city);
      setStateName(addr.state);
      setPincode(addr.pincode);
      setAddressLabel(addr.label || "Home");
      if (addr.gstin) {
        setGstin(addr.gstin.toUpperCase());
        setIncludeBusinessInvoice(true);
      }
      setFieldErrors({});
    },
    []
  );

  // Prefill signed-in customer contact fields once
  useEffect(() => {
    if (!customerUser || prefilledCustomerRef.current === customerUser.id) {
      return;
    }
    prefilledCustomerRef.current = customerUser.id;
    const raf = window.requestAnimationFrame(() => {
      if (customerUser.name) setFullName((prev) => prev || customerUser.name);
      if (customerUser.email) setEmail((prev) => prev || customerUser.email);
      if (customerUser.phone) {
        setPhone((prev) =>
          prev || normalizeMobileInput(customerUser.phone || "")
        );
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [customerUser]);

  // Fetch saved addresses for signed-in customers
  useEffect(() => {
    if (!customerUser) {
      loadedAddressesForUserRef.current = null;
      const raf = window.requestAnimationFrame(() => {
        setSavedAddresses([]);
        setSelectedAddressId(null);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    if (loadedAddressesForUserRef.current === customerUser.id) return;
    loadedAddressesForUserRef.current = customerUser.id;

    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      setAddressesLoading(true);
    });
    fetch("/api/customer/addresses")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.addresses) return;
        const list = json.addresses as SavedCustomerAddress[];
        setSavedAddresses(list);
        if (list.length > 0) {
          const chosen = list.find((a) => a.isDefault) ?? list[0];
          setSelectedAddressId(chosen.id);
          applySavedAddressToForm(chosen);
        } else {
          setSelectedAddressId("new");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAddressesLoading(false);
      });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [customerUser, applySavedAddressToForm]);

  // Restore saved coupon once hydrated
  useEffect(() => {
    if (!bagHydrated || couponRestoredRef.current) return;
    couponRestoredRef.current = true;
    const stored = readStoredCoupon();
    if (!stored) return;
    const raf = window.requestAnimationFrame(() => {
      setAppliedCoupon(stored);
      setCouponInput(stored.code);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [bagHydrated]);

  // Revalidate bag items live
  useEffect(() => {
    if (!bagHydrated) return;
    if (bagItems.length === 0) {
      const raf = window.requestAnimationFrame(() => {
        setRevalidated(null);
        setValidateError(false);
        setValidating(false);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const controller = new AbortController();
    const raf = window.requestAnimationFrame(() => {
      setValidating(true);
      setValidateError(false);
    });

    fetch("/api/cart/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        items: bagItems.map((it) => ({
          slug: it.slug,
          variantId: it.variantId,
          sku: it.sku,
          colour: it.colour,
          size: it.size,
          quantity: it.quantity,
          clientPriceInr: it.price,
          stringing: it.stringing ?? null,
        })),
      }),
    })
      .then(async (res) => {
        if (controller.signal.aborted) return;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as RevalidatedCartSummary;
        if (!controller.signal.aborted) {
          setRevalidated(json);
          setValidateError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setValidateError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setValidating(false);
      });

    return () => {
      window.cancelAnimationFrame(raf);
      controller.abort();
    };
  }, [bagHydrated, bagItems, retryTick]);

  // Re-validate active coupon whenever bag changes
  const activeCouponCode = appliedCoupon?.code ?? null;
  useEffect(() => {
    if (!bagHydrated || bagItems.length === 0 || !activeCouponCode) return;
    const controller = new AbortController();

    validateCouponWithServer(activeCouponCode, bagItems, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.valid) {
          setAppliedCoupon(result.coupon);
          writeStoredCoupon(result.coupon);
          setCouponMsg(null);
        } else {
          setAppliedCoupon(null);
          writeStoredCoupon(null);
          setCouponMsg({ type: "error", text: result.error });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [bagHydrated, bagItems, activeCouponCode]);

  // Check PIN serviceability & delivery rules
  const cleanPin = pincode.trim();
  const hasFullPin = /^\d{6}$/.test(cleanPin);
  useEffect(() => {
    const controller = new AbortController();
    const raf = window.requestAnimationFrame(() => {
      setCheckingPincode(hasFullPin);
    });
    const qs = hasFullPin ? `?pincode=${encodeURIComponent(cleanPin)}` : "";

    fetch(`/api/checkout/options${qs}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!controller.signal.aborted && json) {
          setOptions(json as CheckoutShippingOptions);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setCheckingPincode(false);
      });

    return () => {
      window.cancelAnimationFrame(raf);
      controller.abort();
    };
  }, [cleanPin, hasFullPin]);

  // Authoritative pricing calculations matching /cart
  const merchandiseSubtotalPaise = revalidated
    ? revalidated.merchandiseSubtotalPaise
    : bagItems.reduce(
        (sum, item) =>
          sum + (item.racketPrice ?? item.price) * 100 * item.quantity,
        0
      );

  const stringingTotalPaise = revalidated
    ? revalidated.stringingTotalPaise
    : bagItems.reduce(
        (sum, item) =>
          sum +
          (item.stringing?.mode === "custom"
            ? (item.stringing.stringPrice ?? 0) +
              (item.stringing.serviceCharge ?? 0)
            : 0) *
            100 *
            item.quantity,
        0
      );

  const itemsTotalPaise = revalidated
    ? revalidated.itemsSubtotalPaise
    : bagItems.reduce((sum, item) => sum + item.price * 100 * item.quantity, 0);

  const totalSavingsPaise = revalidated?.totalSavingsPaise ?? 0;
  const originalMerchandisePaise =
    merchandiseSubtotalPaise + totalSavingsPaise;
  const estimatedGstPaise =
    revalidated?.estimatedGstPaise ??
    Math.round((itemsTotalPaise * 1200) / (10000 + 1200));

  const discountPaise = appliedCoupon?.discountPaise ?? 0;
  const discountedTotalPaise = Math.max(0, itemsTotalPaise - discountPaise);

  const freeShippingThresholdPaise =
    revalidated?.freeShippingThresholdPaise ?? options.freeShippingThresholdPaise;
  const defaultShippingPaise =
    revalidated?.defaultShippingPaise ?? options.defaultShippingPaise;

  const shippingPaise =
    bagItems.length === 0
      ? 0
      : discountedTotalPaise >= freeShippingThresholdPaise
      ? 0
      : defaultShippingPaise;
  const grandTotalPaise = discountedTotalPaise + shippingPaise;
  const remainingForFreeShip = Math.max(
    0,
    freeShippingThresholdPaise - discountedTotalPaise
  );

  const codAllowedForOrder =
    options.codEnabled &&
    options.codEligibleForPincode &&
    (options.codMaxOrderPaise === 0 ||
      grandTotalPaise <= options.codMaxOrderPaise);

  const effectivePaymentMethod: PaymentMethodType | null =
    ONLINE_PAYMENTS_AVAILABLE
      ? paymentMethod === "cod" && !codAllowedForOrder
        ? "upi"
        : paymentMethod
      : codAllowedForOrder
      ? "cod"
      : null;

  const codDisabledReason = useMemo(() => {
    if (!options.codEnabled) {
      return "Cash on Delivery is currently unavailable for store orders.";
    }
    if (hasFullPin && !options.codEligibleForPincode) {
      return `Cash on Delivery is not available for PIN ${cleanPin}.`;
    }
    if (
      options.codMaxOrderPaise > 0 &&
      grandTotalPaise > options.codMaxOrderPaise
    ) {
      return `Available for orders up to ${formatINR(
        Math.round(options.codMaxOrderPaise / 100)
      )}.`;
    }
    return null;
  }, [
    options.codEnabled,
    options.codEligibleForPincode,
    options.codMaxOrderPaise,
    hasFullPin,
    cleanPin,
    grandTotalPaise,
  ]);

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim();
    if (!clean || bagItems.length === 0) return;
    setCouponApplying(true);
    setCouponMsg(null);
    try {
      const res = await validateCouponWithServer(clean, bagItems);
      if (!res.valid) {
        setAppliedCoupon(null);
        writeStoredCoupon(null);
        setCouponMsg({ type: "error", text: res.error });
        return;
      }
      setAppliedCoupon(res.coupon);
      writeStoredCoupon(res.coupon);
      setCouponMsg({
        type: "ok",
        text: `Applied ${res.coupon.code}: saved ${formatINR(
          Math.round(res.coupon.discountPaise / 100)
        )}`,
      });
    } catch {
      setCouponMsg({
        type: "error",
        text: "Unable to validate coupon right now. Please try again.",
      });
    } finally {
      setCouponApplying(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMsg(null);
    writeStoredCoupon(null);
  };

  const validateDeliveryFields = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errs.fullName = "Enter your full name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length < 10) {
      errs.phone = "Enter a valid 10-digit Indian mobile number.";
    }
    if (line1.trim().length < 4) {
      errs.line1 = "Enter your house/flat number and street address.";
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      errs.pincode = "Enter a valid 6-digit PIN code.";
    } else if (
      !SERVICEABLE_PIN_REGEX.test(cleanPin) ||
      options.serviceable === false
    ) {
      errs.pincode = `Delivery is not currently serviceable for PIN ${cleanPin}.`;
    }
    if (city.trim().length < 2) {
      errs.city = "Enter your city.";
    }
    if (stateName.trim().length < 2) {
      errs.stateName = "Enter your state.";
    }
    if (!sameAsDelivery) {
      if (billingFullName.trim().length < 2) {
        errs.billingFullName = "Enter billing recipient name.";
      }
      if (billingLine1.trim().length < 4) {
        errs.billingLine1 = "Enter billing street address.";
      }
      if (!/^\d{6}$/.test(billingPincode.trim())) {
        errs.billingPincode = "Enter a valid 6-digit billing PIN code.";
      }
      if (billingCity.trim().length < 2) {
        errs.billingCity = "Enter billing city.";
      }
      if (billingState.trim().length < 2) {
        errs.billingState = "Enter billing state.";
      }
    }
    if (includeBusinessInvoice && gstin.trim()) {
      if (!GSTIN_REGEX.test(gstin.trim().toUpperCase())) {
        errs.gstin = "Enter a valid 15-character GSTIN (e.g. 29AAACF1234K1Z9).";
      }
    }
    return errs;
  };

  const handleSaveEditedAddress = async () => {
    if (!editingAddressId) return;
    const errs = validateDeliveryFields();
    const addrKeys = ["fullName", "phone", "line1", "pincode", "city", "stateName"];
    const firstAddrErr = addrKeys.find((k) => errs[k]);
    if (firstAddrErr) {
      setFieldErrors(errs);
      setAddressFeedback({ type: "error", text: errs[firstAddrErr] });
      return;
    }

    setAddressMutationBusy(true);
    setAddressFeedback(null);
    try {
      const res = await fetch("/api/customer/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAddressId,
          label: addressLabel.trim() || "Home",
          fullName: fullName.trim(),
          phone: buildApiPhone(phone),
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: cleanPin,
          gstin: gstin.trim().toUpperCase(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.address) {
        setAddressFeedback({
          type: "error",
          text: json?.error || "Could not update saved address.",
        });
        return;
      }
      const updated = json.address as SavedCustomerAddress;
      setSavedAddresses((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a))
      );
      setSelectedAddressId(updated.id);
      setEditingAddressId(null);
      setAddressFeedback({
        type: "ok",
        text: "Saved address updated.",
      });
    } catch {
      setAddressFeedback({
        type: "error",
        text: "Network error while updating address.",
      });
    } finally {
      setAddressMutationBusy(false);
    }
  };

  const handleCreateSavedAddress = async (): Promise<void> => {
    if (!customerUser) return;
    try {
      const res = await fetch("/api/customer/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addressLabel.trim() || "Home",
          fullName: fullName.trim(),
          phone: buildApiPhone(phone),
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: cleanPin,
          gstin: gstin.trim().toUpperCase(),
          isDefault: savedAddresses.length === 0,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.address) {
        const created = json.address as SavedCustomerAddress;
        setSavedAddresses((prev) => [created, ...prev]);
        setSelectedAddressId(created.id);
      }
    } catch {
      // Address book save failure should not block order submission.
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      bagItems.length === 0 ||
      revalidated?.hasBlockingIssues ||
      submittingRef.current ||
      submitting
    ) {
      return;
    }

    if (!effectivePaymentMethod) {
      setSubmitError(
        codDisabledReason ||
          "No supported payment method is currently available for this order."
      );
      window.setTimeout(() => {
        errorAlertRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 40);
      return;
    }

    const validationErrs = validateDeliveryFields();
    if (Object.keys(validationErrs).length > 0) {
      setFieldErrors(validationErrs);
      setSubmitError("Please review the highlighted fields before placing your order.");
      window.setTimeout(() => {
        errorAlertRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 40);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    submittingRef.current = true;
    setSubmitting(true);

    try {
      if (
        customerUser &&
        saveNewAddress &&
        (selectedAddressId === "new" || savedAddresses.length === 0)
      ) {
        await handleCreateSavedAddress();
      }

      const idempotencyKey = `chk_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const cleanGstin =
        includeBusinessInvoice && gstin.trim()
          ? gstin.trim().toUpperCase()
          : undefined;

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          customerName: fullName.trim(),
          customerEmail: email.trim(),
          customerPhone: buildApiPhone(phone),
          paymentMethod: effectivePaymentMethod,
          couponCode: appliedCoupon?.code,
          shippingAddress: {
            fullName: fullName.trim(),
            phone: buildApiPhone(phone),
            line1: line1.trim(),
            ...(line2.trim() ? { line2: line2.trim() } : {}),
            city: city.trim(),
            state: stateName.trim(),
            pincode: cleanPin,
            ...(cleanGstin ? { gstin: cleanGstin } : {}),
          },
          items: bagItems.map((i) => ({
            sku: i.sku,
            slug: i.slug,
            colour: i.colour,
            size: i.size,
            quantity: i.quantity,
            ...(i.stringing
              ? {
                  stringing: {
                    mode: i.stringing.mode,
                    stringSlug: i.stringing.stringSlug,
                    stringSku: i.stringing.stringSku,
                    ...(typeof i.stringing.tensionLbs === "number"
                      ? { tensionLbs: i.stringing.tensionLbs }
                      : {}),
                  },
                }
              : {}),
          })),
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.order) {
        setSubmitError(json?.error || "Checkout could not be completed.");
        setRetryTick((t) => t + 1);
        window.setTimeout(() => {
          errorAlertRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 40);
        return;
      }

      const notes: string[] = [];
      if (!sameAsDelivery) {
        notes.push(
          "Your delivery address was applied as the billing address for this order."
        );
      }
      if (includeBusinessInvoice && businessName.trim()) {
        notes.push(
          "Your GSTIN was recorded on this order. Company name printing on invoices is not yet supported."
        );
      }
      setBillingNotices(notes);
      setPlacedOrder(json.order as PlacedOrder);
      writeStoredCoupon(null);

      if (effectivePaymentMethod === "cod") {
        clearBag();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Network error during checkout. Please try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleRefreshOrderStatus = async () => {
    if (!placedOrder) return;
    setRefreshingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(
          placedOrder.orderNumber
        )}&contact=${encodeURIComponent(email.trim())}`
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.order) {
        setStatusError(
          json?.error || "Unable to fetch updated order status right now."
        );
        return;
      }
      setPlacedOrder(json.order as PlacedOrder);
    } catch {
      setStatusError("Network error while checking order status.");
    } finally {
      setRefreshingStatus(false);
    }
  };

  const deliveryFieldsComplete =
    fullName.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    phone.replace(/\D/g, "").length >= 10 &&
    line1.trim().length >= 4 &&
    SERVICEABLE_PIN_REGEX.test(cleanPin) &&
    options.serviceable !== false &&
    city.trim().length >= 2 &&
    stateName.trim().length >= 2;

  const currentStep: CheckoutStep = placedOrder
    ? "confirmation"
    : activeStep;

  const progressState: CheckoutProgressState = placedOrder
    ? {
        delivery: "completed",
        payment:
          placedOrder.paymentStatus === "paid"
            ? "completed"
            : placedOrder.status === "payment_failed" ||
              placedOrder.paymentStatus === "failed" ||
              placedOrder.status === "cancelled"
            ? "failed"
            : "awaiting_payment",
        confirmation: "active",
      }
    : activeStep === "payment"
    ? {
        delivery: deliveryFieldsComplete ? "completed" : "active",
        payment: "active",
        confirmation: "pending",
      }
    : {
        delivery: "active",
        payment: "pending",
        confirmation: "pending",
      };

  const isLoading =
    !bagHydrated || (validating && !revalidated && bagItems.length > 0);

  return (
    <div
      data-theme="light"
      className="min-h-screen flex flex-col bg-white text-[#111C28]"
    >
      <CheckoutHeader currentStep={currentStep} progress={progressState} />

      <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        {placedOrder ? (
          <CheckoutConfirmation
            order={placedOrder}
            customerEmail={email.trim()}
            billingNotices={billingNotices}
            refreshingStatus={refreshingStatus}
            statusError={statusError}
            onRefreshStatus={handleRefreshOrderStatus}
            onReturnToCheckout={() => {
              setPlacedOrder(null);
              setRetryTick((t) => t + 1);
            }}
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="h-44 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
              <div className="h-72 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
              <div className="h-48 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
            </div>
            <div className="lg:col-span-5 h-96 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse" />
          </div>
        ) : bagItems.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] py-16 px-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-white border border-[#111C28]/10 mx-auto flex items-center justify-center text-[#162332]">
              <ShoppingBag size={20} />
            </div>
            <div className="space-y-1.5">
              <h1
                className="text-[22px] font-bold text-[#111C28]"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                Your shopping bag is empty
              </h1>
              <p className="text-[13.5px] text-[#475569]">
                Add rackets, footwear or shuttlecocks to your bag before checking
                out.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link
                href="/collections/racquets"
                className="min-h-[44px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center transition-colors"
              >
                Shop badminton rackets
              </Link>
              <Link
                href="/cart"
                className="min-h-[44px] px-5 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[#111C28] text-[13.5px] font-semibold inline-flex items-center transition-colors"
              >
                Return to shopping bag
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Sync / Revalidation Feedback */}
            {bagSyncError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-amber-950"
              >
                <span>{bagSyncError}</span>
                <button
                  type="button"
                  onClick={clearBagSyncError}
                  className="text-[12px] font-semibold underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {validateError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-amber-950"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>
                    Unable to verify live prices and stock right now. Please retry
                    before placing your order.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setRetryTick((t) => t + 1)}
                  className="min-h-[36px] px-3.5 rounded-full bg-white border border-amber-300 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {revalidated?.hasBlockingIssues && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-red-800"
              >
                <span className="font-medium">
                  One or more items in your bag are out of stock or need option
                  updates before checkout.
                </span>
                <Link
                  href="/cart"
                  className="min-h-[36px] px-3.5 rounded-lg bg-white border border-red-300 text-[12.5px] font-semibold text-red-800 inline-flex items-center"
                >
                  Review shopping bag
                </Link>
              </div>
            )}

            {/* Mobile Collapsible Summary */}
            <div className="lg:hidden">
              <CheckoutOrderSummary
                bagItems={bagItems}
                revalidated={revalidated}
                validating={validating}
                options={options}
                pincodeChecked={hasFullPin}
                appliedCoupon={appliedCoupon}
                couponInput={couponInput}
                onCouponInputChange={setCouponInput}
                couponApplying={couponApplying}
                couponMsg={couponMsg}
                onApplyCoupon={handleApplyCoupon}
                onRemoveCoupon={handleRemoveCoupon}
                originalMerchandisePaise={originalMerchandisePaise}
                totalSavingsPaise={totalSavingsPaise}
                merchandiseSubtotalPaise={merchandiseSubtotalPaise}
                stringingTotalPaise={stringingTotalPaise}
                discountPaise={discountPaise}
                shippingPaise={shippingPaise}
                grandTotalPaise={grandTotalPaise}
                estimatedGstPaise={estimatedGstPaise}
                mobileExpanded={mobileSummaryExpanded}
                onToggleMobileExpanded={() =>
                  setMobileSummaryExpanded((v) => !v)
                }
              />
            </div>

            {/* Two-Column Checkout Grid (~60% Left / ~40% Right) — stretch rows so desktop sticky stops cleanly before footer */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
              {/* Left Column: Contact, Delivery, Billing, Delivery Options & Payment */}
              <form
                onSubmit={handlePlaceOrder}
                noValidate
                className="lg:col-span-7 space-y-8"
              >
                {submitError && (
                  <div
                    ref={errorAlertRef}
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-[13px] font-medium text-red-800"
                  >
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* 1. Contact Information */}
                <section
                  aria-labelledby="checkout-contact-heading"
                  onFocus={() => setActiveStep("delivery")}
                  className="space-y-4 pb-7 border-b border-[#111C28]/10"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h1
                      id="checkout-contact-heading"
                      className="text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-[#111C28]"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      Contact information
                    </h1>
                    {customerUser ? (
                      <span className="text-[12px] font-medium text-[#475569]">
                        Signed in as{" "}
                        <strong className="font-semibold text-[#111C28]">
                          {customerUser.email}
                        </strong>
                      </span>
                    ) : (
                      <span className="text-[12px] text-[#475569]">
                        Checking out as guest ·{" "}
                        <Link
                          href="/account"
                          className="font-semibold text-[#162332] hover:underline underline-offset-2"
                        >
                          Sign in
                        </Link>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2 space-y-1.5">
                      <label
                        htmlFor="checkout-full-name"
                        className="block text-[13px] font-medium text-[#111C28]"
                      >
                        Full name <span className="text-red-700">*</span>
                      </label>
                      <input
                        id="checkout-full-name"
                        type="text"
                        autoComplete="name"
                        enterKeyHint="next"
                        required
                        aria-invalid={Boolean(fieldErrors.fullName)}
                        aria-describedby={
                          fieldErrors.fullName ? "err-fullName" : undefined
                        }
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (fieldErrors.fullName) {
                            setFieldErrors((p) => ({ ...p, fullName: "" }));
                          }
                        }}
                        className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                          fieldErrors.fullName
                            ? "border-red-500 focus:border-red-600"
                            : "border-[#111C28]/20 focus:border-[#162332]"
                        }`}
                      />
                      {fieldErrors.fullName && (
                        <p id="err-fullName" className="text-[12px] text-red-700">
                          {fieldErrors.fullName}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="checkout-email"
                        className="block text-[13px] font-medium text-[#111C28]"
                      >
                        Email address <span className="text-red-700">*</span>
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        autoComplete="email"
                        enterKeyHint="next"
                        required
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={
                          fieldErrors.email ? "err-email" : undefined
                        }
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.email) {
                            setFieldErrors((p) => ({ ...p, email: "" }));
                          }
                        }}
                        className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                          fieldErrors.email
                            ? "border-red-500 focus:border-red-600"
                            : "border-[#111C28]/20 focus:border-[#162332]"
                        }`}
                      />
                      {fieldErrors.email && (
                        <p id="err-email" className="text-[12px] text-red-700">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="checkout-phone"
                        className="block text-[13px] font-medium text-[#111C28]"
                      >
                        Mobile number <span className="text-red-700">*</span>
                      </label>
                      <div
                        className={`flex items-center h-11 rounded-xl border bg-white overflow-hidden focus-within:border-[#162332] ${
                          fieldErrors.phone
                            ? "border-red-500 focus-within:border-red-600"
                            : "border-[#111C28]/20"
                        }`}
                      >
                        <span className="h-full px-3 bg-[#F7F8FA] border-r border-[#111C28]/12 text-[13.5px] font-semibold text-[#111C28] inline-flex items-center select-none shrink-0">
                          +91
                        </span>
                        <input
                          id="checkout-phone"
                          type="tel"
                          inputMode="numeric"
                          enterKeyHint="next"
                          autoComplete="tel-national"
                          maxLength={14}
                          required
                          aria-invalid={Boolean(fieldErrors.phone)}
                          aria-describedby={
                            fieldErrors.phone ? "err-phone" : undefined
                          }
                          value={phone}
                          onChange={(e) => {
                            setPhone(normalizeMobileInput(e.target.value));
                            if (fieldErrors.phone) {
                              setFieldErrors((p) => ({ ...p, phone: "" }));
                            }
                          }}
                          className="w-full h-full px-3 text-[14px] text-[#111C28] focus:outline-none bg-transparent"
                        />
                      </div>
                      {fieldErrors.phone && (
                        <p id="err-phone" className="text-[12px] text-red-700">
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>
                  </div>
                </section>

                {/* 2. Delivery Address */}
                <section
                  aria-labelledby="checkout-delivery-heading"
                  onFocus={() => setActiveStep("delivery")}
                  className="space-y-4 pb-7 border-b border-[#111C28]/10"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2
                      id="checkout-delivery-heading"
                      className="text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-[#111C28]"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      Delivery address
                    </h2>

                    {customerUser && savedAddresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAddressId("new");
                          setEditingAddressId(null);
                          setLine1("");
                          setLine2("");
                          setCity("");
                          setStateName("");
                          setPincode("");
                          setAddressLabel("Home");
                          setAddressFeedback(null);
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#111C28]/18 bg-white hover:border-[#111C28] text-[12.5px] font-semibold text-[#111C28] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus size={13} />
                        <span>Add new address</span>
                      </button>
                    )}
                  </div>

                  {/* Authenticated Saved Addresses */}
                  {customerUser && (
                    <div className="space-y-2.5">
                      {addressesLoading ? (
                        <div className="flex items-center gap-2 text-[13px] text-[#475569] py-2">
                          <Loader2 size={14} className="animate-spin" />
                          <span>Loading your saved addresses...</span>
                        </div>
                      ) : savedAddresses.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {savedAddresses.map((addr) => {
                            const isSelected = selectedAddressId === addr.id;
                            const isEditing = editingAddressId === addr.id;
                            return (
                              <div
                                key={addr.id}
                                className={`rounded-xl border p-3.5 transition-colors ${
                                  isSelected
                                    ? "border-[#162332] bg-[#F7F8FA]"
                                    : "border-[#111C28]/14 bg-white hover:border-[#111C28]/35"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedAddressId(addr.id);
                                      setEditingAddressId(null);
                                      setAddressFeedback(null);
                                      applySavedAddressToForm(addr);
                                    }}
                                    className="flex-1 text-left space-y-1 cursor-pointer min-w-0"
                                  >
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span
                                        className={`w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 ${
                                          isSelected
                                            ? "border-[#162332] bg-[#162332] text-white"
                                            : "border-[#111C28]/30 bg-white"
                                        }`}
                                      >
                                        {isSelected && (
                                          <Check size={10} strokeWidth={3} />
                                        )}
                                      </span>
                                      <span className="text-[12.5px] font-bold text-[#111C28]">
                                        {addr.label}
                                      </span>
                                      {addr.isDefault && (
                                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#111C28]/12 text-[10.5px] font-medium text-[#475569]">
                                          Default
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[13px] font-semibold text-[#111C28] pl-6 truncate">
                                      {addr.fullName}
                                    </p>
                                    <p className="text-[12px] text-[#475569] pl-6 line-clamp-2">
                                      {addr.line1}
                                      {addr.line2 ? `, ${addr.line2}` : ""}
                                    </p>
                                    <p className="text-[12px] text-[#475569] pl-6">
                                      {addr.city}, {addr.state} – {addr.pincode}
                                    </p>
                                    <p className="text-[11.5px] text-[#64748B] pl-6 tabular-nums">
                                      {addr.phone}
                                    </p>
                                  </button>

                                  <button
                                    type="button"
                                    aria-label={`Edit ${addr.label} address`}
                                    onClick={() => {
                                      setSelectedAddressId(addr.id);
                                      setEditingAddressId(
                                        isEditing ? null : addr.id
                                      );
                                      setAddressFeedback(null);
                                      applySavedAddressToForm(addr);
                                    }}
                                    className="min-h-[32px] px-2.5 rounded-lg text-[12px] font-semibold text-[#162332] hover:bg-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    <Pencil size={12} />
                                    <span>{isEditing ? "Close" : "Edit"}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      {addressFeedback && (
                        <p
                          role="status"
                          className={`text-[12.5px] font-medium rounded-xl px-3.5 py-2 border ${
                            addressFeedback.type === "ok"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : "bg-red-50 border-red-200 text-red-700"
                          }`}
                        >
                          {addressFeedback.text}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Address Fields (always visible for direct guest input, new saved address, or editing selected address) */}
                  {(!customerUser ||
                    savedAddresses.length === 0 ||
                    selectedAddressId === "new" ||
                    editingAddressId !== null) && (
                    <div className="space-y-4 pt-1">
                      {editingAddressId && (
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F8FA] border border-[#111C28]/12 px-3.5 py-2 text-[12.5px] font-medium text-[#111C28]">
                          <span>Editing saved address ({addressLabel})</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={addressMutationBusy}
                              onClick={handleSaveEditedAddress}
                              className="min-h-[32px] px-3 rounded-lg bg-[#162332] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {addressMutationBusy ? "Saving..." : "Save changes"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAddressId(null)}
                              className="min-h-[32px] px-2.5 rounded-lg border border-[#111C28]/15 bg-white text-[12px] font-medium text-[#475569] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label
                          htmlFor="checkout-line1"
                          className="block text-[13px] font-medium text-[#111C28]"
                        >
                          House or flat number and street{" "}
                          <span className="text-red-700">*</span>
                        </label>
                        <input
                          id="checkout-line1"
                          type="text"
                          autoComplete="shipping address-line1"
                          enterKeyHint="next"
                          required
                          aria-invalid={Boolean(fieldErrors.line1)}
                          aria-describedby={
                            fieldErrors.line1 ? "err-line1" : undefined
                          }
                          value={line1}
                          onChange={(e) => {
                            setLine1(e.target.value);
                            if (fieldErrors.line1) {
                              setFieldErrors((p) => ({ ...p, line1: "" }));
                            }
                          }}
                          className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                            fieldErrors.line1
                              ? "border-red-500 focus:border-red-600"
                              : "border-[#111C28]/20 focus:border-[#162332]"
                          }`}
                        />
                        {fieldErrors.line1 && (
                          <p id="err-line1" className="text-[12px] text-red-700">
                            {fieldErrors.line1}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="checkout-line2"
                          className="block text-[13px] font-medium text-[#111C28]"
                        >
                          Apartment, area or landmark (optional)
                        </label>
                        <input
                          id="checkout-line2"
                          type="text"
                          autoComplete="shipping address-line2"
                          enterKeyHint="next"
                          value={line2}
                          onChange={(e) => setLine2(e.target.value)}
                          className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="checkout-pincode"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            PIN code <span className="text-red-700">*</span>
                          </label>
                          <input
                            id="checkout-pincode"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            enterKeyHint="next"
                            autoComplete="shipping postal-code"
                            maxLength={6}
                            required
                            aria-invalid={Boolean(fieldErrors.pincode)}
                            aria-describedby={
                              fieldErrors.pincode ? "err-pincode" : undefined
                            }
                            value={pincode}
                            onChange={(e) => {
                              const next = e.target.value.replace(/\D/g, "").slice(0, 6);
                              setPincode(next);
                              if (fieldErrors.pincode) {
                                setFieldErrors((p) => ({ ...p, pincode: "" }));
                              }
                            }}
                            className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] tabular-nums focus:outline-none ${
                              fieldErrors.pincode
                                ? "border-red-500 focus:border-red-600"
                                : "border-[#111C28]/20 focus:border-[#162332]"
                            }`}
                          />
                          {fieldErrors.pincode && (
                            <p id="err-pincode" className="text-[12px] text-red-700">
                              {fieldErrors.pincode}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="checkout-city"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            City <span className="text-red-700">*</span>
                          </label>
                          <input
                            id="checkout-city"
                            type="text"
                            autoComplete="shipping address-level2"
                            enterKeyHint="next"
                            required
                            aria-invalid={Boolean(fieldErrors.city)}
                            aria-describedby={
                              fieldErrors.city ? "err-city" : undefined
                            }
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              if (fieldErrors.city) {
                                setFieldErrors((p) => ({ ...p, city: "" }));
                              }
                            }}
                            className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                              fieldErrors.city
                                ? "border-red-500 focus:border-red-600"
                                : "border-[#111C28]/20 focus:border-[#162332]"
                            }`}
                          />
                          {fieldErrors.city && (
                            <p id="err-city" className="text-[12px] text-red-700">
                              {fieldErrors.city}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="checkout-state"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            State <span className="text-red-700">*</span>
                          </label>
                          <input
                            id="checkout-state"
                            type="text"
                            autoComplete="shipping address-level1"
                            enterKeyHint="done"
                            required
                            aria-invalid={Boolean(fieldErrors.stateName)}
                            aria-describedby={
                              fieldErrors.stateName ? "err-state" : undefined
                            }
                            value={stateName}
                            onChange={(e) => {
                              setStateName(e.target.value);
                              if (fieldErrors.stateName) {
                                setFieldErrors((p) => ({ ...p, stateName: "" }));
                              }
                            }}
                            className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                              fieldErrors.stateName
                                ? "border-red-500 focus:border-red-600"
                                : "border-[#111C28]/20 focus:border-[#162332]"
                            }`}
                          />
                          {fieldErrors.stateName && (
                            <p id="err-state" className="text-[12px] text-red-700">
                              {fieldErrors.stateName}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="checkout-country"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            Country
                          </label>
                          <input
                            id="checkout-country"
                            type="text"
                            autoComplete="shipping country-name"
                            readOnly
                            value="India"
                            className="w-full h-11 rounded-xl border border-[#111C28]/14 bg-[#F7F8FA] px-3.5 text-[14px] text-[#475569] cursor-default focus:outline-none"
                          />
                        </div>
                      </div>

                      {customerUser &&
                        (selectedAddressId === "new" ||
                          savedAddresses.length === 0) && (
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <label className="inline-flex items-center gap-2 text-[13px] text-[#111C28] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={saveNewAddress}
                                onChange={(e) =>
                                  setSaveNewAddress(e.target.checked)
                                }
                                className="w-4 h-4 rounded accent-[#162332]"
                              />
                              <span>Save this address to my account</span>
                            </label>

                            {saveNewAddress && (
                              <div className="flex items-center gap-1.5">
                                {(["Home", "Work", "Other"] as const).map(
                                  (lbl) => (
                                    <button
                                      key={lbl}
                                      type="button"
                                      onClick={() => setAddressLabel(lbl)}
                                      className={`h-8 px-3 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                                        addressLabel === lbl
                                          ? "bg-[#162332] text-white border-[#162332]"
                                          : "bg-white text-[#475569] border-[#111C28]/15 hover:border-[#111C28]"
                                      }`}
                                    >
                                      {lbl}
                                    </button>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  )}

                  {/* PIN Code Serviceability Status Strip */}
                  <div className="flex items-start gap-2 text-[12.5px]">
                    <MapPin
                      size={14}
                      className="text-[#162332] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    {checkingPincode ? (
                      <span className="text-[#475569]">
                        Checking delivery serviceability for PIN {cleanPin}...
                      </span>
                    ) : !hasFullPin ? (
                      <span className="text-[#475569]">
                        Enter a 6-digit Indian PIN code to check delivery timing
                        and Cash on Delivery eligibility.
                      </span>
                    ) : options.serviceable === false ||
                      !SERVICEABLE_PIN_REGEX.test(cleanPin) ? (
                      <span className="text-red-700 font-medium">
                        Delivery is not currently available for PIN {cleanPin}.
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-medium">
                        Delivery available to PIN {cleanPin}
                        {options.estimatedDays
                          ? ` · Estimated ${options.estimatedDays} business days`
                          : ""}
                      </span>
                    )}
                  </div>
                </section>

                {/* 3. Billing Information */}
                <section
                  aria-labelledby="checkout-billing-heading"
                  onFocus={() => setActiveStep("delivery")}
                  className="space-y-4 pb-7 border-b border-[#111C28]/10"
                >
                  <h2
                    id="checkout-billing-heading"
                    className="text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-[#111C28]"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    Billing information
                  </h2>

                  <div className="space-y-3">
                    <label className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[#111C28] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameAsDelivery}
                        onChange={(e) => setSameAsDelivery(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#162332]"
                      />
                      <span>Billing address is the same as delivery address.</span>
                    </label>

                    {!sameAsDelivery && (
                      <div className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] p-4 sm:p-5 space-y-4">
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-amber-950">
                          <Info size={14} className="shrink-0 mt-0.5" />
                          <span>
                            Your delivery address is used on the order invoice
                            until separate billing-address storage is enabled.
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="billing-full-name"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            Billing full name{" "}
                            <span className="text-red-700">*</span>
                          </label>
                          <input
                            id="billing-full-name"
                            type="text"
                            autoComplete="billing name"
                            value={billingFullName}
                            onChange={(e) => {
                              setBillingFullName(e.target.value);
                              if (fieldErrors.billingFullName) {
                                setFieldErrors((p) => ({
                                  ...p,
                                  billingFullName: "",
                                }));
                              }
                            }}
                            className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                          />
                          {fieldErrors.billingFullName && (
                            <p className="text-[12px] text-red-700">
                              {fieldErrors.billingFullName}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="billing-line1"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            House or flat number and street{" "}
                            <span className="text-red-700">*</span>
                          </label>
                          <input
                            id="billing-line1"
                            type="text"
                            autoComplete="billing address-line1"
                            value={billingLine1}
                            onChange={(e) => {
                              setBillingLine1(e.target.value);
                              if (fieldErrors.billingLine1) {
                                setFieldErrors((p) => ({
                                  ...p,
                                  billingLine1: "",
                                }));
                              }
                            }}
                            className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                          />
                          {fieldErrors.billingLine1 && (
                            <p className="text-[12px] text-red-700">
                              {fieldErrors.billingLine1}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="billing-line2"
                            className="block text-[13px] font-medium text-[#111C28]"
                          >
                            Apartment, area or landmark (optional)
                          </label>
                          <input
                            id="billing-line2"
                            type="text"
                            autoComplete="billing address-line2"
                            value={billingLine2}
                            onChange={(e) => setBillingLine2(e.target.value)}
                            className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="billing-pincode"
                              className="block text-[13px] font-medium text-[#111C28]"
                            >
                              PIN code <span className="text-red-700">*</span>
                            </label>
                            <input
                              id="billing-pincode"
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              autoComplete="billing postal-code"
                              maxLength={6}
                              value={billingPincode}
                              onChange={(e) => {
                                setBillingPincode(
                                  e.target.value.replace(/\D/g, "").slice(0, 6)
                                );
                                if (fieldErrors.billingPincode) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    billingPincode: "",
                                  }));
                                }
                              }}
                              className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] tabular-nums focus:outline-none focus:border-[#162332]"
                            />
                            {fieldErrors.billingPincode && (
                              <p className="text-[12px] text-red-700">
                                {fieldErrors.billingPincode}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="billing-city"
                              className="block text-[13px] font-medium text-[#111C28]"
                            >
                              City <span className="text-red-700">*</span>
                            </label>
                            <input
                              id="billing-city"
                              type="text"
                              autoComplete="billing address-level2"
                              value={billingCity}
                              onChange={(e) => {
                                setBillingCity(e.target.value);
                                if (fieldErrors.billingCity) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    billingCity: "",
                                  }));
                                }
                              }}
                              className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                            />
                            {fieldErrors.billingCity && (
                              <p className="text-[12px] text-red-700">
                                {fieldErrors.billingCity}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="billing-state"
                              className="block text-[13px] font-medium text-[#111C28]"
                            >
                              State <span className="text-red-700">*</span>
                            </label>
                            <input
                              id="billing-state"
                              type="text"
                              autoComplete="billing address-level1"
                              value={billingState}
                              onChange={(e) => {
                                setBillingState(e.target.value);
                                if (fieldErrors.billingState) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    billingState: "",
                                  }));
                                }
                              }}
                              className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                            />
                            {fieldErrors.billingState && (
                              <p className="text-[12px] text-red-700">
                                {fieldErrors.billingState}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="billing-country"
                              className="block text-[13px] font-medium text-[#111C28]"
                            >
                              Country
                            </label>
                            <input
                              id="billing-country"
                              type="text"
                              autoComplete="billing country-name"
                              readOnly
                              value="India"
                              className="w-full h-11 rounded-xl border border-[#111C28]/14 bg-white px-3.5 text-[14px] text-[#475569] cursor-default focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Optional Business Invoice Section */}
                    <div className="pt-1 space-y-3">
                      <label className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[#111C28] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeBusinessInvoice}
                          onChange={(e) =>
                            setIncludeBusinessInvoice(e.target.checked)
                          }
                          className="w-4 h-4 rounded accent-[#162332]"
                        />
                        <span>Add business GST invoice details (optional)</span>
                      </label>

                      {includeBusinessInvoice && (
                        <div className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] p-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label
                                htmlFor="checkout-business-name"
                                className="block text-[13px] font-medium text-[#111C28]"
                              >
                                Business name
                              </label>
                              <input
                                id="checkout-business-name"
                                type="text"
                                autoComplete="organization"
                                value={businessName}
                                onChange={(e) =>
                                  setBusinessName(e.target.value)
                                }
                                className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label
                                htmlFor="checkout-gstin"
                                className="block text-[13px] font-medium text-[#111C28]"
                              >
                                GSTIN
                              </label>
                              <input
                                id="checkout-gstin"
                                type="text"
                                autoCapitalize="characters"
                                spellCheck={false}
                                maxLength={15}
                                aria-invalid={Boolean(fieldErrors.gstin)}
                                aria-describedby={
                                  fieldErrors.gstin ? "err-gstin" : undefined
                                }
                                value={gstin}
                                onChange={(e) => {
                                  setGstin(e.target.value.toUpperCase());
                                  if (fieldErrors.gstin) {
                                    setFieldErrors((p) => ({
                                      ...p,
                                      gstin: "",
                                    }));
                                  }
                                }}
                                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] uppercase focus:outline-none ${
                                  fieldErrors.gstin
                                    ? "border-red-500 focus:border-red-600"
                                    : "border-[#111C28]/20 focus:border-[#162332]"
                                }`}
                              />
                              {fieldErrors.gstin && (
                                <p id="err-gstin" className="text-[12px] text-red-700">
                                  {fieldErrors.gstin}
                                </p>
                              )}
                            </div>
                          </div>

                          <p className="text-[12px] text-[#475569]">
                            Your GSTIN is saved directly with your order. Business
                            name printing on invoices is not yet available.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* 4. Delivery Options */}
                <section
                  aria-labelledby="checkout-shipping-heading"
                  onFocus={() => setActiveStep("delivery")}
                  className="space-y-3.5 pb-7 border-b border-[#111C28]/10"
                >
                  <h2
                    id="checkout-shipping-heading"
                    className="text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-[#111C28]"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    Delivery options
                  </h2>

                  <div className="rounded-xl border border-[#162332] bg-[#F7F8FA] p-4 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Truck
                        size={18}
                        className="text-[#162332] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5">
                        <p className="text-[14px] font-semibold text-[#111C28]">
                          Standard courier delivery
                        </p>
                        <p className="text-[12.5px] text-[#475569]">
                          {hasFullPin &&
                          options.serviceable !== false &&
                          options.estimatedDays
                            ? `Estimated arrival in ${options.estimatedDays} business days for PIN ${cleanPin}`
                            : hasFullPin && options.serviceable === false
                            ? `Currently unavailable for PIN ${cleanPin}`
                            : "Enter a serviceable 6-digit PIN code above to see estimated business days."}
                        </p>
                        {remainingForFreeShip > 0 ? (
                          <p className="text-[12px] text-[#475569]">
                            Free shipping applies automatically on orders of{" "}
                            {formatINR(
                              Math.round(freeShippingThresholdPaise / 100)
                            )}{" "}
                            or more.
                          </p>
                        ) : (
                          <p className="text-[12px] font-medium text-emerald-700">
                            Free shipping applied
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="text-[14px] font-bold text-[#111C28] tabular-nums shrink-0">
                      {shippingPaise === 0
                        ? "Free"
                        : formatINR(Math.round(shippingPaise / 100))}
                    </span>
                  </div>
                </section>

                {/* 5. Payment Selection Interface */}
                <section
                  id="payment-section"
                  aria-labelledby="checkout-payment-heading"
                  onFocus={() => setActiveStep("payment")}
                  onClick={() => setActiveStep("payment")}
                  className="space-y-4"
                >
                  <div className="space-y-1">
                    <h2
                      id="checkout-payment-heading"
                      className="text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-[#111C28]"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      Payment method
                    </h2>
                    <p className="text-[13px] text-[#475569]">
                      Select how you would like to complete this order.
                    </p>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Payment method"
                    className="space-y-2.5"
                  >
                    {(
                      [
                        {
                          id: "upi",
                          label: "UPI",
                          description: ONLINE_PAYMENTS_AVAILABLE
                            ? "Pay via any UPI app or UPI ID"
                            : "Currently unavailable for online checkout",
                          icon: QrCode,
                          disabled: !ONLINE_PAYMENTS_AVAILABLE,
                        },
                        {
                          id: "card",
                          label: "Credit and debit cards",
                          description: ONLINE_PAYMENTS_AVAILABLE
                            ? "Visa, Mastercard, RuPay and Maestro"
                            : "Currently unavailable for online checkout",
                          icon: CreditCard,
                          disabled: !ONLINE_PAYMENTS_AVAILABLE,
                        },
                        {
                          id: "netbanking",
                          label: "Net banking",
                          description: ONLINE_PAYMENTS_AVAILABLE
                            ? "Supported Indian retail & corporate banks"
                            : "Currently unavailable for online checkout",
                          icon: Building2,
                          disabled: !ONLINE_PAYMENTS_AVAILABLE,
                        },
                        {
                          id: "cod",
                          label: "Cash on Delivery",
                          description:
                            codDisabledReason ||
                            "Pay by cash or UPI when your order is delivered",
                          icon: Banknote,
                          disabled: !codAllowedForOrder,
                        },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const selected = effectivePaymentMethod === opt.id;
                      return (
                        <label
                          key={opt.id}
                          className={`flex items-start gap-3.5 rounded-xl border p-4 transition-colors ${
                            opt.disabled
                              ? "border-[#111C28]/10 bg-[#F7F8FA] opacity-65 cursor-not-allowed"
                              : selected
                              ? "border-[#162332] bg-[#F7F8FA] cursor-pointer"
                              : "border-[#111C28]/15 bg-white hover:border-[#111C28]/35 cursor-pointer"
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={opt.id}
                            checked={selected}
                            disabled={opt.disabled}
                            onChange={() => {
                              setPaymentMethod(opt.id);
                              setActiveStep("payment");
                            }}
                            className="mt-1 w-4 h-4 accent-[#162332] shrink-0"
                          />
                          <Icon
                            size={18}
                            className="text-[#162332] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="block text-[14px] font-semibold text-[#111C28]">
                              {opt.label}
                            </span>
                            <span className="block text-[12.5px] text-[#475569] mt-0.5">
                              {opt.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {!ONLINE_PAYMENTS_AVAILABLE && (
                    <div className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[#475569]">
                      <Info
                        size={15}
                        className="text-[#162332] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        {codAllowedForOrder
                          ? "Online payments (UPI, cards and net banking) are temporarily unavailable. Please place your order using Cash on Delivery."
                          : codDisabledReason ||
                            "No payment method is currently available for this order."}
                      </span>
                    </div>
                  )}

                  {/* Primary Submit CTA */}
                  <div className="pt-2 space-y-2.5">
                    <button
                      type="submit"
                      disabled={
                        !effectivePaymentMethod ||
                        submitting ||
                        validating ||
                        Boolean(revalidated?.hasBlockingIssues)
                      }
                      className="w-full min-h-[48px] h-12 px-6 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Placing your order...</span>
                        </>
                      ) : effectivePaymentMethod === "cod" ? (
                        <span>
                          Place COD order ·{" "}
                          {formatINR(Math.round(grandTotalPaise / 100))}
                        </span>
                      ) : (
                        <span>Payment method unavailable</span>
                      )}
                    </button>
                    <p className="text-[12px] text-[#64748B] text-center">
                      Final prices, stock availability and discounts are
                      confirmed when placing your order.
                    </p>
                  </div>
                </section>
              </form>

              {/* Right Column (~40%): Desktop Sticky Order Summary */}
              <div className="lg:col-span-5">
                <CheckoutOrderSummary
                  bagItems={bagItems}
                  revalidated={revalidated}
                  validating={validating}
                  options={options}
                  pincodeChecked={hasFullPin}
                  appliedCoupon={appliedCoupon}
                  couponInput={couponInput}
                  onCouponInputChange={setCouponInput}
                  couponApplying={couponApplying}
                  couponMsg={couponMsg}
                  onApplyCoupon={handleApplyCoupon}
                  onRemoveCoupon={handleRemoveCoupon}
                  originalMerchandisePaise={originalMerchandisePaise}
                  totalSavingsPaise={totalSavingsPaise}
                  merchandiseSubtotalPaise={merchandiseSubtotalPaise}
                  stringingTotalPaise={stringingTotalPaise}
                  discountPaise={discountPaise}
                  shippingPaise={shippingPaise}
                  grandTotalPaise={grandTotalPaise}
                  estimatedGstPaise={estimatedGstPaise}
                  mobileExpanded={mobileSummaryExpanded}
                  onToggleMobileExpanded={() =>
                    setMobileSummaryExpanded((v) => !v)
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Simplified Checkout Footer */}
      <footer className="border-t border-[#111C28]/10 bg-[#F7F8FA] py-5">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#475569]">
          <p>© 2026 Feathers Badminton Pvt. Ltd.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/policies/shipping"
              className="hover:text-[#111C28] hover:underline underline-offset-2"
            >
              Shipping policy
            </Link>
            <Link
              href="/policies/returns"
              className="hover:text-[#111C28] hover:underline underline-offset-2"
            >
              Returns &amp; refunds
            </Link>
            <Link
              href="/policies/contact"
              className="hover:text-[#111C28] hover:underline underline-offset-2"
            >
              Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
