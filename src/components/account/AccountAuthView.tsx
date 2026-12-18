"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Heart,
  Info,
  Loader2,
  PackageSearch,
} from "lucide-react";
import {
  OrderTrackingView,
  type CustomerOrderDetail,
} from "@/components/account/OrderTrackingView";

interface AccountAuthViewProps {
  authMode: "login" | "register";
  onChangeAuthMode: (mode: "login" | "register") => void;
  authName: string;
  onChangeAuthName: (v: string) => void;
  authEmail: string;
  onChangeAuthEmail: (v: string) => void;
  authPhone: string;
  onChangeAuthPhone: (v: string) => void;
  authPassword: string;
  onChangeAuthPassword: (v: string) => void;
  authError: string | null;
  authBusy: boolean;
  onSubmitAuth: (e: React.FormEvent) => void;
  wishlistCount: number;
  lookupOrderNumber: string;
  onChangeLookupOrderNumber: (v: string) => void;
  lookupContact: string;
  onChangeLookupContact: (v: string) => void;
  trackedOrder: CustomerOrderDetail | null;
  trackError: string | null;
  trackLoading: boolean;
  onSubmitLookup: (e: React.FormEvent) => void;
}

export function AccountAuthView({
  authMode,
  onChangeAuthMode,
  authName,
  onChangeAuthName,
  authEmail,
  onChangeAuthEmail,
  authPhone,
  onChangeAuthPhone,
  authPassword,
  onChangeAuthPassword,
  authError,
  authBusy,
  onSubmitAuth,
  wishlistCount,
  lookupOrderNumber,
  onChangeLookupOrderNumber,
  lookupContact,
  onChangeLookupContact,
  trackedOrder,
  trackError,
  trackLoading,
  onSubmitLookup,
}: AccountAuthViewProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lookupErrors, setLookupErrors] = useState<Record<string, string>>({});

  const handleValidatedLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (lookupOrderNumber.trim().length < 4) {
      errs.orderNumber = "Enter your order reference (e.g. FB-2026-0001).";
    }
    const contact = lookupContact.trim();
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const digits = contact.replace(/\D/g, "");
    const looksLikePhone = digits.length >= 8;
    if (!contact) {
      errs.contact = "Enter the email address or phone number used at checkout.";
    } else if (!looksLikeEmail && !looksLikePhone) {
      errs.contact = "Enter a valid email address or mobile number.";
    }
    if (Object.keys(errs).length > 0) {
      setLookupErrors(errs);
      return;
    }
    setLookupErrors({});
    onSubmitLookup(e);
  };

  const handleValidatedAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (authMode === "register" && authName.trim().length < 2) {
      errs.name = "Enter your full name (at least 2 characters).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (authMode === "register" && authPhone.trim()) {
      const digits = authPhone.replace(/\D/g, "");
      if (digits.length < 8) {
        errs.phone = "Enter a valid mobile number or leave it blank.";
      }
    }
    if (authMode === "register" && authPassword.length < 8) {
      errs.password = "Password must be at least 8 characters.";
    } else if (authMode === "login" && authPassword.length === 0) {
      errs.password = "Enter your password.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    onSubmitAuth(e);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Customer Sign In / Create Account Card */}
      <section
        aria-label="Customer authentication"
        className="lg:col-span-6 rounded-2xl border border-[#111C28]/12 bg-white p-6 sm:p-8 space-y-6"
      >
        <div
          role="tablist"
          aria-label="Account sign in or registration"
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F7F8FA] p-1 border border-[#111C28]/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "login"}
            onClick={() => {
              onChangeAuthMode("login");
              setFieldErrors({});
              setShowForgotHelp(false);
            }}
            className={`min-h-[42px] rounded-lg text-[13.5px] font-semibold transition-colors cursor-pointer ${
              authMode === "login"
                ? "bg-[#162332] text-white shadow-xs"
                : "text-[#475569] hover:text-[#111C28]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "register"}
            onClick={() => {
              onChangeAuthMode("register");
              setFieldErrors({});
              setShowForgotHelp(false);
            }}
            className={`min-h-[42px] rounded-lg text-[13.5px] font-semibold transition-colors cursor-pointer ${
              authMode === "register"
                ? "bg-[#162332] text-white shadow-xs"
                : "text-[#475569] hover:text-[#111C28]"
            }`}
          >
            Create account
          </button>
        </div>

        <div className="space-y-1">
          <h2
            className="text-[20px] font-bold tracking-[-0.015em] text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            {authMode === "login"
              ? "Sign in to your account"
              : "Create your FEATHERS account"}
          </h2>
          <p className="text-[13.5px] text-[#475569]">
            {authMode === "login"
              ? "Access your orders, saved delivery addresses, wishlist and profile settings."
              : "Save your delivery addresses, track orders and sync your wishlist across devices."}
          </p>
        </div>

        {wishlistCount > 0 && (
          <div className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] px-4 py-3 flex items-center gap-2.5 text-[12.5px] text-[#111C28]">
            <Heart size={15} className="text-[#162332] shrink-0" />
            <span>
              {authMode === "login"
                ? `Your ${wishlistCount} saved wishlist ${
                    wishlistCount === 1 ? "item" : "items"
                  } will sync automatically when you sign in.`
                : `Your ${wishlistCount} saved wishlist ${
                    wishlistCount === 1 ? "item" : "items"
                  } will be saved to your new account when you register.`}
            </span>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-[13px] font-medium text-red-800"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <form
          onSubmit={handleValidatedAuthSubmit}
          noValidate
          className="space-y-4"
        >
          {authMode === "register" && (
            <div className="space-y-1.5">
              <label
                htmlFor="cust-name"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Full name <span className="text-red-700">*</span>
              </label>
              <input
                id="cust-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "auth-err-name" : undefined}
                value={authName}
                onChange={(e) => {
                  onChangeAuthName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((p) => ({ ...p, name: "" }));
                  }
                }}
                placeholder="e.g. Aarav Sharma"
                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none ${
                  fieldErrors.name
                    ? "border-red-500 focus:border-red-600"
                    : "border-[#111C28]/20 focus:border-[#162332]"
                }`}
              />
              {fieldErrors.name && (
                <p id="auth-err-name" className="text-[12px] text-red-700">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="cust-email"
              className="block text-[13px] font-medium text-[#111C28]"
            >
              Email address <span className="text-red-700">*</span>
            </label>
            <input
              id="cust-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? "auth-err-email" : undefined
              }
              value={authEmail}
              onChange={(e) => {
                onChangeAuthEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((p) => ({ ...p, email: "" }));
                }
              }}
              placeholder="you@example.com"
              className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none ${
                fieldErrors.email
                  ? "border-red-500 focus:border-red-600"
                  : "border-[#111C28]/20 focus:border-[#162332]"
              }`}
            />
            {fieldErrors.email && (
              <p id="auth-err-email" className="text-[12px] text-red-700">
                {fieldErrors.email}
              </p>
            )}
          </div>

          {authMode === "register" && (
            <div className="space-y-1.5">
              <label
                htmlFor="cust-phone"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Mobile number (optional)
              </label>
              <input
                id="cust-phone"
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={
                  fieldErrors.phone ? "auth-err-phone" : undefined
                }
                value={authPhone}
                onChange={(e) => {
                  onChangeAuthPhone(e.target.value);
                  if (fieldErrors.phone) {
                    setFieldErrors((p) => ({ ...p, phone: "" }));
                  }
                }}
                placeholder="+91 98XXXXXXXX"
                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none ${
                  fieldErrors.phone
                    ? "border-red-500 focus:border-red-600"
                    : "border-[#111C28]/20 focus:border-[#162332]"
                }`}
              />
              {fieldErrors.phone && (
                <p id="auth-err-phone" className="text-[12px] text-red-700">
                  {fieldErrors.phone}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cust-password"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Password{" "}
                {authMode === "register" ? (
                  <span className="text-[#64748B] font-normal">
                    (minimum 8 characters)
                  </span>
                ) : (
                  <span className="text-red-700">*</span>
                )}
              </label>
              {authMode === "login" && (
                <button
                  type="button"
                  onClick={() => setShowForgotHelp((v) => !v)}
                  className="text-[12px] font-medium text-[#162332] hover:underline underline-offset-2 cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>

            <div
              className={`flex items-center h-11 rounded-xl border bg-white overflow-hidden focus-within:border-[#162332] ${
                fieldErrors.password
                  ? "border-red-500 focus-within:border-red-600"
                  : "border-[#111C28]/20"
              }`}
            >
              <input
                id="cust-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  authMode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={authMode === "register" ? 8 : 1}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? "auth-err-password" : undefined
                }
                value={authPassword}
                onChange={(e) => {
                  onChangeAuthPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((p) => ({ ...p, password: "" }));
                  }
                }}
                placeholder="Enter password"
                className="w-full h-full px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="h-full px-3.5 text-[#475569] hover:text-[#111C28] inline-flex items-center justify-center cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="auth-err-password" className="text-[12px] text-red-700">
                {fieldErrors.password}
              </p>
            )}

            {authMode === "login" && showForgotHelp && (
              <div className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] p-3.5 text-[12.5px] text-[#475569] flex items-start gap-2.5">
                <Info
                  size={15}
                  className="text-[#162332] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium text-[#111C28]">
                    Automated password reset links are not yet enabled.
                  </p>
                  <p>
                    Please contact customer support at{" "}
                    <a
                      href="mailto:support@feathersbadminton.in"
                      className="font-semibold text-[#162332] underline underline-offset-2"
                    >
                      support@feathersbadminton.in
                    </a>{" "}
                    or visit{" "}
                    <Link
                      href="/policies/contact"
                      className="font-semibold text-[#162332] underline underline-offset-2"
                    >
                      Contact support
                    </Link>{" "}
                    for account recovery assistance.
                  </p>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={authBusy}
            className="w-full min-h-[46px] h-11 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {authBusy ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>
                  {authMode === "login"
                    ? "Signing in..."
                    : "Creating account..."}
                </span>
              </>
            ) : authMode === "login" ? (
              <span>Sign in</span>
            ) : (
              <span>Create account</span>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2 text-[12px] text-[#475569]">
            <Link
              href="/policies/terms"
              className="font-semibold text-[#162332] hover:underline underline-offset-2"
            >
              Terms of Service
            </Link>
            <span>·</span>
            <Link
              href="/policies/privacy"
              className="font-semibold text-[#162332] hover:underline underline-offset-2"
            >
              Privacy Policy
            </Link>
          </div>
        </form>
      </section>

      {/* Right: Guest Order Lookup */}
      <section
        aria-label="Guest order lookup"
        className="lg:col-span-6 space-y-6"
      >
        <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#111C28]/10 flex items-center justify-center text-[#162332] shrink-0">
              <PackageSearch size={18} />
            </div>
            <div>
              <h2
                className="text-[19px] font-bold text-[#111C28]"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                Track a guest order
              </h2>
              <p className="text-[13px] text-[#475569] mt-0.5">
                Enter your order reference and the email or phone number used at
                checkout.
              </p>
            </div>
          </div>

          <form onSubmit={handleValidatedLookupSubmit} noValidate className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="guest-order-number"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Order reference <span className="text-red-700">*</span>
              </label>
              <input
                id="guest-order-number"
                required
                aria-invalid={Boolean(lookupErrors.orderNumber)}
                aria-describedby={
                  lookupErrors.orderNumber ? "lookup-err-order" : undefined
                }
                value={lookupOrderNumber}
                onChange={(e) => {
                  onChangeLookupOrderNumber(e.target.value);
                  if (lookupErrors.orderNumber) {
                    setLookupErrors((p) => ({ ...p, orderNumber: "" }));
                  }
                }}
                placeholder="e.g. FB-2026-0001"
                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] uppercase placeholder:normal-case placeholder:text-[#94A3B8] focus:outline-none ${
                  lookupErrors.orderNumber
                    ? "border-red-500 focus:border-red-600"
                    : "border-[#111C28]/20 focus:border-[#162332]"
                }`}
              />
              {lookupErrors.orderNumber && (
                <p id="lookup-err-order" className="text-[12px] text-red-700">
                  {lookupErrors.orderNumber}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="guest-order-contact"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Email address or phone number <span className="text-red-700">*</span>
              </label>
              <input
                id="guest-order-contact"
                required
                aria-invalid={Boolean(lookupErrors.contact)}
                aria-describedby={
                  lookupErrors.contact ? "lookup-err-contact" : undefined
                }
                value={lookupContact}
                onChange={(e) => {
                  onChangeLookupContact(e.target.value);
                  if (lookupErrors.contact) {
                    setLookupErrors((p) => ({ ...p, contact: "" }));
                  }
                }}
                placeholder="you@example.com or 10-digit mobile"
                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none ${
                  lookupErrors.contact
                    ? "border-red-500 focus:border-red-600"
                    : "border-[#111C28]/20 focus:border-[#162332]"
                }`}
              />
              {lookupErrors.contact && (
                <p id="lookup-err-contact" className="text-[12px] text-red-700">
                  {lookupErrors.contact}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={trackLoading}
              className="w-full min-h-[44px] h-11 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {trackLoading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Checking order...</span>
                </>
              ) : (
                <span>Track order</span>
              )}
            </button>
          </form>

          {trackError && (
            <p
              role="alert"
              className="text-[12.5px] font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
            >
              {trackError}
            </p>
          )}
        </div>

        {trackedOrder && (
          <OrderTrackingView
            order={trackedOrder}
          />
        )}
      </section>
    </div>
  );
}
