import React from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export type PastelSurface =
  | "white"
  | "citrus"
  | "periwinkle"
  | "seafoam"
  | "apricot"
  | "coral"
  | "lavender";

const SURFACE_CLASSES: Record<PastelSurface, string> = {
  white: "bg-[var(--admin-card)] border-[var(--admin-border)] text-[var(--admin-text)]",
  citrus:
    "bg-[var(--admin-surface-citrus-bg)] border-[var(--admin-surface-citrus-border)] text-[var(--admin-surface-citrus-fg)]",
  periwinkle:
    "bg-[var(--admin-surface-periwinkle-bg)] border-[var(--admin-surface-periwinkle-border)] text-[var(--admin-surface-periwinkle-fg)]",
  seafoam:
    "bg-[var(--admin-surface-seafoam-bg)] border-[var(--admin-surface-seafoam-border)] text-[var(--admin-surface-seafoam-fg)]",
  apricot:
    "bg-[var(--admin-surface-apricot-bg)] border-[var(--admin-surface-apricot-border)] text-[var(--admin-surface-apricot-fg)]",
  coral:
    "bg-[var(--admin-surface-coral-bg)] border-[var(--admin-surface-coral-border)] text-[var(--admin-surface-coral-fg)]",
  lavender:
    "bg-[var(--admin-surface-lavender-bg)] border-[var(--admin-surface-lavender-border)] text-[var(--admin-surface-lavender-fg)]",
};

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  meta?: React.ReactNode;
  badge?: React.ReactNode;
  surface?: PastelSurface;
  loading?: boolean;
  className?: string;
}

export function KpiCard({
  label,
  value,
  icon,
  meta,
  badge,
  surface = "white",
  loading = false,
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "rounded-[14px] border p-5 flex flex-col justify-between gap-3 transition-colors duration-150",
        SURFACE_CLASSES[surface],
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium opacity-80">{label}</span>
        {icon && <span className="opacity-75 shrink-0">{icon}</span>}
      </div>

      {loading ? (
        <Skeleton className="h-9 w-28" />
      ) : (
        <div className="admin-stat-number">{value}</div>
      )}

      {(badge || meta) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {badge}
          {meta && <span className="text-[11px] opacity-75">{meta}</span>}
        </div>
      )}
    </div>
  );
}
