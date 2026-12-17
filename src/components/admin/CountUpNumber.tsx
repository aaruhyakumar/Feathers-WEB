"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionContext } from "@/providers/MotionProvider";

interface CountUpNumberProps {
  value: number;
  formatter?: (n: number) => string;
  durationMs?: number;
}

/**
 * Counts up from 0 to `value` once when first displayed, honoring reduced motion.
 */
export function CountUpNumber({
  value,
  formatter = (n) => Math.round(n).toLocaleString("en-IN"),
  durationMs = 420,
}: CountUpNumberProps) {
  const { reducedMotion } = useMotionContext();
  const [displayValue, setDisplayValue] = useState<number>(() =>
    reducedMotion || durationMs <= 0 ? value : 0
  );
  const currentRenderedRef = useRef<number>(
    reducedMotion || durationMs <= 0 ? value : 0
  );

  useEffect(() => {
    if (reducedMotion || durationMs <= 0) {
      currentRenderedRef.current = value;
      return;
    }

    const from = currentRenderedRef.current;
    if (from === value) {
      return;
    }

    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (value - from) * eased);
      currentRenderedRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        currentRenderedRef.current = value;
        setDisplayValue(value);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs, reducedMotion, value]);

  const rendered =
    reducedMotion || durationMs <= 0 ? value : displayValue;

  return <span className="tabular-nums">{formatter(rendered)}</span>;
}
