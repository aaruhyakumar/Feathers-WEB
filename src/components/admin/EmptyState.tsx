import React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-[14px] border border-dashed border-[var(--admin-border)] bg-[var(--admin-card)]/60 py-10 px-5 flex flex-col items-center justify-center text-center",
        className
      )}
    >
      <span className="w-10 h-10 rounded-xl bg-[var(--admin-card-subtle)] text-[var(--admin-secondary)] flex items-center justify-center mb-3">
        {icon ?? <Inbox className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />}
      </span>
      <p className="text-sm font-semibold text-[var(--admin-text)]">{title}</p>
      {description && (
        <p className="text-xs text-[var(--admin-secondary)] mt-1 max-w-sm">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
