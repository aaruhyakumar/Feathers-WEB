import { assetUrl } from "@/config/site";
import { getProductBySlug, Product } from "@/data/products";

export type RunwayCategoryId = "rackets" | "footwear" | "essentials";

export interface RunwayHotspot {
  id: string;
  number: string;
  label: string;
  detail: string;
  x: number;
  y: number;
}

export interface RunwayProductItem {
  product: Product;
  displayImage: string;
  backImage: string;
  categoryId: RunwayCategoryId;
  hotspots: RunwayHotspot[];
}

export interface RunwayCategoryConfig {
  id: RunwayCategoryId;
  label: string;
  eyebrow: string;
  tagline: string;
  slugs: string[];
}

export const RUNWAY_CATEGORIES: RunwayCategoryConfig[] = [
  {
    id: "rackets",
    label: "Performance Rackets",
    eyebrow: "01 · PERFORMANCE RACKETS",
    tagline: "High-modulus graphite frames calibrated for steep smash power and whip-fast defense.",
    slugs: [
      "astrox-88d-pro-silver",
      "astrox-99-pro-cherry",
      "nanoflare-1000-z-volt",
      "duora-z-strike-pearl",
      "astrox-100-zz-kurenai",
      "arcsaber-11-pro-emerald",
    ],
  },
  {
    id: "footwear",
    label: "Court Footwear",
    eyebrow: "02 · COURT FOOTWEAR",
    tagline: "Power Cushion court chassis engineered for explosive split-steps and lateral stability.",
    slugs: [
      "power-cushion-65z3-sand",
      "power-cushion-eclipsion-z3-slate",
      "power-cushion-aerus-z-ice",
      "power-cushion-cascade-navy",
      "power-cushion-comfort-z-teal",
      "power-cushion-88-dial-sand",
    ],
  },
  {
    id: "essentials",
    label: "Essentials",
    eyebrow: "03 · ESSENTIALS",
    tagline: "Thermo-lined tournament carry, wet-tack overgrips, and tournament-grade feather shuttles.",
    slugs: [
      "aerosensa-50-shuttle-tube",
      "super-grap-ac102ex",
      "pro-racquet-bag-92429-obsidian",
      "super-grap-roll-volt",
      "pro-tournament-bag-white",
      "team-duffel-92421-crimson",
    ],
  },
];

const CUSTOM_DISPLAY_IMAGES: Record<string, string> = {
  "astrox-88d-pro-silver": assetUrl("/images/runway-unstrung-silver.png"),
  "astrox-99-pro-cherry": assetUrl("/images/runway-unstrung-crimson.png"),
  "nanoflare-1000-z-volt": assetUrl("/images/runway-unstrung-volt.png"),
  "duora-z-strike-pearl": assetUrl("/images/runway-unstrung-white.png"),
  "astrox-100-zz-kurenai": assetUrl("/images/runway-unstrung-navy.png"),
  "arcsaber-11-pro-emerald": assetUrl("/images/runway-unstrung-emerald.png"),
  "aerosensa-50-shuttle-tube": assetUrl("/images/find-your-gear-shuttlecock.png"),
};

export function resolveRunwayImage(product: Product, colourIdx = 0): {
  front: string;
  back: string;
} {
  const colour = product.colours[colourIdx] ?? product.colours[0];
  const custom = CUSTOM_DISPLAY_IMAGES[product.slug];

  // Respect non-default colour variants whenever that colour defines a distinct image
  if (colourIdx > 0 && colour?.front) {
    const front = colour.front;
    const back = colour.back || product.back || front;
    return { front, back };
  }

  if (custom) {
    const back = colour?.back || (product.back && product.back !== product.front ? product.back : custom);
    return { front: custom, back };
  }

  const front = colour?.front || product.front || "";
  const back = colour?.back || product.back || front;
  return { front, back };
}

export function getProductHotspots(
  product: Product,
  categoryId: RunwayCategoryId
): RunwayHotspot[] {
  if (categoryId === "rackets") {
    return [
      {
        id: "frame",
        number: "01",
        label: "Frame",
        detail: `${product.series} Isometric Frame · ${product.specs.balance} (${product.specs.playStyle ?? "Pro"} profile)`,
        x: 50,
        y: 16,
      },
      {
        id: "sweetspot",
        number: "02",
        label: "Isometric Head",
        detail: `Unstrung Isometric Cavity · Custom stringing ready for ${product.specs.level} match play`,
        x: 50,
        y: 28,
      },
      {
        id: "shaft",
        number: "03",
        label: "Shaft",
        detail: `${product.specs.flex} Shaft Flex · ${product.specs.weight} frame weight`,
        x: 50,
        y: 54,
      },
      {
        id: "grip",
        number: "04",
        label: "Grip",
        detail: `Precision Handle · Variants: ${product.sizes.map((s) => s.label).join(", ")}`,
        x: 50,
        y: 82,
      },
    ];
  }

  if (categoryId === "footwear") {
    return [
      {
        id: "upper",
        number: "01",
        label: "Upper Material",
        detail: `Breathable Court Upper · ${product.colours[0]?.name ?? "Pro Finish"}`,
        x: 42,
        y: 38,
      },
      {
        id: "heel",
        number: "02",
        label: "Heel Support",
        detail: `Locked Heel Support · ${product.specs.balance} stability chassis`,
        x: 72,
        y: 44,
      },
      {
        id: "cushioning",
        number: "03",
        label: "Cushioning",
        detail: `Power Cushion Midsole · ${product.specs.flex} shock return`,
        x: 52,
        y: 64,
      },
      {
        id: "outsole",
        number: "04",
        label: "Outsole",
        detail: `Non-Marking Court Outsole · ${product.specs.weight} total weight`,
        x: 33,
        y: 72,
      },
    ];
  }

  if (product.slug.includes("shuttle")) {
    return [
      {
        id: "feathers",
        number: "01",
        label: "Goose Feather Skirt",
        detail: `Tournament Grade Flight · ${product.specs.balance}`,
        x: 56,
        y: 28,
      },
      {
        id: "quills",
        number: "02",
        label: "Quill Cage",
        detail: `Precision Aligned Quills · ${product.specs.weight}`,
        x: 44,
        y: 48,
      },
      {
        id: "collar",
        number: "03",
        label: "Collar Binding",
        detail: `Speed Rating · ${product.sizes.map((s) => s.label).join(" / ")}`,
        x: 33,
        y: 66,
      },
      {
        id: "cork",
        number: "04",
        label: "Natural Cork Base",
        detail: `${product.specs.flex} · Crisp match impact response`,
        x: 24,
        y: 80,
      },
    ];
  }

  if (product.category === "bags") {
    return [
      {
        id: "bay",
        number: "01",
        label: "Racket Compartment",
        detail: `${product.sizes[0]?.label ?? "Tournament"} Capacity · ${product.specs.balance}`,
        x: 44,
        y: 34,
      },
      {
        id: "shell",
        number: "02",
        label: "Protective Shell",
        detail: `${product.specs.flex} Construction · ${product.specs.level} spec`,
        x: 62,
        y: 48,
      },
      {
        id: "harness",
        number: "03",
        label: "Carry System",
        detail: `${product.specs.weight} Empty Weight · Ergonomic court straps`,
        x: 34,
        y: 60,
      },
      {
        id: "finish",
        number: "04",
        label: "Signature Finish",
        detail: `${product.colours.map((c) => c.name).join(" / ")}`,
        x: 66,
        y: 66,
      },
    ];
  }

  return [
    {
      id: "surface",
      number: "01",
      label: "Tack Surface",
      detail: `${product.specs.balance} Feel · ${product.specs.flex}`,
      x: 46,
      y: 34,
    },
    {
      id: "dimensions",
      number: "02",
      label: "Gauge & Roll",
      detail: `${product.sizes[0]?.label ?? "Pro Spec"} · ${product.specs.weight}`,
      x: 58,
      y: 50,
    },
    {
      id: "variants",
      number: "03",
      label: "Available Finishes",
      detail: `${product.colours.map((c) => c.name).join(" / ")}`,
      x: 42,
      y: 62,
    },
    {
      id: "level",
      number: "04",
      label: "Match Readiness",
      detail: `${product.specs.level} Tour Grade · Moisture-control wrap`,
      x: 56,
      y: 74,
    },
  ];
}

export function getRunwayItems(categoryId: RunwayCategoryId): RunwayProductItem[] {
  const cat =
    RUNWAY_CATEGORIES.find((c) => c.id === categoryId) ?? RUNWAY_CATEGORIES[0];

  return cat.slugs
    .map((slug) => getProductBySlug(slug))
    .filter((p): p is Product => Boolean(p))
    .map((product) => {
      const { front, back } = resolveRunwayImage(product, 0);
      return {
        product,
        displayImage: front,
        backImage: back,
        categoryId,
        hotspots: getProductHotspots(product, categoryId),
      };
    });
}

export function getCourtKitProducts(activeProduct: Product): Product[] {
  const defaultRacket = getProductBySlug("astrox-100-zz-kurenai")!;
  const defaultShoe = getProductBySlug("power-cushion-65z3-sand")!;
  const defaultEssential = getProductBySlug("pro-racquet-bag-92429-obsidian")!;

  const racket =
    activeProduct.category === "racquets" ? activeProduct : defaultRacket;
  const shoe =
    activeProduct.category === "shoes" ? activeProduct : defaultShoe;
  const essential =
    activeProduct.category === "bags" || activeProduct.category === "accessories"
      ? activeProduct
      : defaultEssential;

  return [racket, shoe, essential].filter(Boolean);
}
