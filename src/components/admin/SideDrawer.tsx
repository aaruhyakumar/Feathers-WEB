"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function SideDrawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = "max-w-lg",
  footer,
  children,
}: SideDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#161B19]/55"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative z-10 w-full h-full bg-[var(--admin-card)] text-[var(--admin-text)] border-l border-[var(--admin-border)] shadow-2xl flex flex-col admin-drawer-slide",
          widthClass
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--admin-border)] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--admin-text)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--admin-secondary)] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--admin-border)] bg-[var(--admin-card-subtle)]/50 flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}
