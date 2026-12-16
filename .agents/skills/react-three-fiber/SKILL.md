---
name: react-three-fiber
description: >-
  Use when building declarative Three.js 3D scenes, product viewers, and canvas
  animations in React 19 and Next.js App Router with pmndrs/react-three-fiber.
---

# React Three Fiber (R3F) Guide

Reference repository: https://github.com/pmndrs/react-three-fiber (`@react-three/fiber`).

## Version Compatibility (Critical for React 19 / Next.js)

- **`react@19.x` requires `@react-three/fiber@^9.0.0`** (verified peer dependency in `packages/fiber/package.json`: `"react": ">=19 <19.4"`).
- **`@react-three/fiber@8.x` pairs only with `react@18.x`** and breaks on React 19 / Next.js App Router.
- Install command for React 19 projects:
  ```bash
  npm install three @types/three @react-three/fiber@^9
  ```

## Next.js App Router & Performance Best Practices

1. Isolate `<Canvas>` inside `"use client"` components loaded with `next/dynamic(..., { ssr: false })` and provide explicit container dimensions (`w-full h-[...]`) to maintain `CLS = 0`.
2. **Demand-Driven Rendering:** Prefer `frameloop="demand"` (`invalidate()`) or pause WebGL rendering (`frameloop={isInView && !reducedMotion ? "always" : "never"}`) via `IntersectionObserver` so off-screen 3D sections consume zero GPU cycles.
3. Cap `dpr={[1, 2]}` (or `[1, 1.5]` on mobile/low-end hardware) so high-DPI mobile screens do not over-render fragment shaders.
4. Mutate `mesh.current.rotation` / transforms inside `useFrame((state, delta) => ...)` using clamped `delta` rather than calling React `setState` inside `useFrame`.
5. Keep accessible fallback UI (high-res `<Image>`, keyboard controls, and `prefers-reduced-motion` static framing) for non-WebGL or reduced-motion environments.

## Verification

1. Verify React/R3F major version match (`@react-three/fiber` v9 with `react` 19).
2. Run `npx next typegen && npx tsc --noEmit && npm run build` cleanly.
3. Verify in browser DevTools that zero Three.js geometry/material leaks occur across route transitions and zero console errors appear.
