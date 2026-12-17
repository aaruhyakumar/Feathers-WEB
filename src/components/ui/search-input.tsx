"use client";

import React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  shortcutLabel?: string;
  containerClassName?: string;
}

export function SearchInput({
  value,
  onChange,
  shortcutLabel,
  containerClassName,
  className,
  placeholder = "Search...",
  "aria-label": ariaLabel,
  ...props
}: SearchInputProps) {
  return (
    <div className={cn("relative flex items-center", containerClassName)}>
      <Search
        className="w-4 h-4 absolute left-3 text-[var(--admin-muted)] pointer-events-none"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className={cn(
          "flex h-9 w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] pl-9 pr-9 py-1.5 text-[13px] text-[var(--admin-text)] placeholder:text-[var(--admin-muted)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--admin-text)] focus-visible:ring-2 focus-visible:ring-[#D4ED91]/60",
          className
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 p-1 rounded-md text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)] transition-colors"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      ) : shortcutLabel ? (
        <kbd className="absolute right-2.5 pointer-events-none hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] text-[10px] font-mono font-medium text-[var(--admin-muted)]">
          {shortcutLabel}
        </kbd>
      ) : null}
    </div>
  );
}
