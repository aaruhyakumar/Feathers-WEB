import type { MetadataRoute } from "next";
import { BUYING_GUIDES } from "@/data/guides";
import { PRODUCTS } from "@/data/products";
import { absoluteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/collections/racquets", changeFrequency: "daily", priority: 0.9 },
    { path: "/collections/shoes", changeFrequency: "daily", priority: 0.9 },
    { path: "/collections/bags", changeFrequency: "weekly", priority: 0.85 },
    { path: "/collections/apparel", changeFrequency: "weekly", priority: 0.8 },
    { path: "/collections/accessories", changeFrequency: "weekly", priority: 0.85 },
    { path: "/guides", changeFrequency: "weekly", priority: 0.85 },
    { path: "/racket-finder", changeFrequency: "weekly", priority: 0.8 },
    { path: "/court-kit-builder", changeFrequency: "weekly", priority: 0.8 },
    { path: "/tournaments", changeFrequency: "weekly", priority: 0.75 },
    { path: "/policies/shipping", changeFrequency: "monthly", priority: 0.4 },
    { path: "/policies/returns", changeFrequency: "monthly", priority: 0.4 },
    { path: "/policies/privacy", changeFrequency: "monthly", priority: 0.3 },
    { path: "/policies/terms", changeFrequency: "monthly", priority: 0.3 },
    { path: "/policies/contact", changeFrequency: "monthly", priority: 0.5 },
  ];

  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((item) => ({
    url: absoluteUrl(item.path),
    lastModified: now,
    changeFrequency: item.changeFrequency,
    priority: item.priority,
  }));

  const guideEntries: MetadataRoute.Sitemap = BUYING_GUIDES.map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`),
    lastModified: now,
    changeFrequency: "monthly",
    priority: guide.featured ? 0.85 : 0.8,
  }));

  const productEntries: MetadataRoute.Sitemap = PRODUCTS.map((product) => ({
    url: absoluteUrl(`/products/${product.slug}`),
    lastModified: now,
    changeFrequency: "weekly",
    priority: product.badges.length > 0 ? 0.85 : 0.75,
  }));

  return [...staticEntries, ...guideEntries, ...productEntries];
}
