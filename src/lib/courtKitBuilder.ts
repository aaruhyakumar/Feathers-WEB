import { FilterableProduct, FilterableVariant } from "@/lib/collectionFilter";

export type KitMode = "beginner" | "tournament" | "custom";

export type ActiveKitSlotKey = "racquets" | "shoes" | "bags" | "essentials";

export type KitSlotKey =
  | ActiveKitSlotKey
  | "strings_grips"
  | "shuttles"
  | "accessories";

export type KitWorkflowStepKey = ActiveKitSlotKey | "review";

export type EssentialSubcategory =
  | "All"
  | "Strings"
  | "Grips"
  | "Shuttlecocks"
  | "Apparel"
  | "Accessories";

export const ESSENTIAL_SUBCATEGORIES: readonly EssentialSubcategory[] = [
  "All",
  "Strings",
  "Grips",
  "Shuttlecocks",
  "Apparel",
  "Accessories",
];

export interface KitStepDefinition {
  key: KitWorkflowStepKey;
  stepNumber: number;
  label: string;
  subtitle: string;
  allowMultiple: boolean;
}

export interface KitBuilderItem {
  slot: KitSlotKey;
  slug: string;
  variantId?: string;
  sku?: string;
  colour: string;
  size: string;
  quantity: number;
  unitPricePaise?: number;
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

export const KIT_WORKFLOW_STEPS: readonly KitStepDefinition[] = [
  {
    key: "racquets",
    stepNumber: 1,
    label: "Racket",
    subtitle: "Choose a badminton frame calibrated for your swing and style, or skip this step.",
    allowMultiple: true,
  },
  {
    key: "shoes",
    stepNumber: 2,
    label: "Court shoes",
    subtitle: "Non-marking badminton court shoes matched for stability and cushioning.",
    allowMultiple: false,
  },
  {
    key: "bags",
    stepNumber: 3,
    label: "Kit bag",
    subtitle: "Structured kit bags and thermo-lined racquet compartments.",
    allowMultiple: false,
  },
  {
    key: "essentials",
    stepNumber: 4,
    label: "Essentials",
    subtitle: "Add strings, overgrips, shuttlecocks, court apparel and hydration.",
    allowMultiple: true,
  },
  {
    key: "review",
    stepNumber: 5,
    label: "Review kit",
    subtitle: "Verify live stock, review pricing and add your selected equipment to the bag.",
    allowMultiple: true,
  },
];

// Keep KIT_STEPS alias referencing the 4 selectable equipment steps
export const KIT_STEPS = KIT_WORKFLOW_STEPS;

export function normalizeKitSlot(slot: string): ActiveKitSlotKey {
  if (slot === "racquets" || slot === "shoes" || slot === "bags") {
    return slot;
  }
  return "essentials";
}

export function getEssentialSubcategory(
  p: FilterableProduct
): EssentialSubcategory {
  if (p.category === "apparel") return "Apparel";
  const grp = p.specs.accessoryGroup;
  if (grp === "Strings") return "Strings";
  if (grp === "Grips") return "Grips";
  if (grp === "Shuttles") return "Shuttlecocks";
  return "Accessories";
}

export function filterProductsForKitStep(
  pool: FilterableProduct[],
  slot: KitSlotKey,
  essentialSub: EssentialSubcategory = "All"
): FilterableProduct[] {
  const normalized = normalizeKitSlot(slot);
  switch (normalized) {
    case "racquets":
      return pool.filter((p) => p.category === "racquets");
    case "shoes":
      return pool.filter((p) => p.category === "shoes");
    case "bags":
      return pool.filter((p) => p.category === "bags");
    case "essentials": {
      const essentials = pool.filter(
        (p) => p.category === "accessories" || p.category === "apparel"
      );
      if (essentialSub === "All") return essentials;
      return essentials.filter(
        (p) => getEssentialSubcategory(p) === essentialSub
      );
    }
  }
}

/**
 * Only returns genuinely purchasable variants; never silently returns an
 * out-of-stock variant.
 */
export function pickPreferredVariantForProduct(
  product: FilterableProduct,
  prefs?: KitPlayerPreferences
): FilterableVariant | null {
  const inStockVars = product.variants.filter(
    (v) => v.inStock && v.availableOnline > 0
  );
  if (inStockVars.length === 0) return null;

  if (product.category === "shoes" && prefs?.shoeSizeUk) {
    const exactShoe = inStockVars.find(
      (v) => v.sizeLabel.toLowerCase() === prefs.shoeSizeUk!.toLowerCase()
    );
    if (exactShoe) return exactShoe;
  }
  return inStockVars[0];
}

export function recommendProductsForStep(
  stepProducts: FilterableProduct[],
  slot: KitSlotKey,
  mode: KitMode,
  prefs?: KitPlayerPreferences
): KitRecommendationNote[] {
  const available = stepProducts.filter(
    (p) =>
      p.inStock &&
      p.totalAvailable > 0 &&
      (p.variants.length === 0 ||
        p.variants.some((v) => v.inStock && v.availableOnline > 0))
  );
  if (available.length === 0) return [];

  const normalizedSlot = normalizeKitSlot(slot);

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
          reasons.push("Beginner-friendly specification");
        } else if (level === "intermediate") {
          score += 4;
          reasons.push("Approachable Intermediate club spec");
        } else if (level === "advanced") {
          score += 1;
        }
        if ((p.specs.flex || "").toLowerCase().includes("medium")) {
          score += 2;
          reasons.push("Forgiving Medium flex");
        }
        score += Math.max(0, 3 - Math.round(p.pricePaise / 1000000));
      } else if (mode === "tournament") {
        if (level === "pro") {
          score += 5;
          reasons.push("Tournament Pro spec");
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
        reasons.push(p.specs.balance);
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
        normalizedSlot === "shoes" &&
        prefs?.shoeSizeUk &&
        p.variants.some(
          (v) =>
            v.sizeLabel.toLowerCase() === prefs.shoeSizeUk!.toLowerCase() &&
            v.inStock &&
            v.availableOnline > 0
        )
      ) {
        score += 4;
        reasons.push(`${prefs.shoeSizeUk} available`);
      }

      if (reasons.length === 0) {
        const meta = [p.specs.level, p.specs.balance]
          .filter(Boolean)
          .join(" · ");
        reasons.push(
          meta
            ? `${meta} (${p.totalAvailable} in stock)`
            : `${p.totalAvailable} available in stock`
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

  const items: KitBuilderItem[] = [];
  const notes: Record<string, string> = {};

  const pushTopFromCandidates = (
    slot: ActiveKitSlotKey,
    candidates: FilterableProduct[]
  ) => {
    const recs = recommendProductsForStep(candidates, slot, mode, prefs);
    const topRec = recs[0];
    if (!topRec) return;

    const prod = candidates.find((p) => p.slug === topRec.slug);
    if (!prod) return;

    const variant = pickPreferredVariantForProduct(prod, prefs);
    if (!variant || variant.availableOnline <= 0) return;

    if (items.some((x) => x.slug === prod.slug)) return;

    items.push({
      slot,
      slug: prod.slug,
      variantId: variant.id,
      sku: variant.sku,
      colour: variant.colourName,
      size: variant.sizeLabel,
      quantity: 1,
      unitPricePaise: variant.pricePaise || prod.pricePaise,
    });
    notes[prod.slug] = topRec.reason;
  };

  pushTopFromCandidates("racquets", filterProductsForKitStep(pool, "racquets"));
  pushTopFromCandidates("shoes", filterProductsForKitStep(pool, "shoes"));
  pushTopFromCandidates("bags", filterProductsForKitStep(pool, "bags"));

  // Populate genuine essentials (string, grip, shuttlecocks, plus extra accessory in tournament mode)
  const essentialsSubs: EssentialSubcategory[] =
    mode === "beginner"
      ? ["Strings", "Grips", "Shuttlecocks"]
      : ["Strings", "Grips", "Shuttlecocks", "Accessories"];

  for (const sub of essentialsSubs) {
    pushTopFromCandidates(
      "essentials",
      filterProductsForKitStep(pool, "essentials", sub)
    );
  }

  return { items, notes };
}
