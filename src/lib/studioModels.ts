import { assetUrl } from "@/config/site";
import { Product } from "@/data/products";
import { FilterableProduct } from "@/lib/collectionFilter";

export interface Verified3DModelAsset {
  format: "glb" | "gltf";
  defaultModelUrl: string;
  /** Optional colour-name keyed overrides when colour-accurate 3D textures/models exist */
  variantModelUrls?: Record<string, string>;
}

/**
 * Registry of genuine product-specific GLB / GLTF 3D assets under `public/models/`.
 * Remains intentionally empty until verified product meshes are supplied — generic or
 * procedural shapes are never presented as genuine branded FEATHERS equipment.
 */
export const VERIFIED_3D_MODELS: Record<string, Verified3DModelAsset> = {};

export interface StudioAngleAsset {
  id: string;
  label: string;
  src: string;
}

export interface ProductStudioAssetBundle {
  hasGenuine3D: boolean;
  modelUrl: string | null;
  variantAssetMatched: boolean;
  angles: StudioAngleAsset[];
}

export function resolveProductStudioAssets(
  product: FilterableProduct,
  staticProduct: Product | undefined,
  selectedColour: string
): ProductStudioAssetBundle {
  const modelEntry = VERIFIED_3D_MODELS[product.slug];
  let modelUrl: string | null = null;
  let variantAssetMatched = false;

  if (modelEntry) {
    const colourOverride = modelEntry.variantModelUrls?.[selectedColour];
    if (colourOverride) {
      modelUrl = assetUrl(colourOverride);
      variantAssetMatched = true;
    } else if (modelEntry.defaultModelUrl) {
      modelUrl = assetUrl(modelEntry.defaultModelUrl);
      variantAssetMatched =
        (staticProduct?.colours.length ?? 1) <= 1 ||
        selectedColour === staticProduct?.colours[0]?.name;
    }
  }

  const angles: StudioAngleAsset[] = [];
  const seenUrls = new Set<string>();

  const pushAngle = (id: string, label: string, rawSrc?: string | null) => {
    const clean = rawSrc?.trim();
    if (!clean) return;
    const normalized = assetUrl(clean);
    if (!normalized || seenUrls.has(normalized)) return;
    seenUrls.add(normalized);
    angles.push({ id, label, src: normalized });
  };

  // Prioritize colour-matched images first when the selected colour provides distinct assets
  const matchedStaticColour = staticProduct?.colours.find(
    (c) => c.name.toLowerCase() === selectedColour.toLowerCase()
  );

  if (matchedStaticColour?.front) {
    pushAngle("front", "Front view", matchedStaticColour.front);
  }
  if (matchedStaticColour?.back) {
    pushAngle("back", "Back view", matchedStaticColour.back);
  }

  // Fallback and supplementary verified imagery from unified product record
  if (product.images.length > 0) {
    product.images.forEach((img, idx) => {
      pushAngle(
        `catalog-${idx}`,
        idx === 0 ? "Front view" : idx === 1 ? "Back view" : `Angle ${idx + 1}`,
        img
      );
    });
  }

  if (staticProduct) {
    pushAngle("static-front", "Front view", staticProduct.front);
    pushAngle("static-back", "Back view", staticProduct.back);
    staticProduct.gallery?.forEach((img, idx) => {
      pushAngle(`gallery-${idx}`, `Angle ${angles.length + 1}`, img);
    });
  }

  return {
    hasGenuine3D: Boolean(modelUrl),
    modelUrl,
    variantAssetMatched,
    angles,
  };
}
