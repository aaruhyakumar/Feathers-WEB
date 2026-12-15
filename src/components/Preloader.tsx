"use client";

import { useEffect } from "react";
import { useMotionContext } from "@/providers/MotionProvider";

/**
 * Disabled blocking curtain so the hero opening composition renders immediately on initial paint.
 */
export function Preloader() {
  const { preloaderDone, setPreloaderDone } = useMotionContext();

  useEffect(() => {
    if (!preloaderDone) {
      setPreloaderDone(true);
    }
  }, [preloaderDone, setPreloaderDone]);

  return null;
}
