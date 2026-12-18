"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Bell,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";

export interface NotificationPrefsState {
  orderStatusUpdates: boolean;
  backInStockAlerts: boolean;
  wishlistAvailabilityAlerts: boolean;
  priceDropAlerts: boolean;
}

interface AccountSecurityPanelProps {
  notifPrefs: NotificationPrefsState;
  onToggleNotifPref: (key: keyof NotificationPrefsState) => Promise<void>;
  notifFeedback: string | null;
  onSignOut: () => void;
}

export function AccountSecurityPanel({
  notifPrefs,
  onToggleNotifPref,
  notifFeedback,
  onSignOut,
}: AccountSecurityPanelProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const errs: Record<string, string> = {};
    if (!currentPassword) {
      errs.currentPassword = "Enter your current password.";
    }
    if (newPassword.length < 8) {
      errs.newPassword = "New password must be at least 8 characters.";
    }
    if (!confirmPassword || newPassword !== confirmPassword) {
      errs.confirmPassword = "New password and confirmation do not match.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    setBusy(true);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg("Your password has been updated.");
    } catch {
      setError("Network error while updating password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Password Update */}
      <section
        aria-label="Password settings"
        className="rounded-2xl border border-[#111C28]/12 bg-white p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F7F8FA] border border-[#111C28]/10 flex items-center justify-center text-[#162332] shrink-0">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h2
              className="text-[20px] font-bold text-[#111C28]"
              style={{
                fontFamily:
                  'var(--font-inter-tight), "Inter Tight", sans-serif',
              }}
            >
              Account security
            </h2>
            <p className="text-[13.5px] text-[#475569] mt-0.5">
              Update your account password to keep your orders and addresses
              secure.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-[13px] font-medium text-red-800"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2 text-[13px] font-medium text-emerald-800"
          >
            <Check size={15} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form
          onSubmit={handlePasswordSubmit}
          noValidate
          className="space-y-4 max-w-xl"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="sec-current-pw"
              className="block text-[13px] font-medium text-[#111C28]"
            >
              Current password
            </label>
            <div
              className={`flex items-center h-11 rounded-xl border bg-white overflow-hidden focus-within:border-[#162332] ${
                fieldErrors.currentPassword
                  ? "border-red-500 focus-within:border-red-600"
                  : "border-[#111C28]/20"
              }`}
            >
              <input
                id="sec-current-pw"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                required
                aria-invalid={Boolean(fieldErrors.currentPassword)}
                aria-describedby={
                  fieldErrors.currentPassword ? "sec-err-current" : undefined
                }
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (fieldErrors.currentPassword) {
                    setFieldErrors((p) => ({ ...p, currentPassword: "" }));
                  }
                }}
                className="w-full h-full px-3.5 text-[14px] text-[#111C28] focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={
                  showCurrent ? "Hide current password" : "Show current password"
                }
                className="h-full px-3.5 text-[#475569] hover:text-[#111C28] cursor-pointer"
              >
                {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {fieldErrors.currentPassword && (
              <p id="sec-err-current" className="text-[12px] text-red-700">
                {fieldErrors.currentPassword}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sec-new-pw"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                New password (min 8 chars)
              </label>
              <div
                className={`flex items-center h-11 rounded-xl border bg-white overflow-hidden focus-within:border-[#162332] ${
                  fieldErrors.newPassword
                    ? "border-red-500 focus-within:border-red-600"
                    : "border-[#111C28]/20"
                }`}
              >
                <input
                  id="sec-new-pw"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  aria-invalid={Boolean(fieldErrors.newPassword)}
                  aria-describedby={
                    fieldErrors.newPassword ? "sec-err-new" : undefined
                  }
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (fieldErrors.newPassword) {
                      setFieldErrors((p) => ({ ...p, newPassword: "" }));
                    }
                  }}
                  className="w-full h-full px-3.5 text-[14px] text-[#111C28] focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={
                    showNew ? "Hide new password" : "Show new password"
                  }
                  className="h-full px-3.5 text-[#475569] hover:text-[#111C28] cursor-pointer"
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.newPassword && (
                <p id="sec-err-new" className="text-[12px] text-red-700">
                  {fieldErrors.newPassword}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sec-confirm-pw"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Confirm new password
              </label>
              <div
                className={`flex items-center h-11 rounded-xl border bg-white overflow-hidden focus-within:border-[#162332] ${
                  fieldErrors.confirmPassword
                    ? "border-red-500 focus-within:border-red-600"
                    : "border-[#111C28]/20"
                }`}
              >
                <input
                  id="sec-confirm-pw"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword ? "sec-err-confirm" : undefined
                  }
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((p) => ({ ...p, confirmPassword: "" }));
                    }
                  }}
                  className="w-full h-full px-3.5 text-[14px] text-[#111C28] focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={
                    showConfirm
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  className="h-full px-3.5 text-[#475569] hover:text-[#111C28] cursor-pointer"
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p id="sec-err-confirm" className="text-[12px] text-red-700">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] h-11 px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              <span>{busy ? "Updating..." : "Update password"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Communication Preferences */}
      <section
        aria-label="Notification preferences"
        className="rounded-2xl border border-[#111C28]/12 bg-white p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Bell size={17} className="text-[#162332]" />
          <h3 className="text-[16px] font-bold text-[#111C28]">
            Notification preferences
          </h3>
        </div>

        <div className="divide-y divide-[#111C28]/10 border border-[#111C28]/12 rounded-xl overflow-hidden">
          {(
            [
              {
                key: "orderStatusUpdates",
                title: "Order status updates",
                desc: "Confirmation, invoice and shipment updates for your orders.",
              },
              {
                key: "backInStockAlerts",
                title: "Restock alerts",
                desc: "Notifications when requested items become available.",
              },
              {
                key: "wishlistAvailabilityAlerts",
                title: "Wishlist availability alerts",
                desc: "Updates when saved wishlist products return to stock.",
              },
              {
                key: "priceDropAlerts",
                title: "Price drop notifications",
                desc: "Alerts for verified discounts on saved wishlist items.",
              },
            ] as const
          ).map((pref) => {
            const enabled = notifPrefs[pref.key];
            return (
              <div
                key={pref.key}
                className="p-4 flex items-center justify-between gap-4 bg-white"
              >
                <div className="space-y-0.5">
                  <p className="text-[13.5px] font-semibold text-[#111C28]">
                    {pref.title}
                  </p>
                  <p className="text-[12.5px] text-[#475569]">{pref.desc}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => onToggleNotifPref(pref.key)}
                  className={`w-12 h-6 rounded-full border-2 shrink-0 cursor-pointer transition-all relative inline-flex items-center ${
                    enabled
                      ? "bg-[#162332] border-[#162332]"
                      : "bg-[#F7F8FA] border-[#111C28]/15 hover:border-[#111C28]/35"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white transition-transform duration-200 ${
                      enabled ? "translate-x-6" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        {notifFeedback && (
          <p role="status" className="text-[12.5px] font-medium text-emerald-700">
            {notifFeedback}
          </p>
        )}
      </section>

      {/* Sign Out Card */}
      <section
        aria-label="Sign out"
        className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <p className="text-[14.5px] font-semibold text-[#111C28]">
            Sign out of this device
          </p>
          <p className="text-[12.5px] text-[#475569] mt-0.5">
            Ends your active customer session on this browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[42px] px-5 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[13px] font-semibold text-[#111C28] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <LogOut size={14} />
          <span>Sign out</span>
        </button>
      </section>
    </div>
  );
}
