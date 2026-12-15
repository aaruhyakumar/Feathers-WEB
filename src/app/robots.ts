import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/_next/static/", "/images/", "/products/", "/hero/"],
        disallow: [
          "/account",
          "/account/",
          "/cart",
          "/cart/",
          "/wishlist",
          "/wishlist/",
          "/search",
          "/search/",
          "/admin",
          "/admin/",
          "/api/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

