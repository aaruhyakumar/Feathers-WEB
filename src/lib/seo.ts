import type { Metadata } from "next";
import { SITE } from "@/config/site";
import type { BuyingGuideArticle, GuideFaqItem } from "@/data/guides";
import { PRODUCTS, type Product, type ProductCategory } from "@/data/products";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://feature-kappa.vercel.app"
).replace(/\/$/, "");

export function absoluteUrl(path: string): string {
  if (!path || path === "/") return SITE_URL;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export function getCatalogBrands(category?: ProductCategory): string[] {
  const pool = category
    ? PRODUCTS.filter((p) => p.category === category)
    : PRODUCTS;
  return Array.from(new Set(pool.map((p) => p.brand).filter(Boolean)));
}

export const CATEGORY_DISPLAY_NAMES: Record<ProductCategory, string> = {
  racquets: "Badminton Rackets",
  shoes: "Badminton Court Shoes",
  bags: "Badminton Kit Bags",
  apparel: "Badminton Apparel",
  accessories: "Badminton Accessories",
};

export const CATEGORY_SEO: Record<
  ProductCategory,
  {
    title: string;
    description: string;
    keywords: string[];
    displayHeading: string;
  }
> = {
  racquets: {
    title: "Buy Badminton Rackets Online India (3U, 4U, 5U)",
    description:
      "Shop authentic badminton rackets online in India filtered by 3U, 4U, and 5U frame weight, Head Heavy, Head Light, and Even Balance, shaft flex, and playing style.",
    keywords: [
      "buy badminton racket online",
      "badminton rackets online India",
      "head heavy badminton racket",
      "head light badminton racket",
      "even balance badminton racket",
      "3U vs 4U badminton racket",
      "5U lightweight badminton racket",
      "badminton racket under 15000",
      "badminton racket under 20000",
    ],
    displayHeading: "Badminton Rackets",
  },
  shoes: {
    title: "Badminton Shoes Online India — Non-Marking Court Footwear",
    description:
      "Shop non-marking indoor badminton shoes in India across UK 7 to UK 11 and foot CM sizing with lateral stability, BOA dial fit, and Power Cushion shock absorption.",
    keywords: [
      "badminton shoes online India",
      "non marking badminton shoes",
      "badminton footwear India",
      "indoor court shoes badminton",
      "lightweight badminton shoes",
      "badminton shoes under 10000",
    ],
    displayHeading: "Badminton Court Shoes",
  },
  bags: {
    title: "Badminton Kit Bags India — 4, 6 & 9-Racquet Carry",
    description:
      "Shop tournament badminton kit bags in India with 4-racquet duffel, 6-racquet thermo-lined, and 9-racquet hard-shell compartments plus ventilated shoe tunnels.",
    keywords: [
      "badminton kit bag",
      "badminton bags India",
      "6 racquet badminton bag",
      "9 racquet thermo bag",
      "badminton duffel bag",
    ],
    displayHeading: "Badminton Kit Bags",
  },
  apparel: {
    title: "Badminton Apparel India — Match Jerseys & Court Socks",
    description:
      "Buy breathable badminton t-shirts, VeryCool quick-dry tournament jerseys, and cushioned 3D-ergo badminton socks designed for humid indoor court play.",
    keywords: [
      "badminton apparel India",
      "badminton t-shirt",
      "badminton jersey",
      "badminton socks",
      "quick dry badminton wear",
    ],
    displayHeading: "Badminton Apparel",
  },
  accessories: {
    title: "Badminton Accessories Online — Shuttles, Strings & Grips",
    description:
      "Shop tournament feather shuttlecocks, BG80 & Exbolt 63 badminton strings, Super Grap overgrips, terry wristbands, court towels, and insulated water bottles online.",
    keywords: [
      "badminton accessories online",
      "feather shuttlecock India",
      "badminton string online",
      "badminton overgrip",
      "badminton wristband",
      "tournament shuttlecocks",
    ],
    displayHeading: "Badminton Accessories",
  },
};

export function normalizeCategorySlug(input: string): ProductCategory | null {
  const key = input.trim().toLowerCase();
  if (key === "rackets" || key === "racquets" || key === "racket") {
    return "racquets";
  }
  if (key === "shoes" || key === "footwear") return "shoes";
  if (key === "bags") return "bags";
  if (key === "apparel") return "apparel";
  if (key === "accessories" || key === "essentials") return "accessories";
  return null;
}

export function getHomeMetadata(): Metadata {
  const activeBrands = getCatalogBrands();
  const brandPhrase = activeBrands.join(", ");
  const title = "Badminton Equipment Online India — Store & Gear | FEATHERS";
  const description = `Buy authentic badminton equipment online at Feathers (${brandPhrase}). Shop 3U/4U/5U rackets, non-marking court shoes, kit bags, shuttlecocks, and custom stringing.`;
  return {
    title,
    description,
    keywords: [
      "badminton equipment online",
      "badminton store online",
      "buy badminton equipment online",
      "badminton products India",
      "badminton sports equipment",
      "badminton gear online",
      "online badminton shop",
      "Feathers Badminton",
    ],
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      url: SITE_URL,
      siteName: SITE.fullName,
      title,
      description,
      images: [
        {
          url: absoluteUrl("/hero/arena-stadium-bg.jpg"),
          width: 1440,
          height: 900,
          alt: "Feathers Badminton indoor stadium hero",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [absoluteUrl("/hero/arena-stadium-bg.jpg")],
    },
  };
}

export function getCollectionMetadata(slug: string): Metadata {
  const cat = normalizeCategorySlug(slug);
  if (!cat) {
    return {
      title: "Collection Not Found | FEATHERS",
      description:
        "The requested badminton equipment collection could not be found.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }
  const seo = CATEGORY_SEO[cat];
  const title = `${seo.title} | FEATHERS`;
  const description = seo.description;
  const canonicalPath = `/collections/${cat}`;

  return {
    title,
    description,
    keywords: seo.keywords,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      url: absoluteUrl(canonicalPath),
      siteName: SITE.fullName,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

const PRODUCT_KEYWORD_CATEGORY: Record<ProductCategory, string> = {
  racquets: "Badminton Racket",
  shoes: "Badminton Court Shoes",
  bags: "Badminton Kit Bag",
  apparel: "Badminton Apparel",
  accessories: "Badminton Accessory",
};

function getProductKeywordNoun(product: Product): string {
  if (product.category === "accessories") {
    const grp = product.specs.accessoryGroup;
    if (grp === "Shuttles") return "Feather Shuttlecocks";
    if (grp === "Strings") return "Badminton String";
    if (grp === "Grips") return "Badminton Overgrip";
    if (grp === "Bands") return "Badminton Court Gear";
    if (grp === "Bottles") return "Badminton Court Bottle";
  }
  return PRODUCT_KEYWORD_CATEGORY[product.category];
}

export function getProductMetadata(product: Product): Metadata {
  const categoryName = CATEGORY_DISPLAY_NAMES[product.category];
  const keywordNoun = getProductKeywordNoun(product);
  const canonicalPath = `/products/${product.slug}`;
  const title = `${product.brand} ${product.name} — ${keywordNoun} | FEATHERS`;
  const baseDesc =
    product.description ??
    `${product.brand} ${product.series} ${product.name} (${product.specs.weight}, ${product.specs.balance}, ${product.specs.flex}).`;
  const specSummary =
    product.category === "racquets"
      ? `${product.specs.weight}, ${product.specs.balance}, ${product.specs.flex} flex (${product.specs.level})`
      : `${product.specs.weight}, ${product.specs.balance} (${product.specs.level})`;
  const description = `${baseDesc} Specs: ${specSummary}. Price ₹${product.price.toLocaleString(
    "en-IN"
  )} in India.`;

  const ogImg = product.front
    ? absoluteUrl(product.front)
    : absoluteUrl("/hero/arena-racket.png");

  return {
    title,
    description,
    keywords: Array.from(
      new Set([
        product.name,
        `${product.brand} ${product.name}`,
        `${product.brand} ${product.name} price`,
        `${product.brand} ${keywordNoun.toLowerCase()}`,
        product.brand,
        product.series,
        categoryName,
        keywordNoun,
        product.specs.level,
        product.specs.weight,
        product.specs.balance,
        ...(product.specs.playStyle ? [product.specs.playStyle] : []),
        ...product.badges,
      ])
    ),
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      url: absoluteUrl(canonicalPath),
      siteName: SITE.fullName,
      title,
      description,
      images: [
        {
          url: ogImg,
          alt: `${product.brand} ${product.name} ${categoryName}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export function getNoIndexMetadata(
  title: string,
  description: string,
  canonicalPath?: string
): Metadata {
  return {
    title: `${title} | FEATHERS`,
    description,
    ...(canonicalPath ? { alternates: { canonical: canonicalPath } } : {}),
    robots: {
      index: false,
      follow: false,
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SportingGoodsStore",
    name: SITE.fullName,
    url: SITE_URL,
    logo: absoluteUrl("/hero/arena-racket.png"),
    image: absoluteUrl("/hero/arena-stadium-bg.jpg"),
    email: "support@feathersbadminton.in",
    telephone: "+91-98000-10001",
    address: {
      "@type": "PostalAddress",
      streetAddress: "100ft Road, Indiranagar",
      addressLocality: "Bengaluru",
      addressRegion: "Karnataka",
      postalCode: "560038",
      addressCountry: "IN",
    },
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.fullName,
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildProductJsonLd(params: {
  product: Product;
  sku?: string;
  ratingSummary?: { ratingAverage: number; ratingCount: number };
}) {
  const { product, sku, ratingSummary } = params;
  const canonicalUrl = absoluteUrl(`/products/${product.slug}`);
  const images = Array.from(
    new Set([product.front, product.back, ...product.gallery].filter(Boolean))
  ).map(absoluteUrl);
  const categoryName = CATEGORY_DISPLAY_NAMES[product.category];
  const desc =
    product.description ??
    `${product.brand} ${product.series} ${product.name} (${product.specs.weight}, ${product.specs.balance}, ${product.specs.flex}).`;

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: sku || product.slug,
    productID: product.slug,
    description: desc,
    category: categoryName,
    url: canonicalUrl,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    ...(images.length > 0 ? { image: images } : {}),
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: SITE.currency,
      price: product.price,
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  if (ratingSummary && ratingSummary.ratingCount > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: ratingSummary.ratingAverage,
      reviewCount: ratingSummary.ratingCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return schema;
}

export function buildCollectionJsonLd(
  category: ProductCategory,
  products: Product[]
) {
  const meta = CATEGORY_SEO[category];
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: meta.displayHeading,
    description: meta.description,
    url: absoluteUrl(`/collections/${category}`),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListElement: products.slice(0, 24).map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: absoluteUrl(`/products/${p.slug}`),
        name: `${p.brand} ${p.name}`,
      })),
    },
  };
}

export function getGuidesIndexMetadata(): Metadata {
  const title = "Badminton Equipment Buying Guides — Rackets, Shoes & Bags | FEATHERS";
  const description =
    "Read specialist badminton buying guides covering 3U vs 4U racket weight, Head Heavy vs Head Light balance, non-marking court shoes, string tension, and kit bags.";
  return {
    title,
    description,
    keywords: [
      "badminton equipment buying guides",
      "how to choose a badminton racket",
      "3U vs 4U badminton racket",
      "head heavy vs head light badminton racket",
      "badminton shoe size guide",
      "badminton string tension guide",
      "badminton kit bag guide",
    ],
    alternates: {
      canonical: "/guides",
    },
    openGraph: {
      type: "website",
      url: absoluteUrl("/guides"),
      siteName: SITE.fullName,
      title,
      description,
      images: [
        {
          url: absoluteUrl("/hero/arena-racket.png"),
          alt: "Feathers Badminton Equipment Buying Guides",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [absoluteUrl("/hero/arena-racket.png")],
    },
  };
}

export function getGuideArticleMetadata(guide: BuyingGuideArticle): Metadata {
  const canonicalPath = `/guides/${guide.slug}`;
  const title = `${guide.seoTitle} | FEATHERS`;
  const ogImg = absoluteUrl(guide.coverImage || "/hero/arena-racket.png");
  return {
    title,
    description: guide.metaDescription,
    keywords: Array.from(
      new Set([guide.primaryKeyword, ...guide.secondaryKeywords, guide.category])
    ),
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      url: absoluteUrl(canonicalPath),
      siteName: SITE.fullName,
      title,
      description: guide.metaDescription,
      images: [
        {
          url: ogImg,
          alt: guide.coverImageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: guide.metaDescription,
      images: [ogImg],
    },
  };
}

export function buildGuideArticleJsonLd(guide: BuyingGuideArticle) {
  const canonicalUrl = absoluteUrl(`/guides/${guide.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.metaDescription,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    image: [absoluteUrl(guide.coverImage)],
    articleSection: guide.category,
    keywords: [guide.primaryKeyword, ...guide.secondaryKeywords].join(", "),
    author: {
      "@type": "Organization",
      name: guide.author,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE.fullName,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/hero/arena-racket.png"),
      },
    },
  };
}

export function buildFaqJsonLd(faqs: GuideFaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildGuidesCollectionJsonLd(guides: BuyingGuideArticle[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Badminton Equipment Buying Guides",
    description:
      "Specialist badminton equipment buying guides covering rackets, court footwear, kit bags, strings, and beginner gear checklists.",
    url: absoluteUrl("/guides"),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: guides.length,
      itemListElement: guides.map((g, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: absoluteUrl(`/guides/${g.slug}`),
        name: g.title,
      })),
    },
  };
}
