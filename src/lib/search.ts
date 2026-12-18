import type { FilterableProduct } from "@/lib/collectionFilter";

export interface SearchCategoryItem {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  keywords: string[];
  /** Catalog category keys that map to this storefront category */
  productCategories: string[];
  accessoryGroup?: string;
}

export const SEARCH_CATEGORIES: SearchCategoryItem[] = [
  {
    id: "cat-rackets",
    label: "Rackets",
    subtitle: "Head-Heavy, Speed & All-Round",
    href: "/collections/racquets",
    productCategories: ["racquets"],
    keywords: [
      "racket",
      "rackets",
      "racquet",
      "racquets",
      "bat",
      "bats",
      "astrox",
      "nanoflare",
      "arcsaber",
      "duora",
      "attacking",
      "speed",
      "balanced",
      "3u",
      "4u",
      "5u",
      "graphite",
    ],
  },
  {
    id: "cat-shoes",
    label: "Court Shoes",
    subtitle: "Power Cushion, BOA & Stability",
    href: "/collections/shoes",
    productCategories: ["shoes"],
    keywords: [
      "shoe",
      "shoes",
      "footwear",
      "sneaker",
      "sneakers",
      "court shoe",
      "power cushion",
      "aerus",
      "eclipsion",
      "65z",
      "cascade",
      "comfort",
      "dial",
      "infinity",
      "strider",
      "non marking",
    ],
  },
  {
    id: "cat-bags",
    label: "Kit Bags",
    subtitle: "Thermo Guard, Tournament & Duffels",
    href: "/collections/bags",
    productCategories: ["bags"],
    keywords: [
      "bag",
      "bags",
      "kitbag",
      "kitbags",
      "kit bag",
      "duffel",
      "duffle",
      "thermo",
      "6-racquet",
      "9-racquet",
      "rectangle",
      "tournament bag",
    ],
  },
  {
    id: "cat-shuttles",
    label: "Shuttlecocks",
    subtitle: "Tournament & Club Feather Shuttles",
    href: "/collections/accessories?group=Shuttles",
    productCategories: ["accessories"],
    accessoryGroup: "Shuttles",
    keywords: [
      "shuttle",
      "shuttles",
      "shuttlecock",
      "shuttlecocks",
      "feather",
      "feathers",
      "cork",
      "aerosensa",
      "tube",
    ],
  },
  {
    id: "cat-apparel",
    label: "Apparel",
    subtitle: "Tournament Tees & Performance Socks",
    href: "/collections/apparel",
    productCategories: ["apparel"],
    keywords: [
      "apparel",
      "clothing",
      "clothes",
      "shirt",
      "tshirt",
      "t-shirt",
      "tee",
      "jersey",
      "socks",
      "crew",
      "verycool",
    ],
  },
  {
    id: "cat-accessories",
    label: "Accessories",
    subtitle: "Grips, Strings, Towels & Bottles",
    href: "/collections/accessories",
    productCategories: ["accessories"],
    keywords: [
      "accessory",
      "accessories",
      "essentials",
      "grip",
      "grips",
      "overgrip",
      "overgrips",
      "super grap",
      "string",
      "strings",
      "bg80",
      "exbolt",
      "towel",
      "wristband",
      "bottle",
    ],
  },
];

const CATEGORY_DISPLAY_LABELS: Record<string, string> = {
  racquets: "Rackets",
  shoes: "Court Shoes",
  bags: "Kit Bags",
  apparel: "Apparel",
  accessories: "Accessories",
};

export function formatSearchCategory(category: string, accessoryGroup?: string): string {
  if (category.toLowerCase() === "accessories" && accessoryGroup === "Shuttles") {
    return "Shuttlecocks";
  }
  return CATEGORY_DISPLAY_LABELS[category.toLowerCase()] ?? category;
}

/**
 * Common spelling variants, British/US variants, merged words, and badminton aliases
 * mapped to canonical tokens present in the Feathers catalogue.
 */
const SPELLING_SYNONYMS: Record<string, string[]> = {
  racket: ["racquet", "racquets"],
  rackets: ["racquets", "racquet"],
  racquet: ["racket", "rackets", "racquets"],
  racquets: ["racket", "rackets"],
  rackt: ["racquets", "racquet"],
  raquet: ["racquets", "racquet"],
  raquets: ["racquets", "racquet"],
  bat: ["racquets", "racquet"],
  bats: ["racquets"],
  footwear: ["shoes"],
  sneaker: ["shoes"],
  sneakers: ["shoes"],
  trainer: ["shoes"],
  trainers: ["shoes"],
  shuttlecock: ["shuttles", "shuttle", "aerosensa"],
  shuttlecocks: ["shuttles", "shuttle", "aerosensa"],
  shutlecock: ["shuttles", "shuttle"],
  shuttle: ["shuttles", "shuttlecock", "aerosensa"],
  shuttles: ["shuttle", "aerosensa"],
  feather: ["shuttles", "aerosensa"],
  feathers: ["shuttles", "aerosensa"],
  kitbag: ["bags", "bag"],
  kitbags: ["bags", "bag"],
  duffle: ["duffel", "bags"],
  duffel: ["bags"],
  overgrip: ["grips", "grap", "super"],
  overgrips: ["grips", "grap", "super"],
  grip: ["grips", "grap"],
  grips: ["grap", "grips"],
  tshirt: ["crew", "tee", "apparel"],
  "t-shirt": ["crew", "tee", "apparel"],
  shirt: ["crew", "tee", "apparel"],
  jersey: ["crew", "tee", "apparel"],
  clothing: ["apparel"],
  clothes: ["apparel"],
  socks: ["socks", "apparel"],
  sock: ["socks", "apparel"],
  accessory: ["accessories"],
  essentials: ["accessories"],
  wrist: ["wristband", "bands"],
  hydration: ["bottle"],
  yonax: ["yonex"],
  yonx: ["yonex"],
  astox: ["astrox"],
  astro: ["astrox"],
  nanoflair: ["nanoflare"],
  nanoflar: ["nanoflare"],
  arcsabre: ["arcsaber"],
  arcsabr: ["arcsaber"],
  doura: ["duora"],
  duroa: ["duora"],
  aeros: ["aerus"],
  erus: ["aerus"],
  aerosena: ["aerosensa"],
  ecplison: ["eclipsion"],
  eclipson: ["eclipsion"],
  powercushion: ["power", "cushion"],
  supergrip: ["super", "grap"],
  supergrap: ["super", "grap"],
  bg: ["bg80"],
  ex: ["exbolt"],
  li: ["li-ning"],
  lining: ["li-ning"],
};

const COMPACT_PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\barc\s*saber\b/g, "arcsaber"],
  [/\barc\s*sabre\b/g, "arcsaber"],
  [/\bnano\s*flar[ei]?\b/g, "nanoflare"],
  [/\bnano\s*flair\b/g, "nanoflare"],
  [/\baero\s*sensa\b/g, "aerosensa"],
  [/\bz\s*strike\b/g, "z-strike"],
  [/\b88\s*d\b/g, "88d"],
  [/\b100\s*zz\b/g, "100 zz"],
  [/\b65\s*z\s*3?\b/g, "65z3"],
  [/\bkit\s*bag(s)?\b/g, "bags"],
  [/\bcourt\s*shoe(s)?\b/g, "shoes"],
  [/\bbadminton\s*shoe(s)?\b/g, "shoes"],
  [/\bshuttle\s*cock(s)?\b/g, "shuttles"],
  [/\bt\s*shirt(s)?\b/g, "crew tee apparel"],
  [/\bsuper\s*grip\b/g, "super grap"],
  [/\bsuper\s*grap\b/g, "super grap"],
  [/\bbg\s*80\b/g, "bg80"],
  [/\bexbolt\s*63\b/g, "exbolt 63"],
  [/\bac\s*102\b/g, "ac102ex"],
];

export function normalizeSearchInput(raw: string): string {
  let normalized = raw.toLowerCase().trim().replace(/\s+/g, " ");
  for (const [pattern, replacement] of COMPACT_PHRASE_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized.trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function getTokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);
  const direct = SPELLING_SYNONYMS[token];
  if (direct) {
    for (const alt of direct) {
      for (const part of alt.split(/\s+/)) {
        if (part) variants.add(part);
      }
    }
  }
  if (token.endsWith("s") && token.length > 4) {
    const singular = token.slice(0, -1);
    variants.add(singular);
    const sAlt = SPELLING_SYNONYMS[singular];
    if (sAlt) {
      for (const alt of sAlt) {
        for (const part of alt.split(/\s+/)) {
          if (part) variants.add(part);
        }
      }
    }
  }
  return Array.from(variants);
}

function tokenMatchesHaystack(
  token: string,
  haystack: string,
  haystackWords: string[],
  compactHaystack: string
): boolean {
  const candidates = getTokenVariants(token);
  for (const candidate of candidates) {
    if (haystack.includes(candidate)) return true;
    const compactCandidate = candidate.replace(/[^a-z0-9]/g, "");
    if (compactCandidate.length >= 3 && compactHaystack.includes(compactCandidate)) {
      return true;
    }
  }

  const maxEditDist = token.length >= 6 ? 2 : token.length >= 4 ? 1 : 0;
  if (maxEditDist === 0 || token.length > 24) return false;

  return haystackWords.some(
    (hw) =>
      Math.abs(hw.length - token.length) <= maxEditDist &&
      levenshtein(token, hw) <= maxEditDist
  );
}

export function buildProductSearchText(p: FilterableProduct): string {
  return [
    p.name,
    p.brand,
    p.series,
    p.category,
    formatSearchCategory(p.category, p.specs.accessoryGroup),
    p.slug,
    p.description ?? "",
    p.specs.weight,
    p.specs.balance,
    p.specs.flex,
    p.specs.level,
    p.specs.playStyle ?? "",
    p.specs.accessoryGroup ?? "",
    ...p.badges,
    ...p.variants.map((v) => `${v.sku} ${v.title} ${v.colourName}`),
  ].join(" ");
}

export function matchesSearchQuery(haystack: string, query: string): boolean {
  const normalizedQ = normalizeSearchInput(query);
  if (!normalizedQ) return true;

  const h = haystack.toLowerCase();
  if (h.includes(query.toLowerCase().trim()) || h.includes(normalizedQ)) {
    return true;
  }

  const compactH = h.replace(/[^a-z0-9]/g, "");
  const hWords = h.split(/[^a-z0-9]+/).filter(Boolean);
  const qTokens = normalizedQ.split(/\s+/).filter(Boolean);

  return qTokens.every((qt) => tokenMatchesHaystack(qt, h, hWords, compactH));
}

export function scoreSearchProduct(p: FilterableProduct, query: string): number {
  const normalizedQ = normalizeSearchInput(query);
  if (!normalizedQ) return 0;

  const nameLower = p.name.toLowerCase();
  const brandLower = p.brand.toLowerCase();
  const seriesLower = p.series.toLowerCase();
  const catLower = p.category.toLowerCase();
  const groupLower = (p.specs.accessoryGroup ?? "").toLowerCase();
  const rawLower = query.toLowerCase().trim();

  let score = 0;

  if (nameLower === rawLower || nameLower === normalizedQ) score += 120;
  else if (nameLower.startsWith(rawLower) || nameLower.startsWith(normalizedQ)) score += 90;
  else if (nameLower.includes(rawLower) || nameLower.includes(normalizedQ)) score += 65;

  if (seriesLower === rawLower || seriesLower === normalizedQ) score += 45;
  else if (seriesLower.includes(normalizedQ)) score += 28;

  if (brandLower === rawLower || brandLower === normalizedQ) score += 40;
  if (catLower.includes(normalizedQ) || groupLower.includes(normalizedQ)) score += 35;

  const tokens = normalizedQ.split(/\s+/).filter(Boolean);
  for (const t of tokens) {
    const variants = getTokenVariants(t);
    if (variants.some((v) => nameLower.includes(v))) score += 22;
    if (variants.some((v) => seriesLower.includes(v))) score += 12;
    if (variants.some((v) => brandLower.includes(v))) score += 10;
    if (variants.some((v) => catLower.includes(v) || groupLower.includes(v))) score += 10;
  }

  if (p.inStock) score += 3;
  return score;
}

export function getMatchingCategories(
  query: string,
  matchedProducts: FilterableProduct[],
  limit = 3
): SearchCategoryItem[] {
  const normalizedQ = normalizeSearchInput(query);
  if (!normalizedQ) return [];

  const tokens = normalizedQ.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: SearchCategoryItem; score: number }> = [];

  for (const cat of SEARCH_CATEGORIES) {
    let score = 0;
    const labelLower = cat.label.toLowerCase();

    if (labelLower === normalizedQ) score += 100;
    else if (labelLower.includes(normalizedQ)) score += 65;

    for (const kw of cat.keywords) {
      if (kw === normalizedQ) score += 80;
      else if (kw.includes(normalizedQ) || normalizedQ.includes(kw)) score += 45;
      else {
        for (const t of tokens) {
          const alts = getTokenVariants(t);
          if (alts.some((a) => kw === a)) score += 36;
          else if (alts.some((a) => kw.includes(a) && a.length >= 3)) score += 20;
          else if (
            t.length >= 4 &&
            Math.abs(kw.length - t.length) <= 2 &&
            levenshtein(t, kw) <= (t.length >= 6 ? 2 : 1)
          ) {
            score += 18;
          }
        }
      }
    }

    if (score > 0) {
      const matchingCount = matchedProducts.filter((p) => {
        if (cat.accessoryGroup) {
          return p.specs.accessoryGroup === cat.accessoryGroup;
        }
        return cat.productCategories.includes(p.category.toLowerCase());
      }).length;

      if (matchingCount > 0) {
        score += Math.min(24, matchingCount * 3);
      }
    }

    if (score >= 18) {
      scored.push({ item: cat, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export interface SearchBrandItem {
  id: string;
  brand: string;
  href: string;
}

export function getMatchingBrands(
  query: string,
  matchedProducts: FilterableProduct[],
  limit = 2
): SearchBrandItem[] {
  const normalizedQ = normalizeSearchInput(query);
  if (!normalizedQ || normalizedQ.length < 2) return [];

  const tokens = normalizedQ.split(/\s+/).filter(Boolean);
  const distinctBrands = Array.from(
    new Set(matchedProducts.map((p) => p.brand).filter(Boolean))
  );

  const matched: Array<{ brand: string; score: number }> = [];
  for (const brand of distinctBrands) {
    const bLower = brand.toLowerCase();
    let score = 0;

    if (bLower === normalizedQ) score += 100;
    else if (bLower.startsWith(normalizedQ)) score += 70;
    else if (bLower.includes(normalizedQ)) score += 50;
    else {
      for (const t of tokens) {
        const alts = getTokenVariants(t);
        if (alts.some((a) => bLower === a)) score += 80;
        else if (alts.some((a) => bLower.includes(a) && a.length >= 3)) score += 40;
        else if (
          t.length >= 4 &&
          Math.abs(bLower.length - t.length) <= 2 &&
          levenshtein(t, bLower) <= (t.length >= 6 ? 2 : 1)
        ) {
          score += 30;
        }
      }
    }

    if (score >= 30) {
      matched.push({ brand, score });
    }
  }

  return matched
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => ({
      id: `brand-${entry.brand.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      brand: entry.brand,
      href: `/search?brand=${encodeURIComponent(entry.brand)}`,
    }));
}

const RECENT_SEARCHES_KEY = "feathers-recent-searches";
const MAX_RECENT_SEARCHES = 6;

export function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function saveRecentSearch(query: string): string[] {
  const cleaned = query.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!cleaned || typeof window === "undefined") return getRecentSearches();

  const existing = getRecentSearches();
  const next = [
    cleaned,
    ...existing.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);

  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode failures
  }
  return next;
}

export function removeRecentSearch(query: string): string[] {
  if (typeof window === "undefined") return [];
  const next = getRecentSearches().filter(
    (item) => item.toLowerCase() !== query.trim().toLowerCase()
  );
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
  return next;
}

export function clearRecentSearches(): string[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore storage failures
    }
  }
  return [];
}
