"use client";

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

const boundsCache = new Map<string, AssetBounds>();
const errorSet = new Set<string>();
const inflight = new Map<string, Promise<AssetBounds | null>>();

export function getCachedAssetStatus(src: string): {
  status: AssetLoadStatus;
  bounds: AssetBounds | null;
} {
  if (!src) return { status: "error", bounds: null };
  if (errorSet.has(src)) return { status: "error", bounds: null };
  const cached = boundsCache.get(src);
  if (cached) return { status: "ready", bounds: cached };
  return { status: "loading", bounds: null };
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
    img.src = src;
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
