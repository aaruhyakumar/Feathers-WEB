import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-[14px] border border-[var(--admin-red-border)] bg-[var(--admin-red-bg)]/40 py-8 px-5 flex flex-col items-center justify-center text-center",
        className
      )}
    >
      <span className="w-9 h-9 rounded-xl bg-[var(--admin-red-bg)] text-[var(--admin-red)] flex items-center justify-center mb-2.5">
        <AlertCircle className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-[var(--admin-text)]">{title}</p>
      <p className="text-xs text-[var(--admin-red)] mt-1 max-w-md">{message}</p>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="mt-4"
        >
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          Retry
        </Button>
      )}
    </div>
  );
}
