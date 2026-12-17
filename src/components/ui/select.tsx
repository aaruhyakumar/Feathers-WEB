import * as React from "react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-9 rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 py-1.5 text-[13px] text-[var(--admin-text)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--admin-text)] focus-visible:ring-2 focus-visible:ring-[#D4ED91]/60 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
