"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface TooltipProps {
  label: string;
  side?: "top" | "bottom" | "right";
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}

interface Coords {
  top: number;
  left: number;
}

/**
 * Portal-based tooltip rendered on document.body so scrollable containers
 * (such as the collapsed sidebar rail) never clip or overlap adjacent tooltips.
 */
export function Tooltip({
  label,
  side = "top",
  disabled = false,
  children,
  className,
}: TooltipProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;

    if (side === "right") {
      setCoords({
        top: Math.max(16, Math.min(window.innerHeight - 16, rect.top + rect.height / 2)),
        left: Math.min(window.innerWidth - 16, rect.right + gap),
      });
    } else if (side === "bottom") {
      setCoords({
        top: Math.min(window.innerHeight - 16, rect.bottom + gap),
        left: Math.max(24, Math.min(window.innerWidth - 24, rect.left + rect.width / 2)),
      });
    } else {
      setCoords({
        top: Math.max(16, rect.top - gap),
        left: Math.max(24, Math.min(window.innerWidth - 24, rect.left + rect.width / 2)),
      });
    }
  }, [side]);

  const hide = useCallback(() => {
    setCoords(null);
  }, []);

  useEffect(() => {
    if (!coords) return;
    const onScrollOrResize = () => setCoords(null);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [coords]);

  if (disabled) {
    return <>{children}</>;
  }

  const transformClass =
    side === "right"
      ? "-translate-y-1/2"
      : side === "bottom"
      ? "-translate-x-1/2"
      : "-translate-x-1/2 -translate-y-full";

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={updatePosition}
        onMouseLeave={hide}
        onFocus={updatePosition}
        onBlur={hide}
        onClick={hide}
        className={cn("inline-flex", className)}
      >
        {children}
      </span>
      {coords &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            role="tooltip"
            style={{ top: coords.top, left: coords.left }}
            className={cn(
              "pointer-events-none fixed z-[80] whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium bg-[#161B19] text-[#F8F9F5] border border-white/15 shadow-sm transition-opacity duration-100",
              transformClass
            )}
          >
            {label}
          </span>,
          document.body
        )}
    </>
  );
}
