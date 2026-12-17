import React from "react";
import { cn } from "@/lib/utils";
import type { PastelSurface } from "./KpiCard";

const KANBAN_SURFACE: Record<PastelSurface, string> = {
  white: "bg-[var(--admin-card)] border-[var(--admin-border)]",
  periwinkle:
    "bg-[var(--admin-surface-periwinkle-bg)] border-[var(--admin-surface-periwinkle-border)]",
  apricot:
    "bg-[var(--admin-surface-apricot-bg)] border-[var(--admin-surface-apricot-border)]",
  lavender:
    "bg-[var(--admin-surface-lavender-bg)] border-[var(--admin-surface-lavender-border)]",
  citrus:
    "bg-[var(--admin-surface-citrus-bg)] border-[var(--admin-surface-citrus-border)]",
  seafoam:
    "bg-[var(--admin-surface-seafoam-bg)] border-[var(--admin-surface-seafoam-border)]",
  coral:
    "bg-[var(--admin-surface-coral-bg)] border-[var(--admin-surface-coral-border)]",
};

interface KanbanCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  meta?: React.ReactNode;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  tone?: PastelSurface;
  draggable?: boolean;
  onClick?: () => void;
  children?: React.ReactNode;
  className?: string;
}

export function KanbanCard({
  title,
  subtitle,
  badge,
  meta,
  footerLeft,
  footerRight,
  tone = "white",
  draggable = false,
  onClick,
  children,
  className,
}: KanbanCardProps) {
  return (
    <div
      draggable={draggable}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "rounded-xl border p-3.5 space-y-2.5 text-[var(--admin-text)] transition-colors duration-150",
        KANBAN_SURFACE[tone],
        onClick &&
          "cursor-pointer hover:border-[var(--admin-text)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold truncate">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-[var(--admin-secondary)] truncate mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
        {badge}
      </div>

      {children}

      {meta && (
        <div className="text-[11px] text-[var(--admin-secondary)]">{meta}</div>
      )}

      {(footerLeft || footerRight) && (
        <div className="pt-2 border-t border-[var(--admin-border)]/70 flex items-center justify-between gap-2 text-xs">
          <div>{footerLeft}</div>
          <div>{footerRight}</div>
        </div>
      )}
    </div>
  );
}
