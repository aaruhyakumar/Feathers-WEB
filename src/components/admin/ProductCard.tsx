import React from "react";
import { Package } from "lucide-react";
import type { Product } from "@/lib/api/types";
import { formatInr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./StatusBadge";

interface ProductCardProps {
  product: Product;
  onSelect?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export function ProductCard({
  product,
  onSelect,
  action,
  className,
}: ProductCardProps) {
  return (
    <div
      onClick={onSelect}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect();
              }
            }
          : undefined
      }
      className={cn(
        "admin-card overflow-hidden flex flex-col justify-between transition-colors duration-150",
        onSelect &&
          "cursor-pointer hover:border-[var(--admin-text)]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]",
        className
      )}
    >
      <div>
        <div className="aspect-[16/10] bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)] flex items-center justify-center overflow-hidden">
          {product.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.thumbnailUrl}
              alt={product.name}
              className="w-full h-full object-contain p-3"
              loading="lazy"
            />
          ) : (
            <Package
              className="w-8 h-8 text-[var(--admin-muted)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          )}
        </div>

        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--admin-secondary)] truncate">
                {product.brand} · {product.category}
              </div>
              <h3 className="text-[14px] font-semibold text-[var(--admin-text)] truncate mt-0.5">
                {product.name}
              </h3>
            </div>
            <StatusBadge status={product.status} />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-base font-bold tabular-nums text-[var(--admin-text)]">
              {formatInr(product.pricePaise)}
            </span>
            <StatusBadge
              status={product.stockHealth}
              labelOverride={`${product.totalStock} in stock`}
            />
          </div>
        </div>
      </div>

      <div className="px-4 py-2.5 border-t border-[var(--admin-border)] bg-[var(--admin-card-subtle)]/50 flex items-center justify-between gap-2 text-[11px] text-[var(--admin-secondary)]">
        <span className="tabular-nums">
          {product.variants.length} variant(s)
        </span>
        {action}
      </div>
    </div>
  );
}
