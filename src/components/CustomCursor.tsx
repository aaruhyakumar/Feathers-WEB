"use client";

import { useEffect } from "react";

/**
 * Ensures clean native pointer affordances across mouse, trackpad, and touch devices
 * without floating mix-blend-difference overlays blocking cards or controls.
 */
export function CustomCursor() {
  useEffect(() => {
    document.documentElement.classList.remove("has-custom-cursor");
  }, []);

  return null;
}
