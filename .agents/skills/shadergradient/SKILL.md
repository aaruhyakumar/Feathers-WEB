---
name: shadergradient
description: >-
  Use when implementing or integrating interactive 3D animated shader gradient
  backgrounds in React or Next.js using ruucm/shadergradient (@shadergradient/react).
---

# ShaderGradient Integration Guide

Reference repository: https://github.com/ruucm/shadergradient (`@shadergradient/react` v2.x).

## Packages & React Compatibility

- Core renderer package: `@shadergradient/react` (exports `ShaderGradientCanvas` and `ShaderGradient`).
- Stateless UI controls live in `@shadergradient/ui` (ESM build, separate from core renderer).
- **Important Compatibility Rule (Next.js App Router / React 19):**
  - React `^19.0.0` (including Next.js 15/16 App Router) **requires** `@react-three/fiber` `^9.0.0` and `three` `>=0.158.0`. Do not pair React 19 with `@react-three/fiber@8`.
- Install command for React 19 / Next.js App Router:
  ```bash
  npm i @shadergradient/react @react-three/fiber@^9 three three-stdlib camera-controls
  npm i -D @types/three
  ```

## Next.js App Router Implementation Pattern

1. Always render `ShaderGradientCanvas` inside a `"use client"` component loaded lazily via `next/dynamic(..., { ssr: false })` so WebGL / Three.js does not bloat initial SSR renders or execute during SSR.
2. Provide a lightweight CSS gradient fallback when `prefers-reduced-motion: reduce` is active or WebGL initialization is unavailable.
3. Pause off-screen canvases or defer mounting with `IntersectionObserver` to protect Core Web Vitals (`LCP` and `TBT`).

```tsx
"use client";

import dynamic from "next/dynamic";

const ShaderGradientCanvas = dynamic(
  () => import("@shadergradient/react").then((m) => m.ShaderGradientCanvas),
  { ssr: false }
);
const ShaderGradient = dynamic(
  () => import("@shadergradient/react").then((m) => m.ShaderGradient),
  { ssr: false }
);

export function HeroShaderBackdrop() {
  return (
    <div className="relative h-full w-full overflow-hidden">
      <ShaderGradientCanvas
        style={{ position: "absolute", inset: 0 }}
        pixelDensity={1.25}
        fov={45}
      >
        <ShaderGradient
          control="query"
          urlString="https://www.shadergradient.co/customize?animate=on&cDistance=3.6&cPolarAngle=90&type=plane&uFrequency=5.5&uSpeed=0.4&uStrength=4"
        />
      </ShaderGradientCanvas>
    </div>
  );
}
```

## Verification

1. Confirm `@react-three/fiber` resolves to `>=9.0.0` on React 19 (`npm ls @react-three/fiber`).
2. Run `npx tsc --noEmit` and `npm run build` to verify zero SSR `window` / `WebGL` errors during static prerendering.
3. Verify reduced-motion fallback renders cleanly without continuous off-screen GPU frames.
