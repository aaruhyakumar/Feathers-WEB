"use client";

import React, { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface DateRangeValue {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  presets?: ReadonlyArray<{ label: string; days: number }>;
  className?: string;
}

const DEFAULT_PRESETS = [
  { label: "Today", days: 0 },
  { label: "Last 7 days", days: 6 },
  { label: "Last 30 days", days: 29 },
] as const;

function shiftDateIst(daysAgo: number): string {
  const istNow = new Date(Date.now() + 330 * 60_000 - daysAgo * 86_400_000);
  const y = istNow.getUTCFullYear();
  const m = String(istNow.getUTCMonth() + 1).padStart(2, "0");
  const d = String(istNow.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DateRangePicker({
  value,
  onChange,
  presets = DEFAULT_PRESETS,
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const applyPreset = (days: number) => {
    onChange({ from: shiftDateIst(days), to: shiftDateIst(0) });
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className={cn("relative inline-flex", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Select date range"
        className="h-9 px-3 rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-hover)] inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
      >
        <CalendarDays
          className="w-3.5 h-3.5 text-[var(--admin-secondary)] shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="tabular-nums">
          {value.from} – {value.to}
        </span>
        <ChevronDown
          className="w-3.5 h-3.5 text-[var(--admin-muted)] shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-lg p-3.5 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-muted)]">
            Quick Ranges
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <Button
                key={p.label}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset(p.days)}
              >
                {p.label}
              </Button>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--admin-border)] grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--admin-secondary)] space-y-1">
              <span>From</span>
              <input
                type="date"
                value={value.from}
                max={value.to}
                onChange={(e) => onChange({ ...value, from: e.target.value })}
                className="w-full h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] px-2 text-xs text-[var(--admin-text)]"
              />
            </label>
            <label className="text-[11px] text-[var(--admin-secondary)] space-y-1">
              <span>To</span>
              <input
                type="date"
                value={value.to}
                min={value.from}
                onChange={(e) => onChange({ ...value, to: e.target.value })}
                className="w-full h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] px-2 text-xs text-[var(--admin-text)]"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
