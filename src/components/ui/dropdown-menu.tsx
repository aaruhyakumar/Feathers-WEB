"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  tone?: "default" | "danger";
  disabled?: boolean;
  onSelect: () => void;
}

interface DropdownMenuProps {
  trigger: React.ReactNode;
  items: readonly DropdownMenuItem[];
  align?: "left" | "right";
  ariaLabel?: string;
  className?: string;
}

export function DropdownMenu({
  trigger,
  items,
  align = "right",
  ariaLabel = "Actions menu",
  className,
}: DropdownMenuProps) {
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

  return (
    <div ref={wrapRef} className={cn("relative inline-flex", className)}>
      <div
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {trigger}
      </div>

      {open && (
        <div
          role="menu"
          aria-label={ariaLabel}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-full mt-1.5 z-50 min-w-[190px] rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-lg p-1.5 space-y-0.5",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                "w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]",
                item.tone === "danger"
                  ? "text-[var(--admin-red)] hover:bg-[var(--admin-red-bg)]"
                  : "text-[var(--admin-text)] hover:bg-[var(--admin-hover)]"
              )}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.shortcut && (
                <kbd className="text-[10px] font-mono text-[var(--admin-muted)]">
                  {item.shortcut}
                </kbd>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
