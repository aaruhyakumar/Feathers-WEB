import { SHOE_UK_TO_CM } from "@/lib/collectionFilter";

export type FootWidthAnswer = "Narrow" | "Regular" | "Wide" | "Not Sure";
export type ShoeFitPreferenceAnswer =
  | "Snug Fit"
  | "Regular Fit"
  | "Comfortable Fit";

export interface BrandSizeRow {
  uk: string;
  cm: number;
}

export interface BrandShoeSizeChart {
  brand: string;
  sourceNote: string;
  widthSupportNote: string;
  rows: BrandSizeRow[];
}

export interface ProductSizeOptionState {
  label: string;
  inStock: boolean;
  availableOnline?: number | null;
}

export interface ShoeFitInputs {
  footLengthCm: number;
  width: FootWidthAnswer;
  fitPreference: ShoeFitPreferenceAnswer;
  brand: string;
}

export interface ShoeFitRecommendation {
  status: "matched" | "out_of_stock" | "out_of_range" | "missing_chart";
  brand: string;
  chart: BrandShoeSizeChart | null;
  recommendedUk: string | null;
  recommendedChartCm: number | null;
  exactChartRow: BrandSizeRow | null;
  isAvailableOnProduct: boolean;
  availableAlternative: {
    uk: string;
    cm: number | null;
    inStock: boolean;
  } | null;
  reasons: string[];
  widthNote: string;
  missingReason?: string;
}

/**
 * Verified brand-specific shoe size charts sourced directly from existing
 * Feathers sizing constants (SHOE_UK_TO_CM in collectionFilter.ts).
 * Brands without an entry return `missing_chart` rather than falling back
 * to a universal chart.
 */
const YONEX_ROWS: BrandSizeRow[] = Object.entries(SHOE_UK_TO_CM)
  .map(([uk, cmText]) => ({
    uk,
    cm: Number.parseFloat(cmText.replace(/[^0-9.]/g, "")),
  }))
  .filter((row) => !Number.isNaN(row.cm))
  .sort((a, b) => a.cm - b.cm);

export const BRAND_SHOE_SIZE_CHARTS: Record<string, BrandShoeSizeChart> = {
  yonex: {
    brand: "Yonex",
    sourceNote:
      "Verified Yonex Badminton UK-to-CM chart derived from Feathers catalogue sizing specifications.",
    widthSupportNote:
      "Per-model last widths (Slim / Wide 4E) are not yet specified in current product database fields; sizing below maps length in cm to Yonex UK sizes.",
    rows: YONEX_ROWS,
  },
};

export const MEASURING_STEPS: string[] = [
  "Wear the badminton socks you normally play in.",
  "Stand with your heel lightly touching a flat wall on a sheet of paper.",
  "Mark the tip of your longest toe on the paper, keeping your weight balanced evenly.",
  "Measure the straight distance from the wall edge to the mark in centimetres (cm).",
  "Measure both feet and use the longer measurement.",
];

export function getVerifiedBrandChart(
  brand: string
): BrandShoeSizeChart | null {
  const key = brand.trim().toLowerCase();
  return BRAND_SHOE_SIZE_CHARTS[key] ?? null;
}

export function getSupportedShoeBrands(productBrand: string): string[] {
  const seen = new Set<string>();
  const brands: string[] = [];
  for (const b of [productBrand, "Yonex"]) {
    const trimmed = b.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      brands.push(trimmed);
    }
  }
  return brands;
}

export function recommendShoeSize(
  inputs: ShoeFitInputs,
  productSizes: ProductSizeOptionState[]
): ShoeFitRecommendation {
  const chart = getVerifiedBrandChart(inputs.brand);
  const footCm = Math.round(inputs.footLengthCm * 10) / 10;

  const widthNote =
    inputs.width === "Not Sure"
      ? "Width preferences (Narrow / Wide last variants) are not stored in current shoe product records, so length matching is used without width adjustments."
      : `You selected ${inputs.width} width. Current database specs do not store per-model Slim/Wide last tolerances, so no unverified width size-shift is assumed.`;

  if (!chart) {
    return {
      status: "missing_chart",
      brand: inputs.brand,
      chart: null,
      recommendedUk: null,
      recommendedChartCm: null,
      exactChartRow: null,
      isAvailableOnProduct: false,
      availableAlternative: null,
      reasons: [],
      widthNote,
      missingReason: `Verified brand size chart data is not available for ${inputs.brand}. An accurate size recommendation cannot be generated without ${inputs.brand}'s official CM conversion table.`,
    };
  }

  const minCm = chart.rows[0]?.cm ?? 24.5;
  const maxCm = chart.rows[chart.rows.length - 1]?.cm ?? 30.5;

  if (footCm < minCm - 0.5 || footCm > maxCm + 0.5) {
    return {
      status: "out_of_range",
      brand: chart.brand,
      chart,
      recommendedUk: null,
      recommendedChartCm: null,
      exactChartRow: null,
      isAvailableOnProduct: false,
      availableAlternative: null,
      reasons: [
        `Entered foot length (${footCm.toFixed(
          1
        )} cm) sits outside the verified ${chart.brand} chart range (${minCm.toFixed(
          1
        )}–${maxCm.toFixed(1)} cm).`,
      ],
      widthNote,
      missingReason: `Your measured length (${footCm.toFixed(
        1
      )} cm) falls outside the ${chart.brand} sizes stocked (${minCm.toFixed(
        1
      )} cm to ${maxCm.toFixed(1)} cm).`,
    };
  }

  // Exact/ceiling row on verified brand chart
  const exactChartRow =
    chart.rows.find((row) => row.cm >= footCm - 0.1) ??
    chart.rows[chart.rows.length - 1];

  // Check sizes actually offered on this shoe model
  const productRowPairs = productSizes
    .map((ps) => {
      const matched = chart.rows.find(
        (r) => r.uk.toLowerCase() === ps.label.toLowerCase()
      );
      return {
        uk: ps.label,
        cm: matched ? matched.cm : null,
        inStock: ps.inStock,
      };
    })
    .filter((x) => x.cm !== null) as Array<{
    uk: string;
    cm: number;
    inStock: boolean;
  }>;

  const stockedMatch = productRowPairs.find(
    (p) => p.uk.toLowerCase() === exactChartRow.uk.toLowerCase()
  );

  let targetCandidate: { uk: string; cm: number; inStock: boolean } | null =
    stockedMatch ?? null;

  // If the exact brand chart row (e.g., half size UK 8.5) isn't part of this shoe's size run,
  // pick cleanly from the shoe's actual sizes according to fit preference without inventing a half size.
  const reasons: string[] = [];

  if (stockedMatch) {
    // Handle Comfortable Fit cleanly when an upper stocked size exists on chart
    if (inputs.fitPreference === "Comfortable Fit" && stockedMatch.cm - footCm < 0.25) {
      const nextLarger = productRowPairs
        .filter((p) => p.cm > stockedMatch.cm)
        .sort((a, b) => a.cm - b.cm)[0];
      if (nextLarger && nextLarger.inStock && nextLarger.cm - footCm <= 1.2) {
        reasons.push(
          `${footCm.toFixed(1)} cm maps directly to ${chart.brand} ${stockedMatch.uk} (${stockedMatch.cm.toFixed(
            1
          )} cm) on the verified size chart.`
        );
        reasons.push(
          `Because you chose Comfortable Fit and ${footCm.toFixed(
            1
          )} cm sits at the top of ${stockedMatch.uk}, ${nextLarger.uk} (${nextLarger.cm.toFixed(
            1
          )} cm) is also shown if you prefer extra toe clearance.`
        );
      } else {
        reasons.push(
          `${footCm.toFixed(1)} cm matches ${chart.brand} ${stockedMatch.uk} (${stockedMatch.cm.toFixed(
            1
          )} cm) on the verified brand chart.`
        );
      }
    } else {
      reasons.push(
        `${footCm.toFixed(1)} cm matches ${chart.brand} ${stockedMatch.uk} (${stockedMatch.cm.toFixed(
          1
        )} cm) on the verified brand chart.`
      );
    }
  } else if (productRowPairs.length > 0) {
    // Half size (or unstocked chart entry) -> resolve nearest actual model size
    const ceilingModel = productRowPairs
      .filter((p) => p.cm >= footCm)
      .sort((a, b) => a.cm - b.cm)[0];
    const floorModel = productRowPairs
      .filter((p) => p.cm <= footCm)
      .sort((a, b) => b.cm - a.cm)[0];

    if (inputs.fitPreference === "Snug Fit" && floorModel && footCm - floorModel.cm <= 0.5) {
      targetCandidate = floorModel;
      reasons.push(
        `On the ${chart.brand} chart, ${footCm.toFixed(1)} cm maps to ${exactChartRow.uk} (${exactChartRow.cm.toFixed(
          1
        )} cm), which this shoe does not offer.`
      );
      reasons.push(
        `Given your Snug Fit preference, ${floorModel.uk} (${floorModel.cm.toFixed(
          1
        )} cm) is the closest snug option stocked for this model.`
      );
    } else {
      targetCandidate = ceilingModel ?? floorModel;
      if (targetCandidate) {
        reasons.push(
          `On the ${chart.brand} chart, ${footCm.toFixed(1)} cm maps to ${exactChartRow.uk} (${exactChartRow.cm.toFixed(
            1
          )} cm), which is not part of this model's size run.`
        );
        reasons.push(
          `${targetCandidate.uk} (${targetCandidate.cm.toFixed(
            1
          )} cm) is the closest ${chart.brand}-charted size stocked for this shoe to prevent toe cramping during lunges.`
        );
      }
    }
  }

  const recommendedUk = targetCandidate?.uk ?? exactChartRow.uk;
  const recommendedCm = targetCandidate?.cm ?? exactChartRow.cm;
  const isAvailable = Boolean(targetCandidate?.inStock);

  // Suggest verified in-stock alternative ONLY if recommended size is unavailable on this shoe
  let availableAlternative: ShoeFitRecommendation["availableAlternative"] =
    null;

  if (!isAvailable && productRowPairs.length > 0) {
    const inStockPairs = productRowPairs
      .filter((p) => p.inStock)
      .sort(
        (a, b) =>
          Math.abs(a.cm - footCm) - Math.abs(b.cm - footCm) || b.cm - a.cm
      );
    if (inStockPairs[0]) {
      availableAlternative = {
        uk: inStockPairs[0].uk,
        cm: inStockPairs[0].cm,
        inStock: true,
      };
    }
    reasons.push(
      `${recommendedUk} (${recommendedCm.toFixed(
        1
      )} cm) matches your measurement, but is currently out of stock for the selected colourway.`
    );
  } else if (isAvailable) {
    reasons.push(
      `${recommendedUk} is currently in stock for immediate dispatch.`
    );
  }

  return {
    status: isAvailable ? "matched" : "out_of_stock",
    brand: chart.brand,
    chart,
    recommendedUk,
    recommendedChartCm: recommendedCm,
    exactChartRow,
    isAvailableOnProduct: isAvailable,
    availableAlternative,
    reasons,
    widthNote,
  };
}
