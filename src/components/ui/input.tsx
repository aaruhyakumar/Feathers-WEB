import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-9 w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 py-1.5 text-[13px] text-[var(--admin-text)] placeholder:text-[var(--admin-muted)] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[var(--admin-text)] focus-visible:ring-2 focus-visible:ring-[#D4ED91]/60 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
