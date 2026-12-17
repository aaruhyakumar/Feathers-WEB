import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161B19] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--admin-bg)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--admin-btn-primary-bg)] text-[var(--admin-btn-primary-fg)] hover:bg-[var(--admin-btn-primary-hover)]",
        secondary:
          "bg-[var(--admin-hover)] text-[var(--admin-text)] border border-[var(--admin-border)] hover:bg-[var(--admin-border)]/70",
        accent:
          "bg-[#D4ED91] text-[#161B19] hover:bg-[#C5E276] font-semibold",
        outline:
          "border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text)] hover:bg-[var(--admin-hover)]",
        ghost:
          "text-[var(--admin-text)] hover:bg-[var(--admin-hover)]",
        destructive:
          "bg-[#B91C1C] text-white hover:bg-[#991B1B]",
        danger:
          "bg-[#B91C1C] text-white hover:bg-[#991B1B]",
      },
      size: {
        default: "h-9 px-3.5 py-2",
        sm: "h-8 px-3 rounded-lg text-xs",
        lg: "h-10 px-4.5",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
