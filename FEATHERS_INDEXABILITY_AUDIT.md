# FEATHERS BADMINTON — TECHNICAL INDEXABILITY & CRAWLABILITY AUDIT

**Project:** Feathers Badminton (Next.js App Router Frontend)  
**Target Production Domain:** `https://feature-kappa.vercel.app`  
**Sitemap Location:** `https://feature-kappa.vercel.app/sitemap.xml` (`src/app/sitemap.ts`)  
**Robots Location:** `https://feature-kappa.vercel.app/robots.txt` (`src/app/robots.ts`)

---

## 1. Inspected Route Inventory & Indexability Status

### A. Indexable Public Routes (`index, follow` — 58 URLs in `sitemap.xml`)

| Route Pattern | Count | Expected Indexing | Metadata & Canonical | Schema (`JSON-LD`) | Internal Link Reachability |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `/` | 1 | Indexable (`200`) | Unique home title/desc; canonical `https://feature-kappa.vercel.app` | `SportingGoodsStore`, `WebSite` | Header logo, breadcrumbs, footer |
| `/collections/racquets` | 1 | Indexable (`200`) | Unique racket title/desc; canonical `/collections/racquets` | `BreadcrumbList`, `CollectionPage` | Header, mega-menu, FindYourGear, footer, guides |
| `/collections/shoes` | 1 | Indexable (`200`) | Unique shoe title/desc; canonical `/collections/shoes` | `BreadcrumbList`, `CollectionPage` | Header, mega-menu, FindYourGear, footer, guides |
| `/collections/bags` | 1 | Indexable (`200`) | Unique bag title/desc; canonical `/collections/bags` | `BreadcrumbList`, `CollectionPage` | Header, mega-menu, BagsAndApparel, footer, guides |
| `/collections/apparel` | 1 | Indexable (`200`) | Unique apparel title/desc; canonical `/collections/apparel` | `BreadcrumbList`, `CollectionPage` | Header, BagsAndApparel, footer |
| `/collections/accessories` | 1 | Indexable (`200`) | Unique accessories title/desc; canonical `/collections/accessories` | `BreadcrumbList`, `CollectionPage` | Header, FindYourGear, PDP links, footer, guides |
| `/products/[slug]` | 35 | Indexable (`200`) | Per-SKU title, description, canonical `/products/[slug]` | `BreadcrumbList`, `Product` (`Offer` INR, `InStock`) | Collection cards, PDP related grid, Guides, Sitemap |
| `/guides` | 1 | Indexable (`200`) | Guides hub title/desc; canonical `/guides` | `BreadcrumbList`, `CollectionPage` | Header (`Guides`), footer, collection buying guides |
| `/guides/[slug]` | 8 | Indexable (`200`) | Unique SEO title/desc per guide; canonical `/guides/[slug]` | `BreadcrumbList`, `Article`, `FAQPage` | `/guides` hub, collection buying guides, sibling guides |
| `/racket-finder` | 1 | Indexable (`200`) | Interactive tool title/desc; canonical `/racket-finder` | Inherited global schemas | Homepage CTA, hero, header collection guides, footer |
| `/court-kit-builder` | 1 | Indexable (`200`) | Configurator title/desc; canonical `/court-kit-builder` | Inherited global schemas | Homepage CTA, collections, PDP links, footer, guides |
| `/tournaments` | 1 | Indexable (`200`) | Tournaments title/desc; canonical `/tournaments` | `BreadcrumbList` | Header (`Tournaments`), footer |
| `/policies/shipping`, `returns`, `privacy`, `terms`, `contact` | 5 | Indexable (`200`) | Dynamic policy title/desc; canonical `/policies/[slug]` | Inherited global schemas | Footer |

> **Inventory Note on Price-Band & Brand Routes:** Feathers does not create separate static price-band or single-brand landing routes (`/brands/[slug]` or `/collections/rackets-under-10000`) because all 35 current SKUs carry `brand: "Yonex"` and rackets start at `₹14,790`. Filtered views (`?weight=4U`, `?maxPrice=15000`, `?maxPrice=10000`) canonicalize cleanly back to their parent collection URL (`/collections/racquets`, `/collections/shoes`) to avoid thin duplicate parameter indexation.

### B. Non-Indexable, Blocked, Redirected & Error Routes

| Route / Pattern | Handling | Expected Directives & Status |
| :--- | :--- | :--- |
| `/cart` | Private bag & checkout | `robots.txt` `Disallow: /cart` + `<meta name="robots" content="noindex, nofollow">` |
| `/wishlist` & `/wishlist/shared/[token]` | Private/user wishlist views | `robots.txt` `Disallow: /wishlist` + `noindex, nofollow` (no misleading canonical) |
| `/account` | Customer gear hub & orders | `robots.txt` `Disallow: /account` + `noindex, nofollow` |
| `/search` | Dynamic search results | `robots.txt` `Disallow: /search` + `noindex, nofollow` |
| `/admin`, `/admin/*` | Internal operations portal | Redirects to `/admin/login`; `robots.txt` `Disallow: /admin` + `noindex, nofollow` |
| `/api/*` | Backend/UI API routes | `robots.txt` `Disallow: /api/` |
| `/collections/rackets`, `/racket`, `/footwear`, `/essentials` | Category URL aliases | Permanent HTTP `308` redirect in `next.config.ts` to `/collections/racquets`, `/shoes`, `/accessories` |
| `/collections/racquets/` (trailing slash variants) | Duplicate trailing slash | Next.js permanent HTTP `308` redirect to non-trailing-slash URL |
| `/collections/[unknown]`, `/products/[unknown]`, `/guides/[unknown]`, `/policies/[unknown]` | Invalid slugs | Returns `robots: noindex, nofollow` and triggers Next.js `notFound()` |

---

## 2. Issues Discovered & Technical Fixes Implemented

| # | Issue Discovered During Audit | Fix Applied | Files Updated |
| :---: | :--- | :--- | :--- |
| 1 | `sitemap.ts` stamped `lastModified: new Date()` dynamically on every request (fake modification timestamps). | Removed `lastModified` generation from `sitemap.ts`; retained valid `<loc>`, `<changefreq>`, and `<priority>` entries only. | [src/app/sitemap.ts](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/sitemap.ts) |
| 2 | Homepage URL mismatch: `<link rel="canonical">` rendered `https://feature-kappa.vercel.app` while `absoluteUrl("/")` in `sitemap.ts` emitted `https://feature-kappa.vercel.app/` (trailing slash). | Updated `absoluteUrl("/")` in `src/lib/seo.ts` to return `SITE_URL` consistently without a trailing slash across sitemap, canonical, and JSON-LD URLs. | [src/lib/seo.ts](file:///Users/meghana22/Downloads/Feathers-website-main/src/lib/seo.ts) |
| 3 | Unknown category slugs (`/collections/invalid-category`) returned HTTP `200`, `index, follow`, and self-canonical instead of `noindex` + not-found. | Updated `getCollectionMetadata()` to return `noindex, nofollow` on invalid slugs and invoked `notFound()` in `CollectionContent`. | [src/lib/seo.ts](file:///Users/meghana22/Downloads/Feathers-website-main/src/lib/seo.ts), [src/app/collections/[slug]/page.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/collections/%5Bslug%5D/page.tsx) |
| 4 | Unknown policy slugs (`/policies/invalid-policy`) fell back silently to `Contact & Support` (`200`, `index, follow`, canonical `/policies/contact`). | Removed fallback coercion on invalid slugs; returned `noindex, nofollow` metadata and called `notFound()`. | [src/app/policies/[slug]/page.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/policies/%5Bslug%5D/page.tsx) |
| 5 | `/guides/[slug]` lacked explicit `robots: { index: false, follow: false }` in `generateMetadata()` for unknown guide slugs. | Added explicit `robots: { index: false, follow: false }` when `getGuideBySlug(slug)` is undefined. | [src/app/guides/[slug]/page.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/guides/%5Bslug%5D/page.tsx) |
| 6 | `/wishlist/shared/[token]` inherited a `/wishlist` canonical tag from `wishlist/layout.tsx`. | Removed canonical tag from `src/app/wishlist/layout.tsx` so all `noindex` wishlist views omit misleading canonicals. | [src/app/wishlist/layout.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/app/wishlist/layout.tsx) |
| 7 | Alias category URLs (`/collections/rackets`, `/collections/footwear`, `/collections/essentials`) served `200` with canonical instead of permanent redirects. | Added permanent HTTP `308` redirects in `next.config.ts` (`!isGithubPages`) directly to `/collections/racquets`, `/shoes`, `/accessories`. | [next.config.ts](file:///Users/meghana22/Downloads/Feathers-website-main/next.config.ts) |
| 8 | Multi-schema JSON-LD blocks serialized arrays (`[{...}, {...}]`) inside a single `<script>` tag instead of discrete top-level objects. | Updated `JsonLdScript` to render one `<script type="application/ld+json">` per schema object with clean top-level `@type`. | [src/components/JsonLdScript.tsx](file:///Users/meghana22/Downloads/Feathers-website-main/src/components/JsonLdScript.tsx) |

---

## 3. Robots.txt Verification

Verified rendered output at `/robots.txt`:
- Allows `/`, `/_next/static/`, `/images/`, `/products/`, `/hero/` (all public pages and CSS/JS/image assets needed for Googlebot rendering remain crawlable).
- Disallows `/account`, `/account/`, `/cart`, `/cart/`, `/wishlist`, `/wishlist/`, `/search`, `/search/`, `/admin`, `/admin/`, and `/api/`.
- Declares `Host: https://feature-kappa.vercel.app` and `Sitemap: https://feature-kappa.vercel.app/sitemap.xml`.

---

## 4. Structured Data Audit Summary

Verified valid JSON syntax and expected `@type` output across rendered pages:
- **Global (`layout.tsx`):** `SportingGoodsStore` (store address `Indiranagar, Bengaluru 560038`) + `WebSite` (`SearchAction` -> `/search?q={search_term_string}`).
- **Categories (`/collections/[slug]`):** `BreadcrumbList` + `CollectionPage` (`ItemList`).
- **Products (`/products/[slug]`):** `BreadcrumbList` + `Product` (`Brand`, verified `sku`, `Offer` in `INR`, `InStock` / `OutOfStock` availability; omits synthetic `AggregateRating` unless genuine DB reviews exist).
- **Buying Guides (`/guides`, `/guides/[slug]`):** `BreadcrumbList`, `CollectionPage`, `Article` (`Organization` author, no fake publication timestamps), and `FAQPage`.

---

## 5. Manual Google Search Console Steps Remaining

1. Deploy commit containing these fixes to Vercel (`https://feature-kappa.vercel.app/`).
2. Complete property verification in Google Search Console (URL prefix: `https://feature-kappa.vercel.app`).
3. Submit `sitemap.xml` (`https://feature-kappa.vercel.app/sitemap.xml`) in **Indexing → Sitemaps**.
4. Run **URL Inspection → Test Live URL** on `/`, `/collections/racquets`, `/collections/shoes`, `/guides`, `/guides/how-to-choose-a-badminton-racket`, and sample `/products/[slug]` URLs, and monitor **Indexing → Pages** and **Enhancements** over time.
