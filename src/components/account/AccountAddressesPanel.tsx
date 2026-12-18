"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Check,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";

export interface SavedAddressRecord {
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

interface AccountAddressesPanelProps {
  addresses: SavedAddressRecord[];
  addressesLoaded: boolean;
  defaultRecipientName?: string;
  defaultPhone?: string;
  onRefresh: () => Promise<void>;
  onRemoveLocal: (id: string) => void;
}

export function AccountAddressesPanel({
  addresses,
  addressesLoaded,
  defaultRecipientName = "",
  defaultPhone = "",
  onRefresh,
  onRemoveLocal,
}: AccountAddressesPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("Home");
  const [fullName, setFullName] = useState(defaultRecipientName);
  const [phone, setPhone] = useState(defaultPhone);
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [gstin, setGstin] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const [busy, setBusy] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const openNewForm = () => {
    setEditingId(null);
    setLabel("Home");
    setFullName(defaultRecipientName);
    setPhone(defaultPhone);
    setLine1("");
    setLine2("");
    setCity("");
    setStateName("");
    setPincode("");
    setGstin("");
    setIsDefault(addresses.length === 0);
    setError(null);
    setFieldErrors({});
    setSuccessMsg(null);
    setShowForm(true);
  };

  const startEdit = (addr: SavedAddressRecord) => {
    setEditingId(addr.id);
    setLabel(addr.label);
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 || "");
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
    setGstin(addr.gstin || "");
    setIsDefault(addr.isDefault);
    setError(null);
    setFieldErrors({});
    setSuccessMsg(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errs.fullName = "Enter recipient full name.";
    }
    if (phone.replace(/\D/g, "").length < 8) {
      errs.phone = "Enter a valid mobile number.";
    }
    if (line1.trim().length < 4) {
      errs.line1 = "Enter street or building address.";
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      errs.pincode = "Enter a valid 6-digit PIN code.";
    }
    if (city.trim().length < 2) {
      errs.city = "Enter city name.";
    }
    if (stateName.trim().length < 2) {
      errs.state = "Enter state name.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    setBusy(true);
    try {
      const res = await fetch("/api/customer/addresses", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          label: label.trim() || "Home",
          fullName: fullName.trim(),
          phone: phone.trim(),
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
          gstin: gstin.trim().toUpperCase(),
          isDefault,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error || "Could not save address.");
        return;
      }
      setShowForm(false);
      setEditingId(null);
      setSuccessMsg(
        editingId ? "Saved address updated." : "New address added."
      );
      await onRefresh();
    } catch {
      setError("Network error while saving address.");
    } finally {
      setBusy(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    setActionId(id);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/customer/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isDefault: true }),
      });
      if (!res.ok) {
        setError("Could not update default address.");
        return;
      }
      setSuccessMsg("Default delivery address updated.");
      await onRefresh();
    } catch {
      setError("Network error while updating default address.");
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setActionId(id);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/customer/addresses?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setError("Could not delete address.");
        return;
      }
      setConfirmDeleteId(null);
      onRemoveLocal(id);
      setSuccessMsg("Address removed.");
    } catch {
      setError("Network error while deleting address.");
    } finally {
      setActionId(null);
    }
  };

  return (
    <section aria-label="Saved addresses" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className="text-[20px] font-bold text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            Saved addresses
          </h2>
          <p className="text-[13.5px] text-[#475569] mt-0.5">
            Manage delivery addresses for faster checkout.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openNewForm())}
          className="min-h-[42px] px-4 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus size={15} />
          <span>{showForm ? "Close form" : "Add new address"}</span>
        </button>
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

      {/* Add / Edit Address Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          noValidate
          className="rounded-2xl border border-[#111C28]/14 bg-[#F7F8FA] p-5 sm:p-6 space-y-4"
        >
          <h3 className="text-[16px] font-bold text-[#111C28]">
            {editingId ? "Edit delivery address" : "Add a new delivery address"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="addr-label"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Address label
              </label>
              <input
                id="addr-label"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Home / Office"
                className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="addr-fullname"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Recipient full name <span className="text-red-700">*</span>
              </label>
              <input
                id="addr-fullname"
                required
                autoComplete="name"
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={
                  fieldErrors.fullName ? "addr-err-fullname" : undefined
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
                <p id="addr-err-fullname" className="text-[12px] text-red-700">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="addr-phone"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                Mobile number <span className="text-red-700">*</span>
              </label>
              <input
                id="addr-phone"
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={
                  fieldErrors.phone ? "addr-err-phone" : undefined
                }
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) {
                    setFieldErrors((p) => ({ ...p, phone: "" }));
                  }
                }}
                placeholder="+91 98XXXXXXXX"
                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                  fieldErrors.phone
                    ? "border-red-500 focus:border-red-600"
                    : "border-[#111C28]/20 focus:border-[#162332]"
                }`}
              />
              {fieldErrors.phone && (
                <p id="addr-err-phone" className="text-[12px] text-red-700">
                  {fieldErrors.phone}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="addr-line1"
              className="block text-[13px] font-medium text-[#111C28]"
            >
              House or flat number and street{" "}
              <span className="text-red-700">*</span>
            </label>
            <input
              id="addr-line1"
              required
              autoComplete="address-line1"
              aria-invalid={Boolean(fieldErrors.line1)}
              aria-describedby={fieldErrors.line1 ? "addr-err-line1" : undefined}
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
              <p id="addr-err-line1" className="text-[12px] text-red-700">
                {fieldErrors.line1}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="addr-line2"
              className="block text-[13px] font-medium text-[#111C28]"
            >
              Apartment, area or landmark (optional)
            </label>
            <input
              id="addr-line2"
              autoComplete="address-line2"
              value={line2}
              onChange={(e) => setLine2(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="addr-pincode"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                PIN code <span className="text-red-700">*</span>
              </label>
              <input
                id="addr-pincode"
                required
                inputMode="numeric"
                maxLength={6}
                autoComplete="postal-code"
                aria-invalid={Boolean(fieldErrors.pincode)}
                aria-describedby={
                  fieldErrors.pincode ? "addr-err-pincode" : undefined
                }
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, "").slice(0, 6));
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
                <p id="addr-err-pincode" className="text-[12px] text-red-700">
                  {fieldErrors.pincode}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="addr-city"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                City <span className="text-red-700">*</span>
              </label>
              <input
                id="addr-city"
                required
                autoComplete="address-level2"
                aria-invalid={Boolean(fieldErrors.city)}
                aria-describedby={fieldErrors.city ? "addr-err-city" : undefined}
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
                <p id="addr-err-city" className="text-[12px] text-red-700">
                  {fieldErrors.city}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="addr-state"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                State <span className="text-red-700">*</span>
              </label>
              <input
                id="addr-state"
                required
                autoComplete="address-level1"
                aria-invalid={Boolean(fieldErrors.state)}
                aria-describedby={
                  fieldErrors.state ? "addr-err-state" : undefined
                }
                value={stateName}
                onChange={(e) => {
                  setStateName(e.target.value);
                  if (fieldErrors.state) {
                    setFieldErrors((p) => ({ ...p, state: "" }));
                  }
                }}
                className={`w-full h-11 rounded-xl border bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none ${
                  fieldErrors.state
                    ? "border-red-500 focus:border-red-600"
                    : "border-[#111C28]/20 focus:border-[#162332]"
                }`}
              />
              {fieldErrors.state && (
                <p id="addr-err-state" className="text-[12px] text-red-700">
                  {fieldErrors.state}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="addr-gstin"
                className="block text-[13px] font-medium text-[#111C28]"
              >
                GSTIN (optional)
              </label>
              <input
                id="addr-gstin"
                maxLength={15}
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] uppercase focus:outline-none focus:border-[#162332]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[#111C28] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="w-4 h-4 rounded accent-[#162332]"
            />
            <span>Set as default delivery address</span>
          </label>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              <span>{busy ? "Saving..." : "Save address"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="min-h-[42px] px-4 rounded-xl border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[13.5px] font-semibold text-[#111C28] cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Address Cards */}
      {!addressesLoaded ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] animate-pulse"
            />
          ))}
        </div>
      ) : addresses.length === 0 ? (
        <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-8 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-white border border-[#111C28]/10 mx-auto flex items-center justify-center text-[#162332]">
            <MapPin size={18} />
          </div>
          <div className="space-y-1">
            <p className="text-[15px] font-semibold text-[#111C28]">
              No saved addresses yet
            </p>
            <p className="text-[13px] text-[#475569]">
              Add a delivery address to speed up your next order.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.map((addr) => {
            const isBusy = actionId === addr.id;
            const confirmingDelete = confirmDeleteId === addr.id;

            return (
              <article
                key={addr.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 bg-white ${
                  addr.isDefault
                    ? "border-[#162332] ring-1 ring-[#162332]/20"
                    : "border-[#111C28]/12"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F7F8FA] border border-[#111C28]/12 text-[11.5px] font-semibold text-[#111C28]">
                      {addr.label}
                    </span>
                    {addr.isDefault && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#162332] text-white text-[11px] font-semibold">
                        Default
                      </span>
                    )}
                  </div>

                  <p className="text-[15px] font-bold text-[#111C28]">
                    {addr.fullName}
                  </p>

                  <div className="text-[13px] text-[#475569] space-y-0.5 leading-relaxed">
                    <p>{addr.line1}</p>
                    {addr.line2 && <p>{addr.line2}</p>}
                    <p>
                      {addr.city}, {addr.state} – {addr.pincode}
                    </p>
                    <p className="tabular-nums text-[#111C28] pt-0.5">
                      Mobile: {addr.phone}
                    </p>
                    {addr.gstin && (
                      <p className="text-[12px] tabular-nums">
                        GSTIN: {addr.gstin}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#111C28]/10">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSetDefault(addr.id)}
                      className="min-h-[36px] px-3 rounded-lg border border-[#111C28]/20 bg-white hover:border-[#111C28] text-[12px] font-semibold text-[#111C28] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      Set as default
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => startEdit(addr)}
                    className="min-h-[36px] px-3 rounded-lg border border-[#111C28]/15 bg-[#F7F8FA] hover:border-[#111C28] text-[12px] font-semibold text-[#111C28] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Edit3 size={12} />
                    <span>Edit</span>
                  </button>

                  {confirmingDelete ? (
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(addr.id)}
                        className="min-h-[36px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[12px] font-semibold cursor-pointer"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[#111C28]/15 text-[12px] font-medium text-[#475569] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(addr.id)}
                      className="min-h-[36px] px-3 rounded-lg border border-[#111C28]/15 bg-white hover:border-red-300 hover:text-red-700 text-[12px] font-semibold text-[#475569] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      <Trash2 size={12} />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
