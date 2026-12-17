"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectProps {
  label: string;
  options: readonly MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  className?: string;
}

export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder = "All selected",
  className,
}: MultiSelectProps) {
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

  const toggle = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const summary =
    selected.length === 0
      ? placeholder
      : selected.length === 1
      ? options.find((o) => o.value === selected[0])?.label ?? selected[0]
      : `${selected.length} selected`;

  return (
    <div ref={wrapRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className="h-9 px-3 rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] text-[13px] text-[var(--admin-text)] hover:bg-[var(--admin-hover)] inline-flex items-center justify-between gap-2 min-w-[140px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
      >
        <span className="truncate">{summary}</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-[var(--admin-muted)] transition-transform duration-150 shrink-0",
            open && "rotate-180"
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          aria-label={label}
          className="absolute left-0 top-10 z-40 min-w-[210px] rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-md p-1.5 space-y-0.5"
        >
          <div className="flex items-center justify-between px-2 py-1 border-b border-[var(--admin-border)] mb-1 text-[11px]">
            <span className="font-semibold text-[var(--admin-secondary)]">{label}</span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[var(--admin-text)] underline font-medium"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {options.map((opt) => {
              const checked = selected.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={checked}
                  onClick={() => toggle(opt.value)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors",
                    checked
                      ? "bg-[var(--admin-surface-citrus-bg)] text-[var(--admin-surface-citrus-fg)] font-medium"
                      : "text-[var(--admin-text)] hover:bg-[var(--admin-hover)]"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {checked && (
                    <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
