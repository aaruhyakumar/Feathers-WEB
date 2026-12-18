"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Minus,
  Plus,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import {
  getBagItemSignature,
  useMotionContext,
} from "@/providers/MotionProvider";
import { formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

interface CheckoutOptions {
  codEnabled: boolean;
  codMaxOrderPaise: number;
  codEligibleForPincode: boolean;
  freeShippingThresholdPaise: number;
  defaultShippingPaise: number;
  estimatedDays: string | null;
}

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
  isDefaultBilling?: boolean;
}

interface PlacedOrder {
  id: string;
  orderNumber: string;
  checkoutRef?: string | null;
  status: string;
  paymentMethod: "upi" | "netbanking" | "card" | "cod";
  paymentStatus: string;
  totalPaise: number;
  gstPaise: number;
  shippingPaise: number;
  discountPaise: number;
  reservedUntil?: string | null;
}

function makeAttemptKey(): string {
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export default function CartCheckoutPage() {
  const {
    bagItems,
    cartSummary,
    cartError,
    clearCartError,
    refreshCart,
    applyCartCoupon,
    removeCartCoupon,
    updateBagQuantity,
    removeFromBag,
    clearBag,
    customerUser,
  } = useMotionContext();

  const [options, setOptions] = useState<CheckoutOptions>({
    codEnabled: true,
    codMaxOrderPaise: 1500000,
    codEligibleForPincode: true,
    freeShippingThresholdPaise: 499900,
    defaultShippingPaise: 14900,
    estimatedDays: null,
  });

  // Saved addresses for signed-in users
  const [fetchedAddresses, setFetchedAddresses] = useState<SavedCustomerAddress[]>([]);
  const savedAddresses = useMemo(
    () => (customerUser ? fetchedAddresses : []),
    [customerUser, fetchedAddresses]
  );
  const [selectedShippingId, setSelectedShippingId] = useState<string>("");
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [selectedBillingId, setSelectedBillingId] = useState<string>("");
  const [billingFullName, setBillingFullName] = useState("");
  const [billingPhone, setBillingPhone] = useState("");
  const [billingLine1, setBillingLine1] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingState, setBillingState] = useState("");
  const [billingPincode, setBillingPincode] = useState("");
  const [billingGstin, setBillingGstin] = useState("");

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  // Customer & Shipping Address
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [gstin, setGstin] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "upi" | "netbanking" | "card" | "cod"
  >("upi");

  const [confirmPriceChanges, setConfirmPriceChanges] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Stable per-attempt idempotency key so duplicate clicks never double-order
  const idempotencyKeyRef = useRef<string>("");

  const applyAddressToShippingFields = (addr: SavedCustomerAddress) => {
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setLine1(addr.line1);
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
    setGstin(addr.gstin || "");
  };

  useEffect(() => {
    if (!customerUser) {
      return;
    }

    let active = true;
    fetch("/api/customer/addresses")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        setEmail((prev) => prev || customerUser.email || "");
        setFullName((prev) => prev || customerUser.name || "");
        setPhone((prev) => prev || customerUser.phone || "");
        if (!Array.isArray(json?.addresses)) return;
        const list = json.addresses as SavedCustomerAddress[];
        setFetchedAddresses(list);
        const defShip = list.find((a) => a.isDefault) ?? list[0];
        if (defShip && !line1) {
          setSelectedShippingId(defShip.id);
          applyAddressToShippingFields(defShip);
        }
        const defBill = list.find((a) => a.isDefaultBilling) ?? defShip;
        if (defBill) setSelectedBillingId(defBill.id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerUser]);

  // Reset per-attempt idempotency key only when cart or checkout details change
  const itemsSignatureKey = useMemo(
    () =>
      bagItems
        .map((i) => `${getBagItemSignature(i)}x${i.quantity}`)
        .join("|"),
    [bagItems]
  );

  useEffect(() => {
    idempotencyKeyRef.current = makeAttemptKey();
  }, [
    itemsSignatureKey,
    pincode,
    paymentMethod,
    cartSummary?.couponCode,
    billingSameAsShipping,
  ]);

  const itemsTotalPaise = useMemo(() => {
    if (cartSummary) return cartSummary.subtotalPaise;
    return bagItems.reduce(
      (sum, item) =>
        sum + (item.unitPricePaise ?? item.price * 100) * item.quantity,
      0
    );
  }, [bagItems, cartSummary]);

  const discountPaise = cartSummary?.discountPaise ?? 0;
  const discountedTotalPaise = Math.max(0, itemsTotalPaise - discountPaise);
  const shippingPaise = useMemo(() => {
    if (cartSummary) return cartSummary.shippingPaise;
    if (bagItems.length === 0) return 0;
    return discountedTotalPaise >= options.freeShippingThresholdPaise
      ? 0
      : options.defaultShippingPaise;
  }, [
    bagItems.length,
    cartSummary,
    discountedTotalPaise,
    options.defaultShippingPaise,
    options.freeShippingThresholdPaise,
  ]);

  const grandTotalPaise = cartSummary?.totalPaise ?? discountedTotalPaise + shippingPaise;
  const remainingForFreeShip =
    cartSummary?.remainingForFreeShippingPaise ??
    Math.max(0, options.freeShippingThresholdPaise - discountedTotalPaise);
  const freeShipThresholdPaise =
    cartSummary?.freeShippingThresholdPaise ?? options.freeShippingThresholdPaise;

  useEffect(() => {
    const cleanPin = /^[1-9]\d{5}$/.test(pincode.trim()) ? pincode.trim() : "";
    fetch(
      `/api/checkout/options?pincode=${encodeURIComponent(
        cleanPin
      )}&subtotalPaise=${discountedTotalPaise}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setOptions(json);
      })
      .catch(() => {});
  }, [pincode, discountedTotalPaise]);

  useEffect(() => {
    if (
      !placedOrder ||
      placedOrder.status !== "pending_payment" ||
      !placedOrder.reservedUntil
    ) {
      return;
    }
    const targetMs = new Date(placedOrder.reservedUntil).getTime();
    const tick = () => {
      const diff = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    const initTimer = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(id);
    };
  }, [placedOrder]);

  const effectiveSecondsLeft =
    placedOrder?.status === "pending_payment" && placedOrder.reservedUntil
      ? secondsLeft
      : null;

  const codAllowedForOrder =
    options.codEnabled &&
    options.codEligibleForPincode &&
    (options.codMaxOrderPaise === 0 ||
      grandTotalPaise <= options.codMaxOrderPaise);

  const hasPriceChanges = (cartSummary?.priceChanges?.length ?? 0) > 0;
  const hasUnavailableItems = Boolean(cartSummary?.hasUnavailableItems);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || bagItems.length === 0) return;
    setCouponMsg(null);
    setCouponBusy(true);
    try {
      const result = await applyCartCoupon(couponInput.trim());
      if (!result.ok) {
        setCouponMsg(result.error || "Coupon not applicable.");
        return;
      }
      setCouponMsg(`Applied ${couponInput.trim().toUpperCase()}.`);
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRemoveCoupon = async () => {
    setCouponBusy(true);
    try {
      await removeCartCoupon();
      setCouponInput("");
      setCouponMsg(null);
    } finally {
      setCouponBusy(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bagItems.length === 0 || submitting || hasUnavailableItems) return;
    if (hasPriceChanges && !confirmPriceChanges) {
      setError(
        "Item prices updated since you added them. Please review the updated total and confirm to continue."
      );
      return;
    }

    setError(null);
    clearCartError();
    setSubmitting(true);

    const attemptKey = idempotencyKeyRef.current || makeAttemptKey();
    idempotencyKeyRef.current = attemptKey;

    try {
      const useSavedShipping =
        Boolean(selectedShippingId) &&
        savedAddresses.some(
          (a) =>
            a.id === selectedShippingId &&
            a.fullName === fullName &&
            a.line1 === line1 &&
            a.pincode === pincode
        );

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: attemptKey,
          customerName: fullName,
          customerEmail: email,
          customerPhone: phone,
          paymentMethod,
          couponCode: cartSummary?.couponCode ?? undefined,
          expectedTotalPaise: grandTotalPaise,
          confirmPriceChanges,
          ...(useSavedShipping
            ? { shippingAddressId: selectedShippingId }
            : {
                shippingAddress: {
                  fullName,
                  phone,
                  line1,
                  city,
                  state: stateName,
                  pincode,
                  gstin: gstin.trim() || undefined,
                },
              }),
          billingSameAsShipping,
          ...(!billingSameAsShipping
            ? selectedBillingId &&
              savedAddresses.some(
                (a) =>
                  a.id === selectedBillingId &&
                  a.line1 === billingLine1 &&
                  a.pincode === billingPincode
              )
              ? { billingAddressId: selectedBillingId }
              : {
                  billingAddress: {
                    fullName: billingFullName,
                    phone: billingPhone,
                    line1: billingLine1,
                    city: billingCity,
                    state: billingState,
                    pincode: billingPincode,
                    gstin: billingGstin.trim() || undefined,
                  },
                }
            : {}),
          items: bagItems.map((i) => ({
            sku: i.sku,
            slug: i.slug,
            colour: i.colour,
            size: i.size,
            quantity: i.quantity,
            ...(typeof i.unitPriceSnapshotPaise === "number"
              ? { unitPriceSnapshotPaise: i.unitPriceSnapshotPaise }
              : {}),
            ...(i.stringing
              ? {
                  stringing: {
                    mode: i.stringing.mode,
                    stringSlug: i.stringing.stringSlug,
                    ...(typeof i.stringing.tensionLbs === "number"
                      ? { tensionLbs: i.stringing.tensionLbs }
                      : {}),
                  },
                }
              : {}),
            ...(i.kitContext ? { kitContext: i.kitContext } : {}),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.code === "PRICE_CHANGED") {
          setConfirmPriceChanges(false);
          await refreshCart(pincode.trim() || undefined);
        }
        setError(json.error || "Checkout failed.");
        return;
      }
      setPlacedOrder(json.order);
      if (paymentMethod === "cod") {
        clearBag();
      }
    } catch {
      setError("Network error during checkout. Your cart has been preserved.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGatewaySimulate = async (
    event: "payment.captured" | "payment.failed"
  ) => {
    if (!placedOrder) return;
    setGatewayBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/webhooks/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-feathers-sandbox": "1",
        },
        body: JSON.stringify({
          event,
          orderNumber: placedOrder.orderNumber,
          paymentId: `pay_${placedOrder.paymentMethod}_${Date.now()}`,
          amountPaise: placedOrder.totalPaise,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gateway webhook failed.");
        return;
      }
      setPlacedOrder(json.order);
      if (event === "payment.captured") {
        clearBag();
      }
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleRetryPaymentIntent = async () => {
    if (!placedOrder || gatewayBusy) return;
    setGatewayBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: placedOrder.orderNumber,
          contact: email.trim() || undefined,
          idempotencyKey: `retry_${placedOrder.orderNumber}_${Date.now()}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to restart payment for this order.");
        return;
      }
      setPlacedOrder((prev) =>
        prev
          ? {
              ...prev,
              status: "pending_payment",
              paymentStatus: "pending",
              reservedUntil: json.intent?.expiresAt ?? prev.reservedUntil,
            }
          : prev
      );
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleCancelCheckout = async () => {
    if (!placedOrder || cancelling) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: placedOrder.orderNumber,
          checkoutRef: placedOrder.checkoutRef ?? undefined,
          customerEmail: email.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not cancel pending checkout.");
        return;
      }
      setPlacedOrder(null);
      idempotencyKeyRef.current = makeAttemptKey();
      await refreshCart(pincode.trim() || undefined);
    } finally {
      setCancelling(false);
    }
  };

  const countdownLabel =
    effectiveSecondsLeft !== null
      ? `${String(Math.floor(effectiveSecondsLeft / 60)).padStart(2, "0")}:${String(
          effectiveSecondsLeft % 60
        ).padStart(2, "0")}`
      : null;

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <div className="site-container">
        <div className="border-b border-black pb-6 mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="type-label block mb-2">
              CHECKOUT · SERVER-VERIFIED PRICING &amp; GST
            </span>
            <h1 className="type-display uppercase">YOUR BAG</h1>
          </div>
          <TransitionLink href="/search" className="type-label link-underline">
            Continue Shopping →
          </TransitionLink>
        </div>

        {/* Order Confirmation / Gateway Authorization State */}
        {placedOrder ? (
          <div className="max-w-2xl mx-auto border border-black p-8 space-y-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6" />
              <div>
                <span className="type-label block">
                  ORDER {placedOrder.orderNumber}
                </span>
                <h2 className="type-heading text-[28px]">
                  {placedOrder.status === "paid"
                    ? "Payment Confirmed"
                    : placedOrder.status === "payment_failed"
                    ? "Payment Failed — Stock Released"
                    : placedOrder.paymentMethod === "cod"
                    ? "COD Order Placed"
                    : "Complete Online Payment"}
                </h2>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="bg-black text-white px-4 py-3 text-xs font-mono"
              >
                {error}
              </div>
            )}

            <div className="border border-black/20 p-4 text-sm font-mono space-y-1.5">
              <div className="flex justify-between">
                <span>Order Status</span>
                <span className="uppercase">
                  {placedOrder.status.replace("_", " ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Payment Method</span>
                <span className="uppercase">
                  {placedOrder.paymentMethod} ({placedOrder.paymentStatus})
                </span>
              </div>
              <div className="flex justify-between">
                <span>Included GST</span>
                <span>{formatINR(Math.round(placedOrder.gstPaise / 100))}</span>
              </div>
              <div className="flex justify-between font-semibold pt-2 border-t border-black/15">
                <span>Total Amount</span>
                <span>{formatINR(Math.round(placedOrder.totalPaise / 100))}</span>
              </div>
            </div>

            {placedOrder.status === "pending_payment" &&
              placedOrder.paymentMethod !== "cod" && (
                <div className="border border-black p-5 space-y-4 bg-black/[0.02]">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs uppercase">
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4" />
                      Stock Reservation Hold
                    </span>
                    {countdownLabel && (
                      <span>
                        {effectiveSecondsLeft === 0
                          ? "Reservation Expired"
                          : `Expires in ${countdownLabel}`}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-black/75">
                    Your gear is reserved for 15 minutes while payment is authorized.
                    Your bag stays intact until payment succeeds.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {process.env.NODE_ENV !== "production" && (
                      <>
                        <button
                          type="button"
                          disabled={gatewayBusy || effectiveSecondsLeft === 0}
                          onClick={() => handleGatewaySimulate("payment.captured")}
                          className="btn-solid-black px-6 py-3 type-label"
                        >
                          {gatewayBusy ? "Verifying..." : "Authorize & Capture Payment"}
                        </button>
                        <button
                          type="button"
                          disabled={gatewayBusy}
                          onClick={() => handleGatewaySimulate("payment.failed")}
                          className="px-6 py-3 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
                        >
                          Simulate Failed Payment
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={handleCancelCheckout}
                      className="px-5 py-3 rounded-full border border-black/30 type-label hover:border-black transition-colors"
                    >
                      {cancelling ? "Releasing..." : "Cancel & Return to Bag"}
                    </button>
                  </div>
                </div>
              )}

            {placedOrder.status === "payment_failed" && (
              <div className="border border-black/30 p-4 text-xs font-mono space-y-3">
                <p>
                  Payment did not complete. Your stock reservation and coupon were
                  released, and your bag items are still preserved.
                </p>
                <div className="flex flex-wrap gap-3">
                  {process.env.NODE_ENV !== "production" && (
                    <button
                      type="button"
                      disabled={gatewayBusy}
                      onClick={handleRetryPaymentIntent}
                      className="btn-solid-black px-5 py-2.5 type-label"
                    >
                      {gatewayBusy ? "Preparing Retry..." : "Retry Payment Attempt"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedOrder(null);
                      idempotencyKeyRef.current = makeAttemptKey();
                      void refreshCart(pincode.trim() || undefined);
                    }}
                    className="px-5 py-2.5 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
                  >
                    Return to Bag
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-2">
              <TransitionLink
                href={`/account?order=${encodeURIComponent(
                  placedOrder.orderNumber
                )}&contact=${encodeURIComponent(email)}`}
                className="btn-solid-black px-6 py-3 type-label"
              >
                Track Order &amp; Invoice
              </TransitionLink>
              <TransitionLink
                href="/"
                className="px-6 py-3 rounded-full border border-black type-label"
              >
                Back to Storefront
              </TransitionLink>
            </div>
          </div>
        ) : bagItems.length === 0 ? (
          <div className="border border-black rounded-[28px] p-12 text-center space-y-4">
            <p className="type-heading text-[28px]">YOUR BAG IS EMPTY</p>
            <p className="type-body text-black/70">
              Explore tournament rackets, court footwear, and bags.
            </p>
            <TransitionLink
              href="/search"
              className="btn-solid-black px-7 py-3.5 type-label inline-flex"
            >
              Browse Catalogue
            </TransitionLink>
          </div>
        ) : (
          <div className="grid grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left Bag Items & Coupon */}
            <div className="col-span-12 lg:col-span-7 space-y-6">
              {cartError && (
                <div
                  role="alert"
                  className="border border-black bg-black text-white px-4 py-3 text-xs font-mono flex items-center justify-between gap-3"
                >
                  <span>{cartError}</span>
                  <button
                    type="button"
                    onClick={clearCartError}
                    className="underline uppercase"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {hasUnavailableItems && (
                <div
                  role="alert"
                  className="border border-black p-4 text-xs font-mono space-y-1 bg-black/[0.03]"
                >
                  <div className="flex items-center gap-2 font-semibold uppercase">
                    <AlertTriangle className="w-4 h-4" />
                    Action Required: Item Availability Changed
                  </div>
                  {(cartSummary?.warnings ?? []).map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                </div>
              )}

              {hasPriceChanges && (
                <div className="border border-black p-4 text-xs font-mono space-y-2 bg-black/[0.02]">
                  <p className="font-semibold uppercase">
                    Prices Updated Since You Added Items
                  </p>
                  {(cartSummary?.priceChanges ?? []).map((pc) => (
                    <p key={pc.sku}>
                      {pc.productName}:{" "}
                      {formatINR(Math.round(pc.previousUnitPricePaise / 100))} →{" "}
                      {formatINR(Math.round(pc.currentUnitPricePaise / 100))}
                    </p>
                  ))}
                  <label className="inline-flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      checked={confirmPriceChanges}
                      onChange={(e) => setConfirmPriceChanges(e.target.checked)}
                    />
                    <span>I confirm the updated live pricing and total</span>
                  </label>
                </div>
              )}

              {/* Free shipping bar */}
              <div className="border border-black p-4 text-xs font-mono">
                {remainingForFreeShip === 0 ? (
                  <span>FREE INSURED COURT SHIPPING UNLOCKED</span>
                ) : (
                  <span>
                    ADD {formatINR(Math.round(remainingForFreeShip / 100))} MORE FOR
                    FREE SHIPPING (ORDERS{" "}
                    {formatINR(Math.round(freeShipThresholdPaise / 100))}+)
                  </span>
                )}
              </div>

              <div className="divide-y divide-black/15 border border-black/15 rounded-2xl overflow-hidden bg-white">
                {bagItems.map((item, idx) => {
                  const unitInr = Math.round(
                    (item.unitPricePaise ?? item.price * 100) / 100
                  );
                  return (
                    <div
                      key={getBagItemSignature(item)}
                      className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.image && (
                          <TransitionLink
                            href={`/products/${item.slug}`}
                            className="w-12 h-14 rounded-lg bg-[#F5F6F8] border border-black/10 p-1.5 flex items-center justify-center shrink-0 overflow-hidden"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.image}
                              alt={item.name}
                              className="max-h-[84%] max-w-[84%] object-contain"
                            />
                          </TransitionLink>
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <span className="type-label text-black/60 block">
                            {item.brand} {item.sku ? `· ${item.sku}` : ""}
                          </span>
                          <h2 className="font-semibold text-[15px] sm:text-base truncate">
                            {item.name}
                          </h2>
                          <p className="text-xs font-mono text-black/70">
                            {item.colour} · {item.size} · {formatINR(unitInr)} each
                          </p>
                          {item.kitContext?.slot && (
                            <p className="text-[11px] font-mono text-black/70">
                              Court Kit Slot: {item.kitContext.slot}
                            </p>
                          )}
                          {item.issue && (
                            <p className="text-[11px] font-mono text-red-700">
                              {item.issue}
                            </p>
                          )}
                          {item.stringing && item.stringing.mode === "custom" && (
                            <p className="text-[11px] font-mono text-black/80 bg-black/[0.04] inline-block px-2.5 py-1 border border-black/15 mt-1">
                              Custom Stringing:{" "}
                              {item.stringing.stringName ?? "String"}
                              {item.stringing.tensionLbs
                                ? ` · ${item.stringing.tensionLbs} lbs`
                                : ""}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="flex items-center border border-black rounded-full px-3 py-1.5 gap-3">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              updateBagQuantity(idx, item.quantity - 1)
                            }
                          >
                            <Minus size={13} />
                          </button>
                          <span className="font-mono text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                              updateBagQuantity(idx, item.quantity + 1)
                            }
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <span className="font-mono font-semibold tabular-nums min-w-[80px] text-right">
                          {formatINR(unitInr * item.quantity)}
                        </span>

                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeFromBag(idx)}
                          className="p-2 border border-black/25 hover:border-black"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coupon Box */}
              <div className="border border-black p-5 space-y-2">
                <span className="type-label block">
                  Apply Offer Code (Try WELCOME10 or COURT500)
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="ENTER COUPON CODE"
                    className="flex-1 border border-black px-3.5 py-2 text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    disabled={couponBusy}
                    onClick={handleApplyCoupon}
                    className="px-5 py-2 bg-black text-white type-label"
                  >
                    {couponBusy ? "..." : "Apply"}
                  </button>
                  {cartSummary?.couponCode && (
                    <button
                      type="button"
                      disabled={couponBusy}
                      onClick={handleRemoveCoupon}
                      className="px-4 py-2 border border-black type-label"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {(couponMsg || cartSummary?.couponError) && (
                  <p className="text-xs font-mono text-black/80">
                    {cartSummary?.couponError || couponMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Right Address & Payment Form */}
            <form
              onSubmit={handlePlaceOrder}
              className="col-span-12 lg:col-span-5 border border-black p-6 space-y-5"
            >
              <h2 className="font-mono text-xs uppercase tracking-[0.12em] font-semibold pb-3 border-b border-black">
                Shipping, GST &amp; Payment
              </h2>

              {error && (
                <div
                  role="alert"
                  className="bg-black text-white px-4 py-3 text-xs font-mono"
                >
                  {error}
                </div>
              )}

              {savedAddresses.length > 0 && (
                <div className="space-y-1.5 text-xs font-mono">
                  <label className="type-label block">Saved Shipping Address</label>
                  <select
                    value={selectedShippingId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedShippingId(id);
                      const found = savedAddresses.find((a) => a.id === id);
                      if (found) applyAddressToShippingFields(found);
                    }}
                    className="w-full border border-black px-3 py-2 bg-white"
                  >
                    {savedAddresses.map((addr) => (
                      <option key={addr.id} value={addr.id}>
                        {addr.label} · {addr.fullName} ({addr.pincode})
                        {addr.isDefault ? " [Default]" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-3 text-sm">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full border border-black px-3.5 py-2.5"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email for Invoice *"
                    className="w-full border border-black px-3.5 py-2.5"
                  />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone (+91) *"
                    className="w-full border border-black px-3.5 py-2.5 font-mono"
                  />
                </div>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="Street Address / Flat / Building *"
                  className="w-full border border-black px-3.5 py-2.5"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City *"
                    className="w-full border border-black px-3.5 py-2.5"
                  />
                  <input
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State *"
                    className="w-full border border-black px-3.5 py-2.5"
                  />
                  <input
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) =>
                      setPincode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="PIN *"
                    className="w-full border border-black px-3.5 py-2.5 font-mono"
                  />
                </div>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="Optional Business GSTIN (for B2B Tax Invoice)"
                  className="w-full border border-black/40 px-3.5 py-2 font-mono text-xs"
                />

                <label className="inline-flex items-center gap-2 text-xs font-mono pt-1">
                  <input
                    type="checkbox"
                    checked={billingSameAsShipping}
                    onChange={(e) => setBillingSameAsShipping(e.target.checked)}
                  />
                  <span>Billing address same as shipping</span>
                </label>

                {!billingSameAsShipping && (
                  <div className="border border-black/25 p-3.5 space-y-2.5">
                    <span className="type-label block">Billing Address</span>
                    {savedAddresses.length > 0 && (
                      <select
                        value={selectedBillingId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setSelectedBillingId(id);
                          const found = savedAddresses.find((a) => a.id === id);
                          if (found) {
                            setBillingFullName(found.fullName);
                            setBillingPhone(found.phone);
                            setBillingLine1(found.line1);
                            setBillingCity(found.city);
                            setBillingState(found.state);
                            setBillingPincode(found.pincode);
                            setBillingGstin(found.gstin || "");
                          }
                        }}
                        className="w-full border border-black/40 px-3 py-2 text-xs font-mono bg-white"
                      >
                        <option value="">Enter billing address below...</option>
                        {savedAddresses.map((addr) => (
                          <option key={addr.id} value={addr.id}>
                            {addr.label} · {addr.fullName} ({addr.pincode})
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      required={!billingSameAsShipping}
                      value={billingFullName}
                      onChange={(e) => setBillingFullName(e.target.value)}
                      placeholder="Billing Name *"
                      className="w-full border border-black/40 px-3 py-2 text-xs"
                    />
                    <input
                      required={!billingSameAsShipping}
                      value={billingPhone}
                      onChange={(e) => setBillingPhone(e.target.value)}
                      placeholder="Billing Phone *"
                      className="w-full border border-black/40 px-3 py-2 text-xs font-mono"
                    />
                    <input
                      required={!billingSameAsShipping}
                      value={billingLine1}
                      onChange={(e) => setBillingLine1(e.target.value)}
                      placeholder="Billing Street Address *"
                      className="w-full border border-black/40 px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        required={!billingSameAsShipping}
                        value={billingCity}
                        onChange={(e) => setBillingCity(e.target.value)}
                        placeholder="City *"
                        className="w-full border border-black/40 px-3 py-2 text-xs"
                      />
                      <input
                        required={!billingSameAsShipping}
                        value={billingState}
                        onChange={(e) => setBillingState(e.target.value)}
                        placeholder="State *"
                        className="w-full border border-black/40 px-3 py-2 text-xs"
                      />
                      <input
                        required={!billingSameAsShipping}
                        maxLength={6}
                        value={billingPincode}
                        onChange={(e) =>
                          setBillingPincode(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="PIN *"
                        className="w-full border border-black/40 px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Methods */}
              <div className="space-y-2">
                <span className="type-label block">Payment Method</span>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  {(["upi", "netbanking", "card", "cod"] as const).map((m) => {
                    const disabled = m === "cod" && !codAllowedForOrder;
                    return (
                      <button
                        key={m}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPaymentMethod(m)}
                        className={`py-2.5 px-3 border uppercase text-left transition-colors ${
                          disabled
                            ? "border-black/20 text-black/35 cursor-not-allowed"
                            : paymentMethod === m
                            ? "bg-black text-white border-black"
                            : "bg-white text-black border-black"
                        }`}
                      >
                        {m === "upi"
                          ? "UPI Instant"
                          : m === "netbanking"
                          ? "Net Banking"
                          : m === "card"
                          ? "Card"
                          : disabled
                          ? "COD Unavailable"
                          : "Cash on Delivery"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order Totals */}
              <div className="border-t border-black pt-4 space-y-1.5 text-xs font-mono">
                <div className="flex justify-between">
                  <span>Items Total (Incl. GST)</span>
                  <span>{formatINR(Math.round(itemsTotalPaise / 100))}</span>
                </div>
                {(cartSummary?.mrpSavingsPaise ?? 0) > 0 && (
                  <div className="flex justify-between text-black/70">
                    <span>MRP Savings</span>
                    <span>
                      -
                      {formatINR(
                        Math.round((cartSummary?.mrpSavingsPaise ?? 0) / 100)
                      )}
                    </span>
                  </div>
                )}
                {discountPaise > 0 && (
                  <div className="flex justify-between">
                    <span>Coupon ({cartSummary?.couponCode})</span>
                    <span>-{formatINR(Math.round(discountPaise / 100))}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>
                    Shipping
                    {options.estimatedDays ? ` (${options.estimatedDays} days)` : ""}
                  </span>
                  <span>
                    {shippingPaise === 0
                      ? "FREE"
                      : formatINR(Math.round(shippingPaise / 100))}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-sm pt-2 border-t border-black/20">
                  <span>Payable Total</span>
                  <span>{formatINR(Math.round(grandTotalPaise / 100))}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || hasUnavailableItems}
                className="w-full btn-solid-black py-3.5 type-label disabled:opacity-50"
              >
                {submitting
                  ? "Reserving Stock..."
                  : hasUnavailableItems
                  ? "Resolve Unavailable Items"
                  : paymentMethod === "cod"
                  ? "Place COD Order"
                  : "Proceed to Pay"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
