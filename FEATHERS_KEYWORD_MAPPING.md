# FEATHERS BADMINTON — KEYWORD MAPPING

**Target Site:** `https://feature-kappa.vercel.app/`  
**Catalog Basis:** 35 verified static SKUs in `src/data/products.ts` (10 Racquets, 8 Shoes, 5 Bags, 2 Apparel, 10 Accessories; all currently `Yonex`) plus public tool, tournament, and policy routes.  
**Rule:** Strictly 1 distinct primary keyword per indexable URL to prevent keyword cannibalization.

---

## 1. Indexable Storefront Routes

| URL | Primary Keyword | Secondary Keywords | Search Intent | SEO Title (`<title>`) | H1 / Main Heading |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `badminton equipment online` | `badminton store online`, `buy badminton equipment online`, `badminton products India`, `badminton gear online`, `Feathers Badminton` | Commercial / Storefront | `Badminton Equipment Online India — Store & Gear \| FEATHERS` | `OWN EVERY RALLY.` |
| `/collections/racquets` | `buy badminton racket online` | `badminton rackets online India`, `3U vs 4U badminton racket`, `5U lightweight badminton racket`, `head heavy badminton racket`, `head light badminton racket`, `even balance badminton racket`, `badminton racket under 15000`, `badminton racket under 20000` | Category Commercial | `Buy Badminton Rackets Online India (3U, 4U, 5U) \| FEATHERS` | `Badminton Rackets` |
| `/collections/shoes` | `badminton shoes online India` | `non marking badminton shoes`, `badminton footwear India`, `indoor court shoes badminton`, `lightweight badminton shoes`, `badminton shoes under 10000` | Category Commercial | `Badminton Shoes Online India — Non-Marking Court Footwear \| FEATHERS` | `Badminton Court Shoes` |
| `/collections/bags` | `badminton kit bag` | `badminton bags India`, `6 racquet badminton bag`, `9 racquet thermo bag`, `badminton duffel bag` | Category Commercial | `Badminton Kit Bags India — 4, 6 & 9-Racquet Carry \| FEATHERS` | `Badminton Kit Bags` |
| `/collections/apparel` | `badminton apparel India` | `badminton t-shirt`, `badminton jersey`, `badminton socks`, `quick dry badminton wear` | Category Commercial | `Badminton Apparel India — Match Jerseys & Court Socks \| FEATHERS` | `Badminton Apparel` |
| `/collections/accessories` | `badminton accessories online` | `feather shuttlecock India`, `badminton string online`, `badminton overgrip`, `badminton wristband`, `tournament shuttlecocks` | Category Commercial | `Badminton Accessories Online — Shuttles, Strings & Grips \| FEATHERS` | `Badminton Accessories` |
| `/racket-finder` | `badminton racket buying guide` | `how to choose a badminton racket`, `smart racket finder India`, `best badminton racket for intermediate players`, `best badminton racket for advanced players` | Informational / Interactive Tool | `Badminton Racket Buying Guide & Smart Racket Finder \| FEATHERS` | `Find Your Perfect Racket.` |
| `/court-kit-builder` | `badminton kit builder` | `complete badminton kit India`, `badminton tournament kit`, `badminton gear bundle` | Transactional / Configurator | `Badminton Court Kit Builder — Complete Kit Configurator \| FEATHERS` | `Build Your Court Kit.` |
| `/tournaments` | `badminton tournaments India` | `badminton tournaments Bengaluru Pune Chennai`, `Feathers Badminton tournaments`, `badminton tournament registration` | Local Event / Registration | `Badminton Tournaments & Draws — Bengaluru, Pune & Chennai \| FEATHERS` | `TOURNAMENTS` |
| `/policies/shipping` | `Feathers badminton shipping policy` | `free shipping badminton India`, `COD badminton gear Bengaluru` | Trust / Policy | `Shipping Policy \| FEATHERS BADMINTON` | `Shipping Policy` |
| `/policies/returns` | `Feathers badminton returns refunds` | `badminton racket return policy India`, `7 day return policy` | Trust / Policy | `Returns & Refunds \| FEATHERS BADMINTON` | `Returns & Refunds` |
| `/policies/privacy` | `Feathers privacy policy` | `GST billing data policy` | Legal / Trust | `Privacy Policy \| FEATHERS BADMINTON` | `Privacy Policy` |
| `/policies/terms` | `Feathers terms of service` | `badminton store terms` | Legal / Trust | `Terms of Service \| FEATHERS BADMINTON` | `Terms of Service` |
| `/policies/contact` | `Feathers pro shop Bengaluru` | `Indiranagar Bengaluru badminton store`, `badminton stringing Bengaluru` | Local / Support | `Contact & Support \| FEATHERS BADMINTON` | `Contact & Support` |

---

## 2. Dynamic Product Detail Pages (`/products/[slug]` — 35 SKUs)

Each PDP targets a unique **brand + model + product noun** derived dynamically via `getProductMetadata(product)` in `src/lib/seo.ts`:

### Racquets (10 SKUs — ₹14,790 to ₹18,990)
| URL | Primary Keyword | Key Verified Specs Used in Copy/Meta |
| :--- | :--- | :--- |
| `/products/astrox-100-zz-kurenai` | `Yonex Astrox 100 ZZ Kurenai Badminton Racket` | `4U (83g)`, `Head Heavy`, `Extra Stiff`, `Pro`, `Attacking`, `₹18,990` |
| `/products/astrox-88d-pro-silver` | `Yonex Astrox 88D Pro Tour Badminton Racket` | `4U (83g)`, `Head Heavy`, `Stiff`, `Pro`, `Attacking`, `₹17,490` |
| `/products/arcsaber-11-pro-emerald` | `Yonex Arcsaber 11 Pro Badminton Racket` | `4U (83g)`, `Even Balance`, `Stiff`, `Pro`, `Balanced`, `₹16,990` |
| `/products/nanoflare-1000-z-volt` | `Yonex Nanoflare 1000 Z Badminton Racket` | `4U (83g)`, `Head Light`, `Extra Stiff`, `Pro`, `Speed`, `₹18,490` |
| `/products/duora-z-strike-pearl` | `Yonex Duora Z-Strike Badminton Racket` | `3U (88g)`, `Even Balance`, `Extra Stiff`, `Advanced`, `Balanced`, `₹15,990` |
| `/products/astrox-99-pro-cherry` | `Yonex Astrox 99 Pro Cherry Badminton Racket` | `4U (83g)`, `Head Heavy`, `Stiff`, `Pro`, `Attacking`, `₹18,290` |
| `/products/nanoflare-800-pro` | `Yonex Nanoflare 800 Pro Badminton Racket` | `4U (83g)`, `Head Light`, `Stiff`, `Pro`, `Speed`, `₹17,290` |
| `/products/arcsaber-7-pro-tour` | `Yonex Arcsaber 7 Pro Badminton Racket` | `4U (83g)`, `Even Balance`, `Medium`, `Intermediate`, `Balanced`, `₹14,990` |
| `/products/astrox-77-pro-blaze` | `Yonex Astrox 77 Pro Badminton Racket` | `4U (83g)`, `Head Heavy`, `Medium`, `Advanced`, `Attacking`, `₹15,490` |
| `/products/nanoflare-700-pro-cyan` | `Yonex Nanoflare 700 Pro Badminton Racket` | `5U (78g)`, `Head Light`, `Medium`, `Intermediate`, `Speed`, `₹14,790` |

### Court Shoes (8 SKUs — ₹7,490 to ₹14,990)
| URL | Primary Keyword | Key Verified Specs Used in Copy/Meta |
| :--- | :--- | :--- |
| `/products/power-cushion-65z3-sand` | `Yonex Power Cushion 65Z3 Badminton Court Shoes` | `310g`, `All-Round`, `UK 7–11`, `₹11,490` |
| `/products/power-cushion-eclipsion-z3-slate` | `Yonex Power Cushion Eclipsion Z3 Court Shoes` | `330g`, `Locked Stability`, `Rigid Lateral`, `₹12,490` |
| `/products/power-cushion-aerus-z-ice` | `Yonex Power Cushion Aerus Z2 Badminton Shoes` | `240g`, `Featherweight`, `Responsive`, `₹12,990` |
| `/products/power-cushion-cascade-navy` | `Yonex Power Cushion Cascade Drive Court Shoes` | `305g`, `All-Round`, `Intermediate`, `₹8,990` |
| `/products/power-cushion-comfort-z-teal` | `Yonex Power Cushion Comfort Z3 Court Shoes` | `325g`, `Max Cushion`, `Advanced`, `₹11,990` |
| `/products/power-cushion-88-dial-sand` | `Yonex Power Cushion 88 Dial 3 Court Shoes` | `318g`, `BOA Fit`, `Locked Arch`, `₹13,490` |
| `/products/power-cushion-strider-flow` | `Yonex Power Cushion Strider Flow Shoes` | `295g`, `Radial Blade`, `Intermediate`, `₹7,490` |
| `/products/power-cushion-infinity-navy` | `Yonex Power Cushion Infinity 2 Court Shoes` | `320g`, `Dual BOA`, `Carbon Shank`, `₹14,990` |

### Kit Bags (5 SKUs — ₹6,990 to ₹10,990)
| URL | Primary Keyword | Key Verified Specs |
| :--- | :--- | :--- |
| `/products/pro-tournament-bag-white` | `Yonex Pro Tournament Bag 92431W Kit Bag` | `6-Racquet`, `Thermo Lined`, `₹8,490` |
| `/products/team-duffel-92421-crimson` | `Yonex Pro Team Duffel 92421 Bag` | `4-Racquet`, `Shoe Tunnel`, `₹6,990` |
| `/products/pro-racquet-bag-92429-obsidian` | `Yonex Pro Hard-Shell 92429 9-Racquet Bag` | `9-Racquet`, `Molded Shell`, `Thermo Guard`, `₹10,990` |
| `/products/pro-rectangle-bag-navy-gold` | `Yonex Pro Rectangle Tour Bag` | `6-Racquet`, `Box Frame`, `₹7,990` |
| `/products/pro-9pcs-bag-magenta` | `Yonex Pro 9-Piece Tour Bag` | `9-Racquet`, `3-Compartment`, `₹10,490` |

### Apparel (2 SKUs — ₹790 to ₹2,490)
| URL | Primary Keyword | Key Verified Specs |
| :--- | :--- | :--- |
| `/products/team-crew-tee-white` | `Yonex Pro Team Crew Tee Badminton T-Shirt` | `135 gsm`, `VeryCool Dry`, `4-Way Stretch`, `₹2,490` |
| `/products/pro-performance-socks-navy` | `Yonex 3D Ergo Crew Badminton Socks` | `68g`, `Arch Lock`, `Cushioned Sole`, `₹790` |

### Accessories (10 SKUs — ₹490 to ₹3,990)
| URL | Primary Keyword | Key Verified Specs |
| :--- | :--- | :--- |
| `/products/aerosensa-50-shuttle-tube` | `Yonex Aerosensa 50 Feather Shuttlecocks` | `12 Shuttles`, `BWF Approved`, `Speed 77/78`, `₹3,490` |
| `/products/aerosensa-30-shuttle-tube` | `Yonex Aerosensa 30 Club Feather Shuttlecocks` | `12 Shuttles`, `Match Flight`, `Speed 77`, `₹2,690` |
| `/products/super-grap-ac102ex` | `Yonex Super Grap AC102EX Badminton Overgrip` | `3-Pack`, `0.6mm × 1200mm`, `Wet Tack`, `₹590` |
| `/products/super-grap-roll-volt` | `Yonex Super Grap 30-Pack Overgrip Roll` | `30 Grips`, `Wet Tack`, `₹3,990` |
| `/products/bg80-power-string` | `Yonex BG80 Power Badminton String` | `0.68mm × 10m`, `Vectran Core`, `₹890` |
| `/products/exbolt-63-string` | `Yonex Exbolt 63 Repulsion Badminton String` | `0.63mm × 10m`, `Forged Fiber`, `₹990` |
| `/products/ac489-wristband-pair` | `Yonex Pro Terry Badminton Wristband` | `80mm × 100mm`, `High Absorb`, `₹490` |
| `/products/ac1051-tournament-towel` | `Yonex Tour Cotton Badminton Towel` | `40cm × 100cm`, `100% Cotton`, `₹1,290` |
| `/products/ac589-court-bottle` | `Yonex Insulated Court Bottle 1L` | `1000 ml`, `18/8 Steel`, `Double Wall`, `₹1,490` |
| `/products/ac590-squeeze-bottle` | `Yonex Match Squeeze Water Bottle 750ml` | `750 ml`, `Fast Valve`, `BPA Free`, `₹690` |

---

## 3. Non-Indexable Utility & Private Routes (`noindex, nofollow`)

| URL | Purpose | Indexing Directive |
| :--- | :--- | :--- |
| `/cart` | Shopping bag & GST summary | `noindex, nofollow` (blocked in `src/app/robots.ts` & layout) |
| `/wishlist` & `/wishlist/shared/[token]` | Saved lists & user wishlists | `noindex, nofollow` |
| `/account` | Customer gear hub, orders & locker | `noindex, nofollow` |
| `/search` | Dynamic query search results | `noindex, nofollow` (`WebSite` `SearchAction` target) |
| `/admin/*` | Internal operations, orders & review moderation | `noindex, nofollow` |
