"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

interface TabsProps<T extends string> {
  tabs: ReadonlyArray<TabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel = "Section tabs",
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex items-center gap-1 border-b border-[var(--admin-border)] overflow-x-auto",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "inline-flex items-center gap-2 px-3.5 py-2.5 text-[13px] whitespace-nowrap border-b-2 -mb-px transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91] rounded-t-lg",
              active
                ? "border-[var(--admin-text)] text-[var(--admin-text)] font-semibold"
                : "border-transparent text-[var(--admin-secondary)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)]/60"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums",
                  active
                    ? "bg-[#D4ED91] text-[#161B19]"
                    : "bg-[var(--admin-card-subtle)] text-[var(--admin-secondary)]"
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
