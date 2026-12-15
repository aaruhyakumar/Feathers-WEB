# FEATHERS BADMINTON — CONTENT SEO & BUYING GUIDES REPORT

**Website:** `https://feature-kappa.vercel.app/`  
**Routes Added:** `/guides` (Hub) + 8 static-prerendered editorial guide pages (`/guides/[slug]`)  
**Catalog Grounding:** Every recommended item, price, weight (`3U`/`4U`/`5U`), balance point, flex, size range, and string gauge is sourced directly from verified SKUs in `src/data/products.ts` (35 SKUs, `Yonex`) with zero fabricated specifications, dates, or fake reviews.

---

## 1. Articles Created, URLs & Target Keywords

| Article URL | Title & H1 | Category | Primary Keyword | Secondary Keywords |
| :--- | :--- | :--- | :--- | :--- |
| `/guides` | `Badminton Equipment Buying Guides` | Hub | `badminton equipment buying guides` | `how to choose a badminton racket`, `3U vs 4U badminton racket`, `head heavy vs head light badminton racket`, `badminton shoe size guide` |
| `/guides/how-to-choose-a-badminton-racket` | `How to Choose a Badminton Racket: Weight, Balance & Flex Explained` (Featured) | Rackets | `how to choose a badminton racket` | `badminton racket buying guide`, `badminton racket weight and balance`, `racket shaft stiffness guide`, `select badminton racket by skill level` |
| `/guides/best-badminton-rackets-for-beginners` | `Best Badminton Rackets for Beginners: What Specs Actually Help You Improve` | Beginner Guides | `best badminton racket for beginners` | `beginner badminton racket specs`, `lightweight racket for beginners`, `forgiving badminton racket India`, `step up badminton racket` |
| `/guides/3u-vs-4u-badminton-rackets` | `3U vs 4U Badminton Rackets: Which Frame Weight Fits Your Game?` | Rackets | `3U vs 4U badminton racket` | `4U badminton racket weight`, `3U badminton racket singles`, `5U lightweight badminton racket`, `badminton racket weight guide` |
| `/guides/head-heavy-vs-head-light-rackets` | `Head Heavy vs Head Light Badminton Rackets (Plus Even Balance)` | Rackets | `head heavy vs head light badminton racket` | `head heavy badminton racket`, `head light badminton racket`, `even balance badminton racket`, `attacking vs defensive badminton racket` |
| `/guides/how-to-choose-badminton-shoes` | `How to Choose Badminton Court Shoes: Non-Marking Grip, Cushioning & Size` | Footwear | `how to choose badminton shoes` | `non marking badminton shoes`, `badminton court footwear India`, `badminton shoe size chart cm`, `Power Cushion badminton shoes` |
| `/guides/badminton-racket-string-tension-guide` | `Badminton Racket String Tension Guide: Gauge, Tension & Control` | Accessories | `badminton racket string tension guide` | `badminton string tension lbs`, `0.63mm vs 0.68mm badminton string`, `BG80 vs Exbolt 63 string`, `best tension for badminton racket` |
| `/guides/how-to-choose-a-badminton-kit-bag` | `How to Choose a Badminton Kit Bag: Capacity, Thermo Guard & Compartments` | Bags | `how to choose a badminton kit bag` | `6 racquet vs 9 racquet badminton bag`, `thermo lined badminton bag benefits`, `badminton tournament bag compartments` |
| `/guides/badminton-equipment-checklist-for-beginners` | `Complete Badminton Equipment Checklist Before Your First Court Session` | Beginner Guides | `badminton equipment checklist for beginners` | `essential badminton gear list`, `what to pack in badminton bag`, `complete badminton kit India` |

---

## 2. Technical SEO Metadata & Structured Data Implemented

- **Dynamic Metadata (`src/lib/seo.ts`):**
  - `getGuidesIndexMetadata()` renders unique title, meta description, canonical (`/guides`), Open Graph (`website`), and Twitter card metadata.
  - `getGuideArticleMetadata(guide)` generates per-article unique `seoTitle | FEATHERS`, `metaDescription`, canonical (`/guides/[slug]`), keywords, and Open Graph `article` metadata pointing to verified image assets.
- **Structured Data (`src/app/guides/page.tsx` & `src/app/guides/[slug]/page.tsx`):**
  - `/guides`: `BreadcrumbList` (`Home -> Buying Guides`) + `CollectionPage` (`ItemList` covering all 8 guide URLs).
  - `/guides/[slug]`: `BreadcrumbList` (`Home -> Buying Guides -> Article Title`), `Article` (`Organization` author `"Feathers Equipment Editorial Team"` — no fabricated personal author names or invented dates), and `FAQPage` generated cleanly from each article's verified `faqs`.
- **XML Sitemap (`src/app/sitemap.ts`):**
  - Automatically includes `/guides` (priority `0.85`) and all 8 `/guides/[slug]` articles (`0.8`–`0.85`).
- **On-Page Semantics & UX (`src/components/GuideArticleView.tsx`, `src/components/GuidesHubClient.tsx`):**
  - Clean `H1 -> H2 -> H3` heading structure, sticky desktop Table of Contents anchor links, horizontally scrollable responsive comparison tables (`overflow-x-auto`), descriptive image `alt` text on every cover and product card, interactive category filters (`Rackets`, `Footwear`, `Bags`, `Accessories`, `Beginner Guides`), and live topic search on `/guides`.

---

## 3. Internal Linking Architecture

- **Global Navigation & Footer:** Added `Guides` (`/guides`) to `NAV_ITEMS` (`src/config/site.ts`, active in both desktop header and mobile drawer) and `Equipment Buying Guides` (`/guides`) to `StorefrontFooter.tsx`.
- **Collection Buying Guides -> Editorial Guides:** Added direct guide links from `/collections/racquets`, `/collections/shoes`, `/collections/bags`, and `/collections/accessories` (`src/app/collections/[slug]/page.tsx`).
- **Guide Hub -> Articles, Categories & Tools:** `/guides` links directly to all 8 guide URLs, `/racket-finder`, all main category collections, and featured catalog product pages.
- **Every Article -> Categories, Products, Tools & Related Guides:**
  - Descriptive category/tool links (`Browse All Badminton Rackets`, `Filter 4U Badminton Rackets`, `Shop Head Heavy Smash Rackets`, `Filter Court Shoes Under ₹10,000`, `Shop Badminton Strings`, `Shop All Badminton Kit Bags`, `Launch Smart Court Kit Builder`, `Use the 5-Step Smart Racket Finder`).
  - Verified catalog product cards linked per article (`/products/[slug]`) strictly matching guide specs (e.g., `Arcsaber 7 Pro` & `Nanoflare 700 Pro` for Intermediate Medium-flex beginner guidance; `Duora Z-Strike` / `Astrox 88D Pro Tour` / `Nanoflare 700 Pro` for 3U/4U/5U; `Power Cushion Strider Flow`, `65Z3`, `Aerus Z2`, `Eclipsion Z3` for court footwear; `BG80 Power` & `Exbolt 63` for string gauges; `Pro Team Duffel 92421`, `Pro Tournament Bag 92431W`, `Pro Hard-Shell 92429` for bag capacities).
  - Cross-links at the bottom of every article (`Related Buying Guides`) connecting sibling topics cleanly.

---

## 4. Verification Summary

- Verified TypeScript (`npx next typegen && npx tsc --noEmit`), ESLint (`npx eslint`), and production build (`npm run build` generating `147/147` static/dynamic entries including `/guides` and all 8 `/guides/[slug]` routes).
- Verified live HTTP status codes, canonicals, JSON-LD blocks, headings, FAQ schemas, comparison tables, sitemap inclusion, and internal links against the running production build (`next start`).
- Note: Search Console submission, live Google crawling, and ranking impact depend on external deployment and Googlebot indexing and are not claimed from local builds alone.

---

## 5. Remaining Content Opportunities

1. **Multi-Brand & Entry-Level Buyer Guides:** Once budget/beginner rackets (`< ₹5,000`, Flexible shafts) and additional brands (`Li-Ning`, `Victor`, etc.) are added to `src/data/products.ts`, add side-by-side multi-brand guides and budget racket roundups backed by stocked SKUs.
2. **Court Wear & Grip Maintenance Guides:** Expand into dedicated articles for humid indoor apparel layering, overgrip wrapping techniques, and feather vs nylon shuttle speed selection when new SKUs enter inventory.
3. **Interactive Glossary Anchors:** Link PDP technical specification tooltips (e.g., `3U / 4U`, `Head Heavy`, `Max Tension`) directly to matching sections of these buying guides.
