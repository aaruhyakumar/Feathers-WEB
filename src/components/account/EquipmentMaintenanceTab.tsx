"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react";
import type { CustomerOrderDetail } from "@/components/account/OrderTrackingView";

export interface CustomerEquipmentItem {
  id: string;
  category: string;
  productSlug: string | null;
  orderNumber: string | null;
  modelName: string;
  variantLabel: string;
  purchaseDate: string;
  purchasedFromFeathers: boolean;
  warrantyNote: string;
}

export interface RacketMaintenanceRecord {
  id: string;
  equipmentId: string | null;
  racketName: string;
  stringType: string;
  tensionLbs: number;
  restringDate: string;
  reminderIntervalDays: number | null;
  notes: string;
}

interface EquipmentMaintenanceTabProps {
  equipment: CustomerEquipmentItem[];
  maintenanceLogs: RacketMaintenanceRecord[];
  orders: CustomerOrderDetail[];
  onRefresh: () => Promise<void>;
}

function addDaysToIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  dt.setDate(dt.getDate() + days);
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function EquipmentMaintenanceTab({
  equipment,
  maintenanceLogs,
  orders,
  onRefresh,
}: EquipmentMaintenanceTabProps) {
  // Equipment form
  const [showAddEquip, setShowAddEquip] = useState(false);
  const [eqCategory, setEqCategory] = useState<
    "racquets" | "shoes" | "bags" | "accessories"
  >("racquets");
  const [eqModelName, setEqModelName] = useState("");
  const [eqVariant, setEqVariant] = useState("Standard");
  const [eqPurchaseDate, setEqPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [eqOrderNum, setEqOrderNum] = useState("");
  const [eqError, setEqError] = useState<string | null>(null);
  const [eqBusy, setEqBusy] = useState(false);

  // Maintenance form
  const [showAddLog, setShowAddLog] = useState(false);
  const [logEquipId, setLogEquipId] = useState<string>("");
  const [logRacketName, setLogRacketName] = useState("");
  const [logStringType, setLogStringType] = useState("BG80 Power (0.68mm)");
  const [logTension, setLogTension] = useState("24");
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [logInterval, setLogInterval] = useState<string>("");
  const [logNotes, setLogNotes] = useState("");
  const [logError, setLogError] = useState<string | null>(null);
  const [logBusy, setLogBusy] = useState(false);

  const registerFromOrderItem = async (
    order: CustomerOrderDetail,
    item: CustomerOrderDetail["items"][number]
  ) => {
    setEqError(null);
    setEqBusy(true);
    try {
      const lowerName = item.productName.toLowerCase();
      const guessedCat: "racquets" | "shoes" | "bags" | "accessories" =
        lowerName.includes("cushion") || lowerName.includes("strider")
          ? "shoes"
          : lowerName.includes("bag") || lowerName.includes("duffel")
          ? "bags"
          : lowerName.includes("astrox") ||
            lowerName.includes("arcsaber") ||
            lowerName.includes("nanoflare") ||
            lowerName.includes("duora")
          ? "racquets"
          : "accessories";

      const res = await fetch("/api/customer/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: guessedCat,
          orderNumber: order.orderNumber,
          modelName: item.productName,
          variantLabel: item.variantLabel,
          purchaseDate: (order.createdAt ?? new Date().toISOString()).slice(0, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEqError(json.error || "Could not register purchase.");
        return;
      }
      await onRefresh();
    } finally {
      setEqBusy(false);
    }
  };

  const handleAddEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setEqError(null);
    setEqBusy(true);
    try {
      const res = await fetch("/api/customer/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: eqCategory,
          modelName: eqModelName.trim(),
          variantLabel: eqVariant.trim() || "Standard",
          purchaseDate: eqPurchaseDate,
          orderNumber: eqOrderNum.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEqError(json.error || "Failed to save equipment.");
        return;
      }
      setEqModelName("");
      setEqOrderNum("");
      setShowAddEquip(false);
      await onRefresh();
    } finally {
      setEqBusy(false);
    }
  };

  const handleDeleteEquipment = async (id: string) => {
    const res = await fetch(
      `/api/customer/equipment?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) await onRefresh();
  };

  const handleAddMaintenanceLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogError(null);
    const chosenEq = equipment.find((x) => x.id === logEquipId);
    const racketName = (chosenEq?.modelName || logRacketName).trim();
    if (!racketName) {
      setLogError("Select a registered racket or enter a racket model name.");
      return;
    }

    setLogBusy(true);
    try {
      const res = await fetch("/api/customer/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipmentId: chosenEq?.id || null,
          racketName,
          stringType: logStringType.trim(),
          tensionLbs: Number(logTension) || 24,
          restringDate: logDate,
          reminderIntervalDays: logInterval ? Number(logInterval) : null,
          notes: logNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLogError(json.error || "Failed to log maintenance record.");
        return;
      }
      setShowAddLog(false);
      setLogNotes("");
      setLogRacketName("");
      await onRefresh();
    } finally {
      setLogBusy(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    const res = await fetch(
      `/api/customer/maintenance?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) await onRefresh();
  };

  const eligiblePurchases = orders
    .filter((o) => o.status !== "cancelled" && o.status !== "payment_failed")
    .flatMap((o) =>
      o.items.map((it) => ({ order: o, item: it }))
    )
    .filter(
      ({ order, item }) =>
        !equipment.some(
          (eq) =>
            eq.orderNumber === order.orderNumber &&
            eq.modelName === item.productName
        )
    )
    .slice(0, 4);

  return (
    <div className="space-y-10">
      {/* SECTION 1: MY EQUIPMENT LOCKER */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="type-label text-black/55 block mb-1">
              PERSONAL GEAR LOCKER · WARRANTY &amp; SPECS
            </span>
            <h2 className="type-heading text-[26px]">My Equipment</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAddEquip((s) => !s)}
            className="btn-solid-black px-5 py-2.5 type-label inline-flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Register Equipment</span>
          </button>
        </div>

        {/* One-Click Register from verified Feathers Orders */}
        {eligiblePurchases.length > 0 && (
          <div className="rounded-2xl border border-black/20 bg-black/[0.02] p-5 space-y-3">
            <span className="type-label text-black/65 block">
              Quick Register From Your Feathers Orders
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {eligiblePurchases.map(({ order, item }) => (
                <div
                  key={`${order.id}-${item.id}`}
                  className="border border-black/15 rounded-xl p-3.5 bg-white flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold truncate">
                      {item.productName}
                    </div>
                    <div className="font-mono text-black/55 truncate">
                      {order.orderNumber} · {item.variantLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={eqBusy}
                    onClick={() => registerFromOrderItem(order, item)}
                    className="px-3.5 py-1.5 rounded-full border border-black text-[10px] font-mono uppercase hover:bg-black hover:text-white transition-colors shrink-0"
                  >
                    Register Gear
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {showAddEquip && (
          <form
            onSubmit={handleAddEquipment}
            className="border border-black rounded-[24px] p-6 space-y-4 bg-white"
          >
            <h3 className="font-semibold text-base">
              Register Equipment in Locker
            </h3>
            {eqError && (
              <p className="text-xs font-mono text-red-700">{eqError}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select
                value={eqCategory}
                onChange={(e) =>
                  setEqCategory(
                    e.target.value as
                      | "racquets"
                      | "shoes"
                      | "bags"
                      | "accessories"
                  )
                }
                className="border border-black/30 rounded-full px-4 py-2.5 bg-white"
              >
                <option value="racquets">Racquet</option>
                <option value="shoes">Court Footwear</option>
                <option value="bags">Kit Bag</option>
                <option value="accessories">Accessory</option>
              </select>
              <input
                required
                value={eqModelName}
                onChange={(e) => setEqModelName(e.target.value)}
                placeholder="Model Name (e.g. Astrox 100 ZZ Kurenai) *"
                className="border border-black/30 rounded-full px-4 py-2.5"
              />
              <input
                value={eqVariant}
                onChange={(e) => setEqVariant(e.target.value)}
                placeholder="Variant / Grip / Size (e.g. 4U / G5)"
                className="border border-black/30 rounded-full px-4 py-2.5"
              />
              <input
                required
                type="date"
                value={eqPurchaseDate}
                onChange={(e) => setEqPurchaseDate(e.target.value)}
                className="border border-black/30 rounded-full px-4 py-2.5 font-mono"
              />
            </div>
            <div>
              <input
                value={eqOrderNum}
                onChange={(e) => setEqOrderNum(e.target.value)}
                placeholder="Feathers Order Number (Optional — only verified Feathers orders carry Feathers GST warranty)"
                className="w-full border border-black/30 rounded-full px-4 py-2.5 text-xs font-mono"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={eqBusy}
                className="btn-solid-black px-6 py-2.5 type-label"
              >
                {eqBusy ? "Saving..." : "Save to Locker"}
              </button>
              <button
                type="button"
                onClick={() => setShowAddEquip(false)}
                className="px-5 py-2.5 rounded-full border border-black/25 type-label"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {equipment.length === 0 ? (
          <div className="border border-black/20 rounded-[24px] p-8 text-center text-sm text-black/65">
            No gear registered in your locker yet. Register your Feathers
            purchases or personal equipment above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {equipment.map((item) => (
              <div
                key={item.id}
                className="border border-black rounded-[24px] p-5 bg-white flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-label text-black/55">
                      {item.category}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${item.modelName}`}
                      onClick={() => handleDeleteEquipment(item.id)}
                      className="text-black/45 hover:text-black"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <h3 className="font-semibold text-base mt-1">
                    {item.modelName}
                  </h3>
                  <p className="text-xs font-mono text-black/65 mt-0.5">
                    {item.variantLabel} · Purchased {item.purchaseDate}
                  </p>
                </div>

                <div className="border-t border-black/10 pt-3 text-[11px] font-mono flex items-start gap-2 text-black/75">
                  <ShieldCheck size={14} className="shrink-0 mt-0.5" />
                  <span>{item.warrantyNote}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: RACKET MAINTENANCE & RESTRING LOGS */}
      <div className="border-t border-black/15 pt-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="type-label text-black/55 block mb-1">
              STRINGING &amp; TENSION LOGBOOK
            </span>
            <h2 className="type-heading text-[26px]">Racket Maintenance</h2>
            <p className="text-xs sm:text-sm text-black/65 mt-1">
              Track string gauge, tension (lbs), restringing dates, and your own
              custom reminder intervals (restring frequency varies by player).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddLog((s) => !s)}
            className="btn-solid-black px-5 py-2.5 type-label inline-flex items-center gap-1.5"
          >
            <Wrench size={14} />
            <span>Log Restringing</span>
          </button>
        </div>

        {showAddLog && (
          <form
            onSubmit={handleAddMaintenanceLog}
            className="border border-black rounded-[24px] p-6 space-y-4 bg-white"
          >
            <h3 className="font-semibold text-base">New Restring Record</h3>
            {logError && (
              <p className="text-xs font-mono text-red-700">{logError}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {equipment.filter((e) => e.category === "racquets").length > 0 && (
                <select
                  value={logEquipId}
                  onChange={(e) => setLogEquipId(e.target.value)}
                  className="border border-black/30 rounded-full px-4 py-2.5 bg-white"
                >
                  <option value="">Select Registered Racket (or type below)</option>
                  {equipment
                    .filter((e) => e.category === "racquets")
                    .map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.modelName} ({eq.variantLabel})
                      </option>
                    ))}
                </select>
              )}

              <input
                value={logRacketName}
                onChange={(e) => setLogRacketName(e.target.value)}
                placeholder="Racket Name (e.g. Astrox 88D Pro Tour)"
                className="border border-black/30 rounded-full px-4 py-2.5"
              />

              <input
                required
                value={logStringType}
                onChange={(e) => setLogStringType(e.target.value)}
                placeholder="String Type (e.g. BG80 Power 0.68mm)"
                className="border border-black/30 rounded-full px-4 py-2.5"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="number"
                  min={16}
                  max={35}
                  value={logTension}
                  onChange={(e) => setLogTension(e.target.value)}
                  placeholder="Tension (lbs)"
                  className="border border-black/30 rounded-full px-4 py-2.5 font-mono"
                />
                <input
                  required
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="border border-black/30 rounded-full px-4 py-2.5 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select
                value={logInterval}
                onChange={(e) => setLogInterval(e.target.value)}
                className="border border-black/30 rounded-full px-4 py-2.5 bg-white"
              >
                <option value="">Personal Reminder: Off (Manual Tracking)</option>
                <option value="30">Set Personal Reminder: Every 30 days</option>
                <option value="45">Set Personal Reminder: Every 45 days</option>
                <option value="60">Set Personal Reminder: Every 60 days</option>
                <option value="90">Set Personal Reminder: Every 90 days</option>
              </select>
              <input
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder="Notes (e.g. 26x28 lbs pre-stretch 10%)"
                className="border border-black/30 rounded-full px-4 py-2.5"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={logBusy}
                className="btn-solid-black px-6 py-2.5 type-label"
              >
                {logBusy ? "Saving..." : "Save Restring Record"}
              </button>
              <button
                type="button"
                onClick={() => setShowAddLog(false)}
                className="px-5 py-2.5 rounded-full border border-black/25 type-label"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {maintenanceLogs.length === 0 ? (
          <div className="border border-black/20 rounded-[24px] p-8 text-center text-sm text-black/65">
            No stringing maintenance logs yet. Record your string setup and
            tension above to track tension consistency over time.
          </div>
        ) : (
          <div className="divide-y divide-black/15 border border-black rounded-[24px] overflow-hidden bg-white">
            {maintenanceLogs.map((log) => (
              <div
                key={log.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-base">
                      {log.racketName}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-black text-white text-[10px] font-mono">
                      {log.tensionLbs} lbs
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full border border-black/20 text-[10px] font-mono">
                      {log.stringType}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-black/65 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} />
                      <span>Restrung: {log.restringDate}</span>
                    </span>
                    {log.reminderIntervalDays && (
                      <span className="inline-flex items-center gap-1 text-black">
                        <CheckCircle2 size={12} />
                        <span>
                          Your check-in target:{" "}
                          {addDaysToIso(log.restringDate, log.reminderIntervalDays)}{" "}
                          (every {log.reminderIntervalDays}d)
                        </span>
                      </span>
                    )}
                  </div>
                  {log.notes && (
                    <p className="text-xs text-black/65 pt-0.5">{log.notes}</p>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Delete maintenance record"
                  onClick={() => handleDeleteLog(log.id)}
                  className="p-2 rounded-full border border-black/20 hover:border-black"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
