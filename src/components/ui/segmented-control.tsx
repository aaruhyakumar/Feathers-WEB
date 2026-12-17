"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center max-w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-1 gap-1",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-xs",
              active
                ? "bg-[#D4ED91] text-[#161B19] font-semibold"
                : "text-[var(--admin-secondary)] hover:text-[var(--admin-text)]"
            )}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={cn(
                  "px-1.5 py-0.25 rounded text-[10px] font-semibold tabular-nums",
                  active
                    ? "bg-[#161B19]/10 text-[#161B19]"
                    : "bg-[var(--admin-card)] text-[var(--admin-secondary)]"
                )}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
