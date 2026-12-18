import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { computeAvailableOnline } from "@/lib/server/inventory-math";

export interface StringingOptionProduct {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  series: string;
  thickness: string;
  description: string;
  pricePaise: number;
  colourName: string;
  sizeLabel: string;
  inStock: boolean;
  availableOnline: number;
}

const STANDARD_TENSION_LBS = [20, 22, 24, 25, 26, 27, 28, 30];

/**
 * Reports real string products, verified max racquet tension (when present),
 * and whether the business has activated custom in-frame stringing service.
 * Never invents service fees or max tensions not present in DB product data.
 */
export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug")?.trim();

  await ensureDbReady();
  const db = getDb();

  const [publishedAccessories, allVariants] = await Promise.all([
    db
      .select()
      .from(schema.products)
      .where(
        and(
          eq(schema.products.category, "accessories"),
          eq(schema.products.status, "published")
        )
      ),
    db.select().from(schema.productVariants),
  ]);

  let racketMaxTensionLbs: number | null = null;
  let recommendedTension: string | null = null;

  if (slug) {
    const [racket] = await db
      .select()
      .from(schema.products)
      .where(
        and(
          eq(schema.products.slug, slug),
          eq(schema.products.status, "published")
        )
      )
      .limit(1);

    if (racket?.specs?.maxTensionLbs) {
      racketMaxTensionLbs = racket.specs.maxTensionLbs;
    }
    if (racket?.specs?.recommendedTension) {
      recommendedTension = racket.specs.recommendedTension;
    }
  }

  const variantsByProduct = new Map<string, typeof allVariants>();
  for (const variant of allVariants) {
    const existing = variantsByProduct.get(variant.productId) ?? [];
    existing.push(variant);
    variantsByProduct.set(variant.productId, existing);
  }

  const stringProducts = publishedAccessories.filter(
    (p) =>
      p.specs?.accessoryGroup === "Strings" ||
      p.series.toLowerCase() === "strings"
  );

  const strings: StringingOptionProduct[] = stringProducts.map((p) => {
    const variants = variantsByProduct.get(p.id) ?? [];
    const mapped = variants.map((v) => {
      const availableOnline = v.isArchived ? 0 : computeAvailableOnline(v);
      return {
        ...v,
        availableOnline,
        inStock: availableOnline > 0,
      };
    });

    const primaryVariant =
      mapped.find((v) => v.inStock) ?? mapped[0] ?? null;
    const totalAvailable = mapped.reduce((s, v) => s + v.availableOnline, 0);

    const shortDescParts = [p.specs?.balance, p.specs?.flex]
      .filter(Boolean)
      .join(" · ");

    return {
      id: p.id,
      slug: p.slug,
      sku: primaryVariant?.sku ?? p.slug.toUpperCase(),
      name: p.name,
      brand: p.brand,
      series: p.series,
      thickness: p.specs?.weight || primaryVariant?.sizeLabel || "",
      description: p.description?.trim() || shortDescParts,
      pricePaise: primaryVariant?.pricePaise ?? p.pricePaise,
      colourName: primaryVariant?.colourName ?? "Standard",
      sizeLabel: primaryVariant?.sizeLabel ?? p.specs?.weight ?? "10m Set",
      inStock: totalAvailable > 0,
      availableOnline: totalAvailable,
    };
  });

  // Custom pre-stringing labour service fee & fulfillment toggle are not yet
  // configured in store_settings; never return invented fees or false availability.
  const serviceAvailable = false;
  const serviceChargePaise: number | null = null;

  const missingRequirements: string[] = [];
  if (!serviceAvailable) {
    missingRequirements.push(
      "Verified stringing service fee & enablement flag in store_settings"
    );
  }
  if (racketMaxTensionLbs === null) {
    missingRequirements.push(
      "Verified per-racket maxTensionLbs in product specs"
    );
  }

  return NextResponse.json({
    serviceAvailable,
    serviceChargePaise,
    racketMaxTensionLbs,
    recommendedTension,
    tensionOptionsLbs: STANDARD_TENSION_LBS,
    strings,
    missingRequirements,
  });
}
