import { FilterableProduct } from "@/lib/collectionFilter";

export type KitMode = "beginner" | "tournament" | "custom";

export type KitSlotKey =
  | "racquets"
  | "shoes"
  | "bags"
  | "strings_grips"
  | "shuttles"
  | "accessories";

export interface KitStepDefinition {
  key: KitSlotKey;
  stepNumber: number;
  label: string;
  subtitle: string;
  allowMultiple?: boolean;
}

export interface KitBuilderItem {
  slot: KitSlotKey;
  slug: string;
  sku?: string;
  colour: string;
  size: string;
  quantity: number;
}

export interface KitRecommendationNote {
  slug: string;
  reason: string;
}

export interface KitPlayerPreferences {
  level?: string | null;
  style?: string | null;
  preferredBrand?: string | null;
  budgetMaxInr?: number | null;
  shoeSizeUk?: string | null;
  racketBalance?: string | null;
}

export const KIT_STEPS: KitStepDefinition[] = [
  {
    key: "racquets",
    stepNumber: 1,
    label: "Rackets",
    subtitle: "Choose your primary badminton frame (optional).",
    allowMultiple: true,
  },
  {
    key: "shoes",
    stepNumber: 2,
    label: "Shoes",
    subtitle: "Court footwear calibrated for grip and cushioning.",
    allowMultiple: false,
  },
  {
    key: "bags",
    stepNumber: 3,
    label: "Bags",
    subtitle: "Tournament carry bags and protective thermo sleeves.",
    allowMultiple: false,
  },
  {
    key: "strings_grips",
    stepNumber: 4,
    label: "Strings & Grips",
    subtitle: "High-repulsion strings and wet-tack overgrips.",
    allowMultiple: true,
  },
  {
    key: "shuttles",
    stepNumber: 5,
    label: "Shuttlecocks",
    subtitle: "Tournament feather tubes and club match shuttles.",
    allowMultiple: true,
  },
  {
    key: "accessories",
    stepNumber: 6,
    label: "Accessories",
    subtitle: "Wristbands, towels, hydration bottles, and court apparel.",
    allowMultiple: true,
  },
];

export function filterProductsForKitStep(
  pool: FilterableProduct[],
  slot: KitSlotKey
): FilterableProduct[] {
  switch (slot) {
    case "racquets":
      return pool.filter((p) => p.category === "racquets");
    case "shoes":
      return pool.filter((p) => p.category === "shoes");
    case "bags":
      return pool.filter((p) => p.category === "bags");
    case "strings_grips":
      return pool.filter(
        (p) =>
          p.category === "accessories" &&
          (p.specs.accessoryGroup === "Strings" ||
            p.specs.accessoryGroup === "Grips")
      );
    case "shuttles":
      return pool.filter(
        (p) =>
          p.category === "accessories" && p.specs.accessoryGroup === "Shuttles"
      );
    case "accessories":
      return pool.filter(
        (p) =>
          p.category === "apparel" ||
          (p.category === "accessories" &&
            p.specs.accessoryGroup !== "Strings" &&
            p.specs.accessoryGroup !== "Grips" &&
            p.specs.accessoryGroup !== "Shuttles")
      );
  }
}

export function pickPreferredVariantForProduct(
  product: FilterableProduct,
  prefs?: KitPlayerPreferences
) {
  const inStockVars = product.variants.filter(
    (v) => v.inStock && v.availableOnline > 0
  );
  if (product.category === "shoes" && prefs?.shoeSizeUk) {
    const exactShoe = inStockVars.find(
      (v) => v.sizeLabel.toLowerCase() === prefs.shoeSizeUk!.toLowerCase()
    );
    if (exactShoe) return exactShoe;
  }
  return inStockVars[0] ?? product.variants[0] ?? null;
}

export function recommendProductsForStep(
  stepProducts: FilterableProduct[],
  slot: KitSlotKey,
  mode: KitMode,
  prefs?: KitPlayerPreferences
): KitRecommendationNote[] {
  const available = stepProducts.filter(
    (p) => p.inStock && p.totalAvailable > 0
  );
  if (available.length === 0) return [];

  const scored = available
    .map((p) => {
      let score = 0;
      const reasons: string[] = [];
      const level = (p.specs.level || "").toLowerCase();
      const style = (p.specs.playStyle || "").toLowerCase();
      const balance = (p.specs.balance || "").toLowerCase();

      if (mode === "beginner") {
        if (level === "beginner") {
          score += 5;
          reasons.push("Beginner-rated frame");
        } else if (level === "intermediate") {
          score += 4;
          reasons.push("Approachable Intermediate club spec");
        } else if (level === "advanced") {
          score += 1;
        }
        // Lower price and forgiving medium flex favoured for entry kits
        if (p.specs.flex.toLowerCase().includes("medium")) {
          score += 2;
          reasons.push("Forgiving Medium flex");
        }
        score += Math.max(0, 3 - Math.round(p.pricePaise / 1000000));
      } else if (mode === "tournament") {
        if (level === "pro") {
          score += 5;
          reasons.push("Pro Tour tournament spec");
        } else if (level === "advanced") {
          score += 3;
          reasons.push("Advanced competitive tier");
        }
      } else {
        score += 1;
      }

      if (prefs?.level && level === prefs.level.toLowerCase()) {
        score += 4;
        reasons.push(`Matches your ${prefs.level} level`);
      }
      if (prefs?.style && style === prefs.style.toLowerCase()) {
        score += 4;
        reasons.push(`Suits ${prefs.style} play`);
      }
      if (prefs?.racketBalance && balance === prefs.racketBalance.toLowerCase()) {
        score += 3;
        reasons.push(`${p.specs.balance}`);
      }
      if (
        prefs?.preferredBrand &&
        p.brand.toLowerCase() === prefs.preferredBrand.toLowerCase()
      ) {
        score += 2;
      }
      if (
        prefs?.budgetMaxInr &&
        Math.round(p.pricePaise / 100) <= prefs.budgetMaxInr
      ) {
        score += 2;
      }
      if (
        slot === "shoes" &&
        prefs?.shoeSizeUk &&
        p.variants.some(
          (v) =>
            v.sizeLabel.toLowerCase() === prefs.shoeSizeUk!.toLowerCase() &&
            v.inStock
        )
      ) {
        score += 4;
        reasons.push(`${prefs.shoeSizeUk} available`);
      }

      if (reasons.length === 0) {
        reasons.push(
          `${p.specs.level} · ${p.specs.balance} (${p.totalAvailable} in stock)`
        );
      }

      return {
        slug: p.slug,
        score,
        pricePaise: p.pricePaise,
        reason: reasons.slice(0, 2).join(" · "),
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return mode === "beginner"
        ? a.pricePaise - b.pricePaise
        : b.pricePaise - a.pricePaise;
    });

  return scored.slice(0, 2).map(({ slug, reason }) => ({ slug, reason }));
}

export function buildStarterKit(
  pool: FilterableProduct[],
  mode: KitMode,
  prefs?: KitPlayerPreferences
): { items: KitBuilderItem[]; notes: Record<string, string> } {
  if (mode === "custom") {
    return { items: [], notes: {} };
  }

  const starterSlots: KitSlotKey[] =
    mode === "beginner"
      ? ["racquets", "shoes", "bags", "strings_grips", "shuttles"]
      : ["racquets", "shoes", "bags", "strings_grips", "shuttles", "accessories"];

  const items: KitBuilderItem[] = [];
  const notes: Record<string, string> = {};

  for (const slot of starterSlots) {
    const slotProducts = filterProductsForKitStep(pool, slot);
    const recs = recommendProductsForStep(slotProducts, slot, mode, prefs);
    const topRec = recs[0];
    if (!topRec) continue;

    const prod = slotProducts.find((p) => p.slug === topRec.slug);
    if (!prod) continue;

    const variant = pickPreferredVariantForProduct(prod, prefs);
    if (!variant || variant.availableOnline <= 0) continue;

    items.push({
      slot,
      slug: prod.slug,
      sku: variant.sku,
      colour: variant.colourName,
      size: variant.sizeLabel,
      quantity: 1,
    });
    notes[prod.slug] = topRec.reason;
  }

  return { items, notes };
}
