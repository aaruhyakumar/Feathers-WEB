import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PRODUCTS, getProductBySlug } from "@/data/products";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { JsonLdScript } from "@/components/JsonLdScript";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  CATEGORY_DISPLAY_NAMES,
  getProductMetadata,
} from "@/lib/seo";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) {
    return {
      title: "Product Not Found | FEATHERS BADMINTON",
      robots: { index: false, follow: false },
    };
  }
  return getProductMetadata(product);
}

async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const categoryName = CATEGORY_DISPLAY_NAMES[product.category];
  return (
    <>
      <JsonLdScript
        data={[
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: categoryName, path: `/collections/${product.category}` },
            { name: product.name, path: `/products/${product.slug}` },
          ]),
          buildProductJsonLd({ product }),
        ]}
      />
      <ProductDetailClient product={product} />
    </>
  );
}

export default function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[96px] pb-12"
    >
      <Suspense
        fallback={
          <div className="site-container type-label">LOADING PRODUCT...</div>
        }
      >
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}
