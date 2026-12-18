import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { CollectionClient } from "@/components/CollectionClient";
import { JsonLdScript } from "@/components/JsonLdScript";
import { TransitionLink } from "@/components/TransitionLink";
import { formatINR, getProductsByCategory } from "@/data/products";
import {
  buildBreadcrumbJsonLd,
  buildCollectionJsonLd,
  CATEGORY_DISPLAY_NAMES,
  CATEGORY_SEO,
  getCollectionMetadata,
  normalizeCategorySlug,
} from "@/lib/seo";
import { listPublishedStorefrontProducts } from "@/lib/server/storefront-products";

export function generateStaticParams() {
  return [
    { slug: "racquets" },
    { slug: "shoes" },
    { slug: "bags" },
    { slug: "apparel" },
    { slug: "accessories" },
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return getCollectionMetadata(slug);
}

function StaticCollectionShell({ slug }: { slug: string }) {
  const cat = normalizeCategorySlug(slug);
  const heading = cat ? CATEGORY_SEO[cat].displayHeading : slug;
  const desc = cat
    ? CATEGORY_SEO[cat].description
    : "Browse Feathers Badminton equipment curated by specification.";
  const items = cat ? getProductsByCategory(cat) : [];

  return (
    <div className="site-container space-y-6">
      <div className="border-b border-black/10 pb-5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/50 block mb-1.5">
          FEATHERS COLLECTION · AVAILABILITY
        </span>
        <h1
          className="text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-none uppercase"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          {heading}
        </h1>
        <p className="text-[13px] sm:text-[14px] text-black/65 mt-2 max-w-2xl">
          {desc}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
        {items.map((product) => (
          <article
            key={product.slug}
            className="rounded-xl border border-black/10 bg-white p-3.5 flex flex-col justify-between gap-2"
          >
            <TransitionLink href={`/products/${product.slug}`}>
              <div className="h-[155px] bg-[#F5F6F8] rounded-lg flex items-center justify-center p-3 mb-2">
                {product.front ? (
                  <Image
                    src={product.front}
                    alt={`${product.brand} ${product.name} (${product.specs.weight}, ${product.specs.balance})`}
                    width={320}
                    height={320}
                    sizes="(max-width: 640px) 44vw, 220px"
                    quality={78}
                    loading="lazy"
                    className="max-h-full max-w-full w-auto h-auto object-contain"
                  />
                ) : (
                  <span className="text-xs font-semibold text-black/50">
                    {product.brand}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-black/50 block">
                {product.brand} · {product.series}
              </span>
              <h2 className="text-[14px] font-semibold text-black mt-0.5 line-clamp-2">
                {product.name}
              </h2>
              {product.description && (
                <p className="text-[11px] text-black/65 mt-1 line-clamp-2">
                  {product.description}
                </p>
              )}
              <p className="text-[13px] font-bold text-black mt-1.5 tabular-nums">
                {formatINR(product.price)}
              </p>
            </TransitionLink>
          </article>
        ))}
      </div>
    </div>
  );
}

interface CategoryGuideBlock {
  heading: string;
  intro: string;
  links: Array<{ label: string; href: string }>;
  topics: Array<{ title: string; body: string }>;
}

const CATEGORY_BUYING_GUIDES: Record<string, CategoryGuideBlock> = {
  racquets: {
    heading: "Badminton Racket Buying Guide — Weight, Balance & Budget",
    intro:
      "Compare performance badminton rackets in India across verified 3U (88g), 4U (83g), and 5U (78g) frame weights paired with Head Heavy, Even Balance, and Head Light geometry.",
    links: [
      { label: "4U Badminton Rackets", href: "/collections/racquets?weight=4U" },
      { label: "3U Badminton Rackets", href: "/collections/racquets?weight=3U" },
      { label: "5U Lightweight Rackets", href: "/collections/racquets?weight=5U" },
      {
        label: "Head Heavy Smash Rackets",
        href: "/collections/racquets?balance=Head+Heavy",
      },
      {
        label: "Head Light Speed Rackets",
        href: "/collections/racquets?balance=Head+Light",
      },
      {
        label: "Even Balance Control Rackets",
        href: "/collections/racquets?balance=Even+Balance",
      },
      {
        label: "Rackets Under ₹15,000",
        href: "/collections/racquets?maxPrice=15000",
      },
      { label: "Smart Racket Finder", href: "/racket-finder" },
      { label: "Racket Buying Guide", href: "/guides/how-to-choose-a-badminton-racket" },
      { label: "3U vs 4U Weight Guide", href: "/guides/3u-vs-4u-badminton-rackets" },
    ],
    topics: [
      {
        title: "3U vs 4U vs 5U Badminton Racket Weight",
        body: "3U (88g) frames such as Duora Z-Strike and heavy variants carry extra mass for driven clears, 4U (83g) balances swing speed with smash momentum across Pro and Advanced models, and 5U (78g) offers rapid net recovery.",
      },
      {
        title: "Head Heavy vs Head Light vs Even Balance",
        body: "Head Heavy rackets pack momentum into steep rear-court smashes, Head Light models quicken flat doubles drives and defensive blocks, and Even Balance frames support adaptable all-court control.",
      },
      {
        title: "Badminton Rackets Under ₹15,000 & ₹20,000",
        body: "Intermediate and Advanced options like Nanoflare 700 Pro (₹14,790) and Arcsaber 7 Pro (₹14,990) anchor our sub-₹15,000 lineup, while flagship Pro models extend up to ₹18,990.",
      },
    ],
  },
  shoes: {
    heading: "Badminton Court Shoes Guide — Non-Marking Grip & Fit",
    intro:
      "Every court shoe at Feathers features non-marking indoor rubber soles mapped across UK 7 to UK 11 sizes and verified CM foot lengths for lunge stability.",
    links: [
      {
        label: "Shoes Under ₹10,000",
        href: "/collections/shoes?maxPrice=10000",
      },
      { label: "Featherweight Shoes", href: "/collections/shoes?style=speed" },
      { label: "Max Cushion Shoes", href: "/collections/shoes?style=cushion" },
      { label: "Match Apparel & Socks", href: "/collections/apparel" },
      { label: "Badminton Shoe Buying Guide", href: "/guides/how-to-choose-badminton-shoes" },
    ],
    topics: [
      {
        title: "Why Non-Marking Indoor Badminton Shoes Matter",
        body: "Indoor wood and synthetic PVC courts require non-marking compounds and lateral forefoot bracing to prevent ankle roll during multi-directional lunges and jump-smash landings.",
      },
      {
        title: "UK Sizing & Centimetre (CM) Foot Length Fit",
        body: "Use our interactive Find My Size tool on each shoe page to match your measured CM foot length (25.5 cm–29.5 cm across UK 7–UK 11) with Power Cushion models from 240g to 330g.",
      },
      {
        title: "Shoes Under ₹10,000 vs Pro Models",
        body: "Power Cushion Strider Flow (₹7,490) and Cascade Drive (₹8,990) deliver responsive club cushioning under ₹10,000, while flagship BOA and dual-density models run up to ₹14,990.",
      },
    ],
  },
  bags: {
    heading: "Badminton Kit Bag Capacity & Compartment Guide",
    intro:
      "Choose between compact 4-racket match duffels, 6-racket thermo-lined tournament bags, and rigid 9-racket hard-shell carriers built for travel.",
    links: [
      { label: "4-Racket Duffel Bags", href: "/collections/bags?capacity=4" },
      { label: "6-Racket Kit Bags", href: "/collections/bags?capacity=6" },
      { label: "9-Racket Tour Bags", href: "/collections/bags?capacity=9" },
      { label: "Thermo Guard Lining", href: "/collections/bags?feature=thermo" },
      { label: "Build Your Court Kit", href: "/court-kit-builder" },
      { label: "Kit Bag Buying Guide", href: "/guides/how-to-choose-a-badminton-kit-bag" },
    ],
    topics: [
      {
        title: "Choosing Between 4, 6 & 9-Racket Bags",
        body: "4-racket duffels pack streamlined club sessions, 6-racket bags separate frames from match apparel, and 9-racket 3-compartment tour bags add thermo protection and dedicated shoe tunnels.",
      },
      {
        title: "Thermo-Lined & Molded Shell Protection",
        body: "Thermal foil lining helps shield strung frames against travel heat swings, while molded hard-shell panels guard racket frames in busy academy kits.",
      },
    ],
  },
  apparel: {
    heading: "Technical Badminton Apparel & Court Socks Guide",
    intro:
      "Stay dry through three-game rallies with lightweight VeryCool match crew tees and 3D-ergo arch-supporting badminton socks engineered for indoor courts.",
    links: [
      { label: "Court Shoes", href: "/collections/shoes" },
      { label: "Badminton Kit Bags", href: "/collections/bags" },
      { label: "Sweat Bands & Towels", href: "/collections/accessories?group=Bands" },
      {
        label: "Beginner Court Checklist Guide",
        href: "/guides/badminton-equipment-checklist-for-beginners",
      },
    ],
    topics: [
      {
        title: "Moisture-Wicking 135 GSM Match Jersey",
        body: "4-way stretch knit fabric with VeryCool Dry cooling keeps shoulders unrestricted during overhead clears and rapid net lunges.",
      },
      {
        title: "Cushioned 3D-Ergo Badminton Socks",
        body: "Targeted arch lock and heel cushioning pair directly with indoor court shoes across 25–28 cm and 28–30 cm foot ranges.",
      },
    ],
  },
  accessories: {
    heading: "Shuttlecocks, Badminton Strings & Overgrip Essentials",
    intro:
      "Stock up on BWF-approved Aerosensa feather shuttlecock tubes, 0.63mm–0.68mm strings, wet-tack Super Grap overgrips, sweat bands, towels, and insulated court bottles.",
    links: [
      {
        label: "Feather Shuttlecocks",
        href: "/collections/accessories?group=Shuttles",
      },
      { label: "Badminton Strings", href: "/collections/accessories?group=Strings" },
      { label: "Overgrips & Rolls", href: "/collections/accessories?group=Grips" },
      { label: "Wristbands & Towels", href: "/collections/accessories?group=Bands" },
      { label: "Court Water Bottles", href: "/collections/accessories?group=Bottles" },
      { label: "Build Court Kit", href: "/court-kit-builder" },
      { label: "String Tension Guide", href: "/guides/badminton-racket-string-tension-guide" },
    ],
    topics: [
      {
        title: "Tournament & Club Feather Shuttlecocks",
        body: "Choose BWF-approved Aerosensa 50 Speed 77/78 tubes for crisp championship flight stability, or Aerosensa 30 Speed 77 tubes for dependable club match play.",
      },
      {
        title: "BG80 Power vs Exbolt 63 Badminton Strings",
        body: "BG80 (0.68mm) delivers hard-hitting Vectran control for heavy smashers, while thinner Exbolt 63 (0.63mm) emphasizes sharp sound and rapid snap repulsion.",
      },
      {
        title: "Super Grap Overgrips & Court Hydration Gear",
        body: "Keep racket handles tacky across humid sessions with AC102EX 3-packs or 30-grip team rolls, supported by absorbent terry wristbands, 100% cotton court towels, and double-wall bottles.",
      },
    ],
  },
};

function CategoryBuyingGuide({ slug }: { slug: string }) {
  const cat = normalizeCategorySlug(slug);
  const guide = cat ? CATEGORY_BUYING_GUIDES[cat] : null;
  if (!guide) return null;

  return (
    <section
      aria-label={guide.heading}
      className="site-container mt-14 pt-10 border-t border-black/10 space-y-6"
    >
      <div className="space-y-2 max-w-3xl">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-black/45 block">
          FEATHERS BUYING GUIDE &amp; QUICK FILTERS
        </span>
        <h2
          className="text-[20px] sm:text-[24px] font-bold tracking-[-0.02em] text-black"
          style={{
            fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
          }}
        >
          {guide.heading}
        </h2>
        <p className="text-[13px] sm:text-[14px] text-black/65 leading-relaxed">
          {guide.intro}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {guide.links.map((item) => (
          <TransitionLink
            key={item.href + item.label}
            href={item.href}
            className="inline-flex items-center px-3.5 py-1.5 rounded-full border border-black/15 bg-[#F8F9FA] text-[12px] font-medium text-black hover:border-black hover:bg-black hover:text-white transition-colors"
          >
            {item.label}
          </TransitionLink>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
        {guide.topics.map((topic) => (
          <div
            key={topic.title}
            className="rounded-xl border border-black/10 bg-[#FAFAFA] p-4 sm:p-5 space-y-1.5"
          >
            <h3 className="text-[14px] font-semibold text-black">
              {topic.title}
            </h3>
            <p className="text-[12.5px] text-black/65 leading-relaxed">
              {topic.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

async function CollectionContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const isStaticExport = process.env.GITHUB_PAGES === "true";
  if (!isStaticExport) {
    await connection();
  }
  const { slug } = await params;
  if (slug.trim().toLowerCase() === "grips" || slug.trim().toLowerCase() === "grip") {
    permanentRedirect("/collections/accessories?group=Grips");
  }
  const cat = normalizeCategorySlug(slug);
  if (!cat) {
    notFound();
  }

  let initialPool = undefined;
  let jsonLdProducts = getProductsByCategory(cat);

  if (!isStaticExport) {
    const dbProducts = await listPublishedStorefrontProducts().catch(() => null);
    if (dbProducts && dbProducts.length > 0) {
      initialPool = dbProducts;
      jsonLdProducts = dbProducts
        .filter((p) => p.category === cat)
        .map((p) => ({
          slug: p.slug,
          name: p.name,
          brand: p.brand,
          series: p.series,
          category: cat,
          description: p.description,
          price: Math.round(p.pricePaise / 100),
          compareAtPrice: p.compareAtPricePaise
            ? Math.round(p.compareAtPricePaise / 100)
            : undefined,
          front: p.images[0] ?? "",
          back: p.images[1] ?? p.images[0] ?? "",
          gallery: p.images,
          colours: [],
          sizes: [],
          specs: {
            weight: p.specs.weight,
            balance: p.specs.balance,
            flex: p.specs.flex,
            level: "Intermediate" as const,
          },
          theme: "light" as const,
          badges: p.badges,
          inStock: p.inStock,
        }));
    }
  }

  const label = CATEGORY_DISPLAY_NAMES[cat];

  return (
    <>
      <JsonLdScript
        data={[
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: label, path: `/collections/${cat}` },
          ]),
          buildCollectionJsonLd(cat, jsonLdProducts),
        ]}
      />
      <Suspense fallback={<StaticCollectionShell slug={slug} />}>
        <CollectionClient slug={slug} initialPool={initialPool} />
      </Suspense>
      <CategoryBuyingGuide slug={slug} />
    </>
  );
}

export default function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[96px] pb-16"
    >
      <Suspense
        fallback={
          <div className="site-container type-label">LOADING COLLECTION...</div>
        }
      >
        <CollectionContent params={params} />
      </Suspense>
    </div>
  );
}
