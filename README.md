# FEATHERS

> Specialized badminton equipment e-commerce platform built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Drizzle ORM, and interactive Three.js product visualization.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.0-162332?style=flat-square)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-162332?style=flat-square)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-162332?style=flat-square)](https://www.typescriptlang.org/)
[![Frontend Status](https://img.shields.io/badge/Customer%20Frontend-Conditional%20Design%20Freeze-475569?style=flat-square)](docs/audits/FEATHERS_FINAL_FRONTEND_REPORT.md)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Project Objectives](#2-project-objectives)
3. [Customer-Facing Features](#3-customer-facing-features)
4. [Administrative Capabilities & Implementation Status](#4-administrative-capabilities--implementation-status)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [Project Directory Structure](#7-project-directory-structure)
8. [Local Development Setup](#8-local-development-setup)
9. [Environment Variables](#9-environment-variables)
10. [Development, Build, Lint & Test Commands](#10-development-build-lint--test-commands)
11. [Responsive Design & Accessibility Verification](#11-responsive-design--accessibility-verification)
12. [Performance Verification Results](#12-performance-verification-results)
13. [Current Development Status](#13-current-development-status)
14. [Known Limitations & Pending Production Dependencies](#14-known-limitations--pending-production-dependencies)
15. [Audit Documentation](#15-audit-documentation)
16. [Deployment Configuration](#16-deployment-configuration)

---

## 1. Project Overview

**FEATHERS** is a specialized badminton equipment storefront and operations platform covering rackets, court footwear, kit bags, shuttlecocks, apparel, strings, grips, and accessories.

The platform pairs high-craft customer shopping workflows—interactive equipment matching, custom stringing configuration, side-by-side specification comparison, multi-item court kit assembly, and interactive product inspection—with a unified PostgreSQL-backed (or embedded PGlite) Next.js backend.

---

## 2. Project Objectives

- **Sport-Specific Discovery:** Help badminton players filter and choose gear using domain attributes (`weight` `3U/4U/5U`, `balance` `Head-heavy / Even / Head-light`, `shaft flexibility`, `playing level`, `playing style`, `grip size`, `string tension`, and `shoe sizing`) backed by real catalogue data.
- **Server-Verified Commerce:** Validate live pricing, stock limits, custom stringing service fees, GST splits, shipping charges, and coupons on the server before order submission.
- **Guest-First Continuity:** Preserve shopping bags (`feathers_bag_v1`), wishlists (`feathers_wishlist_v1`), and comparison sets (`feathers_compare_v1`) seamlessly across browser sessions for guests while merging cleanly on customer sign-in.
- **Accessible & Responsive Storefront:** Maintain consistent visual hierarchy, touch usability, and WCAG 2.2 AA compliance across desktop, tablet, and mobile viewports.

---

## 3. Customer-Facing Features

### Core Commerce & Navigation
- **Storefront Homepage & Sticky Navigation:** Two-tier desktop/mobile header transitioning to a sticky compact header, multi-column category dropdowns (`Rackets`, `Shoes`, `Bags`, `Shuttlecocks`, `Apparel`, `Accessories`, `Brands`, `Offers`), expandable mobile accordion drawer, featured hero showcase, category discovery cards, **Bags & Apparel** (`Carry Your Game` / `Play in Comfort`), kit preview, and charcoal footer with mobile accordions.
- **Advanced Product Discovery (`src/components/CollectionClient.tsx`, `/collections/[slug]`, `/search`, `/brands`, `/offers`):**
  - Multi-select checkbox filtering with OR logic within attribute groups and AND logic across groups, live specification/brand counts, synchronized dual-handle price range slider + inputs, URL query parameter synchronization, browser history support, and sorting (`Featured`, `Price: Low/High`, `Newest Arrivals`, `Biggest Discount`, `Highest Rated`).
  - Live debounced header search (`HeaderSearch.tsx`) with recent searches, category suggestions, product thumbnails/pricing, keyboard navigation, and dedicated `/search` filters.
  - Brand storefronts (`/brands`, `/brands/[slug]`) and markdown collections (`/offers`).

### Specialized Badminton Capabilities
- **Smart Racket Finder (`/racket-finder`, `RacketFinderClient.tsx`, `src/lib/racketFinder.ts`):** Five-step guided questionnaire (`Experience`, `Format`, `Playing Style`, `Equipment Specs`, `Budget`) with neutral tolerance (`No preference`), real catalogue stock filtering, transparent compatibility scoring (`criteria fit`), explainable trade-offs, honest empty-budget fallback messaging, and direct filter pass-through (`View all matching rackets`).
- **Court Kit Builder (`/court-kit-builder`, `CourtKitBuilderClient.tsx`, `/api/kits/quote`):** Five-step equipment bundler (`Racket`, `Court shoes`, `Kit bag`, `Essentials`, `Review kit`) supporting `Beginner`, `Tournament`, and `Custom` modes, optional category skipping, live quote synchronization, bag-plus-kit stock cap enforcement, saved kits, and bulk `Add kit to bag`.
- **Interactive 3D Product Studio (`/studio`, homepage showcase, `StudioClient.tsx`, `GlbStudioCanvas.tsx`):** Two-column studio workspace with 3D rotation, zoom controls, camera reset, fullscreen inspection, variant selection, live stock/pricing sync, Add to Bag / Wishlist actions, and static photography fallback when a GLB mesh is absent.
- **Custom Racket Stringing (`StringingConfigurator.tsx`, `/api/stringing/options`):** Selectable `Standard racket` vs `Custom stringing` flow bound to live string inventory, variant tension bounds (`lbs`), dynamic string + service charge calculation, and split Standard vs Custom cart line persistence.
- **Product Comparison (`CollectionCompareModal.tsx`, `ComparisonMatrix.tsx`, `/compare`):** Up to 4 products stored in `localStorage` (`feathers_compare_v1`), cross-tab sync, floating comparison bar, vertical-scrollable modal comparison matrix, `Highlight differences` toggle, inline variant selection, and dedicated `/compare` route.
- **Wishlist & Sharing (`/wishlist`, `/wishlist/shared/[token]`):** Persistent guest & authenticated wishlist, token-based share links, stock/discount visibility, and direct `Move to bag` actions.
- **Quick View, PDP, Shopping Bag & Checkout (`/products/[slug]`, `/cart`, `/checkout`):** Sticky desktop PDP gallery with zoom/fullscreen/swipe, live variant matrix (`Colour`, `Weight & Grip` / `UK Size`), `CartDrawer`, server-revalidated `/cart`, and dedicated `/checkout` with PIN code inputs, GST/discount breakdown, `Delivery → Payment → Confirmation` progress indicator, and Cash on Delivery placement (`> ₹15,000` COD cap enforced in UI/API; online payment methods currently disabled pending gateway integration).
- **Customer Account, Guides, Tournaments & Policies (`/account`, `/guides`, `/tournaments`, `/policies/[slug]`):** Sign-in, registration, guest order tracking, overview/orders/addresses/wishlist/profile/security/equipment/support account panels, badminton buying guides with FAQ accordions, tournament draw listings, and responsive legal/policy pages.

---

## 4. Administrative Capabilities & Implementation Status

Administrative routes and API handlers live under `src/app/admin/`, `src/components/admin/`, and `src/app/api/admin/`:

| Area | Route / Modules | Status |
|---|---|---|
| **Admin Shell & Navigation** | `src/app/admin/layout.tsx`, `AdminShell.tsx`, `CommandPalette.tsx` | UI implemented; isolated from storefront routes (`NEXT_PUBLIC_ADMIN_API_MODE` supports `http` or `mock` for static GitHub Pages builds) |
| **Catalog, Inventory & Purchasing** | `/admin/products`, `/admin/products/import`, `/admin/inventory`, `/admin/purchasing`, `/admin/sync` | Route views, CSV import validator (`import-csv.ts`), and API handlers implemented; authoritative admin-to-storefront live catalogue separation remains an open backend milestone dependency (`DEP-07`) |
| **Orders, Returns & Invoices** | `/admin/orders`, `/admin/returns`, `/admin/invoices` | Board/calendar views, GST invoice math (`tax.ts`), and status transitions (`orders.ts`) implemented; requires production gateway/DB settlement (`DEP-01`, `DEP-06`) |
| **Customers, Coupons, Reviews & Content** | `/admin/customers`, `/admin/coupons`, `/admin/reviews`, `/admin/content`, `/admin/tournaments`, `/admin/reports`, `/admin/settings`, `/admin/help` | Core admin UI & endpoints present; **not** audited or modified during the Stage 19 customer-facing frontend freeze |
| **Staff Authentication** | `/admin/login`, `/api/auth/*`, `src/lib/auth.ts`, `totp.ts` | Cookie/TOTP session utilities implemented; local seeding relies on explicit environment configuration (`SEED_OWNER_*`, etc.) |

---

## 5. Technology Stack

Verified directly against [`package.json`](package.json) and [`next.config.ts`](next.config.ts):

| Layer | Technologies |
|---|---|
| **Framework & Runtime** | Next.js `16.5.0` (App Router, Turbopack, `cacheComponents`, `partialPrefetching`), React `19.3.1`, TypeScript `^5` |
| **Styling & Motion** | Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `motion` (`^15.0.1`), `gsap` (`^3.15.1`), `lenis` (`^1.3.30`) |
| **3D & Interactive Visuals** | `three` (`^0.134.0`), `vanta` (`^0.5.24`) |
| **Forms, State & Tables** | `react-hook-form` (`^7.93.0`), `@hookform/resolvers`, `zod` (`^4.6.7`), `@tanstack/react-query` (`^5.108.7`), `@tanstack/react-table` (`^8.21.3`), `recharts` (`^3.11.3`), `date-fns` |
| **Database & Security** | Drizzle ORM (`^0.45.4`), `drizzle-kit` (`^0.31.11`), `pg` (`^8.23.1`), `@electric-sql/pglite` (`^0.6.3`), `jose` (`^6.3.1`) |
| **Linting & Verification Tooling** | ESLint `^10`, `eslint-config-next` `16.5.0`, `node:test`, Puppeteer Core / Lighthouse / `axe-core` (used externally during Stage 19 verification) |

---

## 6. System Architecture

```text
+-------------------------------------------------------------------+
| Customer Browser (RSC Shells + Interactive Client Islands)        |
|  - MotionProvider (Bag, Wishlist, Compare, ScrollLock, Auth Sync) |
|  - Synchronous localStorage persistence (feathers_*_v1) + merge   |
+---------------------------------+---------------------------------+
                                  | HTTP/JSON (fetch)
                                  v
+-------------------------------------------------------------------+
| Next.js 16 Server / Route Handlers (`src/app/api/**`) & Proxy     |
|  - `/api/products`, `/api/cart/revalidate`, `/api/coupons/validate`|
|  - `/api/stringing/options`, `/api/kits/quote`, `/api/checkout`   |
|  - `/api/customer/*` (auth, orders, addresses, wishlist, support) |
|  - `/api/admin/*`, `/api/webhooks/payments`                       |
+---------------------------------+---------------------------------+
                                  | Drizzle ORM (`src/db/index.ts`)
                                  v
+-------------------------------------------------------------------+
| PostgreSQL (`DATABASE_URL` via `pg`)                              |
|  OR Embedded PGlite fallback (`.data/feathers-pg` via `PGLITE`)   |
+-------------------------------------------------------------------+
```

- **State & Storage:** `src/providers/MotionProvider.tsx` synchronizes guest cart, wishlist, and compare state in `localStorage` cleanly on mutation and merges guest records via `/api/customer/cart/merge` and `/api/customer/wishlist/merge` when signed in.
- **Image Optimization:** Configured in `next.config.ts` with `formats: ["image/avif", "image/webp"]`, constrained `qualities: [50, 75, 80, 82, 85, 88]`, and cache headers for `/hero`, `/images`, and `/products`.

---

## 7. Project Directory Structure

```text
Feathers-website-main/
├── .github/
│   └── workflows/
│       └── deploy.yml              # GitHub Pages CI static-export workflow
├── docs/
│   └── audits/                     # Reconciled Stage 19A–19D verification reports
├── public/                         # Static product, hero, brand, and UI assets
├── scripts/                        # Regression test suites & GH Pages build script
│   ├── audit-api.mjs
│   ├── build-gh-pages.mjs
│   ├── test-http-endpoints.ts
│   ├── test-milestone-1.ts
│   ├── test-milestone-2.ts
│   └── test-milestone-12.ts
├── src/
│   ├── app/
│   │   ├── account/                # Customer account & order tracking
│   │   ├── admin/                  # Admin UI routes (out of storefront freeze scope)
│   │   ├── api/                    # Route handlers (customer, checkout, admin, webhooks)
│   │   ├── brands/                 # /brands & /brands/[slug]
│   │   ├── cart/                   # Shopping bag page
│   │   ├── checkout/               # Dedicated checkout & confirmation flow
│   │   ├── collections/[slug]/     # Category collections with multi-facet filtering
│   │   ├── compare/                # Dedicated side-by-side comparison page
│   │   ├── court-kit-builder/      # 5-step interactive Court Kit Builder
│   │   ├── guides/                 # Equipment buying guides hub & articles
│   │   ├── offers/                 # Active markdown offers page
│   │   ├── policies/[slug]/        # Shipping, returns, privacy, terms, contact
│   │   ├── products/[slug]/        # Product detail pages (PDP)
│   │   ├── racket-finder/          # 5-step Smart Racket Finder
│   │   ├── search/                 # Store search results page
│   │   ├── studio/                 # Interactive 3D Product Studio
│   │   ├── tournaments/            # Tournaments schedule & details
│   │   └── wishlist/               # Wishlist & /wishlist/shared/[token]
│   ├── components/                 # Reusable UI, account, checkout, runway, studio & admin components
│   ├── config/                     # Site & admin constants
│   ├── data/                       # Static catalogue seed & guide data
│   ├── db/                         # Drizzle schema (`schema.ts`), driver (`index.ts`), bootstrap
│   ├── lib/                        # Domain rules, search, filters, stringing, auth, security helpers
│   ├── providers/                  # `MotionProvider.tsx` global storefront state
│   └── proxy.ts                    # Request proxy middleware
├── drizzle.config.ts
├── eslint.config.mjs
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## 8. Local Development Setup

### Prerequisites
- **Node.js `22.x`** recommended (matches `.github/workflows/deploy.yml`; Node `20+` supported).
- **npm** (lockfile in repo).
- **PostgreSQL** *(optional for local development)*: if `DATABASE_URL` is unset, `src/db/index.ts` automatically initializes an embedded local PGlite instance inside `.data/feathers-pg`.

### Setup Steps
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create `.env.local` (never commit `.env*` files):**
   Configure the safe placeholder variables listed in [Environment Variables](#9-environment-variables).
3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.
4. **Run a local production preview:**
   ```bash
   npm run build
   npm run start
   ```

> **Next.js 16 Note (`AGENTS.md`):** This repository targets Next.js `16.5.0` with Turbopack and `cacheComponents`. Consult `node_modules/next/dist/docs/` before modifying framework-level routing or caching behavior.

---

## 9. Environment Variables

Configure secrets and runtime settings in `.env.local`. Never store real secrets, passwords, or private keys in version control.

| Variable | Purpose | Example Placeholder |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string (falls back to embedded `.data/feathers-pg` PGlite if omitted) | `postgres://USER:PASSWORD@localhost:5432/feathers_badminton` |
| `PGLITE_DATA_DIR` | Custom directory for local embedded PGlite storage | `./.data/feathers-pg` |
| `AUTH_SECRET` | Signing secret for session JWT tokens | `replace-with-random-32-byte-secret` |
| `PAYMENT_WEBHOOK_SECRET` | Signature verification secret for `/api/webhooks/payments` | `replace-with-webhook-secret` |
| `EXPECT_PROD_WEBHOOK_STRICT` | Enforces strict payment webhook signature verification | `false` |
| `OWNER_TOTP_SECRET` | Optional TOTP secret for owner 2FA verification | `replace-with-base32-totp-secret` |
| `NEXT_PUBLIC_SITE_URL` | Canonical public base URL used for SEO/metadata | `http://localhost:3000` |
| `NEXT_PUBLIC_ADMIN_API_MODE` | Admin API client mode (`http` or `mock`) | `http` |
| `STRINGING_SERVICE_ENABLED` | Enables/disables server custom racket stringing service | `true` |
| `STRINGING_SERVICE_CHARGE_PAISE` | Server-side custom stringing fee in paise | `25000` |
| `SEED_OWNER_EMAIL` | Optional bootstrap owner email (when seeding) | `owner@example.com` |
| `SEED_OWNER_PASSWORD` | Optional bootstrap owner password | `replace-with-local-dev-password` |
| `SEED_MANAGER_PASSWORD` | Optional bootstrap manager password | `replace-with-local-dev-password` |
| `SEED_STAFF_PASSWORD` | Optional bootstrap staff password | `replace-with-local-dev-password` |
| `GITHUB_PAGES` | Enables static export configuration (`out/`) | `false` |
| `GITHUB_REPOSITORY` | Used to derive `basePath` in GitHub Pages static builds | `org/repo-name` |
| `NEXT_PUBLIC_BASE_PATH` | Optional URL base path prefix for assets/routes | `""` |
| `TEST_BASE_URL` | Target URL for HTTP endpoint verification script | `http://localhost:3000` |

---

## 10. Development, Build, Lint & Test Commands

```bash
# Development server (Turbopack)
npm run dev

# Production build (verifies compilation, TypeScript & 157 static routes)
npm run build

# Serve compiled production bundle locally
npm run start

# ESLint check
npm run lint
npx eslint src/

# TypeScript strict typecheck
npx tsc --noEmit

# Drizzle database push / inspection (when PostgreSQL is configured)
npx drizzle-kit push

# GitHub Pages static-export build
node scripts/build-gh-pages.mjs

# Unit & HTTP regression scripts (`node:test`)
node --test scripts/test-milestone-1.ts scripts/test-milestone-2.ts scripts/test-milestone-12.ts
node --test scripts/test-http-endpoints.ts
node scripts/audit-api.mjs
```

---

## 11. Responsive Design & Accessibility Verification

Results below were verified during **Stages 19B, 19C, and 19D** on the production build (`npx next start -p 3007`):

- **Multi-Viewport Coverage:** **115 viewport × route checks** across `320×568`, `375×812`, `390×844` (primary mobile), `430×932`, `768×1024` (primary tablet), `1024×768`, `1280×800`, `1440×900` (primary desktop), `1920×1080`, and landscape `844×390` yielded **0 document horizontal overflows**, **0 fixed-header overlaps**, and **0 broken images**.
- **Touch Target & Mobile Polish:** Expanded primary mobile touch targets across PDP quantity steppers (`36×36px`), product gallery dots (`24×32px`), cart quantity controls (`32×32px`), Kit Builder summary controls (`28×28px` / `32×32px`), comparison column remove actions (`36×36px`), and studio photo pill wrapping.
- **WCAG 2.2 AA & Keyboard Accessibility (`axe-core`):**
  - Identified and corrected **34 serious `color-contrast` violations** across `/collections/racquets`, `/checkout`, `/racket-finder`, `/court-kit-builder`, `/studio`, `/guides`, and `/tournaments` (**0 remaining `axe-core` violations across 15 routes × Desktop & Mobile**).
  - Achieved a **Lighthouse Accessibility score of 100/100** (and Best Practices `100/100`) across all **7 audited targets**.
  - Verified dialog `Escape` dismissal and focus return behavior in `Header.tsx`, `QuickViewDrawer.tsx`, `CourtKitDialog.tsx`, `CollectionClient.tsx`, and `CourtRunwaySection.tsx`.

---

## 12. Performance Verification Results

> **Lab Measurement Disclaimer:** All metrics below are Lighthouse `13.9.0` **lab measurements** run against `next start -p 3007` under simulated CPU/network throttling; they do not represent real-user field CrUX / INP telemetry.

| Route & Viewport Mode | Baseline Score | Final Score | Key Observed Metrics |
|---|---|---|---|
| `/` (Desktop `1440×900`) | Perf `100`, A11y `100` | Perf **`100`**, A11y **`100`** | `FCP 0.3s`, `LCP 0.4s`, `CLS 0`, `TBT 0ms` |
| `/` (Mobile `390×844`) | Perf `89`, A11y `100` | Perf **`92`**, A11y **`100`** | `LCP 3.7s` → **`3.3s`**, `CLS 0`, `TBT 0ms` |
| `/collections/racquets` (Mobile) | Perf `80`, A11y `100` | Perf **`83`**, A11y **`100`** | `LCP 3.5s` → **`3.1s`**, `CLS 0.22`, `TBT 0ms` |
| `/products/astrox-100-zz-kurenai` (Mobile) | Perf `95`, A11y `100` | Perf **`95`**, A11y **`100`** | `LCP 2.9s`, `CLS 0`, `TBT 0ms` |
| `/checkout` (Mobile) | Perf `62`, A11y `95` | Perf **`77`**, A11y **`100`** | `CLS 0.561` → **`0.148`** (`noindex` sets SEO to `63` intentionally) |
| `/racket-finder` (Mobile) | Perf `100`, A11y `96` | Perf **`100`**, A11y **`100`** | `FCP 1.1s`, `LCP 1.1s`, `CLS 0`, `TBT 0ms` |
| `/studio` (Mobile) | Perf `82`, A11y `96` | Perf **`83`**, A11y **`100`** | `LCP 4.8s`, `CLS 0`, `TBT 0ms` |

---

## 13. Current Development Status

**Status:** **Customer-Side Frontend Design Freeze Completed (Not Yet Full Production Ready)**

Verified on the matching source baseline (`milestone/customer-frontend-v1`):
- **Production Build:** `157/157` static pages generated cleanly (`npm run build`).
- **TypeScript (`npx tsc --noEmit`):** **0 errors**.
- **Repository-Wide ESLint (`npx eslint src/`):** **0 errors**, with **4 existing warnings** (`ReturnRequestForm.tsx`, `ProductEditorForm.tsx`, `HangingRail.tsx` lines outside the storefront polish diff).
- **Customer Journeys (`J1`–`J10`):** Verified end-to-end across homepage, collections, search, brands, offers, PDP custom stringing, Quick View, wishlist persistence, compare modal/page, Smart Racket Finder, Court Kit Builder, 3D Studio, Cart Drawer, and checkout form validation in Google Chrome.

Customer-facing UI work is frozen while backend integrations, payment processing, and final cross-browser checks remain open.

---

## 14. Known Limitations & Pending Production Dependencies

1. **Unresolved Backend & Operational Dependencies (`DEP-01`–`DEP-08`):**
   - `DEP-01`: Live UPI / Card / NetBanking payment gateway credentials and webhook processing (online payment methods are intentionally disabled in checkout UI).
   - `DEP-02`: Production COD order cap verification.
   - `DEP-03`: Transactional password-reset email delivery provider.
   - `DEP-04`: Verified customer email-change token confirmation flow.
   - `DEP-05`: Self-service customer order cancellation API.
   - `DEP-06`: Live seeded customer orders for non-intercepted end-to-end return/invoice verification (order detail & return UI were verified using safe frontend fixture interception).
   - `DEP-07`: **Admin and storefront catalogue separation** with authoritative backend inventory synchronization.
   - `DEP-08`: Business owner verification of footer corporate identity, GSTIN, contact numbers/emails, and legal policies.
2. **Cross-Browser Verification Gaps (`DEF-06`):**
   - **Google Chrome:** Passed full desktop and mobile suites.
   - **Safari:** Blocked locally (`safaridriver` returned HTTP `500` because `Allow remote automation` is disabled in Safari settings).
   - **Firefox & Edge:** Not run locally (`geckodriver` and `Microsoft Edge` unavailable on host).
3. **Cart Failure-State Scripted Coverage:**
   - Rapid double-add guard, 404 fallback UI (`/products/nonexistent-racket-xyz`), and invalid `localStorage` compare resilience passed in Puppeteer; scripted `/cart` 500 revalidation banner and `INVALID999` coupon error checks remain unconfirmed in automated Puppeteer runs (source behavior inspected in `src/app/cart/page.tsx`).
4. **Collection Mobile CLS:** `/collections/racquets` retains a `0.22` mobile lab CLS score under simulated CPU throttling.

---

## 15. Audit Documentation

Detailed test logs, before/after metrics, and reconciled checklists are stored in `docs/audits/`:

- [Final Frontend Verification Report (Stages 19B–19D)](docs/audits/FEATHERS_FINAL_FRONTEND_REPORT.md)
- [Final Frontend Progress Tracker (Stages 19B–19D)](docs/audits/FEATHERS_FINAL_FRONTEND_PROGRESS.md)
- [Stage 19A Interaction Audit Progress](docs/audits/FEATHERS_STAGE_19A_PROGRESS.md)

---

## 16. Deployment Configuration

- **GitHub Pages Workflow (`.github/workflows/deploy.yml`):** Triggers on pushes to `main` (or manual `workflow_dispatch`) on Node `22`, installs dependencies via `npm ci`, runs `node scripts/build-gh-pages.mjs`, and deploys `./out` via `actions/deploy-pages@v4`.
- **Static Export Helper (`scripts/build-gh-pages.mjs`):** Temporarily stashes server-only routes (`src/app/api`, `src/proxy.ts`, dynamic admin routes) during the build with `GITHUB_PAGES="true"` and `NEXT_PUBLIC_ADMIN_API_MODE="mock"`, then restores all stashed targets cleanly afterwards.
- **Full-Stack Hosting Note:** Running live API routes (`/api/checkout`, `/api/cart/revalidate`, customer auth, PostgreSQL/Drizzle) requires a Node.js server runtime (`next start` / containerized or managed Node host) with production environment variables rather than static-only GitHub Pages hosting.
