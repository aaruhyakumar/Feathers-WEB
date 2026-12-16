---
name: liquid-glass-js
description: >-
  Use when implementing Apple-inspired Liquid Glass WebGL refraction, layered
  containers, and translucent pill/rounded UI controls using dashersw/liquid-glass-js.
---

# Liquid Glass JS Integration Guide

Reference repository: https://github.com/dashersw/liquid-glass-js (vanilla WebGL2 glass renderer — not distributed as an npm package; files live directly in the repository root: `container.js`, `button.js`, `controls.css`, `glass.css`, `styles.css`).

## Core Concepts & API

`liquid-glass-js` renders WebGL refraction/blur layers synced to DOM element bounds (`Container` and `Button`), sampling page pixels via `html2canvas` (`html2canvas@1.4.1`) or parent glass containers for nested glass layers.

- **`Container` options:**
  - `borderRadius` (`number`, default `48`)
  - `type`: `'rounded' | 'circle' | 'pill'` (default `'rounded'`)
  - `tintOpacity` (`number`, `0..1`, default `0.2`)
  - Methods: `container.addChild(child)`, `container.removeChild(child)`, `container.updateSizeFromDOM()`
- **`Button` (extends `Container`) options:**
  - `text` (`string`), `size` (`number`, font size px), `type` (`'rounded' | 'circle' | 'pill'`), `onClick` (`(text) => void`), `warp` (`boolean`, center distortion), `tintOpacity` (`number`).

## Usage Rules in Next.js / React

1. Treat `container.js` and `button.js` as browser-only imperative modules: load/initialize strictly inside `"use client"` `useEffect` hooks and clean up DOM nodes/listeners on unmount.
2. Call `container.updateSizeFromDOM()` on resize/layout changes rather than polling inside `requestAnimationFrame`.
3. **Performance Guardrail:** Page-background rasterization (`html2canvas`) is expensive on large scrolling storefronts. Apply liquid-glass overlays selectively on localized surfaces (headers, floating controls, modals) rather than wrapping full scrolling product grids, and offer pure CSS `backdrop-filter: blur(...)` fallbacks for mobile / `lowPerf` / `prefers-reduced-motion` clients.

## Verification

1. Confirm all `window` / `document` references run strictly client-side after mount so Next.js SSR/build succeeds cleanly.
2. Verify pointer clicks (`onClick`), focus states, and crisp accessible text contrast on translucent surfaces.
