"use client";

export type DeviceRenderTier = "high" | "balanced" | "static";

let cachedWebGL: boolean | null = null;

/**
 * Safely checks whether WebGL rendering is available without leaking contexts.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === "undefined") return true;
  if (cachedWebGL !== null) return cachedWebGL;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext("experimental-webgl");
    if (!gl) {
      cachedWebGL = false;
      return false;
    }
    const loseExt = (gl as WebGLRenderingContext).getExtension?.(
      "WEBGL_lose_context"
    );
    loseExt?.loseContext();
    cachedWebGL = true;
    return true;
  } catch {
    cachedWebGL = false;
    return false;
  }
}

/**
 * Determines adaptive rendering quality tier from motion preference, WebGL support,
 * hardware concurrency, device memory, and network Save-Data hints.
 */
export function getDeviceRenderTier(
  reducedMotion: boolean,
  lowPerf: boolean
): DeviceRenderTier {
  if (reducedMotion) return "static";
  if (typeof window === "undefined") return "high";
  if (!isWebGLAvailable()) return "static";

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return "static";
  const eff = nav.connection?.effectiveType;
  if (eff === "slow-2g" || eff === "2g") return "static";

  if (lowPerf) return "balanced";
  if (
    (typeof nav.hardwareConcurrency === "number" &&
      nav.hardwareConcurrency <= 4) ||
    (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4)
  ) {
    return "balanced";
  }

  return "high";
}
