# FEATHERS BADMINTON — ON-PAGE SEO & KEYWORD OPTIMIZATION REPORT

**Target Website:** `https://feature-kappa.vercel.app/`  
**Scope:** Keyword optimization, semantic HTML headings, internal linking, dynamic metadata, and truthful alignment with the 35-SKU centralized product catalog (`src/data/products.ts`). Existing 3D Exhibition Runway animations, layouts, cart/checkout, and reviews workflows remain intact.

---

## 1. Pages Optimized & Changes Implemented

| Area / File | Improvements Made |
| :--- | :--- |
| **Central Metadata & Schema (`src/lib/seo.ts`)** | - Added dynamic `getCatalogBrands()` helper reading stocked brands from `PRODUCTS` instead of hardcoding a single-brand assumption.<br>- Assigned distinct non-cannibalizing titles, descriptions, and verified keywords to Homepage (`badminton equipment online`), Racquets (`buy badminton racket online`), Shoes (`badminton shoes online India`), Bags (`badminton kit bag`), Apparel (`badminton apparel India`), and Accessories (`badminton accessories online`).<br>- Upgraded `getProductMetadata(product)` with category-specific product nouns (`Badminton Racket`, `Badminton Court Shoes`, `Badminton Kit Bag`, `Badminton Apparel`, `Feather Shuttlecocks`, `Badminton String`, `Badminton Overgrip`) plus verified weight, balance, flex, level, and INR price. |
| **Homepage (`src/components/HeroSlot.tsx`, `FindYourGear.tsx`, `BagsAndApparel.tsx`)** | - Updated hero supporting text to include primary store terms (`badminton equipment online in India`, `performance rackets`, `non-marking court shoes`, `kit bags & match gear`) while preserving the `OWN EVERY RALLY.` display headline and visual composition.<br>- Updated the 6 category cards in `FindYourGear` with descriptive titles (`Badminton Rackets`, `Court Shoes`, `Kit Bags`, `Match Apparel`, `Shuttlecocks`, `Accessories`), concise spec labels (`3U / 4U / 5U`, `Non-Marking Court Footwear`, `4, 6 & 9-Racquet Kit Carry`, `BWF Approved Feather Tubes`), keyword-rich intro copy, and descriptive `alt` text.<br>- Updated `BagsAndApparel` card titles (`Badminton Kit Bags`, `Badminton Apparel`), copy, and image `alt` text. |
| **Collection Pages (`src/app/collections/[slug]/page.tsx`, `src/components/CollectionClient.tsx`)** | - Refined `CATEGORY_COPY` eyebrows and subtitles to incorporate natural commercial terms (`buy badminton rackets online`, `3U, 4U, and 5U`, `Head Heavy / Head Light / Even Balance`, `non-marking indoor badminton footwear`, `thermo-lined kit bags`).<br>- Added a server-rendered **`CategoryBuyingGuide`** section below the product grid featuring structured `<h2>` and `<h3>` sections plus deep links to valid filter combinations (`?weight=4U`, `?weight=3U`, `?weight=5U`, `?balance=Head+Heavy`, `?maxPrice=15000`, `?maxPrice=10000`, `?capacity=6`, `?group=Shuttles`, `?group=Strings`, `?group=Grips`). |
| **Product Detail Pages (`src/components/ProductDetailClient.tsx`)** | - Added a contextual `Explore More` internal navigation bar below `RecentlyViewedSection` linking PDPs back to their category collection, `/collections/accessories?group=Shuttles`, `/racket-finder`, and `/court-kit-builder`. |
| **Buying Tools & Footer (`src/app/racket-finder/page.tsx`, `src/app/court-kit-builder/page.tsx`, `src/components/StorefrontFooter.tsx`)** | - Upgraded `/racket-finder` metadata to target informational buying-guide intent (`badminton racket buying guide`, `how to choose a badminton racket`).<br>- Upgraded `/court-kit-builder` metadata to target configurator/bundle intent (`badminton kit builder`, `complete badminton kit India`).<br>- Expanded `StorefrontFooter` links so all 5 product collections, `Smart Racket Finder`, `Court Kit Builder`, `Badminton Tournaments`, and `Search Store` are linked sitewide with descriptive anchor text. |

---

## 2. Target Keyword Groups Applied

- **Homepage:** `badminton equipment online`, `badminton store online`, `buy badminton equipment online`, `badminton products India`, `badminton gear online`, `online badminton shop`.
- **Rackets Collection & Buying Guide:** `buy badminton racket online`, `badminton rackets online India`, `3U vs 4U badminton racket`, `5U lightweight badminton racket`, `head heavy badminton racket`, `head light badminton racket`, `even balance badminton racket`, `badminton racket under 15000`, `badminton racket under 20000`.
- **Shoes Collection & Buying Guide:** `badminton shoes online India`, `non marking badminton shoes`, `badminton footwear India`, `indoor court shoes badminton`, `lightweight badminton shoes`, `badminton shoes under 10000`, plus UK & CM sizing (`25.5 cm–29.5 cm`).
- **Bags Collection:** `badminton kit bag`, `badminton bags India`, `4-racquet duffel bag`, `6 racquet badminton bag`, `9 racquet thermo bag`.
- **Apparel Collection:** `badminton apparel India`, `badminton t-shirt`, `badminton jersey`, `badminton socks`, `quick dry badminton wear`.
- **Accessories Collection:** `badminton accessories online`, `feather shuttlecock India`, `badminton string online`, `badminton overgrip`, `badminton wristband`, `tournament shuttlecocks`.
- **Buying Guides / Interactive Tools:** `how to choose a badminton racket`, `badminton racket buying guide`, `badminton kit builder`, `complete badminton kit India`.

---

## 3. Keywords Intentionally NOT Used (Zero-Fabrication Guardrail)

Per strict catalog authenticity rules, keywords lacking verified matching products, specifications, or store locations in the current codebase were **excluded** rather than fabricated:

1. **Unstocked Price Tiers:**
   - `Badminton racket under 5000` / `under 10000` — Excluded because current catalog rackets span `₹14,790–₹18,990` (lowest is Nanoflare 700 Pro at ₹14,790).
   - `Badminton shoes under 2000` / `under 3000` / `under 5000` — Excluded because current catalog shoes span `₹7,490–₹14,990` (lowest is Strider Flow at ₹7,490).
2. **Unstocked Skill Level / Weight / Materials:**
   - `Beginner badminton racket`, `2U badminton racket`, `6U badminton racket` — Excluded because catalog racquets only cover `Intermediate`, `Advanced`, `Pro` levels and `3U`, `4U`, `5U` weights.
   - `Graphite` / `Carbon fibre badminton racket` product metadata claims — Avoided fabricating material fields on catalog SKUs where `specs` record `weight`, `balance`, `flex`, `level`, and `playStyle` (material copy is kept strictly where visually/product-verified, such as the hero carbon racket alt text).
3. **Unstocked Brands & SKUs:**
   - Brand keywords for `Li-Ning`, `Victor`, `Babolat`, `Apacs`, `Carlton`, or `Nivia` — Excluded from page metadata because all 35 stocked SKUs in `src/data/products.ts` currently have `brand: "Yonex"`. `getCatalogBrands()` will surface additional brands automatically once added to `PRODUCTS`.
   - `Badminton shorts`, `headband`, `replacement grip`, `towel grip`, `nylon shuttlecock` — Excluded because catalog inventory currently stocks only crew tee, socks, wrist sweatbands, court towels, overgrips, and feather shuttlecock tubes.
4. **False Physical Storefront Location Claims:**
   - Local store keywords claiming a retail shop in **Chennai** or other unverified cities — Excluded because Feathers' verified physical Pro Shop address in schema and policy pages is `100ft Road, Indiranagar, Bengaluru 560038` (Chennai appears solely for the `Chennai Feather Masters` tournament venue on `/tournaments`).

---

## 4. Verification Scope & Next SEO Opportunities

- **Verified locally (build & live rendered output):** Unique `<title>`, `<meta name="description">`, canonical URLs, JSON-LD (`SportingGoodsStore`, `WebSite`, `CollectionPage`, `Product`, `BreadcrumbList`), semantic headings (`<h1>`, `<h2>`, `<h3>`), image `alt` attributes, internal links, and status codes (`200`) across all tested routes. Live Google rankings and Search Console indexation require external Search Console submission and cannot be verified solely from code changes.
- **Recommended Next Steps When Inventory Expands:**
  1. Add entry-level / sub-₹10,000 rackets (`Beginner`, `Flexible`) and multi-brand SKUs (`Li-Ning`, `Victor`) to `src/data/products.ts` to legitimately unlock budget and multi-brand search queries.
  2. Add dedicated SEO landing routes for `/guides/3u-vs-4u-badminton-racket` and `/guides/head-heavy-vs-head-light` once editorial guides are expanded beyond the collection buying guides.
  3. Submit `https://feature-kappa.vercel.app/sitemap.xml` in Google Search Console after deployment.
