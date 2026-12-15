# FEATHERS BADMINTON — GOOGLE SEARCH CONSOLE READINESS GUIDE

**Production Property URL:** `https://feature-kappa.vercel.app/`  
**XML Sitemap URL:** `https://feature-kappa.vercel.app/sitemap.xml`  
**Robots Directive File:** `https://feature-kappa.vercel.app/robots.txt`  
**Status Notice:** The codebase is technically prepared for crawling and indexing. Property verification and sitemap submission in Google Search Console must be completed manually by the website owner and have **not** been performed automatically.

---

## 1. Add the Property to Google Search Console

1. Sign in to Google Search Console at `https://search.google.com/search-console` using the Google account managing your website.
2. Click **Add property** from the top-left property selector.
3. Choose the **URL prefix** property type (recommended for Vercel subdomains like `https://feature-kappa.vercel.app/` where you do not control the root `vercel.app` DNS zone).
   - Enter exactly: `https://feature-kappa.vercel.app`
   - *(Use **Domain** verification only if you move to a custom domain like `feathersbadminton.in` where you control DNS TXT records.)*

---

## 2. Verify Ownership

For `https://feature-kappa.vercel.app/` (URL-prefix property), choose one of these supported verification methods:

- **Option A — HTML Tag (`meta name="google-site-verification"`):**
  1. In Search Console verification options, select **HTML tag** and copy the `content="..."` token.
  2. Set `verification: { google: "YOUR_TOKEN" }` inside `src/app/layout.tsx` metadata (or provide via environment config), commit, and deploy to Vercel.
  3. Click **Verify** in Google Search Console and leave the tag in place permanently.
- **Option B — HTML File Upload:**
  1. Download the `google<token>.html` file provided by Google Search Console.
  2. Place it inside `public/` so Vercel serves it directly at `https://feature-kappa.vercel.app/google<token>.html`.
  3. Deploy to Vercel and click **Verify**.
- **Option C — DNS TXT Record (if using a custom domain later):**
  - Add the TXT record at your domain registrar/Vercel DNS panel and verify.

---

## 3. Submit the XML Sitemap

1. Once verified, open **Indexing → Sitemaps** in the left sidebar.
2. In **Add a new sitemap**, enter: `sitemap.xml` (full URL: `https://feature-kappa.vercel.app/sitemap.xml`).
3. Click **Submit**.
4. Confirm Google reports **Success** and discovers all **58** public URLs:
   - `1` Homepage (`/`)
   - `5` Category pages (`/collections/racquets`, `/shoes`, `/bags`, `/apparel`, `/accessories`)
   - `1` Buying Guides hub (`/guides`)
   - `8` Buying Guide articles (`/guides/[slug]`)
   - `35` Product detail pages (`/products/[slug]`)
   - `3` Storefront tools/circuit pages (`/racket-finder`, `/court-kit-builder`, `/tournaments`)
   - `5` Policy pages (`/policies/shipping`, `/returns`, `/privacy`, `/terms`, `/contact`)

---

## 4. Inspect Priority URLs Using URL Inspection

Open **URL Inspection** at the top search bar of Google Search Console and run **Test Live URL** + **Request Indexing** (where appropriate) across each page type:

1. **Homepage:** `https://feature-kappa.vercel.app`
   - Confirm `URL is available to Google`, canonical resolves to `https://feature-kappa.vercel.app`, and `SportingGoodsStore` + `WebSite` structured data parse without errors.
2. **Category Pages:**
   - `https://feature-kappa.vercel.app/collections/racquets`
   - `https://feature-kappa.vercel.app/collections/shoes`
   - `https://feature-kappa.vercel.app/collections/bags`
   - `https://feature-kappa.vercel.app/collections/apparel`
   - `https://feature-kappa.vercel.app/collections/accessories`
   - Verify canonical matches each clean category path (even when filter params like `?weight=4U` are visited), and check rendered HTML includes the product cards and Buying Guide sections.
3. **Sample Individual Product Pages:**
   - `https://feature-kappa.vercel.app/products/astrox-100-zz-kurenai`
   - `https://feature-kappa.vercel.app/products/power-cushion-65z3-sand`
   - `https://feature-kappa.vercel.app/products/pro-racquet-bag-92429-obsidian`
   - `https://feature-kappa.vercel.app/products/aerosensa-50-shuttle-tube`
   - Inspect **Enhancements → Product snippets** and **Breadcrumbs** to verify `Product`, `Offer` (`INR`), `availability`, and `BreadcrumbList` pass cleanly.
4. **Buying Guides Hub & Articles:**
   - `https://feature-kappa.vercel.app/guides`
   - `https://feature-kappa.vercel.app/guides/how-to-choose-a-badminton-racket`
   - `https://feature-kappa.vercel.app/guides/how-to-choose-badminton-shoes`
   - Confirm `Article`, `FAQPage`, and `BreadcrumbList` parse cleanly.

---

## 5. Monitor Indexing, Crawl Stats & Enhancements

After submission, check Search Console weekly:

- **Indexing → Pages:** Track *Indexed* vs *Not indexed*. Confirm private utility routes (`/cart`, `/account`, `/wishlist`, `/search`, `/admin`) do not pollute indexed pages, and inspect any *Soft 404*, *Duplicate without user-selected canonical*, or *Blocked due to noindex* counts.
- **Enhancements → Product snippets / Breadcrumbs / FAQ:** Verify zero structured data errors across PDPs and Buying Guides.
- **Experience → Core Web Vitals & Mobile Usability:** Monitor desktop and mobile LCP/INP/CLS using real-user Chrome UX telemetry once traffic accumulates.
- **Performance → Search results:** Review queries, impressions, CTR, and average position across category, PDP, and guide URLs.

---

## 6. Post-Deployment Verification Reminder

Live deployment on `https://feature-kappa.vercel.app/` must reflect the latest GitHub commit before requesting Search Console indexing. Do not treat code updates as live Google ranking or indexing evidence until Search Console actually reports the URLs as crawled and indexed.
