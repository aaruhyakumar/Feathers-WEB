---
name: liquid-logo
description: >-
  Use when rendering interactive liquid-metal shader effects on SVG or PNG logos
  in Next.js using the patterns from paper-design/liquid-logo.
---

# Liquid Logo Shader Guide

Reference repository: https://github.com/paper-design/liquid-logo (Next.js App Router + WebGL2 fragment shader + `@paper-design/shaders-react`).

## Architecture Overview

The `paper-design/liquid-logo` pattern transforms static crisp monochrome logos (`SVG` / `PNG`) into dynamic liquid-metal shaders using a full-screen WebGL2 quad (`#version 300 es`) driven by six core shader parameters:

- `refraction` (`0` – `0.06`, default `0.015`): Distortion intensity across metallic edge contours.
- `edge` (`0` – `1`, default `0.4`): Metallic rim sharpness.
- `patternBlur` (`0` – `0.05`, default `0.005`): Softness of surface pattern reflections.
- `liquid` (`0` – `1`, default `0.07`): Fluid displacement distortion strength.
- `speed` (`0` – `1`, default `0.3`): Animation speed multiplier feeding `u_time`.
- `patternScale` (`1` – `10`, default `2`): Frequency scale of the chrome/liquid stripes.

Key uniforms expected by `liquid-frag.ts`:
`u_image_texture`, `u_time`, `u_ratio`, `u_img_ratio`, `u_patternScale`, `u_refraction`, `u_edge`, `u_patternBlur`, `u_liquid`.

## Implementation Steps

1. Prepare a clean high-contrast logo asset (`SVG` or transparent `PNG`) and rasterize it into `ImageData` (as shown in `src/hero/parse-logo-image.ts`).
2. Mount a `"use client"` `<canvas>` component using `WebGL2RenderingContext` (`canvas.getContext("webgl2")`) dynamically imported via `next/dynamic(..., { ssr: false })`.
3. Render a static `<svg>` or `<Image>` fallback underneath so initial `LCP` renders immediately before WebGL2 compilation and when `prefers-reduced-motion: reduce` or WebGL2 is unavailable.
4. Cancel `requestAnimationFrame` cleanly on unmount, when `document.visibilityState !== "visible"`, or when the logo canvas leaves the viewport (`IntersectionObserver`).

## Verification

1. Check WebGL2 fallback renders the static logo crisply if `getContext("webgl2")` returns `null`.
2. Run `npx tsc --noEmit` and `npm run build` to ensure zero SSR DOM reference errors (`canvas`, `ImageData`).
3. Confirm `speed: 0` or static SVG renders when `prefers-reduced-motion: reduce` is enabled.
