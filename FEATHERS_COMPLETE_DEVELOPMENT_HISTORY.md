# FEATHERS BADMINTON — COMPLETE DEVELOPMENT HISTORY & TECHNICAL AUDIT REPORT

**Audited Repository:** `/Users/meghana22/Downloads/Feathers-website-main`  
**Remote Repository:** `https://github.com/meghana022007-ai/feature.git` (Branch: `main`)  
**Production / Deployment Target:** `https://feature-kappa.vercel.app/` (plus `.github/workflows/deploy.yml` configured for GitHub Pages static export)  
**Audit Date:** 2026-12-15  
**Git HEAD at Audit:** `eba312d` (+ uncommitted local Technical SEO & Performance working-tree changes)

> **Audit Scope & Methodology:** All findings below were directly verified against repository source files, Git commit logs, `package.json`, database schema (`src/db/schema.ts`), API handlers, live local Next.js execution (`npm run dev` / `npm run start`), and HTTP inspection of `https://feature-kappa.vercel.app/`. Zero code changes were made during this audit. No secrets, passwords, tokens, or private user PII are included.

---

## 1. Complete Development History (Chronological Timeline)

Git history begins at commit `f5b569b` (the earliest commit retained in the local/remote shallow history on `main`, which already contained the initial Next.js 16 storefront, 3D/GSAP motion architecture, PostgreSQL/PGlite Drizzle schema, and admin skeleton across 235 files). *Earlier pre-`f5b569b` scaffolding commits are not present in this repository's `.git` history and cannot be reconstructed beyond the files present at `f5b569b`.*

| Commit | Date / Time (IST) | What Changed & Why | Key Files Affected | Present Now? | Working Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`f5b569b`** | 2026-12-12 18:49 | Replaced legacy fashion/runway showcases with badminton **3D rotating ring sections** (6-position ring across Performance Rackets, Court Footwear, Essentials), added "Engineered for the Court.", hotspots (`View Product`), "Product Details", "Your Court Kit", and updated `FindYourGear` assets. | `src/components/sections/CourtRunwaySection.tsx`, `src/components/runway/*`, `src/components/sections/FindYourGear.tsx`, `src/app/page.tsx`, `public/images/*` | Yes | **Working** |
| **`7eb13c0`** | 2026-12-12 18:51 | Removed the "Complete Your Court Kit" bundle widget from inside the runway modal/section per user feedback. | `src/components/sections/CourtRunwaySection.tsx`, `src/components/runway/ProductSpotlightModal.tsx` | Yes | **Working** |
| **`ea40334`** | 2026-12-12 19:13 | Added real uploaded racket product photography (`runway-racket-*.png`, `find-your-gear-racquet.png`) to Performance Rackets runway items. | `src/components/runway/runwayData.ts`, `public/images/*` | Yes | **Working** |
| **`f0555f2`** | 2026-12-12 19:31 | Propagated uploaded racket images into centralized product catalog (`src/data/products.ts`) and added static fallback to collections. | `src/data/products.ts`, `src/components/CollectionClient.tsx` | Yes | **Working** |
| **`f1e5da8`** | 2026-12-12 19:36 | Removed `CarbonAnatomySection` from the homepage render tree (component file retained in `src/components/sections/CarbonAnatomySection.tsx`). | `src/app/page.tsx` | Yes | **Working** |
| **`496fa53`** | 2026-12-14 19:01 | Upgraded `/collections/[slug]` with badminton-specific multi-facet filters (weight, balance, flex, level, play style, shoe size/CM, bag capacity, accessory group, price range), URL persistence, sorting, mobile filter drawer, and **Product Compare Modal**. | `src/lib/collectionFilter.ts`, `src/components/CollectionClient.tsx`, `src/components/CollectionCompareModal.tsx`, `src/app/api/products/route.ts` | Yes (UI evolved in `eba312d`) | **Working & Verified** |
| **`e34fae3`** | 2026-12-14 20:43 | Implemented **Smart Racket Finder** (`/racket-finder`, 5-step scoring questionnaire) and **Custom Stringing Configurator** (server-validated strings + max tension enforcement + checkout integration). | `src/app/racket-finder/page.tsx`, `src/components/RacketFinderClient.tsx`, `src/lib/racketFinder.ts`, `src/components/StringingConfigurator.tsx`, `src/app/api/stringing/options/route.ts`, `src/app/api/checkout/route.ts` | Yes | **Working & Verified** |
| **`a3b70f9`** | 2026-12-14 20:59 | Implemented **Smart Shoe Fit Finder** and **Size Guide** modals on shoe PDPs using CM foot length, width, and fit preferences. | `src/components/ShoeFitFinderModal.tsx`, `src/components/ShoeSizeGuideModal.tsx`, `src/lib/shoeFitFinder.ts`, `src/components/ProductDetailClient.tsx` | Yes | **Working** (UI modals; tested via build/typecheck) |
| **`9e3dddb`** | 2026-12-14 22:22 | Built **Smart Wishlist** (named collections, guest merge, read-only token sharing), **Personal Badminton Gear Hub** (`/account`: profile, orders, invoice view, Buy Again, Equipment Locker, Racket Maintenance logs, addresses, support tickets), and **Smart Court Kit Builder** (`/court-kit-builder`). Added customer auth APIs and 10 customer/kit PostgreSQL tables. | `src/app/wishlist/*`, `src/app/account/page.tsx`, `src/app/court-kit-builder/page.tsx`, `src/lib/customerAuth.ts`, `src/lib/courtKitBuilder.ts`, `src/app/api/customer/*`, `src/app/api/kits/quote/route.ts`, `src/db/schema.ts`, `src/db/bootstrap.ts` | Yes | **Working & Verified** (Customer Auth, Wishlist, Checkout/Orders DB verified via API) |
| **`ad9570b`** | 2026-12-14 23:10 | UI/UX polish pass across hero, navbar (`Header.tsx`), category tiles, runway spacing, and footer (`StorefrontFooter.tsx`). | `src/components/Header.tsx`, `src/components/HeroSlot.tsx`, `src/components/StorefrontFooter.tsx`, `src/app/globals.css`, `src/components/sections/*` | Superseded on Hero by `4958eaa` | **Working** |
| **`4958eaa`** | 2026-12-15 12:26 | Redesigned opening **Arena Hero** (`OWN EVERY RALLY.`, stadium backdrop `/hero/arena-stadium-bg.jpg`, `/hero/arena-racket.png`, floating shuttlecock, immediate paint without blocking preload), refined `CustomCursor`, `Preloader`, and category cards. | `src/components/HeroSlot.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/Preloader.tsx`, `src/components/CustomCursor.tsx`, `public/hero/*` | Yes (Current Landing Page) | **Working & Verified** |
| **`8951b7e`** | 2026-12-15 15:01 | Implemented compact storefront homepage showcases, compact collection cards (`CompactProductCard`), 2-column PDP redesign, and full **Customer Reviews & Ratings** (DB schema, APIs, Verified Purchase check, Admin `/admin/reviews`). | 26 files across storefront, PDP, reviews APIs, DB schema, and Admin | Reverted in `f3f33cb`, selectively restored in `eba312d` | Superseded by `eba312d` |
| **`f3f33cb`** | 2026-12-15 18:19 | Full revert of `8951b7e` back to `4958eaa` after user requested preserving the `4958eaa` landing page layout. | 26 files reverted | Yes (in history) | Superseded by `eba312d` |
| **`eba312d`** *(HEAD / origin)* | 2026-12-15 18:32 | Restored compact category product listings (`CompactProductCard`, `CollectionClient`), 2-column PDP, and complete Customer Reviews & Admin Moderation — **preserving `4958eaa` landing page untouched** — and added explicit factual `description` copy for all **35 products** in `src/data/products.ts` & PostgreSQL seed/backfill. | 24 files (`src/data/products.ts`, `src/db/*`, `src/lib/reviews.ts`, `src/app/api/*reviews*`, `src/components/CompactProductCard.tsx`, `CollectionClient.tsx`, `ProductDetailClient.tsx`, `ProductReviewsSection.tsx`, `AdminShell.tsx`, etc.) | **Yes (Committed & Deployed)** | **Working & Verified** |
| *Uncommitted Local Tree* | 2026-12-15 18:35–18:40 | Added **Technical SEO & Performance layer**: `src/lib/seo.ts`, `sitemap.ts`, `robots.ts`, `JsonLdScript.tsx`, unique titles/descriptions/canonicals across all public routes, `noindex` layouts for private routes, SSR `StaticCollectionShell` & SSR `TournamentsPage`, scoped hero preloads to `/`, and lazy image loading/descriptive `alt` attributes. | `src/lib/seo.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/collections/[slug]/page.tsx`, `src/app/products/[slug]/page.tsx`, `src/app/tournaments/page.tsx`, `src/components/TournamentsClient.tsx`, etc. | **Local Only (NOT committed/pushed to Vercel yet)** | **Verified locally via `next build` & `next start`** (Missing on Vercel `feature-kappa.vercel.app` where `/sitemap.xml` returns 404) |

---

## 2. Complete Website Feature Inventory

### A. Homepage (`src/app/page.tsx`)
- **Opening Arena Hero (`HeroSlot.tsx`):** Dark stadium arena visual, white/crimson italic uppercase headline `OWN EVERY RALLY.`, CTAs to `/collections/racquets` and `/racket-finder`. Preload hints for hero images are scoped to `/` locally. **Status:** Working.
- **Navigation (`Header.tsx`):** Fixed single-bar header with scroll-synced light/dark theme contrast, mega-menus for `Racquets`, `Shoes`, `Bags` (by Brand, Series, Style, Level, Size, Capacity, Finish + featured product tile), links for `Apparel`, `Accessories`, `Tournaments`, utility icons (`Search`, `Wishlist (count)`, `Account`, `Bag (count)`), and responsive mobile menu drawer. **Status:** Working.
- **Category Section (`FindYourGear.tsx`):** 6 category cards (`Racquets`, `Shoes`, `Kit Bags`, `Apparel`, `Accessories`, `Shuttles`) linking to filtered `/collections/*` URLs. **Status:** Working.
- **Bags & Apparel (`BagsAndApparel.tsx`):** 2-column showcase linking to `/collections/bags` and `/collections/apparel`. **Status:** Working.
- **3D Exhibition Runway (`CourtRunwaySection.tsx`):** Rendered 3 times on homepage: `Engineered for the Court.` (`#court-runway`, category switcher tabs enabled: Performance Rackets, Court Footwear, Essentials), `Court Footwear.` (`#court-footwear`), and `Essentials on the Line.` (`#essentials-on-the-line`). Includes depth scaling/blur, auto-rotation, play/pause, drag/swipe, hotspots modal, product details, and bag summary modal. **Status:** Working.
- **CTAs (`RacketFinderEntry.tsx`, `CourtKitEntry.tsx`):** Dark banner strips driving to `/racket-finder` and `/court-kit-builder`. **Status:** Working.

### B. Product Catalogue & Discovery
- **Categories Covered (35 Yonex Products in `src/data/products.ts` & PostgreSQL):**
  - Racquets (`10`), Shoes (`8`), Bags (`5`), Apparel (`2`), Accessories (`10`).
  - Every item includes `slug`, `name`, `brand`, `series`, `category`, `description`, `price`, optional `compareAtPrice`, `front`/`back`/`gallery` images (or SVG vector fallback in `AccessoryArtwork.tsx` for shuttles/strings/wristbands/bottles lacking studio PNGs), `colours`, `sizes`, `specs`, `badges`, `inStock`.
- **Product Cards (`CompactProductCard.tsx`):** 5/4/3/2 responsive grid cards displaying image, `-X%` discount badge, wishlist heart, compare icon, quick view icon, brand/series, in-stock status, 2-line title, spec chip summary, 2-line product description, price, real approved rating (hidden when 0 reviews), `Add to Bag`, and `Specs →`. **Status:** Working.
- **Filtering & Sorting (`CollectionClient.tsx`, `collectionFilter.ts`, `/api/products`):** Multi-facet filtering with live counts, active filter chips, URL query + session restoration, 6 sort options, empty-filter reset, and mobile filter bottom sheet/drawer. **Status:** Working & Verified.
- **Search (`/search`):** Debounced fuzzy full-text search + category/brand/level/in-stock filters powered by `/api/products`. **Status:** Working.
- **Product Detail Pages (`/products/[slug]` & `ProductDetailClient.tsx`):**
  - 2-column sticky gallery (`55%`) + compact purchase panel (`45%`), interactive hover/click zoom, variant colour swatches & size pills (synced against live `/api/products/[slug]` stock), GST/HSN label, product description, expandable specs/overview/care/shipping accordions, PIN-code delivery & COD check, `Add to Bag`, `Buy Now`, Wishlist, `RecentlyViewedSection`, and `You Also Like` related products. **Status:** Working & Verified.

### C. Shopping Experience
- **Bag Persistence (`MotionProvider.tsx`):** `feathers_bag_v1` in `localStorage`, deduplicated by `(slug, colour, size, stringing config)` signature. Updates header `Bag (N)` counter live. **Status:** Working.
- **Slide-Over Cart Drawer:** **Not Present** on the current codebase. Clicking `Bag (N)` navigates directly to `/cart` (`src/components/Header.tsx` uses `<TransitionLink href="/cart">`).
- **Wishlist (`/wishlist`, `/wishlist/shared/[token]`):** Guest `localStorage` (`feathers_wishlist_v1`) + PostgreSQL (`customer_wishlists`, `wishlist_collections`) when signed in; auto-merges guest items on login/register; supports custom named lists, move between collections, read-only share links (`/api/wishlist/shared/[token]`), back-in-stock/price-drop readouts, and one-click Quick Add. **Status:** Working & Verified (API persistence tested; UI share flows unverified in Chrome).
- **Product Comparison (`CollectionCompareModal.tsx`):** Up to 4 products side-by-side (`localStorage` key `feathers_compare_v1`), comparing weight, balance, flex, level, play style, price, variants, and stock. **Status:** Working.
- **Checkout (`/cart`, `/api/checkout`, `/api/coupons/validate`, `/api/webhooks/payments`):**
  - Server-computed subtotal, coupon discounts (`WELCOME10`, `COURT500`), shipping threshold (`₹4,999`), GST breakup (12%/18% intra-state CGST+SGST vs IGST based on Karnataka seller state), COD order cap (`₹15,000`) & PIN-code check via `store_settings`, 15-minute stock reservations (`product_variants.reservedStock`), and idempotent order creation.
  - **Payment Gateway Status:** Uses a **built-in sandbox payment webhook simulator** (`x-feathers-sandbox: "1"` in dev or HMAC `x-feathers-signature` via `PAYMENT_WEBHOOK_SECRET`), **not** a live Razorpay/Stripe/Cashfree checkout SDK. **Status:** Backend order/checkout engine Working & Verified; External payment gateway integration **Not Implemented**.

### D. Customer Experience
- **Registration & Login (`/account`, `/api/customer/auth/*`):** Scrypt password hashing (`src/lib/password.ts`), HTTP-only signed JWT session cookie (`feathers_customer_session`), IP login rate limiting, CSRF same-origin checks, automatic guest wishlist merge. **Status:** Working & Verified.
- **Customer Account Dashboard (`/account`):** Profile editing, Delivery Addresses (CRUD + default address), Order History & 5-stage Delivery Tracking (`OrderTrackingView`), Printable/HTML GST Invoices (`/api/customer/orders/[id]/invoice`), Return Requests (`/api/orders/return`), Buy Again, Equipment Locker & Racket Maintenance reminder setup (`EquipmentMaintenanceTab`), Notification Preferences, and Support Tickets (`SupportCentreTab`). **Status:** Database & APIs implemented (`profile`/`orders`/`wishlist` verified; `addresses`/`equipment`/`maintenance`/`returns`/`support` implemented against DB, UI partially unverified in live Chrome).
- **Customer Reviews & Ratings (`ProductReviewsSection.tsx`, `/api/products/[slug]/reviews`, `/api/reviews/[id]/vote`, `/api/reviews/[id]/report`):** Verified Purchase server check against paid orders, 1 review per customer per product (+ edit support), masked reviewer display names, 1–5 star filter & sorting, optional image uploads (max 3 JPEG/PNG/WebP base64 < 500KB stored in `review_images`), self-vote & duplicate vote prevention, customer flagging, and Admin Moderation (`/admin/reviews`). **Status:** Working & Verified end-to-end against PostgreSQL.
- **Notifications (`src/lib/notifications.ts`, `notifications` table):** **Queued in database only** (`status: 'queued'`); no outbound email/SMS/WhatsApp delivery worker or provider API is integrated. **Status:** Stubbed / Queued only.

### E. Special Features
- **Smart Racket Finder (`/racket-finder`):** Working against real catalog/API.
- **Custom Stringing Configurator (`StringingConfigurator.tsx` + `/api/stringing/options`):** Reads real string SKUs (`bg80-power-string`, `exbolt-63-string`) from PostgreSQL, enforces racket `maxTensionLbs` / sensible defaults, server-validates pricing during `/api/checkout`. **Working**.
- **Shoe Fit Finder (`ShoeFitFinderModal.tsx`) & Size Guide (`ShoeSizeGuideModal.tsx`):** Interactive UK/CM calculator with stock availability display on shoe PDPs. **Implemented** (client math + variant stock match).
- **Court Kit Builder (`/court-kit-builder`):** Beginner / Tournament / Custom builder, server quote verification (`/api/kits/quote`), saved kits (`customer_kits`), bulk bag addition. **Implemented & Quote API Verified**.
- **Tournaments (`/tournaments`, `/api/tournaments`, `/api/tournaments/register`):** Displays 3 seeded tournaments and persists registrations into `tournament_registrations`. **Working**.

### F. Admin & Backend (`/admin/*`) — Critical Architectural Finding
- **Authentication & RBAC (`/admin/login`, `src/proxy.ts`, `src/lib/auth.ts`, `src/config/admin.ts`):** Uses `feathers_session` JWT cookie, 4 staff roles (`owner`, `manager`, `staff`, `viewer`), 2FA/TOTP support (`twoFactorEnabled`), and `ROLE_PERMISSIONS`. **Working & Verified**.
- **Database-Connected Admin Modules (Real PostgreSQL):**
  - **Reviews Moderation (`/admin/reviews`, `/api/admin/reviews`):** Reads/moderates `product_reviews`, resolves `review_reports`, deletes spam, writes `audit_logs`. **Working & Verified**.
  - **Orders CSV Export (`/api/admin/orders/export`), PDF Invoice endpoint (`/api/admin/invoices/[id]/pdf`), Reservation Sweep (`/api/admin/jobs/sweep`), Admin Notifications (`/api/admin/notifications`):** Query real PostgreSQL (`getDb()`).
- **In-Memory Mock-Backed Admin Modules (`mockAdminApi` Split-Brain!):**
  - The remaining **21 admin API routes** (`/api/admin/products/*`, `orders/*`, `inventory`, `customers`, `coupons`, `returns`, `dashboard`, `reports`, `settings`, `tournaments`, `content`, `purchasing`, `billing`, `sync`, `audit`, `staff`, `search`, `shell-status`) call **`mockAdminApi`** (`src/lib/api/mock/provider.ts`), which maintains an **in-memory store** seeded with 200 synthetic products from `src/lib/api/mock/seed.ts` — completely separate from the 35 PostgreSQL storefront products!
  - **Impact:** Editing a product, price, coupon, tournament, or order status in `/admin/products` or `/admin/orders` modifies volatile server RAM in `mockAdminApi` and **does not** alter PostgreSQL storefront inventory, checkout prices, or `/api/products`!
- **Image Uploads / Storage:** No S3/Cloudinary/Vercel Blob upload pipeline exists. PDP review uploads accept base64 data URLs (`review_images.image_url`) validated server-side; storefront product assets reside statically under `public/products/`, `public/images/`, and `public/hero/`.

---

## 3. Page-by-Page Audit

*Note: SEO metadata column reflects the **current local working tree** (uncommitted SEO work); deployed Vercel `https://feature-kappa.vercel.app/` currently reflects `eba312d` (global default title without `sitemap.xml`/`robots.txt`).*

| Route URL | Purpose | Main Components | Key Features | SEO Metadata (Local Tree) | Mobile Responsive | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | Storefront Landing | `HeroSlot`, `FindYourGear`, `RacketFinderEntry`, `CourtRunwaySection` (x3), `BagsAndApparel`, `CourtKitEntry` | Hero, 3D rotating rings, hotspots, category tiles, finder CTAs | Unique title, desc, canonical `/`, `SportingGoodsStore` + `WebSite` JSON-LD | Yes | **Working** |
| `/collections/[slug]` | Category PLP (`racquets`, `shoes`, `bags`, `apparel`, `accessories`) | `CollectionClient`, `CompactProductCard`, `QuickViewDrawer`, `CollectionCompareModal` | Badminton facet filters, sorting, URL sync, compact cards, compare | Unique category titles/desc, canonical `/collections/[slug]`, SSR fallback shell, `BreadcrumbList` + `CollectionPage` JSON-LD | Yes (drawer filters) | **Working & Verified** |
| `/products/[slug]` | Product Detail Page (35 slugs) | `ProductDetailClient`, `StringingConfigurator`, `ProductReviewsSection`, `ShoeFitFinderModal`, `ShoeSizeGuideModal`, `RecentlyViewedSection` | Gallery + zoom, variants, GST, PIN check, descriptions, specs, reviews, stringing, fit finder | Dynamic catalog title/desc/keywords, canonical `/products/[slug]`, `BreadcrumbList` + `Product` JSON-LD | Yes | **Working & Verified** |
| `/racket-finder` | Interactive Racquet Recommender | `RacketFinderClient` | 5-step scoring quiz, explanations, Add to Bag, Compare | Unique title, desc, canonical `/racket-finder` | Yes | **Working** |
| `/court-kit-builder` | Bundle Builder | `CourtKitBuilderClient` | 3 kit modes, server quotes, saved kits, Add Kit to Bag | Unique title, desc, canonical `/court-kit-builder` | Yes | **Working** (`kits/quote` verified) |
| `/tournaments` | Sanctioned Tournament Draws | `TournamentsClient`, `DEFAULT_TOURNAMENTS` | Event list, slot counts, player registration modal | Unique title, desc, canonical `/tournaments`, SSR initial list + `BreadcrumbList` | Yes | **Working & Verified** |
| `/policies/[slug]` | Legal & Support Docs (`shipping`, `returns`, `privacy`, `terms`, `contact`) | Server policy component | Static policy sections + Bengaluru Pro Shop contact info | Dynamic policy title/desc, canonical `/policies/[slug]` | Yes | **Working** |
| `/search` | Storefront Search | `SearchPage` (`"use client"`) | Fuzzy query + category/brand/level/in-stock filters | `noindex, nofollow` (`search/layout.tsx`) | Yes | **Working** |
| `/wishlist` | Customer & Guest Wishlist | `WishlistPage` (`"use client"`) | Collections, sharing toggle, Quick Add, stock/price readouts | `noindex, nofollow` (`wishlist/layout.tsx`) | Yes | **Working** |
| `/wishlist/shared/[token]` | Public Read-Only Shared List | `SharedWishlistContent` | Read-only shared product cards (no private PII) | `noindex, nofollow` (explicit `robots`) | Yes | **Implemented** |
| `/account` | Customer Auth & Gear Hub | `AccountPage`, `OrderTrackingView`, `EquipmentMaintenanceTab`, `SupportCentreTab` | Login/Register, Orders, Invoices, Equipment, Maintenance, Addresses, Support | `noindex, nofollow` (`account/layout.tsx`) | Yes | **Partially Verified** (Auth/Orders verified; maintenance/tickets UI tested at build) |
| `/cart` | Bag & Checkout | `CartCheckoutPage` | Bag quantities, coupons, address/GST/PIN, checkout submit, sandbox gateway button | `noindex, nofollow` (`cart/layout.tsx`) | Yes | **Working & Verified** (Sandbox gateway only) |
| `/admin/login` | Staff Authentication | `AdminLoginPage` | Email/password + 2FA TOTP login | `noindex, nofollow` (`admin/layout.tsx`) | Desktop-first / responsive | **Working & Verified** |
| `/admin/reviews` | Review Moderation Console | `AdminReviewsPage`, `AdminShell` | Filter pending/reported/approved/rejected/hidden, approve/reject/hide/delete | `noindex, nofollow` (`admin/layout.tsx`) | Yes | **Working & Verified** (PostgreSQL backed) |
| `/admin/*` (Remaining 19 pages) | Ops Portal (Dashboard, Orders, Products, Inventory, Invoices, Customers, Returns, Coupons, Tournaments, Content, Reports, Sync, Settings, Help) | `AdminShell`, `DataTable`, `ProductEditorForm`, `ReportsCharts`, etc. | Full CRUD UI screens & tables | `noindex, nofollow` (`admin/layout.tsx`) | Responsive sidebar + cards | **Split-Brain** (UI renders cleanly, but mutates `mockAdminApi` in RAM rather than Postgres DB) |
| `/sitemap.xml` & `/robots.txt` | Crawl Control | `src/app/sitemap.ts`, `src/app/robots.ts` | 49 canonical URLs; disallows `/account`, `/cart`, `/wishlist`, `/search`, `/admin`, `/api` | Active locally; **404 on deployed Vercel** until pushed | N/A | **Working locally / Pending deploy** |

---

## 4. Technical Architecture

```text
  Browser Client (React 19 + Next.js App Router + GSAP/Three.js + localStorage)
       │
       ├── Storefront UI & Tools (/ , /collections/* , /products/* , /cart , /account , /wishlist)
       │         │
       │         ▼
       │   Storefront & Customer APIs (/api/products* , /api/checkout , /api/customer/* ,
       │                              /api/kits/quote , /api/stringing/options , /api/tournaments* ,
       │                              /api/reviews/* , /api/admin/reviews , /api/webhooks/payments)
       │         │
       │         ▼
       │   Drizzle ORM (`src/db/index.ts` + `src/db/bootstrap.ts`)
       │         ├─► PostgreSQL (`pg` Pool) when `DATABASE_URL` env is configured
       │         └─► Embedded PGlite (`.data/feathers-pg` or `/tmp/feathers-pg`) fallback
       │
       └── Admin Ops Portal (/admin/* gated by `src/proxy.ts` JWT + RBAC)
                 │
                 ├─► Reviews Moderation (`/api/admin/reviews`) ──► Real Drizzle DB
                 └─► Products/Orders/Inventory/Settings (`/api/admin/*`)
                           │
                           ▼
                     `mockAdminApi` (`src/lib/api/mock/provider.ts`) ──► Volatile In-Memory JS State
```

- **State Management & Persistence:**
  - Cart items: Client React Context (`MotionProvider`) + `localStorage` (`feathers_bag_v1`).
  - Wishlist: `localStorage` (`feathers_wishlist_v1`) for guests; merged into `customer_wishlists` table upon login/register.
  - Collection Filters: URL `searchParams` + `sessionStorage` (`feathers_collection_filters_*`).
  - Product Compare & Recently Viewed: `localStorage` (`feathers_compare_v1`, `feathers_recently_viewed_v1`).
  - Admin TanStack Query state: Fetched via `getAdminApiClient()` (`httpAdminApi` -> `/api/admin/*` on server, or `mockAdminApi` client-side during GitHub Pages static build).
- **Product Data Source:** `src/data/products.ts` holds 35 canonical Yonex items and seeds/backfills `products` + `product_variants` tables in PostgreSQL/PGlite on server bootstrap (`ensureDbReady()`).
- **Image Storage:** Static files under `public/products/<slug>/front.png|back.png`, `public/images/*`, and `public/hero/*`. Customer review images are stored as validated base64 `data:image/*` URLs directly in `review_images.image_url`.
- **Hosting & Deployment:** Deployed on **Vercel** (`https://feature-kappa.vercel.app/`), plus a secondary GitHub Actions workflow (`.github/workflows/deploy.yml` -> `scripts/build-gh-pages.mjs`) that temporarily strips `/api` and dynamic admin routes to build a static `./out` bundle for GitHub Pages (`NEXT_PUBLIC_ADMIN_API_MODE=mock`).

---

## 5. Design & UI Development History

- **Brand Identity:** **FEATHERS / FEATHERS BADMINTON** — minimalist luxury monochrome sports-commerce aesthetic with subtle crimson stadium accent (`#C4212A`) in the opening hero.
- **Colour Palette:** Pure white (`#FFFFFF`), off-white card surfaces (`#F5F6F8`, `#F6F7F9`, `#FAFAFB`), pure black (`#000000`), deep obsidian sections (`#060709`, `#080808`, `#111317`), admin yellow highlight (`#FFD60A`), emerald stock/verified badges (`#16A34A` / `emerald-700`).
- **Typography:** Two Google Fonts via `next/font/google` (`display: "swap"`): **Inter Tight** (`--font-inter-tight`, 600/700/800 normal & italic) for display/headings and **Inter** (`--font-inter`, 400/500/600) for body/UI labels. Typography utility classes: `.type-display`, `.type-heading`, `.type-body`, `.type-label` (`11px` uppercase tracked).
- **Evolution:**
  - *Initial / `f5b569b`:* High-contrast editorial monochrome cards (`28px` rounded borders, inverted black cards, oversized display titles) + 3D rotating product ring showcases.
  - *`ad9570b` → `4958eaa`:* Evolved homepage opening into full-screen Arena Stadium Hero (`OWN EVERY RALLY.`) and refined spacing/preloader/custom cursor.
  - *`8951b7e` → `f3f33cb` → `eba312d`:* Temporarily replaced the entire homepage with compact e-commerce rows, reverted after user feedback to preserve the `4958eaa` landing page, and retained the compact **4–5 column product listing** on `/collections/*`, **55/45 two-column PDP**, explicit product descriptions, and Reviews UI.
- **Remaining Visual Inconsistencies:**
  1. Product listing cards (`CompactProductCard`) and PDPs use crisp `rounded-xl`/`rounded-2xl` modern neutral e-commerce framing, whereas `/search`, `/cart`, `/tournaments`, and `/policies/*` retain the older sharp `1px solid black` / `rounded-[28px]` monochrome wireframe styling.
  2. Accessories lacking photos (shuttles, strings, wristbands, towel, bottles) render monochrome vector SVGs (`AccessoryArtwork`) alongside studio raster cutouts on cards.
  3. Product links point to `/products/[slug]` (`Header`, `CompactProductCard`, `RecentlyViewedSection`) with no category-level PDP subroutes (`/rackets/[slug]`).

---

## 6. SEO Audit

| Audit Item | Live Deployed (`feature-kappa.vercel.app`) | Local Working Tree (Verified via `next start`) |
| :--- | :--- | :--- |
| **Page Titles & Descriptions** | Duplicate global title (`"FEATHERS BADMINTON — Precision Court Equipment"`) on `/`, `/collections/*`, `/products/*`, `/tournaments`, `/wishlist`, `/account`, `/cart` | **Unique per route:** Homepage, all 5 categories, all 35 products (`src/data/products.ts` source), `/tournaments`, `/policies/*`, `/racket-finder`, `/court-kit-builder` |
| **Canonical URLs** | Absent | Configured via `metadataBase` (`https://feature-kappa.vercel.app`) + `alternates.canonical` on all public routes |
| **Sitemap (`/sitemap.xml`)** | **404 Not Found** | Dynamic `src/app/sitemap.ts` emitting **49 canonical URLs** |
| **Robots (`/robots.txt`)** | **404 Not Found** | `src/app/robots.ts` allowing public storefront/assets and disallowing `/account`, `/cart`, `/wishlist`, `/search`, `/admin`, `/api` |
| **Private Route Indexing** | Indexable (no `noindex` tags) | `noindex, nofollow` applied via layouts for `/cart`, `/account`, `/wishlist`, `/search`, `/admin` |
| **Structured Data (JSON-LD)** | Absent | Valid `SportingGoodsStore`, `WebSite`, `BreadcrumbList`, `CollectionPage`, and verified `Product` schemas |
| **H1 / H2 Hierarchy & SSR HTML** | Collection pages render skeleton loaders before JS hydration; `/tournaments` client-only | `StaticCollectionShell` SSR fallback + `TournamentsPage` SSR render crisp `<h1>`, descriptions, and `<a href>` links immediately in HTML |
| **Image Optimization & Alt Text** | Large `1.0–2.3 MB` PNGs via raw `<img>`; global hero preloads on every page | Descriptive `alt` attributes + `loading="lazy"` / `decoding="async"` added; hero preloads scoped to `/`. **Uncompressed PNG file sizes remain pending optimization.** |

*Note: Google Search Console indexing status was not externally checked and cannot be claimed without Search Console access.*

---

## 7. Database & Functionality Verification

All **28 Drizzle tables** exist in `src/db/schema.ts` and bootstrap idempotently in `src/db/bootstrap.ts`. Verification results from live testing against `npm run dev` / `npm run start`:

| User / System Flow | Verification Result | Actual Storage Layer | Notes |
| :--- | :--- | :--- | :--- |
| **Customer Register → Login → `/account` Me** | **Verified (Pass)** | PostgreSQL/PGlite (`users`, `sessions`) | Tested `/api/customer/auth/register` (`201`), `/login` (`200`), `/me` (`200`). |
| **Storefront Catalog → Variant Stock → PDP** | **Verified (Pass)** | `src/data/products.ts` seeded into `products` + `product_variants` | All `35` products return `200` with rich `description` & live stock counts. |
| **Add to Bag → Persistence → Refresh** | **Implemented (Code Verified)** | Browser `localStorage` (`feathers_bag_v1`) | Persists across reloads; no slide-over drawer exists (navigates to `/cart`). |
| **Cart → Coupon → Checkout → Webhook → Order History** | **Verified (Pass)** | PostgreSQL/PGlite (`orders`, `order_items`, `coupons`, `stock_movements`) | Tested `WELCOME10` coupon, UPI checkout, dev webhook payment capture, and `/api/customer/orders` (`status: "paid"`). Real payment gateway absent. |
| **Wishlist Add → Fetch → Merge** | **Verified (Pass)** | Guest `localStorage` → `customer_wishlists` DB | Tested `/api/customer/wishlist` POST & GET (`200`). Shared wishlist token endpoint implemented, UI share untested in live Chrome. |
| **Product Comparison** | **Implemented (Code Verified)** | Browser `localStorage` (`feathers_compare_v1`) | Up to 4 items compared in `CollectionCompareModal`. |
| **Reviews Submit → Admin Moderate → PDP & Card Rating** | **Verified (Pass)** | PostgreSQL/PGlite (`product_reviews`, `review_votes`, `review_images`, `review_reports`) | Verified unauthenticated `401`, server `verifiedPurchase` against paid order, pending privacy, `/api/admin/reviews` approval, public PDP display, and product isolation. |
| **Admin Product Update → Storefront** | **Broken / Disconnected** | Admin hits `mockAdminApi` RAM (`200` fake items); Storefront reads Postgres (`35` items) | **Confirmed empirically:** `/api/admin/products` returned `200` mock items totally separate from PostgreSQL catalog! |

---

## 8. Pending Work & Bugs

### List 1: Implemented & Verified
1. Storefront Landing Page (`HeroSlot` Arena Hero, 3D Exhibition Runway rings, `FindYourGear`, `BagsAndApparel`, finder strips).
2. Centralized Catalog (`src/data/products.ts` — 35 Yonex SKUs with tailored descriptions) + Postgres/PGlite bootstrap seeding (`src/db/bootstrap.ts`).
3. Compact Collection Pages (`/collections/*` with multi-facet filters, sorting, chips, mobile drawer, `CompactProductCard`).
4. Two-Column Product Detail Pages (`/products/[slug]`) with variant stock sync, descriptions, technical specs, custom stringing configurator, PIN checker, and recently viewed.
5. Full Customer Reviews & Ratings workflow (PDP UI, Verified Purchase detection, voting, reporting, Admin `/admin/reviews` moderation).
6. Customer Auth, Wishlist persistence, Checkout reservations, Coupons, GST invoicing API, and Court Kit Quote / Racket Finder APIs.
7. Local Technical SEO suite (`seo.ts`, `sitemap.ts`, `robots.ts`, JSON-LD, SSR shells, `noindex` layouts) — *verified locally via `next build` & `next start`*.

### List 2: Implemented but Incomplete, Broken, or Partially Unverified
1. **[CRITICAL] Admin ↔ Storefront Split-Brain (`mockAdminApi` vs PostgreSQL):** 21 `/api/admin/*` endpoints read/write an in-memory mock array instead of PostgreSQL. Changes made in `/admin/products`, `/admin/orders`, `/admin/inventory`, `/admin/coupons`, `/admin/tournaments`, and `/admin/settings` do not reflect on the customer storefront and reset on serverless cold starts.
2. **[HIGH] PGlite Ephemeral Fallback on Vercel:** `src/db/index.ts` falls back to `/tmp/feathers-pg` if `DATABASE_URL` is not configured in Vercel environment variables, causing orders, accounts, and reviews to vanish across serverless instances if no hosted PostgreSQL (`Neon`/`Supabase`/Vercel Postgres) is attached.
3. **[HIGH] Uncommitted SEO Changes:** Live `https://feature-kappa.vercel.app/` still returns `404` on `/sitemap.xml` and `/robots.txt` and lacks product/category meta titles until local changes are committed & pushed.
4. **[MEDIUM] Queue-Only Notifications:** `queueNotification()` inserts `status: 'queued'` rows into `notifications` with no actual email/SMS/WhatsApp transport.
5. **[MEDIUM] Live Browser UI Unverified in Desktop Chrome:** Recent UI/PDP/Reviews/Wishlist/Shoe Fit Finder interactions have not been visually inspected in Chrome DevTools in this session because `DevToolsActivePort` was unavailable on the host machine.

### List 3: Not Implemented / Planned
1. **Real Payment Gateway Integration:** Replace sandbox payment webhook simulation with live Razorpay/Cashfree/Stripe SDK & webhook verification.
2. **Slide-Over Cart Drawer:** Add interactive slide-out drawer synced with `Header` (`Bag` trigger currently navigates directly to `/cart`).
3. **Cloud Media Storage & Optimization:** Replace large `1.0–2.3 MB` PNG files in `public/products/` with WebP/AVIF + cloud storage (Vercel Blob / S3 / Cloudinary) for Admin product images and Customer review photos (currently base64 in DB).
4. **Live Courier / Logistics API:** Connect Delhivery/Shiprocket API for real-time PIN serviceability and live tracking numbers (currently static rules from `store_settings`).
5. **Automated Test Suite:** No Playwright, Vitest, or Jest automated regression suite exists in `package.json`.
6. **Customer Account Deferred Backend Capabilities (Stage 11 Backlog):**
   - Self-service forgot-password / email password-reset token endpoint (`/api/customer/auth/*`).
   - Verified email address change workflow (`PUT /api/customer/profile` keeps verified email read-only).
   - Customer active session listing/revocation & optional customer 2FA.
7. **Checkout Deferred Backend Hardening (Checkout Backlog):**
   - Separate billing-address persistence & optional business/company name field on `orders` (`POST /api/checkout` currently reuses `shippingAddress` for `billingAddress` and persists only `shippingAddress.gstin`).
   - CSRF same-origin enforcement (`assertSameOrigin`), strict `[1-8]` PIN serviceability check, and coupon usage rollback on expired/failed `pending_payment` orders, plus scheduled background sweep for `/api/admin/jobs/sweep`.
8. **Brands & Offers Catalog Dependencies (Stage 14 Backlog):**
   - Dedicated vector/PNG brand logo assets in `public/brands/` (currently absent; `/brands` uses a clean typographic Yonex badge until approved brand marks are supplied).
   - Server-side multi-brand facet computation in `computeFacets` (`src/lib/collectionFilter.ts`) when calling `/api/products?brand=...` directly; currently compensated cleanly client-side inside `CollectionClient` when `scopedBrand` is provided.
   - Multi-brand catalog expansion beyond Yonex (35 Yonex SKUs currently live; multi-brand `/brands` grid activates automatically when products from additional brands are published).
9. **Smart Racket Finder Catalog Dependencies (Stage 15 Backlog):**
   - Add entry-level (`Beginner`) rackets, `Flexible`-shaft models, and sub-₹10,000 rackets to the live racket catalogue (current 10 Yonex rackets span ₹14,790–₹18,990, Intermediate–Pro levels, and Medium/Stiff/Extra Stiff shafts; `/racket-finder` surfaces honest advisories and nearest-available budget brackets until stocked).
   - Add an explicit `format` specification field (`Singles` / `Doubles` / `All-round`) on racket catalog records and in DB product specs so Singles/Doubles recommendations read verified manufacturer data rather than inferring from balance, playStyle, and U-weight.
10. **Court Kit Builder Dependencies (Stage 16 Backlog):**
   - Supply real product photography for shuttlecock tubes (`aerosensa-50-shuttle-tube`, `aerosensa-30-shuttle-tube` currently render `<AccessoryArtwork>` vector fallback cleanly).
   - Optional future enhancement: allow in-flow custom stringing tension selection inside Step 1 (currently kit strings add as standalone string sets at standard catalogue price; customers needing installed tension customize on individual racket PDPs).
   - Server-side `mockAdminApi` → PostgreSQL migration remains required so admin stock/price edits reflect live across `GET /api/products` and `POST /api/kits/quote`.
11. **3D Product Studio Asset Dependencies (Stage 17 Backlog):**
   - Supply verified `.glb` / `.gltf` 3D meshes (and optional colour-variant textures) under `public/models/` and register them in `VERIFIED_3D_MODELS` (`src/lib/studioModels.ts`). Zero genuine `.glb`/`.gltf` product assets currently exist in the repository (`GlbStudioCanvas` + Three.js `GLTFLoader`/`OrbitControls` pipeline is ready; all 35 products currently render honest multi-angle studio photography or vector artwork fallback cleanly without fake 3D claims).
   - Supply camera photography for shuttlecock tubes (`aerosensa-50-shuttle-tube`, `aerosensa-30-shuttle-tube` currently display `<AccessoryArtwork>` specification fallback in Studio).
12. **Supporting Pages & Policy Verification Dependencies (Stage 18 Backlog):**
   - Owner legal/commercial confirmation required for placeholder company details (`Feathers Badminton Pvt. Ltd.`, `100ft Road, Indiranagar, Bengaluru 560038`, `+91 98000 10001`, `support@feathersbadminton.in`) used across footer, `/policies/contact`, and `/account` Support Centre, plus missing GSTIN / registered legal entity disclosures and grievance officer details.
   - Align `POLICIES.privacy` ("PCI-DSS compliant Indian payment gateway partners") & footer `"Supported Payments: UPI · Cards · Net Banking · Cash on Delivery"` once production payment gateway integration is enabled in `/checkout` (currently COD-only at checkout).
   - Tournament registration (`POST /api/tournaments/register`) records slot reservations without online entry-fee collection; paid entry checkout deferred to Phase 2 payment gateway integration.
   - Tournament schedule fallback (`DEFAULT_TOURNAMENTS` in `src/app/tournaments/page.tsx`) and seeded tournament draws (`Feathers Bengaluru Open`, `Western India Carbon Classic`, `Chennai Feather Masters`, dates, venues, `entryFeePaise`, and pre-populated `registeredCount`) are placeholder event records requiring tournament organizer confirmation prior to public launch.

---

## 9. Prioritized Action & Next-Development Roadmap

| Priority | Category | Action Item |
| :--- | :--- | :--- |
| **P0** | Deployment & SEO | Commit and push the verified local Technical SEO changes (`seo.ts`, `sitemap.ts`, `robots.ts`, metadata, JSON-LD, SSR shells) to `main` so Vercel deploys them, and verify `DATABASE_URL` points to managed PostgreSQL in Vercel Env Vars. |
| **P0** | Architecture / Bug | Migrate the 21 `mockAdminApi`-backed `/api/admin/*` routes (`products`, `orders`, `inventory`, `coupons`, `returns`, `tournaments`, `settings`) to Drizzle `getDb()` so Admin edits persist and update the storefront immediately. |
| **P1** | Security & Payments | Integrate a production payment gateway (e.g., Razorpay/Stripe) with mandatory HMAC signature verification (`PAYMENT_WEBHOOK_SECRET`), and restrict dev sandbox payment headers strictly outside production. |
| **P1** | Customer Experience | Add a slide-over Cart Drawer component, plus email/SMS provider integration (Resend/SES/MSG91) consuming the `notifications` queue for order confirmations and review alerts. |
| **P2** | Performance | Convert oversized `public/products/*.png` assets (`1–2.3 MB`) to compressed WebP/AVIF and migrate raw `<img>` tags to `next/image` (outside 3D runway animations). |
| **P2** | Visual Consistency | Align `/cart`, `/search`, `/tournaments`, and `/policies/*` border/radius styling with the refined collection/PDP visual system, and replace placeholder SVGs in `AccessoryArtwork.tsx` with real product photography as shots become available. |
| **P3** | Quality Assurance | Add Vitest/Playwright E2E tests covering auth, checkout, reviews moderation, and filter combinations in CI, and configure Google Search Console (`sitemap.xml`, Rich Results, Core Web Vitals). |
