"use client";

import React, { useState } from "react";
import { AlertCircle, Check, Loader2, Lock } from "lucide-react";

interface AccountProfilePanelProps {
  customerEmail: string;
  initialName: string;
  initialPhone: string;
  onProfileSaved: (updated: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    createdAt?: string;
  }) => void;
}

export function AccountProfilePanel({
  customerEmail,
  initialName,
  initialPhone,
  onProfileSaved,
}: AccountProfilePanelProps) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (name.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (phone.trim() && phone.replace(/\D/g, "").length < 8) {
      setError("Enter a valid mobile number or leave it blank.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.user) {
        setError(json?.error || "Could not update profile.");
        return;
      }
      onProfileSaved(json.user);
      setSuccessMsg("Profile details updated.");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Profile settings"
      className="rounded-2xl border border-[#111C28]/12 bg-white p-6 sm:p-8 space-y-6"
    >
      <div className="space-y-1">
        <h2
          className="text-[20px] font-bold text-[#111C28]"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          Profile settings
        </h2>
        <p className="text-[13.5px] text-[#475569]">
          Update your personal contact information used for orders and invoices.
        </p>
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

      <form onSubmit={handleSubmit} noValidate className="space-y-4 max-w-xl">
        <div className="space-y-1.5">
          <label
            htmlFor="profile-full-name"
            className="block text-[13px] font-medium text-[#111C28]"
          >
            Full name <span className="text-red-700">*</span>
          </label>
          <input
            id="profile-full-name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSuccessMsg(null);
            }}
            className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-email"
            className="block text-[13px] font-medium text-[#111C28]"
          >
            Email address
          </label>
          <div className="relative">
            <input
              id="profile-email"
              type="email"
              readOnly
              value={customerEmail}
              className="w-full h-11 rounded-xl border border-[#111C28]/14 bg-[#F7F8FA] pl-3.5 pr-10 text-[14px] text-[#475569] cursor-default focus:outline-none"
            />
            <Lock
              size={14}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
          </div>
          <p className="text-[12px] text-[#64748B]">
            Email change requires a verification flow. Contact customer support
            if you need to update your account email.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-phone"
            className="block text-[13px] font-medium text-[#111C28]"
          >
            Mobile number
          </label>
          <input
            id="profile-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setSuccessMsg(null);
            }}
            placeholder="+91 98XXXXXXXX"
            className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#162332]"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] h-11 px-6 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            <span>{busy ? "Saving..." : "Save changes"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
