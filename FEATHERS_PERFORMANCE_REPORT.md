# FEATHERS BADMINTON — CORE WEB VITALS & PERFORMANCE OPTIMIZATION REPORT

**Target Website:** `https://feature-kappa.vercel.app/`  
**Test Environment:** Local production server (`next start -p 3000` after `next build`) audited via Google Chrome Headless Lighthouse (`Performance` & `SEO`).  
**Laboratory vs Field Note:** All scores, LCP, FCP, TBT, CLS, and byte weights below are **Lighthouse laboratory measurements** (mobile uses simulated slow 4G / CPU throttling; desktop uses desktop throttling). Real-user field Core Web Vitals (**LCP**, **INP <= 200ms**, **CLS <= 0.1**) require Chrome User Experience Report (CrUX) / Google Search Console traffic telemetry post-deployment. **TBT** (`0 ms–10 ms` lab) serves as the laboratory proxy for **INP** responsiveness.

---

## 1. Baseline vs Post-Optimization Lighthouse Results

### A. Core Audited Routes (Before vs After)

| Route & Device | Baseline Score | Optimized Score | Baseline LCP | Optimized LCP | Baseline CLS -> After CLS | TBT (After) | Baseline Transfer -> After Transfer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Homepage `/` (Desktop)** | `68` | **`100`** | `5.9 s` | **`0.4 s`** | `0` -> **`0`** | **`0 ms`** | `16,101 KiB` -> **`929 KiB`** (`-94.2%`) |
| **Homepage `/` (Mobile)** | `65` | **`91`** | `35.4 s` | **`3.5 s`** | `0` -> **`0.004`** | **`0 ms`** | `15,811 KiB` -> **`782 KiB`** (`-95.1%`) |
| **Collection `/collections/racquets` (Mobile)** | `74` | **`87`** | `31.0 s` | **`4.1 s`** | `0` -> **`0`** | **`0 ms`** | `6,876 KiB` -> **`829 KiB`** (`-87.9%`) |
| **PDP `/products/astrox-100-zz-kurenai` (Mobile)** | `73` | **`95`** | `9.5 s` | **`2.8 s`** | `0.065` -> **`0.065`** | **`0 ms`** | `7,802 KiB` -> **`725 KiB`** (`-90.7%`) |

### B. Additional Post-Optimization Mobile Route Checks

| Route (Mobile) | Perf Score | FCP | LCP | CLS | TBT | Total Transfer | Console Errors | Failed Requests |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/tournaments` | **`100`** | `1.1 s` | `1.1 s` | `0` | `0 ms` | `565 KiB` | `0` | `0` |
| `/cart` | **`100`** | `1.1 s` | `1.1 s` | `0` | `0 ms` | `480 KiB` | `0` | `0` |
| `/wishlist` | **`100`** | `1.1 s` | `1.1 s` | `0` | `0 ms` | `552 KiB` | `0` | `0` |
| `/account` | **`83`** | `1.1 s` | `4.7 s` | `0` | `10 ms` | `508 KiB` | `0` | `0` |

* **SEO Score (Homepage Mobile):** Verified `100` (`seoScore: 100`) before and after optimization.  
* **Failed Network Requests Fixed:** Eliminated the `401` request from `/api/customer/auth/me` on guest page loads (`failed: []` across every optimized route).

---

## 2. Files Modified & Optimizations Implemented

### A. Image Optimization (`AVIF/WebP`, Responsive `sizes`, LCP Prioritization)
- **[next.config.ts](file:///Users/meghana22/Downloads/Feathers-website-main/next.config.ts):** Enabled Next.js Image Optimization with `formats: ["image/avif", "image/webp"]`, tailored responsive `deviceSizes`/`imageSizes`, `minimumCacheTTL: 2592000`, and `Cache-Control: public, max-age=2592000, stale-while-revalidate=86400` headers for `/hero/*`, `/images/*`, and `/products/*`.
- **[src/app/page.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/page.tsx):** Removed raw `<link rel="preload">` tags pointing at uncompressed `/hero/arena-stadium-bg.jpg` (`461 KB`) and `/hero/arena-racket.png` (`1.69 MB`) so Next.js `<Image priority />` preloads compressed `AVIF/WebP` derivatives instead (`50 KB` on mobile hero racket).
- **Converted `<img>` to Next.js `<Image>` with explicit dimensions & `sizes`:**
  - [src/components/HeroSlot.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/HeroSlot.tsx) (`priority` on LCP racket, backdrop, and shuttle; `loading="lazy"` on decorative mirror reflection)
  - [src/components/sections/FindYourGear.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/sections/FindYourGear.tsx)
  - [src/components/sections/BagsAndApparel.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/sections/BagsAndApparel.tsx)
  - [src/components/AccessoryArtwork.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/AccessoryArtwork.tsx)
  - [src/components/CompactProductCard.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/CompactProductCard.tsx)
  - [src/components/ProductDetailClient.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/ProductDetailClient.tsx)
  - [src/components/Header.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/Header.tsx)
  - [src/app/collections/[slug]/page.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/collections/%5Bslug%5D/page.tsx)
  - [src/components/GuidesHubClient.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/GuidesHubClient.tsx)
  - [src/components/GuideArticleView.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/GuideArticleView.tsx)

### B. 3D Runway Performance & Motion Optimization
- **[src/components/sections/CourtRunwaySection.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/sections/CourtRunwaySection.tsx):**
  - Replaced continuous eternal 60fps `requestAnimationFrame` loops across all 3 homepage runway instances with **demand-driven physics** that stop automatically when the spring and pointer tilt settle (`wakeAnimRef` resumes on drag, arrow/dot click, category switch, autoplay tick, or viewport entry).
  - Added `IntersectionObserver` (`rootMargin: "220px 0px"`) and `document.visibilityState` checks so off-screen 3D sections pause both physics `rAF` frames and autoplay `setInterval` timers completely.
  - Replaced per-frame `stage.clientWidth` DOM layout reads inside the `rAF` loop with a `ResizeObserver`.
  - Disabled costly CSS `blur()` filters on compact mobile viewports alongside existing `reducedMotion` and `lowPerf` fallbacks.
  - Replaced eager off-screen `<img>` loading across runway cards with lazy `<Image>` (`loading="lazy"`, `quality={78}`).
  - Converted `ProductSpotlightModal` and `CourtKitDialog` to lazy `next/dynamic(..., { ssr: false })` imports.

### C. JavaScript Bundle, Global Chrome & Network Efficiency
- **[src/providers/MotionProvider.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/providers/MotionProvider.tsx) & [src/components/rail/HangingRail.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/rail/HangingRail.tsx):** Removed unused `SplitText` and moved `Flip`, `Draggable`, and `InertiaPlugin` registration out of the global layout provider into `HangingRail.tsx` (reducing unused JS on homepage mobile from `72 KiB` to `47 KiB`).
- **[src/components/StorefrontChrome.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/StorefrontChrome.tsx):** Dynamically loaded non-critical chrome overlays (`Preloader`, `CustomCursor`, `GrainOverlay`, `ClickSpark`) with `{ ssr: false }`.
- **[src/app/api/customer/auth/me/route.ts](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/api/customer/auth/me/route.ts):** Changed unauthenticated session check response from HTTP `401` to HTTP `200 { user: null }`, eliminating failed-request console/network errors on guest page visits.
- **Font Status ([src/app/layout.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/layout.tsx)):** `Inter` and `Inter_Tight` are served via `next/font/google` (`display: "swap"`, `woff2`, 4 files totaling `~221 KiB` before font subsetting; `cls: 0` on text swap).

---

## 3. Remaining Performance Bottlenecks & Next Recommendations

1. **Mobile 4G LCP Target (`<= 2.5 s`):** Under Lighthouse's throttled 4G Moto G4 profile, LCP on `/account` (`4.7 s`), `/collections/racquets` (`4.1 s`), `/` (`3.5 s`), and `/products/astrox-100-zz-kurenai` (`2.8 s`) still exceeds `2.5 s` (`lcp-discovery-insight` flagged missing explicit `fetchPriority="high"` attribute on hero/PDP `Image` tags, plus mobile hydration latency across client-rendered filter grids and large `/account` client bundle).
2. **Large Client Account Component:** `/account` loads a monolithic client page (`src/app/account/page.tsx`) causing `4.7 s` mobile 4G LCP; splitting `/account` dashboard panels with `next/dynamic` will lower its client JS parse time.
3. **Uncompressed Source Assets on Disk (`public/products` = `59 MB`, `public/hero` = `2.9 MB`):** While Next.js Image Optimization compresses them dynamically to `9–50 KB` AVIFs on Node/Vercel runtimes, compressing source PNG/JPG files directly will reduce repository size and keep `GITHUB_PAGES` (`unoptimized: true`) static builds fast.
4. **Field CWV Telemetry Needed:** Verify real-user `LCP`, `INP`, and `CLS` in Google Search Console **Core Web Vitals** once deployed traffic collects CrUX samples.
