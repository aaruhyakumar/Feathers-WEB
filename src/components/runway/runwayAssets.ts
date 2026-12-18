"use client";

import { BASE_PATH } from "@/config/site";
import type { RunwayCategoryId } from "@/components/runway/runwayData";

export type AssetLoadStatus = "loading" | "ready" | "error";

export interface AssetBounds {
  naturalWidth: number;
  naturalHeight: number;
  /** Fraction of bitmap width occupied by opaque subject pixels (0.1..1) */
  fillW: number;
  /** Fraction of bitmap height occupied by opaque subject pixels (0.1..1) */
  fillH: number;
  /** Horizontal visual center offset relative to bitmap center (-0.5..0.5) */
  offsetX: number;
  /** Vertical visual center offset relative to bitmap center (-0.5..0.5) */
  offsetY: number;
}

type CompactBounds = readonly [number, number, number, number, number, number];

// Precomputed alpha-channel bounding metrics so the 3D showcase frames products
// synchronously without downloading multi-megabyte raw PNGs solely to sample 96px bounds.
const PRECOMPUTED_BOUNDS: Record<string, CompactBounds> = {
  "/images/find-your-gear-racquet.png": [423, 1024, 0.6979, 0.9483, 0, -0.0065],
  "/images/find-your-gear-shuttlecock.png": [679, 679, 0.875, 0.8958, -0.0052, -0.0052],
  "/images/runway-racket-crimson.png": [398, 906, 0.6458, 0.9224, -0.0052, -0.0046],
  "/images/runway-racket-navy.png": [308, 702, 0.6875, 0.9269, -0.0052, -0.0023],
  "/images/runway-racket-volt.png": [345, 785, 0.6354, 0.9266, -0.0104, -0.0023],
  "/images/runway-racket-white.png": [401, 912, 0.625, 0.922, -0.0052, 0],
  "/images/runway-unstrung-crimson.png": [398, 906, 0.6458, 0.9224, -0.0052, -0.0046],
  "/images/runway-unstrung-emerald.png": [450, 900, 0.5521, 0.9063, 0, -0.0026],
  "/images/runway-unstrung-navy.png": [308, 702, 0.6875, 0.9269, -0.0052, -0.0023],
  "/images/runway-unstrung-silver.png": [423, 1024, 0.6979, 0.9483, 0, -0.0065],
  "/images/runway-unstrung-volt.png": [345, 785, 0.6354, 0.9266, -0.0104, -0.0023],
  "/images/runway-unstrung-white.png": [401, 912, 0.625, 0.922, -0.0052, 0],
  "/products/arcsaber-11-pro-emerald/back.png": [1600, 3200, 0.8542, 0.9219, -0.0052, 0.0052],
  "/products/arcsaber-11-pro-emerald/front.png": [1600, 3200, 0.5625, 0.9063, -0.0052, -0.0026],
  "/products/arcsaber-7-pro-tour/back.png": [1600, 3200, 0.8542, 0.9219, -0.0052, 0.0052],
  "/products/arcsaber-7-pro-tour/front.png": [1600, 3200, 0.5625, 0.9063, -0.0052, -0.0026],
  "/products/astrox-100-zz-kurenai/back.png": [1600, 3200, 0.8542, 0.9167, -0.0052, 0.0078],
  "/products/astrox-100-zz-kurenai/front.png": [1600, 3200, 0.5625, 0.901, -0.0052, 0],
  "/products/astrox-77-pro-blaze/back.png": [1600, 3200, 0.8542, 0.9219, -0.0052, 0.0052],
  "/products/astrox-77-pro-blaze/front.png": [1600, 3200, 0.5417, 0.901, -0.0052, -0.0052],
  "/products/astrox-88d-pro-silver/back.png": [1600, 3200, 0.8542, 0.9219, -0.0052, 0.0052],
  "/products/astrox-88d-pro-silver/front.png": [1600, 3200, 0.5417, 0.901, -0.0052, -0.0052],
  "/products/astrox-99-pro-cherry/back.png": [1600, 3200, 0.8542, 0.9167, -0.0052, 0.0078],
  "/products/astrox-99-pro-cherry/front.png": [1600, 3200, 0.5625, 0.901, -0.0052, 0],
  "/products/duora-z-strike-pearl/back.png": [1600, 3200, 0.8542, 0.9167, -0.0052, 0.0078],
  "/products/duora-z-strike-pearl/front.png": [1600, 3200, 0.5208, 0.901, -0.0052, 0],
  "/products/nanoflare-1000-z-volt/back.png": [1600, 3200, 0.8542, 0.9167, -0.0052, 0.0078],
  "/products/nanoflare-1000-z-volt/front.png": [1600, 3200, 0.5208, 0.8958, -0.0052, -0.0026],
  "/products/nanoflare-700-pro-cyan/back.png": [1600, 3200, 0.8542, 0.9167, -0.0052, 0.0078],
  "/products/nanoflare-700-pro-cyan/front.png": [1600, 3200, 0.5208, 0.901, -0.0052, 0],
  "/products/nanoflare-800-pro/back.png": [1600, 3200, 0.8542, 0.9167, -0.0052, 0.0078],
  "/products/nanoflare-800-pro/front.png": [1600, 3200, 0.5208, 0.8958, -0.0052, -0.0026],
  "/products/power-cushion-65z3-sand/back.png": [2400, 1600, 0.8542, 0.8906, -0.0052, 0.0156],
  "/products/power-cushion-65z3-sand/front.png": [2400, 1600, 0.7708, 0.8438, -0.0052, -0.0078],
  "/products/power-cushion-88-dial-sand/back.png": [2400, 1600, 0.8542, 0.8906, -0.0052, 0.0156],
  "/products/power-cushion-88-dial-sand/front.png": [2400, 1600, 0.7708, 0.8438, -0.0052, -0.0078],
  "/products/power-cushion-aerus-z-ice/back.png": [2400, 1600, 0.8542, 0.8906, -0.0052, 0.0156],
  "/products/power-cushion-aerus-z-ice/front.png": [2400, 1600, 0.8333, 0.8438, -0.0052, -0.0078],
  "/products/power-cushion-cascade-navy/back.png": [2400, 1600, 0.8542, 0.75, -0.0052, 0.0859],
  "/products/power-cushion-cascade-navy/front.png": [2400, 1600, 0.8333, 0.5625, -0.0052, -0.0078],
  "/products/power-cushion-comfort-z-teal/back.png": [2400, 1600, 0.8542, 0.7031, -0.0052, 0.1094],
  "/products/power-cushion-comfort-z-teal/front.png": [2400, 1600, 0.8333, 0.4688, -0.0052, -0.0078],
  "/products/power-cushion-eclipsion-z3-slate/back.png": [2400, 1600, 0.8542, 0.7188, -0.0052, 0.1016],
  "/products/power-cushion-eclipsion-z3-slate/front.png": [2400, 1600, 0.8438, 0.5, -0.0104, -0.0078],
  "/products/power-cushion-infinity-navy/back.png": [2400, 1600, 0.8542, 0.75, -0.0052, 0.0859],
  "/products/power-cushion-infinity-navy/front.png": [2400, 1600, 0.8333, 0.5625, -0.0052, -0.0078],
  "/products/power-cushion-strider-flow/back.png": [2400, 1600, 0.8542, 0.7188, -0.0052, 0.1016],
  "/products/power-cushion-strider-flow/front.png": [2400, 1600, 0.8438, 0.5, -0.0104, -0.0078],
  "/products/pro-9pcs-bag-magenta/back.png": [2000, 2000, 0.8542, 0.8021, -0.0052, 0.0625],
  "/products/pro-9pcs-bag-magenta/front.png": [2000, 2000, 0.8542, 0.6667, -0.0052, -0.0052],
  "/products/pro-performance-socks-navy/back.png": [2000, 2600, 0.8542, 0.888, -0.0052, 0.02],
  "/products/pro-performance-socks-navy/front.png": [2000, 2600, 0.7708, 0.84, -0.0052, -0.004],
  "/products/pro-racquet-bag-92429-obsidian/back.png": [2000, 2000, 0.8542, 0.7396, -0.0052, 0.0938],
  "/products/pro-racquet-bag-92429-obsidian/front.png": [2000, 2000, 0.8542, 0.5417, -0.0052, -0.0052],
  "/products/pro-rectangle-bag-navy-gold/back.png": [2000, 2000, 0.8542, 0.7708, -0.0052, 0.0781],
  "/products/pro-rectangle-bag-navy-gold/front.png": [2000, 2000, 0.8542, 0.6042, -0.0052, -0.0052],
  "/products/pro-tournament-bag-white/back.png": [2000, 2000, 0.8542, 0.6354, -0.0052, 0.1458],
  "/products/pro-tournament-bag-white/front.png": [2000, 2000, 0.8438, 0.3333, -0.0104, -0.0052],
  "/products/super-grap-ac102ex-black/back.png": [2000, 2000, 0.8542, 0.8958, -0.0052, 0.0156],
  "/products/super-grap-ac102ex-black/front.png": [2000, 2000, 0.5, 0.8542, -0.0052, -0.0052],
  "/products/super-grap-ac102ex-red/back.png": [2000, 2000, 0.8542, 0.8958, -0.0052, 0.0156],
  "/products/super-grap-ac102ex-red/front.png": [2000, 2000, 0.5417, 0.8542, -0.0052, -0.0052],
  "/products/super-grap-roll-volt/back.png": [2000, 2000, 0.8542, 0.8854, -0.0052, 0.0208],
  "/products/super-grap-roll-volt/front.png": [2000, 2000, 0.7917, 0.8333, -0.0052, -0.0052],
  "/products/team-crew-tee-white/back.png": [2000, 2600, 0.8542, 0.808, -0.0052, 0.06],
  "/products/team-crew-tee-white/front.png": [2000, 2600, 0.8438, 0.68, -0.0104, -0.004],
  "/products/team-duffel-92421-crimson/back.png": [2000, 2000, 0.8542, 0.875, -0.0052, 0.026],
  "/products/team-duffel-92421-crimson/front.png": [2000, 2000, 0.8333, 0.8125, -0.0052, -0.0052],
};

const boundsCache = new Map<string, AssetBounds>();
const errorSet = new Set<string>();
const inflight = new Map<string, Promise<AssetBounds | null>>();

function lookupPrecomputed(src: string): AssetBounds | null {
  const normalized =
    BASE_PATH && src.startsWith(BASE_PATH) ? src.slice(BASE_PATH.length) : src;
  const tuple = PRECOMPUTED_BOUNDS[normalized] ?? PRECOMPUTED_BOUNDS[src];
  if (!tuple) return null;
  return {
    naturalWidth: tuple[0],
    naturalHeight: tuple[1],
    fillW: tuple[2],
    fillH: tuple[3],
    offsetX: tuple[4],
    offsetY: tuple[5],
  };
}

function getMeasurementProbeUrl(src: string): string {
  // In Next.js server mode, sample a tiny 128px optimized thumbnail rather than raw multi-MB PNGs
  if (!BASE_PATH && src.startsWith("/") && !src.startsWith("/_next/")) {
    return `/_next/image?url=${encodeURIComponent(src)}&w=128&q=50`;
  }
  return src;
}

export function getCachedAssetStatus(src: string): {
  status: AssetLoadStatus;
  bounds: AssetBounds | null;
} {
  if (!src) return { status: "error", bounds: null };
  if (errorSet.has(src)) return { status: "error", bounds: null };
  const precomputed = lookupPrecomputed(src);
  if (precomputed) return { status: "ready", bounds: precomputed };
  const cached = boundsCache.get(src);
  if (cached) return { status: "ready", bounds: cached };
  return { status: "loading", bounds: null };
}

/**
 * Frees cached dynamic measurements and clears transient error markers for
 * inactive products so switching categories does not accumulate stale memory.
 */
export function disposeRunwayAssetCache(keepUrls?: Set<string>): void {
  for (const key of Array.from(boundsCache.keys())) {
    if (!keepUrls || !keepUrls.has(key)) {
      boundsCache.delete(key);
    }
  }
  for (const key of Array.from(errorSet.keys())) {
    if (!keepUrls || !keepUrls.has(key)) {
      errorSet.delete(key);
    }
  }
}

function measureBitmap(img: HTMLImageElement): AssetBounds {
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  try {
    const sampleW = Math.min(96, natW);
    const sampleH = Math.max(1, Math.round(natH * (sampleW / natW)));
    const canvas = document.createElement("canvas");
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return { naturalWidth: natW, naturalHeight: natH, fillW: 0.8, fillH: 0.8, offsetX: 0, offsetY: 0 };
    }
    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;
    // Free scratch canvas backing memory immediately
    canvas.width = 0;
    canvas.height = 0;
    let minX = sampleW;
    let minY = sampleH;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < sampleH; y++) {
      const rowOffset = y * sampleW;
      for (let x = 0; x < sampleW; x++) {
        if (pixels[(rowOffset + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return { naturalWidth: natW, naturalHeight: natH, fillW: 0.8, fillH: 0.8, offsetX: 0, offsetY: 0 };
    }

    const fillW = Math.max(0.15, (maxX - minX + 1) / sampleW);
    const fillH = Math.max(0.15, (maxY - minY + 1) / sampleH);
    const offsetX = (minX + maxX) / (2 * sampleW) - 0.5;
    const offsetY = (minY + maxY) / (2 * sampleH) - 0.5;
    return {
      naturalWidth: natW,
      naturalHeight: natH,
      fillW,
      fillH,
      offsetX,
      offsetY,
    };
  } catch {
    return { naturalWidth: natW, naturalHeight: natH, fillW: 0.8, fillH: 0.8, offsetX: 0, offsetY: 0 };
  }
}

export function loadAndMeasureAsset(src: string): Promise<AssetBounds | null> {
  if (!src || typeof window === "undefined") {
    return Promise.resolve(null);
  }
  const precomputed = lookupPrecomputed(src);
  if (precomputed) {
    return Promise.resolve(precomputed);
  }
  if (errorSet.has(src)) {
    return Promise.resolve(null);
  }
  const existing = boundsCache.get(src);
  if (existing) {
    return Promise.resolve(existing);
  }
  const pending = inflight.get(src);
  if (pending) {
    return pending;
  }

  const promise = new Promise<AssetBounds | null>((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        errorSet.add(src);
        inflight.delete(src);
        resolve(null);
        return;
      }
      const measured = measureBitmap(img);
      boundsCache.set(src, measured);
      inflight.delete(src);
      resolve(measured);
    };
    img.onerror = () => {
      errorSet.add(src);
      inflight.delete(src);
      resolve(null);
    };
    img.src = getMeasurementProbeUrl(src);
  });

  inflight.set(src, promise);
  return promise;
}

export interface FramedCardBox {
  boxWidth: number;
  boxHeight: number;
  offsetXPercent: number;
  offsetYPercent: number;
}

const CENTER_MAX_SCALE = 1.04;

export function computeRunwayCardFrame({
  stageWidth,
  stageHeight,
  categoryId,
  productCategory,
  bounds,
}: {
  stageWidth: number;
  stageHeight: number;
  categoryId: RunwayCategoryId;
  productCategory?: string;
  bounds: AssetBounds | null;
}): FramedCardBox {
  const safeW = Math.max(280, stageWidth || 760);
  const safeH = Math.max(360, stageHeight || 580);
  const isCompact = safeW < 640;

  // Reserve guaranteed space for top discovery bar & bottom controls so nothing clips
  const topClearance = isCompact ? 54 : 60;
  const bottomClearance = isCompact ? 76 : 86;
  const usableH = Math.max(180, safeH - topClearance - bottomClearance);
  const usableW = Math.max(200, safeW - (isCompact ? 36 : 72));

  // Scale product elements conservatively so they sit with generous studio breathing room
  // inside the existing stage without altering container structure
  const maxCenterHeight = Math.floor((usableH * 0.72) / CENTER_MAX_SCALE);
  const maxCenterWidth = Math.floor(
    Math.min(isCompact ? usableW * 0.52 : usableW * 0.33, 300) / CENTER_MAX_SCALE
  );

  // Fallback category proportions before bitmap metrics finish loading
  const defaultAspect =
    productCategory === "racquets" || categoryId === "rackets"
      ? 0.48
      : categoryId === "footwear"
        ? 1.5
        : 1.0;

  const aspect =
    bounds && bounds.naturalWidth > 0 && bounds.naturalHeight > 0
      ? bounds.naturalWidth / bounds.naturalHeight
      : defaultAspect;

  const visualW = bounds ? bounds.fillW : 0.75;
  const visualH = bounds ? bounds.fillH : 0.78;

  // Compute raw target box aiming for balanced visual silhouette within safe limits
  let targetW = maxCenterWidth;
  let targetH = targetW / aspect;

  if (targetH > maxCenterHeight) {
    targetH = maxCenterHeight;
    targetW = targetH * aspect;
  }

  // Compensate slightly if a product bitmap has excess transparent margin (e.g. fillH=0.33 wide bag)
  // while strictly clamping rendered opaque pixels within stage safe-zone.
  const effectiveFill = Math.max(visualW, visualH);
  if (effectiveFill < 0.78) {
    const boost = Math.min(1.15, 0.78 / effectiveFill);
    const boostedW = targetW * boost;
    const boostedH = targetH * boost;
    if (boostedW * visualW <= maxCenterWidth && boostedH * visualH <= maxCenterHeight) {
      targetW = Math.min(maxCenterWidth * 1.08, boostedW);
      targetH = Math.min(maxCenterHeight * 1.06, boostedH);
    }
  }

  return {
    boxWidth: Math.round(targetW),
    boxHeight: Math.round(targetH),
    offsetXPercent: bounds ? +(Math.max(-12, Math.min(12, -bounds.offsetX * 100))).toFixed(2) : 0,
    offsetYPercent: bounds ? +(Math.max(-12, Math.min(12, -bounds.offsetY * 100))).toFixed(2) : 0,
  };
}
